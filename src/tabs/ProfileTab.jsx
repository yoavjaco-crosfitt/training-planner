import { useRef, useState } from "react";
import { C } from "../lib/theme.js";
import { LIFTS, CYCLE_LIFTS } from "../lib/lifts.js";
import { Btn, Card, Plate } from "../components/Atoms.jsx";
import { exportBackup, importBackupFromFile } from "../lib/storage.js";

export function ProfileTab({
  profile, setProfile, setRM, saveProfile,
  setCycleField, newCyclePrompt, setNewCyclePrompt, startNewCycle, advanceCycleWeek, startFreshCycle,
  historyResetConfirm, setHistoryResetConfirm, resetHistory,
  onDataImported,
}) {
  const importRef = useRef(null);
  const [importMsg, setImportMsg] = useState(null);

  const handleImport = async (file) => {
    if (!file) return;
    const result = await importBackupFromFile(file);
    if (result.ok) {
      setImportMsg({ type: "ok", text: "הייבוא הצליח — טוען מחדש…" });
      setTimeout(() => {
        if (onDataImported) onDataImported();
        else window.location.reload();
      }, 800);
    } else {
      setImportMsg({ type: "err", text: "ייבוא נכשל: " + result.error });
    }
  };

  return (
    <>
      <Card accent={C.red}>
        <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>
          <Plate color={C.red} />משקלי 1RM (ק"ג)
        </h2>
        <p style={{ color: C.sub, fontSize: 13.5, margin: "0 0 14px" }}>המשקלים האלה הם הבסיס לחישוב האחוזים בכל אימון.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))", gap: 10 }}>
          {LIFTS.map((l) => {
            const isCycleLift = CYCLE_LIFTS.includes(l);
            return (
              <label key={l} style={{ fontSize: 13, fontWeight: 700 }}>
                {l}{isCycleLift && <span style={{ fontSize: 10, color: C.blue, fontWeight: 700, marginRight: 5 }}> ★</span>}
                <input
                  type="number" inputMode="decimal"
                  value={profile.rms[l] || ""}
                  onChange={(e) => setRM(l, e.target.value)}
                  onBlur={(e) => {
                    if (!isCycleLift) return;
                    const newVal = parseFloat(e.target.value);
                    const startVal = parseFloat(profile.cycles?.[l]?.cycleStart1RM);
                    if (!isNaN(newVal) && newVal !== startVal) setNewCyclePrompt({ lift: l, value: newVal });
                  }}
                  placeholder="—"
                  style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 4, padding: "8px 10px", fontSize: 15, fontWeight: 700, borderRadius: 7, border: `1.5px solid ${isCycleLift ? C.blue : C.line}`, background: C.bg, color: C.ink, textAlign: "center", fontFamily: "inherit" }}
                />
              </label>
            );
          })}
        </div>
        {CYCLE_LIFTS.some((l) => LIFTS.includes(l)) && (
          <p style={{ margin: "8px 0 0", fontSize: 11.5, color: C.blue }}>★ ליפטים בעלי מעקב סייקל — ראה להלן</p>
        )}
      </Card>

      {/* ── Cycle tracking card ── */}
      <Card accent={C.blue}>
        <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>
          <Plate color={C.blue} />מעקב סייקלים — הרמות הראשיות
        </h2>
        <p style={{ color: C.sub, fontSize: 13, margin: "0 0 14px" }}>
          עקוב אחר השבוע בסייקל הנוכחי לכל ליפט ראשי. כשמסיים שבוע — לחץ "קדם סייקל".
        </p>

        {newCyclePrompt && (
          <div style={{ border: `2px solid ${C.blue}`, background: C.blueSoft, borderRadius: 8, padding: "10px 14px", marginBottom: 14, fontSize: 13.5 }}>
            <span style={{ fontWeight: 700 }}>עדכנת את {newCyclePrompt.lift} ל-{newCyclePrompt.value} ק"ג — האם זה מתחיל סייקל חדש?</span>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button onClick={() => startNewCycle(newCyclePrompt.lift)} style={{ fontFamily: "inherit", fontWeight: 700, fontSize: 13, padding: "5px 16px", borderRadius: 7, border: `2px solid ${C.blue}`, background: C.blue, color: "#fff", cursor: "pointer" }}>כן — התחל סייקל חדש</button>
              <button onClick={() => setNewCyclePrompt(null)} style={{ fontFamily: "inherit", fontWeight: 700, fontSize: 13, padding: "5px 14px", borderRadius: 7, border: `1.5px solid ${C.line}`, background: C.bg, color: C.sub, cursor: "pointer" }}>לא — רק עדכון משקל</button>
            </div>
          </div>
        )}

        {CYCLE_LIFTS.some((l) => (profile.cycles?.[l]?.cycleWeek || 1) > (profile.cycles?.[l]?.cycleLength || 4)) && (
          <div style={{ border: `2px solid ${C.amber}`, background: C.amberSoft, borderRadius: 8, padding: "10px 14px", marginBottom: 14, fontSize: 13.5 }}>
            <div style={{ fontWeight: 700, color: C.amber, marginBottom: 6 }}>הסייקל הסתיים — הגיע הזמן לבדוק מקסימומים חדשים!</div>
            <div style={{ fontSize: 13, color: C.sub, marginBottom: 10 }}>בדוק 1RM מעודכן לכל ליפט, עדכן למעלה, ואז התחל סייקל חדש.</div>
            <button onClick={startFreshCycle} style={{ fontFamily: "inherit", fontWeight: 700, fontSize: 13, padding: "6px 18px", borderRadius: 7, border: `2px solid ${C.amber}`, background: C.amber, color: "#fff", cursor: "pointer" }}>התחל סייקל חדש לכל הליפטים</button>
          </div>
        )}

        <div style={{ display: "grid", gap: 10 }}>
          {CYCLE_LIFTS.map((lift) => {
            const cyc = profile.cycles?.[lift] || { cycleWeek: 1, cycleLength: 4, cycleStartDate: "—", cycleStart1RM: null };
            const currentRM = parseFloat(profile.rms[lift]) || null;
            const startRM = parseFloat(cyc.cycleStart1RM) || null;
            const delta = currentRM && startRM ? currentRM - startRM : null;
            const isOver = (cyc.cycleWeek || 1) > (cyc.cycleLength || 4);
            return (
              <div key={lift} style={{ border: `1.5px solid ${isOver ? C.amber : C.line}`, borderRadius: 8, padding: "10px 14px", background: isOver ? C.amberSoft : "transparent" }}>
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                  <span style={{ fontWeight: 800, fontSize: 14, minWidth: 110 }}>{lift}</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 13 }}>
                    <span style={{ color: C.sub }}>שבוע</span>
                    <input
                      type="number" min={1}
                      value={cyc.cycleWeek || 1}
                      onChange={(e) => setCycleField(lift, "cycleWeek", Math.max(1, parseInt(e.target.value) || 1))}
                      style={{ width: 44, textAlign: "center", fontFamily: "inherit", fontWeight: 700, fontSize: 14, padding: "4px 6px", borderRadius: 6, border: `1.5px solid ${C.blue}`, background: C.bg, color: C.ink }}
                    />
                    <span style={{ color: C.sub }}>מתוך</span>
                    <input
                      type="number" min={1}
                      value={cyc.cycleLength || 4}
                      onChange={(e) => setCycleField(lift, "cycleLength", Math.max(1, parseInt(e.target.value) || 4))}
                      style={{ width: 44, textAlign: "center", fontFamily: "inherit", fontWeight: 700, fontSize: 14, padding: "4px 6px", borderRadius: 6, border: `1.5px solid ${C.line}`, background: C.bg, color: C.ink }}
                    />
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginRight: "auto" }}>
                    <span style={{ color: C.sub }}>נוכחי:</span>
                    <span style={{ fontWeight: 700 }}>{currentRM ? `${currentRM} ק"ג` : "—"}</span>
                    {startRM && <span style={{ color: C.sub }}>|</span>}
                    {startRM && <span style={{ color: C.sub }}>בסיס: {startRM} ק"ג</span>}
                    {delta !== null && delta !== 0 && (
                      <span style={{ fontWeight: 700, color: delta > 0 ? C.green : C.red }}>
                        {delta > 0 ? "+" : ""}{delta} ק"ג
                      </span>
                    )}
                  </div>
                </div>
                {cyc.cycleStartDate && cyc.cycleStartDate !== "—" && (
                  <div style={{ fontSize: 11, color: C.sub, marginTop: 4 }}>התחיל: {cyc.cycleStartDate}</div>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 14 }}>
          <Btn onClick={advanceCycleWeek}>סיימתי שבוע — קדם סייקל ←</Btn>
        </div>
      </Card>

      <Card>
        <label style={{ fontSize: 13, fontWeight: 700, display: "block", marginBottom: 12 }}>
          מיקום וציוד באימונים העצמאיים
          <input value={profile.equipment} onChange={(e) => setProfile((p) => ({ ...p, equipment: e.target.value }))} placeholder="למשל: המכון, ציוד מלא"
            style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 4, padding: "8px 10px", fontSize: 14, borderRadius: 7, border: `1.5px solid ${C.line}`, background: C.bg, fontFamily: "inherit" }} />
        </label>
        <label style={{ fontSize: 13, fontWeight: 700, display: "block" }}>
          חולשות לתקוף
          <input value={profile.weaknesses} onChange={(e) => setProfile((p) => ({ ...p, weaknesses: e.target.value }))} placeholder="למשל: כוח משיכה, יציבות כתף"
            style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 4, padding: "8px 10px", fontSize: 14, borderRadius: 7, border: `1.5px solid ${C.line}`, background: C.bg, fontFamily: "inherit" }} />
        </label>
      </Card>
      <Btn primary onClick={saveProfile}>שמור פרופיל</Btn>

      {/* ── Backup / restore ── */}
      <Card>
        <h3 style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 800 }}>גיבוי ושחזור נתונים</h3>
        <p style={{ margin: "0 0 12px", fontSize: 13, color: C.sub, lineHeight: 1.65 }}>
          כל הנתונים נשמרים רק בדפדפן הזה. מומלץ לייצא גיבוי מדי פעם כדי לא לאבד היסטוריה אם מנקים את הדפדפן או עוברים מכשיר.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <Btn small onClick={exportBackup}>⬇ ייצוא גיבוי</Btn>
          <input ref={importRef} type="file" accept="application/json" style={{ display: "none" }}
            onChange={(e) => { handleImport(e.target.files?.[0]); e.target.value = ""; }} />
          <Btn small onClick={() => importRef.current.click()}>⬆ ייבוא מגיבוי</Btn>
        </div>
        {importMsg && (
          <div style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: importMsg.type === "err" ? C.red : C.green }}>
            {importMsg.text}
          </div>
        )}
      </Card>

      {/* ── Reset history ── */}
      <Card>
        <h3 style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 800, color: C.sub }}>אפס היסטוריה</h3>
        <p style={{ margin: "0 0 12px", fontSize: 13, color: C.sub, lineHeight: 1.65 }}>
          מוחק את כל השבועות השמורים כך שהמנוע מתחיל מהתחלה ללא זיכרון קודם. הפרופיל (1RM, ציוד, סייקלים) נשמר. פעולה זו אינה הפיכה — מומלץ לייצא גיבוי קודם.
        </p>
        {!historyResetConfirm ? (
          <button
            onClick={() => setHistoryResetConfirm(true)}
            style={{
              fontFamily: "inherit", fontWeight: 700, fontSize: 13,
              padding: "7px 16px", borderRadius: 7,
              border: `2px solid ${C.sub}`, background: "transparent", color: C.sub,
              cursor: "pointer",
            }}
          >
            אפס היסטוריה — התחל מחדש
          </button>
        ) : (
          <div style={{ border: `2px solid ${C.red}`, background: C.redSoft, borderRadius: 8, padding: "12px 14px" }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: C.red, marginBottom: 6 }}>
              בטוח? כל השבועות השמורים יימחקו לצמיתות.
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                onClick={resetHistory}
                style={{
                  fontFamily: "inherit", fontWeight: 700, fontSize: 13,
                  padding: "7px 18px", borderRadius: 7,
                  border: `2px solid ${C.red}`, background: C.red, color: "#fff",
                  cursor: "pointer",
                }}
              >
                כן — מחק הכל
              </button>
              <button
                onClick={() => setHistoryResetConfirm(false)}
                style={{
                  fontFamily: "inherit", fontWeight: 700, fontSize: 13,
                  padding: "7px 14px", borderRadius: 7,
                  border: `1.5px solid ${C.line}`, background: C.bg, color: C.sub,
                  cursor: "pointer",
                }}
              >
                ביטול
              </button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
