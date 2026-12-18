import { useEffect, useState } from "react";
import { C } from "../lib/theme.js";
import { Btn, Card, Spinner } from "./Atoms.jsx";
import { supabase } from "../lib/supabaseClient.js";
import { initCloudSyncForUser, stopCloudSync } from "../lib/cloudSync.js";

// שער התחברות. שתי דרכים:
// 1) אימייל + סיסמה (ברירת מחדל) - עובד לגמרי בתוך האפליקציה המותקנת, בלי
//    לצאת ממנה ובלי תלות במייל בכלל. דורש לכבות "Confirm email" ב-Supabase
//    (Authentication > Sign In / Providers > Email), אחרת ההרשמה דורשת אישור
//    במייל שחוזרים לאותה בעיה של קישור.
// 2) קישור קסם (magic link) במייל - אופציה משנית. קישור ברירת המחדל של
//    Supabase (ללא SMTP מותאם) הוא .../auth/v1/verify?token=...&type=magiclink
//    - *לא* קישור עם "code" מוכן. לכן מחלצים token+type ומאמתים ישירות מול
//    supabase.auth.verifyOtp, בלי לפתוח את הקישור בדפדפן כלל (מה שהיה נכשל
//    באפליקציה מותקנת על מסך הבית באייפון, שהאחסון שלה נפרד מספארי).
export function AuthGate({ children }) {
  const [status, setStatus] = useState("loading"); // loading | signed-out | sent | signed-in
  const [mode, setMode] = useState("password"); // password | link
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pastedLink, setPastedLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [syncNote, setSyncNote] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => handleSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => handleSession(session));
    return () => sub.subscription.unsubscribe();
  }, []);

  const handleSession = async (session) => {
    if (session?.user) {
      const { pulled } = await initCloudSyncForUser(session.user.id);
      // רענון חד-פעמי לטאב הזה כדי שה-state של React יקרא את הנתונים שנמשכו
      // מהענן (ה-state כבר אותחל מ-localStorage לפני שהמשיכה הסתיימה).
      if (!sessionStorage.getItem("cloudSyncReloaded")) {
        sessionStorage.setItem("cloudSyncReloaded", "1");
        if (pulled) { window.location.reload(); return; }
      }
      setSyncNote(pulled ? "מסונכרן עם הענן ✓" : "זו ההתחברות הראשונה - הנתונים המקומיים הועלו לענן ✓");
      setStatus("signed-in");
    } else {
      stopCloudSync();
      setStatus((s) => (s === "sent" ? "sent" : "signed-out"));
    }
  };

  const signIn = async () => {
    if (!email.trim() || !password) return;
    setBusy(true);
    setError("");
    setInfo("");
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) {
      setError(err.message?.includes("Invalid login credentials")
        ? "אימייל או סיסמה שגויים. אם אין לך עדיין חשבון, לחץ \"הרשמה\" למטה."
        : err.message);
    }
  };

  const signUp = async () => {
    if (!email.trim() || !password) return;
    if (password.length < 6) { setError("הסיסמה צריכה להיות לפחות 6 תווים."); return; }
    setBusy(true);
    setError("");
    setInfo("");
    const { data, error: err } = await supabase.auth.signUp({ email: email.trim(), password });
    setBusy(false);
    if (err) { setError(err.message); return; }
    if (!data?.session) {
      setInfo("החשבון נוצר אבל נדרש אישור במייל לפני כניסה. כדי שזה יעבוד בלי לצאת מהאפליקציה: בלוח הבקרה של Supabase, תחת Authentication → Sign In / Providers → Email, כבה את \"Confirm email\", ואז נסה \"כניסה\" שוב.");
    }
    // אם יש session, onAuthStateChange כבר יטפל בזה
  };

  const sendLink = async () => {
    if (!email.trim()) return;
    setBusy(true);
    setError("");
    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (err) { setError(err.message); return; }
    setStatus("sent");
  };

  const confirmPastedLink = async () => {
    const raw = pastedLink.trim();
    if (!raw) return;
    setLinkBusy(true);
    setError("");
    try {
      let code = null, token = null, type = "magiclink", accessToken = null, refreshToken = null;
      try {
        const url = new URL(raw);
        code = url.searchParams.get("code");
        token = url.searchParams.get("token") || url.searchParams.get("token_hash");
        type = url.searchParams.get("type") || type;
        if (url.hash) {
          const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
          accessToken = hashParams.get("access_token");
          refreshToken = hashParams.get("refresh_token");
        }
      } catch {
        // לא URL תקין - ננסה לחלץ פרמטרים ישירות מהטקסט
        const codeMatch = raw.match(/[?&]code=([^&\s]+)/);
        if (codeMatch) code = decodeURIComponent(codeMatch[1]);
        const tokenMatch = raw.match(/[?&]token(?:_hash)?=([^&\s]+)/);
        if (tokenMatch) token = decodeURIComponent(tokenMatch[1]);
        const typeMatch = raw.match(/[?&]type=([^&\s]+)/);
        if (typeMatch) type = decodeURIComponent(typeMatch[1]);
      }

      let err = null;
      if (accessToken && refreshToken) {
        ({ error: err } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken }));
      } else if (token) {
        ({ error: err } = await supabase.auth.verifyOtp({ token_hash: token, type: type || "magiclink" }));
      } else if (code) {
        ({ error: err } = await supabase.auth.exchangeCodeForSession(code));
      } else {
        setError("לא מצאתי קוד התחברות בקישור שהדבקת. ודא שהעתקת את הקישור המלא מהמייל.");
        setLinkBusy(false);
        return;
      }
      setLinkBusy(false);
      if (err) { setError(err.message); return; }
      setPastedLink("");
      // onAuthStateChange יטפל בהמשך (handleSession) ברגע שהסשן נוצר
    } catch (e) {
      setLinkBusy(false);
      setError(e?.message || "משהו השתבש בעיבוד הקישור.");
    }
  };

  if (status === "loading") {
    return <div style={{ padding: 40, textAlign: "center" }}><Spinner label="טוען…" /></div>;
  }

  if (status === "signed-in") {
    return (
      <>
        {children}
        {syncNote && (
          <div style={{ position: "fixed", bottom: 70, insetInlineStart: 0, insetInlineEnd: 0, textAlign: "center", pointerEvents: "none" }}>
            <span style={{ background: C.greenSoft, color: C.green, fontSize: 12, fontWeight: 700, padding: "4px 12px", borderRadius: 12 }}>
              {syncNote}
            </span>
          </div>
        )}
      </>
    );
  }

  const fieldStyle = {
    fontFamily: "inherit", fontSize: 15, padding: "10px 12px", borderRadius: 8,
    border: `1.5px solid ${C.line}`, background: C.bg, color: C.ink, width: "100%", boxSizing: "border-box",
  };

  return (
    <div dir="rtl" style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "'Heebo','Segoe UI',system-ui,sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 360 }}>
        <Card accent={C.red}>
          <div style={{ fontWeight: 900, fontSize: 20, marginBottom: 4 }}>המאמן של יואב</div>
          <div style={{ fontSize: 13, color: C.sub, marginBottom: 16 }}>התחברות כדי לסנכרן בין מכשירים</div>

          {mode === "password" && status !== "sent" && (
            <>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="האימייל שלך"
                style={{ ...fieldStyle, marginBottom: 10 }} />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="סיסמה"
                style={{ ...fieldStyle, marginBottom: 10 }} onKeyDown={(e) => e.key === "Enter" && signIn()} />
              <Btn primary disabled={busy || !email.trim() || !password} onClick={signIn}>
                {busy ? <Spinner label="מתחבר…" /> : "כניסה"}
              </Btn>
              <div style={{ marginTop: 8 }}>
                <Btn disabled={busy || !email.trim() || !password} onClick={signUp}>משתמש חדש? הרשמה</Btn>
              </div>
              <div style={{ fontSize: 12, color: C.sub, marginTop: 14 }}>
                <span onClick={() => { setMode("link"); setError(""); setInfo(""); }} style={{ textDecoration: "underline", cursor: "pointer" }}>
                  להתחבר בלי סיסמה, עם קישור במייל
                </span>
              </div>
            </>
          )}

          {mode === "link" && status === "sent" && (
            <>
              <div style={{ fontSize: 14, color: C.ink, marginBottom: 10 }}>
                שלחנו קישור התחברות ל-{email}.
              </div>
              <div style={{ fontSize: 13, color: C.ink, fontWeight: 700, marginBottom: 6 }}>
                אם האפליקציה מותקנת על מסך הבית:
              </div>
              <div style={{ fontSize: 12, color: C.sub, marginBottom: 10 }}>
                אל תלחץ על הקישור ישירות - זה עלול לפתוח את ספארי/כרום הרגיל, שאין לו גישה לאפליקציה המותקנת. במקום זה: פתח את המייל, <b>העתק את כתובת הקישור</b> (לחיצה ארוכה על הקישור ← "העתק"), חזור לכאן והדבק אותו למטה ולחץ "התחבר".
              </div>
              <textarea value={pastedLink} onChange={(e) => setPastedLink(e.target.value)} placeholder="הדבק כאן את הקישור מהמייל"
                rows={3} style={{ ...fieldStyle, marginBottom: 8, fontFamily: "monospace", fontSize: 12, resize: "vertical" }} />
              <Btn primary disabled={linkBusy || !pastedLink.trim()} onClick={confirmPastedLink}>
                {linkBusy ? <Spinner label="מתחבר…" /> : "התחבר עם הקישור שהדבקתי"}
              </Btn>
              <div style={{ fontSize: 12, color: C.sub, margin: "12px 0 6px" }}>
                אם אתה פותח את האפליקציה בדפדפן רגיל (לא מותקנת) - אפשר פשוט ללחוץ על הקישור במייל, זה יעבוד ישירות.
              </div>
              <Btn onClick={() => { setStatus("signed-out"); setPastedLink(""); setError(""); }}>שלח לכתובת אחרת</Btn>
            </>
          )}

          {mode === "link" && status !== "sent" && (
            <>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="האימייל שלך"
                style={{ ...fieldStyle, marginBottom: 10 }} onKeyDown={(e) => e.key === "Enter" && sendLink()} />
              <Btn primary disabled={busy || !email.trim()} onClick={sendLink}>
                {busy ? <Spinner label="שולח…" /> : "שלח קישור התחברות"}
              </Btn>
              <div style={{ fontSize: 12, color: C.sub, marginTop: 14 }}>
                <span onClick={() => { setMode("password"); setError(""); setInfo(""); }} style={{ textDecoration: "underline", cursor: "pointer" }}>
                  חזרה להתחברות עם סיסמה
                </span>
              </div>
            </>
          )}

          {info && <div style={{ color: C.ink, background: C.greenSoft, borderRadius: 8, padding: "8px 10px", fontSize: 13, marginTop: 10 }}>{info}</div>}
          {error && <div style={{ color: C.red, fontSize: 13, marginTop: 10 }}>{error}</div>}
        </Card>
      </div>
    </div>
  );
}
