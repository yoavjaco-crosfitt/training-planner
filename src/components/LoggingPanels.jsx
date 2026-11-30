import { useState } from "react";
import { C } from "../lib/theme.js";

/* ---------- section performance log ---------- */
export const FEELINGS = ["קל", "בינוני", "קשה", "נכשלתי"];
export function feelingStyle(f) {
  if (f === "קל") return { bg: C.greenSoft, fg: C.green, border: C.green };
  if (f === "קשה") return { bg: C.amberSoft, fg: C.amber, border: C.amber };
  if (f === "נכשלתי") return { bg: C.redSoft, fg: C.red, border: C.red };
  return { bg: C.blueSoft, fg: C.blue, border: C.blue };
}

export function FeelingChips({ feeling, onChange }) {
  return (
    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
      {FEELINGS.map((f) => {
        const active = feeling === f;
        const col = feelingStyle(f);
        return (
          <button key={f} onClick={() => onChange(active ? "" : f)} style={{
            fontFamily: "inherit", fontSize: 11.5, fontWeight: 700, padding: "4px 8px", borderRadius: 10, cursor: "pointer",
            border: `1.5px solid ${active ? col.border : C.line}`,
            background: active ? col.bg : "transparent",
            color: active ? col.fg : C.sub,
          }}>{f}</button>
        );
      })}
    </div>
  );
}

// Flat log used for GROUP day logging (no pre-built workout structure)
export function SectionLog({ label, log, onChange }) {
  return (
    <div style={{ marginBottom: 8, paddingBottom: 8, borderBottom: `1px dashed ${C.line}` }}>
      <div style={{ fontSize: 10.5, fontWeight: 800, color: C.sub, letterSpacing: 1.2, marginBottom: 5 }}>{label}</div>
      <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap", marginBottom: 4 }}>
        <input
          value={log?.actualResult || ""}
          onChange={(e) => onChange("actualResult", e.target.value)}
          placeholder="תוצאה — תנועה, משקל, זמן…"
          style={{ flex: 1, minWidth: 120, fontFamily: "inherit", fontSize: 13, padding: "5px 8px", borderRadius: 6, border: `1.5px solid ${C.line}`, background: C.bg, color: C.ink }}
        />
        <FeelingChips feeling={log?.feeling} onChange={(f) => onChange("feeling", f)} />
      </div>
      <input
        value={log?.note || ""}
        onChange={(e) => onChange("note", e.target.value)}
        placeholder="הערה (אופציונלי)"
        style={{ display: "block", width: "100%", boxSizing: "border-box", fontFamily: "inherit", fontSize: 12, padding: "4px 8px", borderRadius: 6, border: `1.5px dashed ${C.line}`, background: "transparent", color: C.sub }}
      />
    </div>
  );
}

// Flat log with save button — used for group days without structured analysis data
export function GroupFlatLog({ log, onChange, onExplicitSave }) {
  const [saved, setSaved] = useState(false);
  const handleSave = () => {
    if (onExplicitSave) onExplicitSave();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };
  return (
    <div>
      <SectionLog label="תוצאה" log={log} onChange={onChange} />
      <button onClick={handleSave} style={{
        marginTop: 6, fontFamily: "inherit", fontWeight: 800, fontSize: 13,
        padding: "8px 22px", borderRadius: 8, cursor: "pointer",
        background: saved ? C.greenSoft : C.ink,
        color: saved ? C.green : C.bg,
        border: `2px solid ${saved ? C.green : C.ink}`,
        transition: "background 0.15s, color 0.15s, border-color 0.15s",
      }}>
        {saved ? "נשמר ✓" : "שמור תיעוד"}
      </button>
    </div>
  );
}

// One exercise row: name + prescribed reference + actual-kg input + optional feeling
export function MovementRow({ name, scheme, plannedKg, moveLog, onChange, showFeeling }) {
  return (
    <div style={{ marginBottom: 10, paddingBottom: 10, borderBottom: `1px dashed ${C.line}` }}>
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
        {name}
        {(scheme || plannedKg) && (
          <span style={{ fontSize: 10.5, fontWeight: 400, color: C.sub, marginRight: 6 }}>
            {scheme}{plannedKg ? ` → ${plannedKg}` : ""}
          </span>
        )}
      </div>
      <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
        <input
          value={moveLog?.kg || ""}
          onChange={(e) => onChange("kg", e.target.value)}
          placeholder="בפועל (ק״ג) — 100 / 105 / 110"
          style={{ flex: 1, minWidth: 120, fontFamily: "inherit", fontSize: 13, padding: "5px 8px", borderRadius: 6, border: `1.5px solid ${C.line}`, background: C.bg, color: C.ink }}
        />
        {showFeeling && <FeelingChips feeling={moveLog?.feeling} onChange={(f) => onChange("feeling", f)} />}
      </div>
    </div>
  );
}

// Full strength-block log: one labeled row per movement
export function StrengthLog({ workout, log, onSave }) {
  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 800, color: C.sub, letterSpacing: 1.2, marginBottom: 8 }}>STRENGTH</div>
      {workout?.main && (
        <MovementRow
          name={workout.main.name} scheme={workout.main.scheme} plannedKg={workout.main.kg}
          moveLog={log?.main}
          onChange={(field, value) => onSave("main", { ...(log?.main || {}), [field]: value })}
          showFeeling={true}
        />
      )}
      {workout?.secondary && (
        <MovementRow
          name={workout.secondary.name} scheme={workout.secondary.scheme} plannedKg={workout.secondary.kg}
          moveLog={log?.secondary}
          onChange={(field, value) => onSave("secondary", { ...(log?.secondary || {}), [field]: value })}
          showFeeling={true}
        />
      )}
      {(workout?.accessories || []).map((acc, i) => (
        <MovementRow
          key={i}
          name={acc.name} scheme={acc.scheme} plannedKg={null}
          moveLog={log?.accessories?.[i]}
          onChange={(field, value) => {
            const newArr = log?.accessories ? [...log.accessories] : (workout.accessories || []).map(() => ({ kg: "" }));
            while (newArr.length <= i) newArr.push({ kg: "" });
            newArr[i] = { ...newArr[i], [field]: value };
            onSave("accessories", newArr);
          }}
          showFeeling={false}
        />
      ))}
      <input
        value={log?.note || ""}
        onChange={(e) => onSave("note", e.target.value)}
        placeholder="הערה לבלוק הכוח (אופציונלי)"
        style={{ display: "block", width: "100%", boxSizing: "border-box", fontFamily: "inherit", fontSize: 12, padding: "4px 8px", borderRadius: 6, border: `1.5px dashed ${C.line}`, background: "transparent", color: C.sub }}
      />
    </div>
  );
}

// Format-aware finisher/metcon log
export function FinisherLog({ finisher, log, onSave }) {
  const fmt = (finisher?.format || "").toLowerCase();
  const isForTime = fmt.includes("time");
  const isAMRAP = fmt.includes("amrap");
  const isEMOM = fmt.includes("emom");
  const textIn = (ph, val, field, width) => (
    <input
      value={val || ""}
      onChange={(e) => onSave(field, e.target.value)}
      placeholder={ph}
      style={{ width: width || undefined, flex: width ? undefined : 1, minWidth: 90, fontFamily: "inherit", fontSize: 13, padding: "5px 8px", borderRadius: 6, border: `1.5px solid ${C.line}`, background: C.bg, color: C.ink }}
    />
  );
  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 800, color: C.sub, letterSpacing: 1.2, marginBottom: 6 }}>
        FINISHER — {finisher?.format || "METCON"}
        {finisher?.targetTime && <span style={{ fontWeight: 400, marginRight: 6, fontSize: 10 }}>· Target: {finisher.targetTime}</span>}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 6 }}>
        {isForTime && textIn("זמן (12:30)", log?.time, "time", 90)}
        {isAMRAP && <>{textIn("סבבים", log?.rounds, "rounds", 70)}<span style={{ color: C.sub, fontSize: 13 }}>+</span>{textIn("חזרות", log?.reps, "reps", 70)}</>}
        {isEMOM && textIn("הושלם / פספסתי X סבבים", log?.completed, "completed")}
        {!isForTime && !isAMRAP && !isEMOM && textIn("סבבים / תוצאה", log?.rounds, "rounds")}
        {textIn("משקלים בפועל", log?.weights, "weights")}
      </div>
      <div style={{ marginBottom: 6 }}>
        <FeelingChips feeling={log?.feeling} onChange={(f) => onSave("feeling", f)} />
      </div>
      <input
        value={log?.note || ""}
        onChange={(e) => onSave("note", e.target.value)}
        placeholder="הערה"
        style={{ display: "block", width: "100%", boxSizing: "border-box", fontFamily: "inherit", fontSize: 12, padding: "4px 8px", borderRadius: 6, border: `1.5px dashed ${C.line}`, background: "transparent", color: C.sub }}
      />
    </div>
  );
}

// Arms log: one kg-input per exercise
export function ArmsLog({ arms, log, onSave }) {
  if (!arms?.length) return null;
  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 800, color: C.sub, letterSpacing: 1.2, marginBottom: 8 }}>ARMS</div>
      {arms.map((arm, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 7 }}>
          <span style={{ flex: 1, fontSize: 12, fontWeight: 700 }}>
            {arm.name}
            {arm.scheme && <span style={{ fontWeight: 400, color: C.sub, fontSize: 11 }}> — {arm.scheme}</span>}
          </span>
          <input
            value={log?.arms?.[i]?.kg || ""}
            onChange={(e) => {
              const newArr = log?.arms ? [...log.arms] : arms.map(() => ({ kg: "" }));
              while (newArr.length <= i) newArr.push({ kg: "" });
              newArr[i] = { kg: e.target.value };
              onSave("arms", newArr);
            }}
            placeholder="בפועל (ק״ג)"
            style={{ width: 100, fontFamily: "inherit", fontSize: 13, padding: "5px 8px", borderRadius: 6, border: `1.5px solid ${C.line}`, background: C.bg, color: C.ink }}
          />
        </div>
      ))}
      <input
        value={log?.note || ""}
        onChange={(e) => onSave("note", e.target.value)}
        placeholder="הערה (אופציונלי)"
        style={{ display: "block", width: "100%", boxSizing: "border-box", fontFamily: "inherit", fontSize: 12, padding: "4px 8px", borderRadius: 6, border: `1.5px dashed ${C.line}`, background: "transparent", color: C.sub, marginTop: 2 }}
      />
    </div>
  );
}

// Main collapsible log panel — structured per section
export function WorkoutLogPanel({ workout, dayLog, onSave, onExplicitSave }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const s = dayLog?.STRENGTH || {};
  const f = dayLog?.FINISHER || {};
  // Detect logged data in both new (main.kg) and legacy (actualResult) formats
  const hasLog = !!(
    s.main?.kg || s.main?.feeling || s.secondary?.kg || s.secondary?.feeling ||
    s.actualResult || s.feeling ||
    f.time || f.rounds || f.feeling || f.actualResult ||
    dayLog?.ARMS?.arms?.some?.((a) => a?.kg)
  );

  const handleExplicitSave = () => {
    if (onExplicitSave) onExplicitSave(dayLog); // pass current dayLog for PR detection
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 12, paddingTop: 2 }}>
      <button onClick={() => setOpen((v) => !v)} style={{
        display: "flex", width: "100%", alignItems: "center", gap: 8,
        background: "none", border: "none", cursor: "pointer", padding: "6px 0",
        fontFamily: "inherit", fontSize: 13, fontWeight: 700, color: C.sub,
      }}>
        <span>📋 יומן תוצאות</span>
        {hasLog && <span style={{ fontSize: 11, color: C.green, fontWeight: 700 }}>✓ נרשם</span>}
        <span style={{ marginRight: "auto" }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div style={{ paddingTop: 4 }}>
          <StrengthLog
            workout={workout}
            log={dayLog?.STRENGTH}
            onSave={(field, value) => onSave("STRENGTH", field, value)}
          />
          {workout?.finisher && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.line}` }}>
              <FinisherLog
                finisher={workout.finisher}
                log={dayLog?.FINISHER}
                onSave={(field, value) => onSave("FINISHER", field, value)}
              />
            </div>
          )}
          {workout?.arms?.length > 0 && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.line}` }}>
              <ArmsLog
                arms={workout.arms}
                log={dayLog?.ARMS}
                onSave={(field, value) => onSave("ARMS", field, value)}
              />
            </div>
          )}
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${C.line}` }}>
            <button onClick={handleExplicitSave} style={{
              fontFamily: "inherit", fontWeight: 800, fontSize: 13,
              padding: "8px 22px", borderRadius: 8, cursor: "pointer",
              background: saved ? C.greenSoft : C.ink,
              color: saved ? C.green : C.bg,
              border: `2px solid ${saved ? C.green : C.ink}`,
              transition: "background 0.15s, color 0.15s, border-color 0.15s",
            }}>
              {saved ? "נשמר ✓" : "שמור תיעוד"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- MobilityLogPanel — simple done/feeling/note logging ---------- */
export function MobilityLogPanel({ dayLog, onSave, onExplicitSave }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const log = dayLog?.MOBILITY || {};
  const hasLog = !!(log.done || log.feeling || log.note);

  const handleSave = () => {
    if (onExplicitSave) onExplicitSave();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 12, paddingTop: 2 }}>
      <button onClick={() => setOpen((v) => !v)} style={{
        display: "flex", width: "100%", alignItems: "center", gap: 8,
        background: "none", border: "none", cursor: "pointer", padding: "6px 0",
        fontFamily: "inherit", fontSize: 13, fontWeight: 700, color: C.sub,
      }}>
        <span>📋 יומן תוצאות</span>
        {hasLog && <span style={{ fontSize: 11, color: C.green, fontWeight: 700 }}>✓ נרשם</span>}
        <span style={{ marginRight: "auto" }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div style={{ paddingTop: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700 }}>הושלם:</span>
            {[true, false].map((val) => (
              <button key={String(val)} onClick={() => onSave("MOBILITY", "done", log.done === val ? undefined : val)} style={{
                fontFamily: "inherit", fontSize: 12, fontWeight: 700, padding: "4px 12px",
                borderRadius: 8, cursor: "pointer",
                background: log.done === val ? (val ? C.greenSoft : C.redSoft) : "transparent",
                color: log.done === val ? (val ? C.green : C.red) : C.sub,
                border: `1.5px solid ${log.done === val ? (val ? C.green : C.red) : C.line}`,
              }}>{val ? "כן ✓" : "לא"}</button>
            ))}
          </div>
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: C.sub, letterSpacing: 1.2, marginBottom: 5 }}>תחושה</div>
            <FeelingChips feeling={log.feeling} onChange={(f) => onSave("MOBILITY", "feeling", f)} />
          </div>
          <input
            value={log.note || ""}
            onChange={(e) => onSave("MOBILITY", "note", e.target.value)}
            placeholder="הערה (אופציונלי)"
            style={{ display: "block", width: "100%", boxSizing: "border-box", fontFamily: "inherit", fontSize: 12, padding: "4px 8px", borderRadius: 6, border: `1.5px dashed ${C.line}`, background: "transparent", color: C.sub, marginBottom: 12 }}
          />
          <button onClick={handleSave} style={{
            fontFamily: "inherit", fontWeight: 800, fontSize: 13,
            padding: "8px 22px", borderRadius: 8, cursor: "pointer",
            background: saved ? C.greenSoft : C.ink,
            color: saved ? C.green : C.bg,
            border: `2px solid ${saved ? C.green : C.ink}`,
            transition: "background 0.15s, color 0.15s, border-color 0.15s",
          }}>
            {saved ? "נשמר ✓" : "שמור תיעוד"}
          </button>
        </div>
      )}
    </div>
  );
}
