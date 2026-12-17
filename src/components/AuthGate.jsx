import { useEffect, useState } from "react";
import { C } from "../lib/theme.js";
import { Btn, Card, Spinner } from "./Atoms.jsx";
import { supabase } from "../lib/supabaseClient.js";
import { initCloudSyncForUser, stopCloudSync } from "../lib/cloudSync.js";

// שער התחברות — התחברות עם קוד חד-פעמי במייל (בלי צורך בהגדרת redirect URL
// בסופהבייס, כי זה עובד זהה בכל preview/production ב-Vercel). אחרי התחברות,
// מפעיל את סנכרון הענן ומרנדר את האפליקציה עצמה (children).
export function AuthGate({ children }) {
  const [status, setStatus] = useState("loading"); // loading | signed-out | signed-in
  const [step, setStep] = useState("email"); // email | code
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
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
      setStatus("signed-out");
    }
  };

  const sendCode = async () => {
    if (!email.trim()) return;
    setBusy(true);
    setError("");
    const { error: err } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (err) { setError(err.message); return; }
    setStep("code");
  };

  const verifyCode = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setError("");
    const { error: err } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (err) { setError(err.message); return; }
    // handleSession נקרא אוטומטית ע"י onAuthStateChange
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

          {step === "email" ? (
            <>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="האימייל שלך"
                style={{ ...fieldStyle, marginBottom: 10 }} onKeyDown={(e) => e.key === "Enter" && sendCode()} />
              <Btn primary disabled={busy || !email.trim()} onClick={sendCode}>
                {busy ? <Spinner label="שולח…" /> : "שלח קוד התחברות"}
              </Btn>
            </>
          ) : (
            <>
              <div style={{ fontSize: 13, color: C.sub, marginBottom: 8 }}>שלחנו קוד בן 6 ספרות ל-{email}</div>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="קוד מהמייל" inputMode="numeric"
                style={{ ...fieldStyle, marginBottom: 10 }} onKeyDown={(e) => e.key === "Enter" && verifyCode()} />
              <div style={{ display: "flex", gap: 8 }}>
                <Btn primary disabled={busy || !code.trim()} onClick={verifyCode}>
                  {busy ? <Spinner label="מאמת…" /> : "התחבר"}
                </Btn>
                <Btn onClick={() => setStep("email")} disabled={busy}>חזור</Btn>
              </div>
            </>
          )}

          {error && <div style={{ color: C.red, fontSize: 13, marginTop: 10 }}>{error}</div>}
        </Card>
      </div>
    </div>
  );
}
