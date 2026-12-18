import { useState } from "react";
import { C } from "../lib/theme.js";
import { Btn, Card } from "./Atoms.jsx";
import { WOD_FORMATS } from "../lib/wodFormats.js";

// תצוגת אישור/עריכה לפני שמירה — ה-AI מציע מבנה, המתאמן יכול לתקן בקלות
// לפני שזה נכנס להיסטוריה הקבועה.
export function ParsedWorkoutReview({ workout, onSave, onDiscard }) {
  const [w, setW] = useState(workout);

  const setField = (field, value) => setW((prev) => ({ ...prev, [field]: value }));
  const setMovement = (idx, field, value) => setW((prev) => ({
    ...prev,
    movements: prev.movements.map((m, i) => (i === idx ? { ...m, [field]: value } : m)),
  }));
  const removeMovement = (idx) => setW((prev) => ({ ...prev, movements: prev.movements.filter((_, i) => i !== idx) }));

  const fieldStyle = {
    fontFamily: "inherit", fontSize: 14, padding: "6px 9px", borderRadius: 6,
    border: `1.5px solid ${C.line}`, background: C.bg, color: C.ink, boxSizing: "border-box",
  };

  return (
    <Card accent={C.green}>
      <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 10, color: C.green }}>✓ זיהיתי את האימון — תוכל לערוך לפני שמירה</div>

      <input value={w.title} onChange={(e) => setField("title", e.target.value)}
        style={{ ...fieldStyle, width: "100%", fontWeight: 700, fontSize: 16, marginBottom: 8 }} />

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <select value={w.format} onChange={(e) => setField("format", e.target.value)} style={fieldStyle}>
          {Object.keys(WOD_FORMATS).concat("Other").map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <select value={w.rxOrScaled} onChange={(e) => setField("rxOrScaled", e.target.value)} style={fieldStyle}>
          <option value="">RX/Scaled?</option>
          <option value="RX">RX</option>
          <option value="Scaled">Scaled</option>
          <option value="Mixed">Mixed</option>
        </select>
        <input value={w.result?.value || ""} placeholder="תוצאה (זמן/חזרות)"
          onChange={(e) => setField("result", { ...(w.result || {}), value: e.target.value })}
          style={{ ...fieldStyle, width: 150 }} />
      </div>

      <div style={{ fontSize: 13, fontWeight: 700, color: C.sub, marginBottom: 6 }}>תנועות</div>
      {w.movements.map((m, idx) => (
        <div key={idx} style={{
          display: "grid", gridTemplateColumns: "1fr auto", gap: 6, alignItems: "center",
          marginBottom: 8, paddingBottom: 8, borderBottom: `1px solid ${C.line}`,
        }}>
          <input value={m.name} onChange={(e) => setMovement(idx, "name", e.target.value)}
            style={{ ...fieldStyle, width: "100%" }} />
          <button onClick={() => removeMovement(idx)} style={{ border: "none", background: "none", color: C.red, cursor: "pointer", fontSize: 16, padding: "0 4px" }}>✕</button>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, gridColumn: "1 / -1" }}>
            <input value={m.scheme} placeholder="סכמה" onChange={(e) => setMovement(idx, "scheme", e.target.value)} style={{ ...fieldStyle, width: "100%" }} />
            <input value={m.load} placeholder="משקל" onChange={(e) => setMovement(idx, "load", e.target.value)} style={{ ...fieldStyle, width: "100%" }} />
          </div>
        </div>
      ))}

      <textarea value={w.athleteNotes} placeholder="הערות שלך (תחושה, כאב, קושי...)"
        onChange={(e) => setField("athleteNotes", e.target.value)} rows={2}
        style={{ ...fieldStyle, width: "100%", marginTop: 6, marginBottom: 10, resize: "vertical" }} />

      {w.coachTakeaway && (
        <div style={{ fontSize: 13, fontStyle: "italic", color: C.blue, marginBottom: 10 }}>💬 {w.coachTakeaway}</div>
      )}

      <div style={{ display: "flex", gap: 8 }}>
        <Btn primary onClick={() => onSave(w)}>שמור בהיסטוריה</Btn>
        <Btn onClick={onDiscard}>בטל</Btn>
      </div>
    </Card>
  );
}
