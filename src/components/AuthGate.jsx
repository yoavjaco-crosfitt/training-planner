import { useEffect, useState } from "react";
import { C } from "../lib/theme.js";
import { Btn, Card, Spinner } from "./Atoms.jsx";
import { supabase } from "../lib/supabaseClient.js";
import { initCloudSyncForUser, stopCloudSync } from "../lib/cloudSync.js";

// שער התחברות — קישור קסם (magic link) במייל. Supabase בתוכנית החינמית (בלי
// SMTP מותאם אישית) לא מאפשר לערוך את תבנית המייל כדי להציג קוד, אז אי אפשר
// להשתמש בזרימת קוד חד-פעמי — המשתמש לוחץ על הקישור במייל וחוזר לכאן מחובר.
//
// זרימת ה-PKCE של Supabase שומרת "code verifier" ב-localStorage של האפליקציה
// שממנה נשלחה הבקשה. באייפון, אפליקציה שהותקנה למסך הבית מחזיקה אחסון נפרד
// מספארי, אז אם הקישור נפתח בספארי, אין שם את ה-verifier וההתחברות נכשלת -
// גם אם "בעבר" זה נראה כאילו עבד. הפתרון: לאפשר למשתמש להדביק את הקישור מהמייל
// ישירות כאן באפליקציה המותקנת (באותו מופע שבו נשלחה הבקשה), ואז מחלצים את
// פרמטר ה-code ומחליפים אותו בסשן בעצמנו - בלי לצאת מהאפליקציה בכלל.
export function AuthGate({ children }) {
  const [status, setStatus] = useState("loading"); // loading | signed-out | sent | signed-in
  const [email, setEmail] = useState("");
  const [pastedLink, setPastedLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [error, setError] = useState("");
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
      let code = null;
      try {
        const url = new URL(raw);
        code = url.searchParams.get("code");
      } catch {
        // לא URL תקין - ננסה לחלץ code=... ישירות מהטקסט
        const match = raw.match(/[?&#]code=([^&\s]+)/);
        if (match) code = decodeURIComponent(match[1]);
      }
      if (!code) {
        setError("לא מצאתי קוד התחברות בקישור שהדבקת. ודא שהעתקת את הקישור המלא מהמייל.");
        setLinkBusy(false);
        return;
      }
      const { error: err } = await supabase.auth.exchangeCodeForSession(code);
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
          <div style={{ fontSize: 13, color: C.sub, marginBottom: 16 }}>התחברות עם אימייל כדי לסנכרן בין מכשירים</div>

          {status === "sent" ? (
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
          ) : (
            <>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="האימייל שלך"
                style={{ ...fieldStyle, marginBottom: 10 }} onKeyDown={(e) => e.key === "Enter" && sendLink()} />
              <Btn primary disabled={busy || !email.trim()} onClick={sendLink}>
                {busy ? <Spinner label="שולח…" /> : "שלח קישור התחברות"}
              </Btn>
            </>
          )}

          {error && <div style={{ color: C.red, fontSize: 13, marginTop: 10 }}>{error}</div>}
        </Card>
      </div>
    </div>
  );
}
