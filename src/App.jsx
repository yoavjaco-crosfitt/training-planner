import { useState, useEffect, useRef, Component } from "react";

/* ---------- error boundary ---------- */
class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { hasError: false }; }
  static getDerivedStateFromError() { return { hasError: true }; }
  render() {
    if (this.state.hasError) {
      return (
        <div dir="rtl" style={{ fontFamily: "'Heebo','Segoe UI',system-ui,sans-serif", minHeight: "100vh", background: "#F2F0EB", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ textAlign: "center", maxWidth: 400 }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>⚠️</div>
            <h2 style={{ fontWeight: 900, marginBottom: 8, fontSize: 22 }}>משהו השתבש</h2>
            <p style={{ color: "#6B675E", marginBottom: 24, lineHeight: 1.7 }}>אירעה שגיאה בלתי צפויה באפליקציה. ניתן לנסות לטעון מחדש את הדף — הנתונים שמורים ב-localStorage ולא יאבדו.</p>
            <button onClick={() => window.location.reload()} style={{ fontFamily: "inherit", fontWeight: 700, fontSize: 15, padding: "11px 26px", borderRadius: 8, border: "2px solid #1C1B18", background: "#1C1B18", color: "#F2F0EB", cursor: "pointer", boxShadow: "3px 3px 0 #B93227" }}>
              טעינה מחדש
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/* ---------- design tokens ---------- */
const C = {
  bg: "#F2F0EB",
  card: "#FBFAF7",
  ink: "#1C1B18",
  sub: "#6B675E",
  red: "#B93227",
  redSoft: "#F6E3E1",
  blue: "#3E5C76",
  blueSoft: "#E4EAF0",
  line: "#D8D4CB",
  green: "#3E6B4F",
  greenSoft: "#E7EFE9",
};

const LIFTS = [
  "Back Squat", "Front Squat", "Deadlift", "Strict Press",
  "Bench Press", "Weighted Pull-up", "Clean", "Snatch",
];
const CYCLE_LIFTS = ["Clean", "Back Squat", "Deadlift", "Strict Press"];
const PR_LIFTS = ["Back Squat", "Front Squat", "Deadlift", "Strict Press", "Bench Press", "Clean"];

// Map any logged movement name to a canonical LIFTS key.
// Returns null for unknown movements OR movements that must NOT inflate a main lift's numbers.
function mapLiftToMain(name) {
  if (!name) return null;
  const n = name.toLowerCase();
  // Exclude leg-drive pressing variants — they are NOT Strict Press loads
  if (n.includes("push press") || n.includes("push jerk") || n.includes("split jerk") || n.includes("power jerk")) return null;
  // Exclude accessory deadlift variants — their loads don't reflect true deadlift max
  if (n.includes("rdl") || n.includes("romanian") || n.includes("deficit deadlift") || n.includes("pause deadlift") || n.includes("stiff leg")) return null;
  // Most-specific matches first
  if (n.includes("front squat")) return "Front Squat";
  if (n.includes("back squat")) return "Back Squat";
  if (n.includes("snatch")) return "Snatch";
  if (n.includes("clean")) return "Clean"; // Power Clean, Hang Clean, Clean & Jerk, etc.
  if (n.includes("deadlift")) return "Deadlift";
  if (n.includes("bench")) return "Bench Press";
  if (n.includes("pull-up") || n.includes("pull up") || n.includes("pullup")) return "Weighted Pull-up";
  if (n.includes("strict press") || n.includes("shoulder press") || n.includes("overhead press")) return "Strict Press";
  // Plain "squat" without front/back/split/air → Back Squat
  if (n.includes("squat") && !n.includes("split") && !n.includes("air")) return "Back Squat";
  return null; // not a tracked main lift
}

// Epley 1RM estimate from working weight + reps extracted from scheme string
function estimateOneRM(kg, scheme) {
  const m = (scheme || "").match(/[×x]\s*(\d+)/i) || (scheme || "").match(/^(\d+)\s*[×x]/i);
  const reps = m ? parseInt(m[1]) : 1;
  if (reps <= 1) return kg;
  return Math.round(kg * (1 + reps / 30));
}

const WEEK = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

// Week dates are stored as "DD.MM.YYYY" (toLocaleDateString("he-IL")). Comparing those strings
// directly is WRONG (e.g. "02.02.2026" sorts before "26.01.2026" lexicographically even though
// it's a later date) — always sort/compare via this key instead.
function dateSortKey(d) {
  const m = (d || "").match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!m) return d || "";
  const [, dd, mm, yyyy] = m;
  return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
}

/* ---------- storage ---------- */
const load = (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { console.error(e); return false; } };

/* ---------- image resize ---------- */
function fileToResizedBase64(file, maxDim = 1400, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (Math.max(width, height) > maxDim) {
          const s = maxDim / Math.max(width, height);
          width = Math.round(width * s);
          height = Math.round(height * s);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width; canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality).split(",")[1]);
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/* ---------- API ---------- */
async function callClaude(messages, max_tokens = 3000) {
  const res = await fetch("/api/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, max_tokens }),
  });
  const data = await res.json();
  if (data.error) throw new Error(typeof data.error === "string" ? data.error : data.error.message);
  const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
  const clean = text.replace(/```json|```/g, "").trim();
  try {
    return JSON.parse(clean);
  } catch {
    throw new Error("התשובה נחתכה — נסה שוב", { cause: "retry" });
  }
}

async function callClaudeWithRaw(messages, max_tokens = 2000) {
  const res = await fetch("/api/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, max_tokens }),
  });
  const data = await res.json();
  if (data.error) throw new Error(typeof data.error === "string" ? data.error : data.error.message);
  const raw = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n")
    .replace(/```json|```/g, "").trim();
  try {
    return { parsed: JSON.parse(raw), raw };
  } catch {
    return { parsed: { action: "answer", message: raw }, raw };
  }
}

/* ---------- workout type detection ---------- */
// Mobility shape: has name/duration/description/workout but no main/title (or explicit type)
function isMobilityWorkout(w) {
  if (!w) return false;
  if (w.type === "mobility") return true;
  // Legacy mobility shape produced by chat before type field was introduced
  if (!w.main && !w.title && (w.name || w.duration || w.description || w.workout)) return true;
  return false;
}

/* ---------- mobility text formatter ---------- */
function buildMobilityText(w) {
  const lines = [];
  const title = w.title || w.name || "MOBILITY";
  lines.push(`── ${title.toUpperCase()} ──`);
  if (w.duration) { lines.push(""); lines.push(`Duration: ${w.duration}`); }
  if (w.description) { lines.push(""); lines.push("DESCRIPTION"); lines.push(`  ${w.description}`); }
  if (w.workout) {
    lines.push("");
    lines.push("WORKOUT");
    String(w.workout).split("\n").forEach((l) => lines.push(`  ${l}`));
  }
  return lines.join("\n");
}

/* ---------- workout text formatter ---------- */
function buildWorkoutText(w) {
  if (isMobilityWorkout(w)) return buildMobilityText(w);

  const lines = [];
  const header = w.title ? `── ${w.title.toUpperCase()} ──` : `── ${w.day} ──`;
  lines.push(header);

  if (w.warmup?.length) {
    lines.push("");
    lines.push("WARMUP");
    w.warmup.forEach((item) => lines.push(`  ${item}`));
  }

  lines.push("");
  lines.push("STRENGTH");
  if (w.main) {
    lines.push(`  ${w.main.name}`);
    lines.push(`  ${w.main.scheme}${w.main.kg ? `  →  ${w.main.kg}` : ""}`);
    const mainMeta = [w.main.tempo && `Tempo ${w.main.tempo}`, w.main.rest && `Rest ${w.main.rest}`].filter(Boolean);
    if (mainMeta.length) lines.push(`  ${mainMeta.join("  |  ")}`);
    if (w.main.cue) lines.push(`  ↳ ${w.main.cue}`);
  }
  if (w.secondary) {
    lines.push("");
    lines.push(`  Secondary: ${w.secondary.name}`);
    lines.push(`  ${w.secondary.scheme}${w.secondary.kg ? `  →  ${w.secondary.kg}` : ""}`);
    const secMeta = [w.secondary.tempo && `Tempo ${w.secondary.tempo}`, w.secondary.rest && `Rest ${w.secondary.rest}`].filter(Boolean);
    if (secMeta.length) lines.push(`  ${secMeta.join("  |  ")}`);
    if (w.secondary.cue) lines.push(`  ↳ ${w.secondary.cue}`);
  }
  if (w.accessories?.length) {
    lines.push("");
    w.accessories.forEach((a) => lines.push(`  Accessory: ${a.name}  —  ${a.scheme}`));
  }

  if (w.finisher) {
    lines.push("");
    lines.push("FINISHER");
    const finHead = [w.finisher.format, w.finisher.name].filter(Boolean).join("  —  ");
    lines.push(`  ${finHead}`);
    if (w.finisher.detail) {
      // Break long detail lines at ' + '
      const parts = w.finisher.detail.split(" + ");
      if (parts.length > 1) {
        lines.push(`  ${parts[0]}`);
        parts.slice(1).forEach((p) => lines.push(`  + ${p}`));
      } else {
        lines.push(`  ${w.finisher.detail}`);
      }
    }
    if (w.finisher.targetTime) lines.push(`  Target: ${w.finisher.targetTime}`);
  }

  if (w.arms?.length) {
    lines.push("");
    lines.push("ARMS");
    w.arms.forEach((a) => lines.push(`  ${a.name}  —  ${a.scheme}`));
  }

  return lines.join("\n");
}

/* ---------- UI atoms ---------- */
function Plate({ color }) {
  return (
    <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: "50%", background: color, border: `2.5px solid ${C.ink}`, marginInlineEnd: 7, verticalAlign: "middle" }} />
  );
}

function Btn({ children, onClick, primary, disabled, small }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      fontFamily: "inherit", fontWeight: 700, fontSize: small ? 13 : 15,
      padding: small ? "6px 14px" : "11px 22px", borderRadius: 8,
      border: `2px solid ${C.ink}`,
      background: disabled ? C.line : primary ? C.ink : C.card,
      color: disabled ? C.sub : primary ? C.bg : C.ink,
      cursor: disabled ? "default" : "pointer",
      boxShadow: disabled ? "none" : `3px 3px 0 ${primary ? C.red : C.line}`,
    }}>
      {children}
    </button>
  );
}

function Card({ children, accent }) {
  return (
    <div style={{
      background: C.card, border: `1.5px solid ${C.line}`,
      borderInlineStart: accent ? `5px solid ${accent}` : `1.5px solid ${C.line}`,
      borderRadius: 10, padding: "16px 18px", marginBottom: 14,
    }}>
      {children}
    </div>
  );
}

/* ---------- lightbox ---------- */
function Lightbox({ src, onClose }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);
  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, zIndex: 1000,
      background: "rgba(0,0,0,0.88)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: 20,
    }}>
      <button onClick={onClose} style={{
        position: "absolute", top: 14, insetInlineEnd: 18,
        background: "none", border: "none", color: "#fff",
        fontSize: 34, cursor: "pointer", lineHeight: 1, opacity: 0.8,
      }}>✕</button>
      <img
        src={src} alt=""
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "100%", maxHeight: "90vh", objectFit: "contain", borderRadius: 8, boxShadow: "0 8px 48px rgba(0,0,0,0.6)" }}
      />
    </div>
  );
}

/* ---------- lift progress chart (SVG) ---------- */
const LIFT_COLORS = {
  "Back Squat": "#B93227", "Front Squat": "#C0622A", "Deadlift": "#7A3B10",
  "Clean": "#3E5C76", "Snatch": "#5B4B8A", "Strict Press": "#3E6B4F",
  "Bench Press": "#1E6B5E", "Weighted Pull-up": "#555",
};
function LiftChart({ lift, points }) {
  const color = LIFT_COLORS[lift] || "#3E5C76";
  const W = 400, H = 110, padL = 46, padR = 14, padT = 22, padB = 28;
  const n = points.length;
  const xs = points.map((_, i) => padL + (n > 1 ? (i / (n - 1)) : 0.5) * (W - padL - padR));
  const kgs = points.map((p) => p.kg);
  const minKg = Math.min(...kgs), maxKg = Math.max(...kgs);
  const kgRange = (maxKg - minKg) || 20;
  const toY = (kg) => padT + (1 - (kg - minKg) / kgRange) * (H - padT - padB);
  const polyPts = points.map((p, i) => `${xs[i]},${toY(p.kg)}`).join(" ");
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block", overflow: "visible" }}>
      <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#D8D4CB" strokeWidth={1} />
      <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#D8D4CB" strokeWidth={1} />
      <text x={padL - 5} y={padT + 4} textAnchor="end" fontSize={9} fill="#6B675E">{maxKg} kg</text>
      {minKg !== maxKg && <text x={padL - 5} y={H - padB + 4} textAnchor="end" fontSize={9} fill="#6B675E">{minKg} kg</text>}
      {n > 1 && <polyline points={polyPts} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />}
      {points.map((p, i) => {
        const fstyle = p.feeling ? feelingStyle(p.feeling) : null;
        const showsVariation = p.variation && p.variation !== lift;
        const tip = [showsVariation ? p.variation : null, `${p.kg} kg`, p.feeling || null, p.date || null].filter(Boolean).join(" · ");
        return (
          <g key={i}>
            <circle cx={xs[i]} cy={toY(p.kg)} r={4.5} fill={color} stroke={fstyle ? fstyle.border : "#fff"} strokeWidth={fstyle ? 2.5 : 1.5}>
              <title>{tip}</title>
            </circle>
            <text x={xs[i]} y={toY(p.kg) - 8} textAnchor="middle" fontSize={9.5} fill={color} fontWeight="700">
              {p.kg}{showsVariation && <tspan fontSize={7.5} fontWeight="400"> *</tspan>}
            </text>
            <text x={xs[i]} y={H - padB + 16} textAnchor="middle" fontSize={8} fill="#6B675E">{p.shortDate}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- chat area (shared UI) ---------- */
function ChatArea({ messages, busy, placeholder, onSend, emptyText }) {
  const [input, setInput] = useState("");
  const endRef = useRef(null);
  useEffect(() => { if (endRef.current) endRef.current.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);
  const handleSend = () => {
    if (!input.trim() || busy) return;
    onSend(input.trim());
    setInput("");
  };
  return (
    <div style={{ background: C.bg, border: `1.5px solid ${C.line}`, borderTop: "none", borderRadius: "0 0 10px 10px", padding: "14px 18px" }}>
      <div style={{ minHeight: 56, maxHeight: 340, overflowY: "auto", marginBottom: 12 }}>
        {messages.length === 0 && !busy && (
          <p style={{ color: C.sub, fontSize: 13.5, margin: 0, lineHeight: 1.6 }}>{emptyText}</p>
        )}
        {messages.map((m, i) => (
          <div key={i} style={{ marginBottom: 8, textAlign: m.role === "user" ? "right" : "left" }}>
            <span style={{
              display: "inline-block", maxWidth: "82%",
              background: m.role === "user" ? C.ink : C.card,
              color: m.role === "user" ? C.bg : C.ink,
              border: m.role === "user" ? "none" : `1.5px solid ${C.line}`,
              borderRadius: m.role === "user" ? "10px 10px 0 10px" : "10px 10px 10px 0",
              padding: "8px 13px", fontSize: 14, lineHeight: 1.55,
            }}>
              {m.text}
              {m.action === "update" && (
                <div style={{ fontSize: 11.5, color: C.green, fontWeight: 700, marginTop: 5 }}>✓ השבוע עודכן</div>
              )}
            </span>
          </div>
        ))}
        {busy && (
          <div style={{ textAlign: "left" }}>
            <span style={{ display: "inline-block", background: C.card, border: `1.5px solid ${C.line}`, borderRadius: "10px 10px 10px 0", padding: "8px 14px", fontSize: 14, color: C.sub }}>חושב…</span>
          </div>
        )}
        <div ref={endRef} />
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <input value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
          placeholder={placeholder} disabled={busy}
          style={{ flex: 1, fontFamily: "inherit", fontSize: 14, padding: "8px 12px", borderRadius: 8, border: `1.5px solid ${busy ? C.line : C.blue}`, background: C.card, color: C.ink, outline: "none" }}
        />
        <Btn small primary onClick={handleSend} disabled={busy || !input.trim()}>שלח</Btn>
      </div>
    </div>
  );
}

/* ---------- section performance log ---------- */
const FEELINGS = ["קל", "בינוני", "קשה", "נכשלתי"];
function feelingStyle(f) {
  if (f === "קל") return { bg: C.greenSoft, fg: C.green, border: C.green };
  if (f === "קשה") return { bg: "#FDF0E8", fg: "#C0622A", border: "#C0622A" };
  if (f === "נכשלתי") return { bg: C.redSoft, fg: C.red, border: C.red };
  return { bg: C.blueSoft, fg: C.blue, border: C.blue };
}

function FeelingChips({ feeling, onChange }) {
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
function SectionLog({ label, log, onChange }) {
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
function GroupFlatLog({ log, onChange, onExplicitSave }) {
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
function MovementRow({ name, scheme, plannedKg, moveLog, onChange, showFeeling }) {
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
function StrengthLog({ workout, log, onSave }) {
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
function FinisherLog({ finisher, log, onSave }) {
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
function ArmsLog({ arms, log, onSave }) {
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

// Build a workout-like object from an analysis day so WorkoutLogPanel can log it
function buildGroupWorkout(analysisDay) {
  if (!analysisDay) return null;
  const strength = analysisDay.strength || [];
  if (!strength.length && !analysisDay.metcon) return null;
  return {
    main: strength[0] ? { name: strength[0].name, scheme: strength[0].scheme } : null,
    secondary: strength[1] ? { name: strength[1].name, scheme: strength[1].scheme } : null,
    accessories: strength.slice(2),
    finisher: analysisDay.metcon
      ? { format: analysisDay.metcon.format || "METCON", targetTime: analysisDay.metcon.movements || "" }
      : null,
    arms: [],
  };
}

// Main collapsible log panel — structured per section
function WorkoutLogPanel({ workout, dayLog, onSave, onExplicitSave }) {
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
function MobilityLogPanel({ dayLog, onSave, onExplicitSave }) {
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

/* ---------- day type style ---------- */
function dayTypeStyle(type) {
  if (type === "עצמאי") return { border: `1.5px solid ${C.red}`, bg: C.redSoft, textColor: C.red, bold: true };
  if (type === "מנוחה") return { border: `1.5px dashed ${C.line}`, bg: "transparent", textColor: C.sub, bold: false };
  return { border: `1.5px solid ${C.line}`, bg: C.card, textColor: C.sub, bold: false };
}

/* ---------- WorkoutCard with monospace format + chat ---------- */
function WorkoutCard({ w, chatMessages, chatBusy, chatOpen, onToggleChat, onSendChat, dayLog, onSaveLog, onExplicitSave, onCheckPR }) {
  const [copied, setCopied] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);

  if (!w) return null;

  const workoutText = buildWorkoutText(w);

  const handleCopy = () => {
    navigator.clipboard.writeText(workoutText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };

  return (
    <div style={{ marginBottom: 14 }}>
      {/* ── workout body ── */}
      <div style={{
        background: C.card, border: `1.5px solid ${C.line}`,
        borderInlineStart: `5px solid ${C.red}`,
        borderRadius: chatOpen ? "10px 10px 0 0" : 10,
        padding: "16px 18px",
      }}>
        {/* header */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: C.red, letterSpacing: 1 }}>{w.day}</span>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>{w.title || w.name}</h3>
          {isMobilityWorkout(w) && (
            <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 9px", borderRadius: 10, background: C.greenSoft, color: C.green, border: `1px solid ${C.green}`, whiteSpace: "nowrap" }}>
              מוביליות / שחזור
            </span>
          )}
          {w.cyclePhase && (
            <span style={{
              fontSize: 11, fontWeight: 700, padding: "2px 9px", borderRadius: 10,
              background: C.blueSoft, color: C.blue, border: `1px solid ${C.blue}`,
              whiteSpace: "nowrap",
            }}>
              {w.cyclePhase}
            </span>
          )}
        </div>

        {/* monospace block */}
        <pre style={{
          fontFamily: "'Menlo','JetBrains Mono','Courier New',monospace",
          fontSize: 12.5, lineHeight: 1.7,
          background: C.ink, color: "#E8E4DB",
          borderRadius: 8, padding: "14px 16px",
          margin: "0 0 12px", overflowX: "auto",
          whiteSpace: "pre-wrap", direction: "ltr", textAlign: "left",
        }}>
          {workoutText}
        </pre>

        {/* rationale — collapsible "למה?" */}
        {w.rationale && (
          <div style={{ marginBottom: 12 }}>
            <button
              onClick={() => setWhyOpen((v) => !v)}
              style={{
                fontFamily: "inherit", fontWeight: 700, fontSize: 12,
                padding: "4px 12px", borderRadius: 6,
                border: `1.5px solid ${C.line}`, background: C.bg, color: C.sub,
                cursor: "pointer", letterSpacing: 0.3,
              }}
            >
              למה?  {whyOpen ? "▲" : "▼"}
            </button>
            {whyOpen && (
              <div style={{
                marginTop: 8, padding: "12px 15px",
                background: C.bg, borderRadius: 8,
                borderInlineStart: `3px solid ${C.blue}`,
                fontSize: 13.5, color: C.sub, lineHeight: 1.75,
              }}>
                {w.rationale}
              </div>
            )}
          </div>
        )}

        {/* action buttons */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <Btn small onClick={handleCopy}>{copied ? "הועתק ✓" : "העתק"}</Btn>
          <Btn small primary={chatOpen} onClick={onToggleChat}>
            {chatOpen ? "סגור שיחה ↑" : "שוחח על האימון ↓"}
          </Btn>
        </div>

        {/* workout log */}
        {onSaveLog && (isMobilityWorkout(w)
          ? <MobilityLogPanel dayLog={dayLog} onSave={onSaveLog} onExplicitSave={onExplicitSave} />
          : <WorkoutLogPanel
              workout={w} dayLog={dayLog} onSave={onSaveLog}
              onExplicitSave={(currentDayLog) => {
                onExplicitSave?.();
                if (w.main?.name && onCheckPR) {
                  onCheckPR(w.main.name, w.main.scheme, currentDayLog?.STRENGTH?.main?.kg || "");
                }
              }}
            />
        )}
      </div>

      {/* ── chat area ── */}
      {chatOpen && (
        <ChatArea
          messages={chatMessages} busy={chatBusy}
          placeholder="שאלה או בקשת שינוי…"
          emptyText='שאל שאלה, בקש הסבר, או בקש לשנות משהו — למשל "תחליף את הליפט המשני" או "תכביד את המטקון".'
          onSend={onSendChat}
        />
      )}
    </div>
  );
}

/* ---------- compact previous-week summary for sequence memory ---------- */
function buildPrevWeekSummary(wk) {
  if (!wk) return null;
  const lines = [`Previous week (${wk.date}):`];

  if (wk.workouts?.week?.length) {
    lines.push("Split: " + wk.workouts.week.map((d) => `${d.day}=${d.type || "?"}`).join(", "));
    const fri = wk.workouts.week.find((d) => d.day === "שישי");
    if (fri?.source) lines.push(`Friday: ${fri.source}`);
    lines.push("Saturday: intense group partner workout (always very demanding)");
  }

  if (Array.isArray(wk.workouts?.independentWorkouts)) {
    wk.workouts.independentWorkouts.forEach((iw) => {
      const result = wk.results?.[iw.day]?.trim() || "";
      const dayLog = wk.logs?.[iw.day] || {};

      if (isMobilityWorkout(iw)) {
        const mLog = dayLog.MOBILITY || {};
        const label = iw.title || iw.name || "Mobility";
        const parts = [];
        if (mLog.done !== undefined) parts.push(mLog.done ? "completed" : "skipped");
        if (mLog.feeling) parts.push(`felt ${mLog.feeling}`);
        if (mLog.note) parts.push(`"${mLog.note}"`);
        if (parts.length) lines.push(`Mobility ${iw.day} ("${label}"): ${parts.join(", ")}`);
        return;
      }

      const sLog = dayLog.STRENGTH || {};
      const fLog = dayLog.FINISHER || {};
      // Support new structured format (main.kg/feeling) and legacy flat format (actualResult/feeling)
      const mainKg = sLog.main?.kg || sLog.actualResult || "";
      const mainFeeling = sLog.main?.feeling || sLog.feeling || "";
      const secKg = sLog.secondary?.kg || "";
      const secFeeling = sLog.secondary?.feeling || "";
      lines.push(`Independent ${iw.day} ("${iw.title || ""}"):`);
      if (iw.main) {
        const mainLine = `  Main: ${iw.main.name} ${iw.main.scheme}${iw.main.kg ? ` @ ${iw.main.kg}` : ""}` +
          (mainKg ? ` | actual: ${mainKg}` : "") +
          (mainFeeling ? ` | felt: ${mainFeeling}` : "");
        lines.push(mainLine);
        if (sLog.note) lines.push(`  Strength note: "${sLog.note}"`);
      }
      if (iw.secondary) {
        const secLine = `  Secondary: ${iw.secondary.name} ${iw.secondary.scheme}` +
          (secKg ? ` | actual: ${secKg}` : "") + (secFeeling ? ` | felt: ${secFeeling}` : "");
        lines.push(secLine);
      }
      const finResult = fLog.time || fLog.rounds || fLog.actualResult || "";
      const finFeeling = fLog.feeling || "";
      if (finResult || finFeeling) {
        lines.push(`  Finisher: ${finResult || "—"}${fLog.reps ? `+${fLog.reps}r` : ""}${finFeeling ? ` (${finFeeling})` : ""}`);
      }
      if (result) lines.push(`  Legacy log: "${result}"`);
    });
  }

  // Group day logs (compact — only non-empty; supports both structured and legacy flat)
  if (wk.logs) {
    (wk.workouts?.week || []).filter((d) => d.type === "קבוצה").forEach((d) => {
      const dl = wk.logs[d.day] || {};
      const sLog = dl.STRENGTH || {};
      const fLog = dl.FINISHER || {};
      const oldLog = dl.GROUP || {};
      const mainKg = sLog.main?.kg || "";
      const mainFeeling = sLog.main?.feeling || "";
      const finResult = fLog.time || fLog.rounds || fLog.completed || "";
      const legacyResult = oldLog.actualResult || "";
      const legacyFeeling = oldLog.feeling || "";
      if (mainKg || mainFeeling || finResult || fLog.feeling || legacyResult || legacyFeeling) {
        const analysisDay = (wk.analysis?.days || []).find((ad) => ad.day === d.day);
        const mainName = analysisDay?.strength?.[0]?.name || "";
        const parts = [];
        if (mainKg) parts.push(`${mainName ? mainName + ": " : ""}${mainKg}${mainFeeling ? ` (${mainFeeling})` : ""}`);
        else if (mainFeeling) parts.push(`strength felt ${mainFeeling}`);
        if (finResult) parts.push(`metcon: ${finResult}${fLog.feeling ? ` (${fLog.feeling})` : ""}`);
        else if (fLog.feeling) parts.push(`metcon felt ${fLog.feeling}`);
        if (legacyResult) parts.push(legacyResult);
        if (legacyFeeling && !mainFeeling) parts.push(`felt ${legacyFeeling}`);
        lines.push(`Group ${d.day}: ${parts.join(", ")}${oldLog.note ? ` — "${oldLog.note}"` : ""}`);
      }
    });
  }

  if (wk.weekNotes) lines.push(`Week notes that week: "${wk.weekNotes}"`);
  return lines.join("\n");
}

/* ---------- shared lift history builder (Progress + Analysis tabs) ----------
   Builds per-canonical-lift session history from BOTH independent workouts
   (main AND secondary slots) and group-class days (main + secondary strength
   movements from that day's analysis). Uses ONLY actually-logged weights —
   never the planned/prescribed number — so trends reflect what really
   happened, not what was programmed. */
function buildLiftHistory(weeks) {
  const history = {}; // lift -> [{ date, variation, source, slot, plannedKg, loggedKg, feeling }]
  const add = (lift, entry) => {
    if (!history[lift]) history[lift] = [];
    history[lift].push(entry);
  };

  [...weeks].reverse().forEach((wk) => {
    // Independent sessions — both main and secondary lifts count
    (wk.workouts?.independentWorkouts || []).forEach((iw) => {
      if (isMobilityWorkout(iw)) return;
      const sLog = wk.logs?.[iw.day]?.STRENGTH || {};
      ["main", "secondary"].forEach((slot) => {
        const mv = iw[slot];
        if (!mv?.name) return;
        const lift = mapLiftToMain(mv.name);
        if (!lift) return;
        const slotLog = sLog[slot] || {};
        // "main" supports the legacy flat log shape (actualResult/feeling); secondary never had one
        const rawKgStr = slotLog.kg || (slot === "main" ? sLog.actualResult : "") || "";
        const kgNums = rawKgStr.match(/\d+(?:\.\d+)?/g);
        const loggedKg = kgNums?.length ? parseFloat(kgNums[kgNums.length - 1]) : null;
        const feeling = slotLog.feeling || (slot === "main" ? sLog.feeling : "") || "";
        add(lift, {
          date: wk.date, variation: mv.name, source: "independent", slot,
          plannedKg: parseFloat(mv.kg) || null, loggedKg, feeling,
        });
      });
    });

    // Group-class days — the gym's own main/secondary strength movement, when logged.
    // There is no AI-prescribed load here, so these only count once an actual kg is logged.
    (wk.workouts?.week || []).filter((d) => d.type === "קבוצה").forEach((d) => {
      const analysisDay = (wk.analysis?.days || []).find((ad) => ad.day === d.day);
      const groupWorkout = buildGroupWorkout(analysisDay);
      const sLog = wk.logs?.[d.day]?.STRENGTH || {};
      ["main", "secondary"].forEach((slot) => {
        const mv = groupWorkout?.[slot];
        if (!mv?.name) return;
        const lift = mapLiftToMain(mv.name);
        if (!lift) return;
        const slotLog = sLog[slot] || {};
        const rawKgStr = slotLog.kg || "";
        const kgNums = rawKgStr.match(/\d+(?:\.\d+)?/g);
        const loggedKg = kgNums?.length ? parseFloat(kgNums[kgNums.length - 1]) : null;
        if (!loggedKg) return;
        add(lift, {
          date: wk.date, variation: mv.name, source: "group", slot,
          plannedKg: null, loggedKg, feeling: slotLog.feeling || "",
        });
      });
    });
  });

  return history;
}

/* ---------- main app ---------- */
export default function App() {
  const [tab, setTab] = useState("week");
  const [profile, setProfile] = useState(() => {
    const raw = load("profile", { rms: {}, equipment: "", weaknesses: "" });
    const today = new Date().toLocaleDateString("he-IL");
    const cycles = raw.cycles ? { ...raw.cycles } : {};
    CYCLE_LIFTS.forEach((lift) => {
      if (!cycles[lift]) {
        cycles[lift] = { cycleWeek: 1, cycleLength: 4, cycleStartDate: today, cycleStart1RM: raw.rms?.[lift] || null };
      }
    });
    return { ...raw, cycles };
  });
  const [weeks, setWeeks] = useState(() => load("weeks", []));

  const [images, setImages] = useState(() => load("workingState", {}).images || []);
  const [analysis, setAnalysis] = useState(() => load("workingState", {}).analysis || null);
  const [workouts, setWorkouts] = useState(() => load("workingState", {}).workouts || null);
  const [weekNotes, setWeekNotes] = useState(() => load("workingState", {}).weekNotes || "");
  const [busy, setBusy] = useState(null);
  const [status, setStatus] = useState(null); // {type:'ok'|'err', text, retry?:bool}
  const [editingWeekId, setEditingWeekId] = useState(null);
  const [activeWeekId, setActiveWeekId] = useState(() => load("workingState", {}).activeWeekId || null);
  const fileRef = useRef(null);

  // chat state: { [day]: { open, messages: [{role, text, rawJson?, action?}], busy } }
  const [chatStates, setChatStates] = useState({});
  const [weekWhyOpen, setWeekWhyOpen] = useState(false);
  const [weekChat, setWeekChat] = useState({ open: false, messages: [], busy: false });
  const [lightbox, setLightbox] = useState(null); // base64 data URL or null

  useEffect(() => { save("weeks", weeks); }, [weeks]);
  useEffect(() => { save("profile", profile); }, [profile]);
  useEffect(() => {
    const imagesForStorage = images.map(({ base64Small, base64, ...rest }) => ({
      ...rest, base64: base64Small || base64,
    }));
    const ok = save("workingState", { images: imagesForStorage, analysis, workouts, weekNotes, activeWeekId });
    if (!ok) setStatus({ type: "err", text: "לא ניתן לשמור — אחסון הדפדפן מלא. ייתכן שחלק מהנתונים לא ישמרו." });
  }, [images, analysis, workouts, weekNotes, activeWeekId]);

  const missingDays = images.some((i) => !i.day);
  const analyzeDisabled = !!busy || images.length === 0 || missingDays;

  const [newCyclePrompt, setNewCyclePrompt] = useState(null); // { lift, value } | null
  const [prPrompt, setPrPrompt] = useState(null); // { lift, estimatedRM, actualKg, scheme, oldRM } | null

  // Check if a logged weight implies a new 1RM; only prompt, never auto-update
  const checkPR = (liftName, scheme, kgStr) => {
    if (!liftName || !kgStr || !PR_LIFTS.includes(liftName)) return;
    const nums = kgStr.match(/\d+(?:\.\d+)?/g);
    if (!nums?.length) return;
    const topKg = parseFloat(nums[nums.length - 1]);
    if (!topKg) return;
    const estimated1RM = estimateOneRM(topKg, scheme || "");
    const current1RM = parseFloat(profile.rms[liftName]) || 0;
    if (estimated1RM > current1RM + 1) {
      setPrPrompt({ lift: liftName, estimatedRM: estimated1RM, actualKg: topKg, scheme, oldRM: current1RM });
    }
  };

  // Confirm a PR — only runs on explicit user click; additive only (prHistory + rms update)
  const confirmPR = () => {
    if (!prPrompt) return;
    const { lift, estimatedRM, oldRM } = prPrompt;
    setProfile((p) => ({
      ...p,
      rms: { ...p.rms, [lift]: String(estimatedRM) },
      prHistory: [
        { date: new Date().toLocaleDateString("he-IL"), lift, oldRM, newRM: estimatedRM },
        ...(p.prHistory || []),
      ],
    }));
    if (CYCLE_LIFTS.includes(lift)) setNewCyclePrompt({ lift, value: estimatedRM });
    setStatus({ type: "ok", text: `🎉 שיא חדש ב-${lift} עודכן ל-${estimatedRM} ק"ג! ההיסטוריה נשמרה.` });
    setPrPrompt(null);
  };

  const setRM = (lift, v) => setProfile((p) => ({ ...p, rms: { ...p.rms, [lift]: v } }));
  const saveProfile = () => setStatus({ type: "ok", text: "הפרופיל נשמר" });

  const setCycleField = (lift, field, value) =>
    setProfile((p) => ({ ...p, cycles: { ...p.cycles, [lift]: { ...p.cycles[lift], [field]: value } } }));

  const startNewCycle = (lift) => {
    const today = new Date().toLocaleDateString("he-IL");
    setProfile((p) => ({
      ...p,
      cycles: { ...p.cycles, [lift]: { ...p.cycles[lift], cycleWeek: 1, cycleStartDate: today, cycleStart1RM: p.rms[lift] || null } },
    }));
    setNewCyclePrompt(null);
  };

  const advanceCycleWeek = () => {
    setProfile((p) => {
      const cycles = { ...p.cycles };
      CYCLE_LIFTS.forEach((lift) => {
        if (cycles[lift]) cycles[lift] = { ...cycles[lift], cycleWeek: (cycles[lift].cycleWeek || 1) + 1 };
      });
      return { ...p, cycles };
    });
  };

  const startFreshCycle = () => {
    const today = new Date().toLocaleDateString("he-IL");
    setProfile((p) => {
      const cycles = { ...p.cycles };
      CYCLE_LIFTS.forEach((lift) => {
        cycles[lift] = { ...cycles[lift], cycleWeek: 1, cycleStartDate: today, cycleStart1RM: p.rms[lift] || null };
      });
      return { ...p, cycles };
    });
  };

  const addFiles = async (files) => {
    setStatus(null);
    const arr = [];
    for (const f of files) {
      try {
        const b64 = await fileToResizedBase64(f);
        const b64Small = await fileToResizedBase64(f, 1000, 0.7);
        arr.push({ id: Math.random().toString(36).slice(2), base64: b64, base64Small: b64Small, day: null, name: f.name });
      } catch { setStatus({ type: "err", text: "קריאת אחת התמונות נכשלה — נסה שוב." }); }
    }
    setImages((prev) => [...prev, ...arr]);
  };

  const setImgDay = (id, day) => setImages((p) => p.map((im) => (im.id === id ? { ...im, day } : im)));
  const removeImg = (id) => setImages((p) => p.filter((im) => im.id !== id));

  const analyzeAndGenerate = async () => {
    setBusy("analyze");
    setStatus({ type: "ok", text: "מנתח את אימוני המכון…" });
    let analysisResult;
    try {
      const content = [];
      images.forEach((im) => {
        content.push({ type: "text", text: `Workout for ${im.day}:` });
        content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: im.base64 } });
      });
      content.push({
        type: "text",
        text: `These are this week's CrossFit group class images, each tagged with a day.
Analyze each day: which movement patterns are covered and at what intensity.
Return JSON only — no Markdown, no extra text — in this exact structure:
{"days":[{"day":"ראשון","summary":"short Hebrew summary","patterns":{"squat":0,"hinge":0,"push":0,"pull":0,"olympic":0,"run":0,"core":0},"heavyLifts":["heavy lifts if any"],"strength":[{"name":"Back Squat","scheme":"5x5 @ 80%"}],"metcon":{"format":"For Time","movements":"3 rounds: 10 thrusters 43kg, 20 pull-ups"}}],"weekSummary":"2-3 sentences in Hebrew: what the week covers and what is missing"}
Pattern intensity values: 0=absent, 1=light, 2=moderate, 3=heavy/high-volume.
strength: list 1-3 main strength/skill movements from the class (name + prescribed scheme). Use [] if there is no dedicated strength block.
metcon: object with format (e.g. "For Time","AMRAP 12","EMOM 20") and movements (brief one-line description). Use null if there is no conditioning piece.
Write day-level summaries and weekSummary in HEBREW.`,
      });
      analysisResult = await callClaude([{ role: "user", content }], 3500);
      setAnalysis(analysisResult);
      setWorkouts(null);
      setChatStates({});
    } catch (e) {
      setStatus({ type: "err", text: "הניתוח נכשל: " + e.message });
      setBusy(null);
      return;
    }
    setStatus({ type: "ok", text: "בונה את השבוע…" });
    await generate(analysisResult);
  };

  const generate = async (analysisOverride = null) => {
    const currentAnalysis = analysisOverride || analysis;
    setBusy("generate");
    if (!analysisOverride) setStatus({ type: "ok", text: "בונה את האימונים העצמאיים…" });
    try {
      const rmsText =
        LIFTS.filter((l) => profile.rms[l]).map((l) => `${l}: ${profile.rms[l]} kg`).join(", ")
        || "Not provided — use RPE instead of percentages";

      // Previous week: if editing, take the week after the one being edited in the array; else take weeks[0]
      const prevWk = editingWeekId
        ? weeks[weeks.findIndex((w) => w.id === editingWeekId) + 1] || null
        : weeks[0] || null;
      const prevWeekSummary = buildPrevWeekSummary(prevWk);

      // Explicit log deltas — list lifts where actual ≠ planned, to make memory visible in rationale
      const logDeltaLines = [];
      if (prevWk && Array.isArray(prevWk.workouts?.independentWorkouts)) {
        prevWk.workouts.independentWorkouts.forEach((iw) => {
          if (isMobilityWorkout(iw) || !iw.main) return;
          const sLog = prevWk.logs?.[iw.day]?.STRENGTH || {};
          const actualKgStr = sLog.main?.kg || sLog.actualResult || "";
          const feeling = sLog.main?.feeling || sLog.feeling || "";
          if (!actualKgStr && !feeling) return;
          const kgNums = actualKgStr.match(/\d+(?:\.\d+)?/g);
          const topKg = kgNums?.length ? parseFloat(kgNums[kgNums.length - 1]) : null;
          const line = `${iw.main.name}: planned ${iw.main.kg || "?"}, logged ${topKg ? topKg + " kg" : "—"}${feeling ? `, felt "${feeling}"` : ""}`;
          logDeltaLines.push(line);
        });
      }
      const logDeltaSection = logDeltaLines.length > 0
        ? `\n## Previous week logged data — QUOTE these numbers in weekRationale\n${logDeltaLines.join("\n")}\nIf logged > planned → athlete is stronger than programmed; increase next week load and say so. If "נכשלתי"/"קשה" → hold or reduce and say so. Always name the lift and the weight in weekRationale.`
        : "";

      // Compact cycle context — one line per CYCLE_LIFT
      const cycleContextLines = CYCLE_LIFTS.map((lift) => {
        const cyc = profile.cycles?.[lift];
        if (!cyc) return null;
        const cur1RM = parseFloat(profile.rms[lift]) || null;
        const start1RM = parseFloat(cyc.cycleStart1RM) || null;
        const week = cyc.cycleWeek || 1;
        const length = cyc.cycleLength || 4;
        const isDeload = week === length;
        return `${lift}: week ${week}/${length}${isDeload ? " (DELOAD)" : ""}` +
          (cur1RM ? `, 1RM ${cur1RM} kg` : ", 1RM unknown") +
          (start1RM && start1RM !== cur1RM ? `, cycle-start ${start1RM} kg` : "");
      }).filter(Boolean);
      const cycleContextText = cycleContextLines.join("\n");

      const prompt = `You are a personal strength and conditioning coach for a male CrossFitter named Yoav. Your sole objective: build raw strength and consistent weight progression, with the Clean as the number-one priority lift.

## RULE HIERARCHY — READ AND APPLY IN THIS ORDER

### TIER 1 — Athlete's week notes (absolute, overrides everything)
${weekNotes
  ? `Week notes for this specific week:
"${weekNotes}"

Tier 1 constraints extracted from the notes override every Tier 2 default below. Nothing in Tier 2 may contradict Tier 1.
Common constraint types and how to handle them:
- Total session count ("only 4 sessions", "רק 4 אימונים"): the total number of non-מנוחה days in the week array must be EXACTLY that number. No more, no less. Every day beyond the count becomes מנוחה, including Friday and Saturday if they push the total over.
- Blocked days ("no training Sunday-Monday", "אין ראשון-שני"): those days are מנוחה unconditionally.
- Removing normally-fixed sessions ("no run this week", "can't make Saturday"): Friday loses its run (stays קבוצה but source contains only olympic work), or Saturday becomes מנוחה.
- Shifted emphasis ("focus on aerobic", "easy week"): adjust session types and finisher selection for the whole week.
weekRationale MUST explicitly state what was dropped and why: e.g. "הורדתי את ריצת שישי ואימון עצמאי אחד כדי לעמוד ב-4 האימונים שביקשת".`
  : "No week notes — apply all Tier 2 defaults without restriction."}

### TIER 2 — Defaults (apply only where Tier 1 is silent)
These are defaults, NOT laws. Tier 1 wins any conflict.
- Friday: group session — volume run (3–6 km, easy-moderate pace, not intervals) + olympic lifting. Run distance goes in the "source" field as: "ריצת נפח — X ק"מ + הנפות".
- Saturday: group session — intense partner workout.
- Sunday–Thursday: 2 independent strength sessions, 1 rest day, 2 group days.
- Focus: Clean development and raw strength progression.

### Required Planning Procedure (do not skip any step)
Step 1 — Parse Tier 1: Identify total session count (if stated), blocked days, removed fixed sessions, emphasis changes.
Step 2 — Build the skeleton: Lay out all 7 days satisfying Tier 1 first. If a session count was stated, assign exactly that many non-מנוחה days; all remaining days are מנוחה. This skeleton is fixed before step 3.
Step 3 — Fill the skeleton: For each non-מנוחה day, decide type (קבוצה / עצמאי / already fixed by Tier 2) and construct the session.
Step 4 — Self-verify: Count non-מנוחה days in week. If notes stated a session count and this count doesn't match, fix before returning. Count days marked עצמאי; the independentWorkouts array must have exactly that many items.

### Day-type selection rule (for Tier 2 training days)
If the gym programs heavy strength work (squat, deadlift, olympic lifting) → Yoav attends group. If the gym day is predominantly metcon or cardio → convert to independent strength session.

## The Clean — Non-Negotiable Priority
Build the Clean and its pillars first: front squat, hip extension strength, explosive pull from the floor, receiving position stability.
CNS warning: never schedule heavy independent olympic-lift volume on any day immediately adjacent (day before or after) to a day the gym programs heavy olympic work, including Friday. Back-to-back high-intensity olympic CNS load is counterproductive.

## Independent Session Blueprint
Every session must follow this structure:
1. Focused warmup — 3–5 movement prep items.
2. Main lift — barbell, percentage-based, strength rep range: 3–5 reps at 80–90% 1RM. Include tempo (e.g. 3-1-1-0), inter-set rest, and one coaching cue.
3. Secondary lift — 4–6 reps, moderate-to-heavy. Tempo, rest, coaching cue.
4. 1–2 accessory movements.
5. Metcon finisher — 5–10 min, loaded movements only (barbell cycling, dumbbells, kettlebells). Absolutely no pure running or calorie-machine-only finishers. Specify format: For Time / EMOM / AMRAP.
6. Arm accessory superset — 2–3 exercises only (e.g., DB Curls, Tricep Pushdowns, Hammer Curls), 2–3 sets × 8–10 reps each, moderate load (~35–40% of press 1RM). Total ~8 min. Schedule it LAST, after the finisher. Keep it light — its purpose is direct arm stimulus without competing with recovery. Do NOT put it before the main lifts and do NOT overload it.

## Programming Principles
1. Complement, don't duplicate — avoid stacking the same movement pattern the group class already trains heavily that week.
2. Protect Friday–Saturday: Yoav must not be severely fatigued entering the two most demanding group days.
3. Calculate actual kg from percentages; round to nearest 2.5 kg.

## Cycle Periodization (drives main-lift loading in every independent session)
The athlete's current cycle position per lift is listed in the profile below. Apply these phase rules to the main lift:
- Early cycle (week 1, or weeks 1–2 of a longer cycle): higher volume, moderate intensity — e.g. 5×5 @ 72–78% 1RM.
- Middle weeks: intensity rises, volume drops — e.g. 5×3 @ 80–85%.
- Second-to-last week (peak): highest intensity, lowest volume — e.g. 4×2 @ 87–92%.
- DELOAD (cycle week equals cycle length): drastically reduce BOTH volume and intensity vs. all prior weeks — e.g. 3×5 @ 65–70%. Session title MUST contain "Deload". Rationale MUST open with "שבוע דילוד — " and explain the supercompensation purpose.
Rules: (1) Clean is the priority lift — its phase takes precedence. (2) Tier 1 week notes override cycle programming; if they conflict, follow notes and explain in rationale. (3) Sequence memory applies — if last week ended with extreme fatigue, reduce intensity even if the cycle calls for loading. (4) Per-workout rationale MUST include 1–2 sentences of explicit cycle reasoning, e.g. "שבוע 3 בסייקל, לכן עולים לעצימות גבוהה עם נפח נמוך". (5) If any lift is in its DELOAD week, weekRationale MUST mention the cycle is closing and recommend testing a new 1RM next week.

## Sequence Continuity (apply when previous week data is provided below)
The body does not reset on Sunday — the new week is a direct continuation of the last:
1. Saturday's partner workout is always very intense. If it was heavy, Sunday must be lighter: prefer group/skill or rest over heavy independent lifting.
2. Avoid repeating the same dominant movement pattern that closed the previous week at the start of the new one (e.g. previous Saturday = heavy pulling → don't open Sunday with deadlifts).
3. Review the previous week's independent sessions: vary the main lift selection or scheme intelligently. Do NOT program the same main lift with an identical scheme two weeks running unless there is an explicit deliberate progression (in which case increase load or change rep range).
4. If the athlete logged results showing a lift was missed, felt very hard, or caused pain — reduce intensity or volume on that movement this week.
5. weekRationale MUST explicitly reference the previous week whenever it influenced a decision — e.g. "פתחתי ראשון קליל כי שבת היה אימון זוגות אינטנסיבי" or "שיניתי את הליפט הראשי כי שבוע שעבר עשינו Back Squat כבד". The athlete must see the memory working.

## Performance Log Interpretation (previous week section logs are included in athlete data below)
- STRENGTH felt "קשה": do NOT increase load. Hold kg or reduce 2.5–5 kg. Do not advance to a harder cycle phase.
- STRENGTH felt "נכשלתי": reduce load by 5–10 kg AND reduce volume by one set. Hold current cycle phase.
- STRENGTH felt "קל": progress more aggressively than the standard cycle phase — add 2.5–5 kg beyond normal increment.
- STRENGTH felt "בינוני": follow the standard cycle plan.
- When logs influenced a decision, state it explicitly in weekRationale and per-workout rationale — e.g. "שמרתי על אותו משקל בקלין כי שבוע שעבר סימנת שהיה קשה".

## Output Language Rules
- Exercise names, set/rep schemes, tempo, coaching cues, warmup items, finisher details, session titles → ENGLISH.
- Fields "rationale" (per day in week array), "rationale" (per workout), "source" (descriptive text), "weekSummary" → HEBREW.
- "day" field values → Hebrew day names (ראשון, שני, שלישי, רביעי, חמישי, שישי, שבת).
- "type" field values → Hebrew (קבוצה / עצמאי / מנוחה).

## Conciseness Requirement
Keep all rationale/text fields SHORT — 2–3 sentences maximum each. The complete JSON must fit in a single response. Every required field must be present; omitting fields is worse than being brief. Do not pad or repeat yourself.

Return only valid JSON — no markdown fences, no preamble, no trailing text:
{
  "week": [
    {"day":"ראשון","type":"קבוצה","source":"short Hebrew description","rationale":"Hebrew reason"},
    {"day":"שישי","type":"קבוצה","source":"ריצת נפח — X ק\\"מ + הנפות","rationale":"distance rationale in Hebrew"}
  ],
  "independentWorkouts": [
    {
      "day":"...",
      "title":"Short English session title",
      "cyclePhase":"שבוע 2/4 — עצימות עולה",
      "rationale":"Full Hebrew paragraph (3–5 sentences): (1) what the gym programmed this week and how it shaped this session choice — reference specific days and movements from the analysis, (2) why these specific exercises, loading schemes, and weights were selected for Yoav, (3) how this session concretely advances Clean development and long-term strength progression",
      "warmup":["Hip 90/90 stretch x60s","Banded pull-aparts 3×15"],
      "main":{"name":"Back Squat","scheme":"5×3 @ 85%","kg":"120 kg","tempo":"3-1-1-0","rest":"3 min","cue":"Drive knees out hard, own the hole"},
      "secondary":{"name":"Romanian Deadlift","scheme":"4×6 @ 65%","kg":"90 kg","tempo":"3-1-1","rest":"2 min","cue":"Load hamstrings, shins stay vertical"},
      "accessories":[{"name":"GHD Sit-ups","scheme":"3×15"}],
      "finisher":{"name":"Barbell Cycling Finisher","format":"For Time","detail":"5 Rounds: 3 Power Cleans (70 kg) + 6 Front Rack Lunges (60 kg) + 9 Toes-to-Bar","targetTime":"8–10 min"},
      "arms":[{"name":"DB Curls","scheme":"3×10 @ 15 kg"},{"name":"Tricep Pushdowns","scheme":"3×12"}]
    }
  ],
  "weekSummary":"1–2 sentence Hebrew overview of the week structure",
  "weekRationale":"Full Hebrew paragraph (4–6 sentences) explaining the week split: which days are group/independent/rest and precisely why each decision was made — weave together (1) what the gym programmed each day this week and how that influenced each call, and (2) how the overall structure serves Clean development and long-term strength progression"
}

${logDeltaSection}

---

Athlete profile:
1RM: ${rmsText}
Cycle state (use this to drive periodization):
${cycleContextText || "No cycle data — use RPE-based loading"}
Equipment: ${profile.equipment || "Full CrossFit gym"}
Weaknesses to address: ${profile.weaknesses || "Not specified"}
${prevWeekSummary ? `\n${prevWeekSummary}` : "\nNo previous week on record — this is the first session or no history available."}

This week's group class analysis:
${JSON.stringify(currentAnalysis)}`;

      const result = await callClaude([{ role: "user", content: prompt }], 8000);

      // ── Validation: independentWorkouts count must match days marked עצמאי in week ──
      const expectedCount = (result.week || []).filter((d) => d.type === "עצמאי").length;
      const actualCount = result.independentWorkouts?.length ?? 0;
      if (actualCount !== expectedCount) {
        throw new Error(
          `המנוע תכנן ${expectedCount} ימים עצמאיים אך החזיר ${actualCount} אימונים. לחץ "נסה שוב" כדי לייצר מחדש.`,
          { cause: "retry" }
        );
      }

      // ── Validation: if notes specify a total session count, verify non-rest days match ──
      const notesSessionMatch = weekNotes.match(/(\d+)\s*(אימונים|sessions?)/i);
      if (notesSessionMatch) {
        const targetSessions = parseInt(notesSessionMatch[1], 10);
        const actualSessions = (result.week || []).filter((d) => d.type !== "מנוחה").length;
        if (actualSessions !== targetSessions) {
          throw new Error(
            `ביקשת ${targetSessions} אימונים אך התוצאה מכילה ${actualSessions}. לחץ "נסה שוב".`,
            { cause: "retry" }
          );
        }
      }

      setWorkouts(result);
      setChatStates({});
      setWeekWhyOpen(false);
      setWeekChat({ open: false, messages: [], busy: false });

      if (editingWeekId) {
        // Update existing week — preserve results and logs
        setWeeks((prev) =>
          prev.map((wk) =>
            wk.id === editingWeekId
              ? { ...wk, workouts: result, chats: {}, date: new Date().toLocaleDateString("he-IL"), weekNotes }
              : wk
          )
        );
        setActiveWeekId(editingWeekId);
        setEditingWeekId(null);
        setStatus({ type: "ok", text: "השבוע עודכן בהיסטוריה ✓" });
      } else {
        const newId = Date.now();
        setWeeks((prev) => [
          { id: newId, date: new Date().toLocaleDateString("he-IL"), analysis, workouts: result, results: {}, chats: {}, weekNotes, logs: {} },
          ...prev,
        ]);
        setActiveWeekId(newId);
        setStatus({ type: "ok", text: "האימונים נבנו ונשמרו בהיסטוריה ✓" });
      }
    } catch (e) {
      const isRetry = e.cause === "retry" || e.message.includes("נסה שוב");
      setStatus({ type: "err", text: e.message, retry: isRetry });
    }
    setBusy(null);
  };

  /* ---------- chat ---------- */
  const getChatState = (day) => chatStates[day] || { open: false, messages: [], busy: false };

  const toggleChat = (day) => {
    setChatStates((prev) => {
      const cs = prev[day] || { open: false, messages: [], busy: false };
      return { ...prev, [day]: { ...cs, open: !cs.open } };
    });
  };

  const sendChat = async (day, userText) => {
    const workout = workouts?.independentWorkouts?.find((w) => w.day === day);
    if (!workout) return;

    const cs = getChatState(day);
    const newMessages = [...cs.messages, { role: "user", text: userText }];
    setChatStates((prev) => ({ ...prev, [day]: { ...cs, messages: newMessages, busy: true, open: true } }));

    const systemContext = `You are a personal strength coach assistant for Yoav, an experienced CrossFitter.
You have full context on his programming and this specific session.

Workout under discussion:
${JSON.stringify(workout, null, 2)}

Instructions:
1. Answer all questions in HEBREW — concisely and practically.
2. If Yoav requests a modification (swap a lift, adjust intensity/volume, change the finisher format, etc.), return the complete updated workout object.
3. Respond with valid JSON only — no markdown, no preamble:
   - Regular answer: {"action":"answer","message":"Hebrew reply"}
   - Workout update: {"action":"update","message":"brief Hebrew summary of changes","workout":{...complete updated workout preserving all original fields...}}
4. When updating, preserve the exact JSON structure and all unmodified fields. Only change what was explicitly requested.`;

    // Build multi-turn API messages
    const apiMessages = [];
    if (cs.messages.length === 0) {
      apiMessages.push({ role: "user", content: `${systemContext}\n\n---\n\nYoav: ${userText}` });
    } else {
      cs.messages.forEach((m, i) => {
        if (m.role === "user") {
          apiMessages.push({
            role: "user",
            content: i === 0 ? `${systemContext}\n\n---\n\nYoav: ${m.text}` : m.text,
          });
        } else {
          apiMessages.push({ role: "assistant", content: m.rawJson || m.text });
        }
      });
      apiMessages.push({ role: "user", content: userText });
    }

    try {
      const { parsed: result, raw } = await callClaudeWithRaw(apiMessages, 2500);
      const assistantMsg = { role: "assistant", text: result.message || "", rawJson: raw, action: result.action };
      const updatedMessages = [...newMessages, assistantMsg];

      if (result.action === "update" && result.workout) {
        const updatedWorkout = { ...result.workout, day };
        setWorkouts((prev) => ({
          ...prev,
          independentWorkouts: prev.independentWorkouts.map((w) => w.day === day ? updatedWorkout : w),
        }));
        setWeeks((prev) => prev.map((wk, idx) =>
          idx === 0 ? {
            ...wk,
            workouts: { ...wk.workouts, independentWorkouts: wk.workouts.independentWorkouts.map((w) => w.day === day ? updatedWorkout : w) },
            chats: { ...wk.chats, [day]: updatedMessages },
          } : wk
        ));
      } else {
        setWeeks((prev) => prev.map((wk, idx) =>
          idx === 0 ? { ...wk, chats: { ...wk.chats, [day]: updatedMessages } } : wk
        ));
      }

      setChatStates((prev) => ({ ...prev, [day]: { messages: updatedMessages, busy: false, open: true } }));
    } catch (e) {
      const errMsg = { role: "assistant", text: "שגיאה: " + e.message, action: "error" };
      setChatStates((prev) => ({
        ...prev,
        [day]: { messages: [...newMessages, errMsg], busy: false, open: true },
      }));
    }
  };

  /* ---------- week-level chat ---------- */
  const sendWeekChat = async (userText) => {
    const newMessages = [...weekChat.messages, { role: "user", text: userText }];
    setWeekChat((prev) => ({ ...prev, messages: newMessages, busy: true, open: true }));

    const systemContext = `You are a personal strength coach assistant for Yoav, an experienced CrossFitter.
You have full context on this week's programming.

Group class analysis:
${JSON.stringify(analysis)}

Week split (all 7 days):
${JSON.stringify(workouts?.week)}

Independent workouts:
${JSON.stringify(workouts?.independentWorkouts)}

Instructions:
1. Answer all questions in HEBREW — concisely and practically.
2. If Yoav requests a structural change (move a session, adjust the split, modify or add a workout), return updated data.
3. Respond with valid JSON only — no markdown, no preamble:
   - Regular answer: {"action":"answer","message":"Hebrew reply"}
   - Update week split only: {"action":"update","message":"Hebrew summary","week":[...full 7-day array...]}
   - Update workouts only: {"action":"update","message":"Hebrew summary","independentWorkouts":[...all workouts including new...]}
   - Update both: {"action":"update","message":"Hebrew summary","week":[...],"independentWorkouts":[...]}
4. When ADDING a new workout: return ALL existing independentWorkouts PLUS the new one (never drop any). If the target day is already occupied by another workout, pick the nearest available rest day instead and state explicitly in Hebrew which day you chose. Update week[] to mark the new day as "עצמאי". Never overwrite an existing workout.
5. When modifying existing workouts, preserve all fields of unchanged workouts.
6. Two workout shapes — use the correct one:
   STRENGTH: {"type":"strength","day":"שלישי","title":"Hebrew title","rationale":"Hebrew reason","warmup":["..."],"main":{"name":"...","scheme":"...","kg":"..."},"secondary":{"name":"...","scheme":"..."},"accessories":[{"name":"...","scheme":"..."}],"finisher":{"format":"For Time","name":"...","detail":"...","targetTime":"..."},"arms":[]}
   MOBILITY/RECOVERY: {"type":"mobility","day":"שני","title":"Hebrew title","rationale":"Hebrew reason","duration":"30 min","description":"brief description","workout":"full detailed workout text in Hebrew"}`;

    const apiMessages = [];
    if (weekChat.messages.length === 0) {
      apiMessages.push({ role: "user", content: `${systemContext}\n\n---\n\nYoav: ${userText}` });
    } else {
      weekChat.messages.forEach((m, i) => {
        if (m.role === "user") {
          apiMessages.push({ role: "user", content: i === 0 ? `${systemContext}\n\n---\n\nYoav: ${m.text}` : m.text });
        } else {
          apiMessages.push({ role: "assistant", content: m.rawJson || m.text });
        }
      });
      apiMessages.push({ role: "user", content: userText });
    }

    try {
      const { parsed: result, raw } = await callClaudeWithRaw(apiMessages, 3000);
      const assistantMsg = { role: "assistant", text: result.message || "", rawJson: raw, action: result.action };
      const updatedMessages = [...newMessages, assistantMsg];

      if (result.action === "update") {
        const updated = {
          ...workouts,
          ...(result.week && { week: result.week }),
          ...(result.independentWorkouts && { independentWorkouts: result.independentWorkouts }),
        };
        setWorkouts(updated);
        setWeeks((prev) => prev.map((wk, idx) => idx === 0 ? { ...wk, workouts: updated } : wk));
      }
      setWeekChat({ open: true, messages: updatedMessages, busy: false });
    } catch (e) {
      const errMsg = { role: "assistant", text: "שגיאה: " + e.message, action: "error" };
      setWeekChat({ open: true, messages: [...newMessages, errMsg], busy: false });
    }
  };

  /* ---------- history editing ---------- */
  const editWeek = (weekId) => {
    const wk = weeks.find((w) => w.id === weekId);
    if (!wk) return;
    setAnalysis(wk.analysis || null);
    setWorkouts(null);
    setImages([]);
    setChatStates({});
    setEditingWeekId(weekId);
    setActiveWeekId(weekId);
    setWeekNotes(wk.weekNotes || "");
    setStatus({ type: "ok", text: `שבוע מ-${wk.date} נטען לעריכה — לחץ "בנה מחדש" בשלב 2 כדי לייצר אימונים חדשים.` });
    setTab("week");
  };

  /* ---------- other handlers ---------- */
  const saveResult = (weekId, dayKey, text) =>
    setWeeks((prev) => prev.map((w) => (w.id === weekId ? { ...w, results: { ...w.results, [dayKey]: text } } : w)));

  const resetWeek = () => {
    setImages([]); setAnalysis(null); setWorkouts(null);
    setStatus(null); setChatStates({}); setEditingWeekId(null); setActiveWeekId(null); setWeekWhyOpen(false);
    setWeekChat({ open: false, messages: [], busy: false }); setWeekNotes("");
  };

  // Clears the working area to start building the NEXT week's plan — the current week is
  // already saved in "weeks" and stays fully available (and loggable) under "היסטוריה".
  const planNextWeek = () => {
    const prevDate = weeks.find((w) => w.id === activeWeekId)?.date;
    resetWeek();
    setStatus({
      type: "ok",
      text: prevDate
        ? `השבוע מ-${prevDate} נשמר בהיסטוריה ואפשר לתעד בו תוצאות בכל שלב — בוא נתכנן את השבוע הבא.`
        : "בוא נתכנן שבוע חדש.",
    });
  };

  const [historyResetConfirm, setHistoryResetConfirm] = useState(false);
  const [coachSummary, setCoachSummary] = useState(null);
  const [coachBusy, setCoachBusy] = useState(false);

  const generateCoachSummary = async (liftHistory) => {
    setCoachBusy(true);
    setCoachSummary(null);
    try {
      const cycle = profile.cycles || {};
      const cycleLines = CYCLE_LIFTS.map((l) => {
        const c = cycle[l];
        return c ? `${l}: שבוע ${c.week}/${c.totalWeeks}, TM ${c.trainingMax} ק"ג` : null;
      }).filter(Boolean).join("; ");

      const liftLines = LIFTS.filter((l) => liftHistory[l]?.length).map((l) => {
        const sessions = liftHistory[l];
        const logged = sessions.filter((s) => s.loggedKg);
        if (!logged.length) return null;
        const trend = logged.length >= 2 ? logged[logged.length - 1].loggedKg - logged[0].loggedKg : 0;
        const trendStr = trend >= 5 ? "עלייה" : trend <= -5 ? "ירידה" : "יציב";
        const lastThree = logged.slice(-3)
          .map((s) => `${s.date}${s.variation !== l ? ` (${s.variation})` : ""}: ${s.loggedKg}kg${s.feeling ? ` [${s.feeling}]` : ""}`)
          .join(", ");
        const rm = parseFloat(profile.rms[l]);
        return `${l} (1RM: ${rm || "?"}): ${logged.length} סשנים, מגמה ${trendStr} | אחרון: ${lastThree}`;
      }).filter(Boolean).join("\n");

      const prLines = (profile.prHistory || []).slice(0, 5)
        .map((pr) => `${pr.date} ${pr.lift}: ${pr.oldRM} → ${pr.newRM} ק"ג`).join("; ");

      const prompt = `אתה מאמן כוח מנוסה ומקצועי. בהתבסס על הנתונים הבאים, כתוב פסקה אחת עד שתיים בעברית, בקול של מאמן שמדבר לספורטאי שלו — פרש מגמות, שים לב לתחושות, התייחס למיקום במחזור האימונים הנוכחי, ותן כיוון מעשי וברור לשבוע הבא. היה ישיר, תומך ומקצועי.

מחזור נוכחי:
${cycleLines || "לא מוגדר"}

ביצועים אחרונים:
${liftLines || "אין נתונים מתועדים"}

${prLines ? `שיאים אחרונים: ${prLines}` : ""}

כתוב פסקה אחת עד שתיים. אל תשתמש בכותרות או רשימות — רק פסקה רציפה.`;

      const { raw } = await callClaudeWithRaw([{ role: "user", content: prompt }], 800);
      setCoachSummary(raw);
    } catch (e) {
      setCoachSummary("שגיאה בטעינת סיכום המאמן — נסה שוב.");
    }
    setCoachBusy(false);
  };

  const resetHistory = () => {
    setWeeks([]);
    // Also clear working state so nothing stale remains
    setImages([]); setAnalysis(null); setWorkouts(null);
    setStatus(null); setChatStates({}); setEditingWeekId(null); setActiveWeekId(null); setWeekWhyOpen(false);
    setWeekChat({ open: false, messages: [], busy: false }); setWeekNotes("");
    setHistoryResetConfirm(false);
    setStatus({ type: "ok", text: "ההיסטוריה נמחקה — המערכת מוכנה להתחלה חדשה." });
  };

  /* ---------- performance log ---------- */
  const saveLog = (weekId, day, section, field, value) => {
    if (!weekId) return;
    setWeeks((prev) => prev.map((wk) => {
      if (wk.id !== weekId) return wk;
      const logs = { ...(wk.logs || {}) };
      const dayLogs = { ...(logs[day] || {}) };
      dayLogs[section] = { ...(dayLogs[section] || { actualResult: "", feeling: "", note: "" }), [field]: value };
      logs[day] = dayLogs;
      return { ...wk, logs };
    }));
  };
  const currentWeekLogs = weeks.find((w) => w.id === activeWeekId)?.logs || {};

  const patternHe = { squat: "סקוואט", hinge: "הינג'", push: "דחיקה", pull: "משיכה", olympic: "אולימפי", run: "ריצה", core: "ליבה" };

  const weekBarData = workouts?.week
    ? workouts.week
    : WEEK.map((d) => ({ day: d, type: null, source: "" }));

  return (
    <ErrorBoundary>
    <div dir="rtl" style={{ background: C.bg, minHeight: "100vh", fontFamily: "'Heebo','Segoe UI',system-ui,sans-serif", color: C.ink }}>
      <header style={{ borderBottom: `2px solid ${C.ink}`, padding: "18px 20px 14px", background: C.card }}>
        <div style={{ maxWidth: 860, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.red, letterSpacing: 2 }}>STRENGTH FIRST</div>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 900 }}>מתכנן השבוע של יואב</h1>
          </div>
          <nav style={{ display: "flex", gap: 6 }}>
            {[["week", "השבוע"], ["profile", "פרופיל"], ["history", "היסטוריה"], ["progress", "התקדמות"], ["analysis", "ניתוח"]].map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} style={{
                fontFamily: "inherit", fontSize: 14, fontWeight: 700, padding: "7px 16px",
                borderRadius: 20, cursor: "pointer",
                border: `2px solid ${tab === k ? C.ink : C.line}`,
                background: tab === k ? C.ink : "transparent",
                color: tab === k ? C.bg : C.ink,
              }}>
                {l}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main style={{ maxWidth: 860, margin: "0 auto", padding: "20px 20px 60px" }}>

        {/* status banner */}
        {status && (
          <div style={{
            border: `2px solid ${status.type === "err" ? C.red : C.green}`,
            background: status.type === "err" ? C.redSoft : C.greenSoft,
            color: status.type === "err" ? C.red : C.green,
            borderRadius: 8, padding: "10px 14px", marginBottom: 14,
            fontWeight: 700, fontSize: 14,
            display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap",
          }}>
            <span>{status.text}</span>
            {status.retry && (
              <button
                onClick={() => generate()}
                disabled={!!busy}
                style={{
                  fontFamily: "inherit", fontWeight: 700, fontSize: 13,
                  padding: "5px 14px", borderRadius: 7,
                  border: `2px solid ${C.red}`, background: C.red, color: "#fff",
                  cursor: "pointer", whiteSpace: "nowrap",
                }}
              >
                נסה שוב
              </button>
            )}
          </div>
        )}

        {/* PR celebration banner */}
        {prPrompt && (
          <div style={{
            border: `2px solid ${C.green}`, background: C.greenSoft, borderRadius: 8,
            padding: "12px 16px", marginBottom: 14,
            display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10,
          }}>
            <div style={{ flex: 1, fontWeight: 700, fontSize: 14, color: C.green }}>
              🎉 שיא חדש אפשרי ב-{prPrompt.lift}!{" "}
              רשמת {prPrompt.actualKg} ק"ג → מוערך 1RM: <strong>{prPrompt.estimatedRM} ק"ג</strong>
              {prPrompt.oldRM > 0 && ` (הקודם: ${prPrompt.oldRM} ק"ג)`}.{" "}
              לעדכן את הפרופיל?
            </div>
            <button onClick={confirmPR} style={{ fontFamily: "inherit", fontWeight: 800, fontSize: 13, padding: "6px 18px", borderRadius: 7, border: `2px solid ${C.green}`, background: C.green, color: "#fff", cursor: "pointer" }}>
              כן — עדכן 1RM
            </button>
            <button onClick={() => setPrPrompt(null)} style={{ fontFamily: "inherit", fontWeight: 700, fontSize: 13, padding: "6px 14px", borderRadius: 7, border: `1.5px solid ${C.line}`, background: C.bg, color: C.sub, cursor: "pointer" }}>
              לא עכשיו
            </button>
          </div>
        )}

        {/* editing banner */}
        {editingWeekId && tab === "week" && (
          <div style={{
            border: `2px solid ${C.blue}`, background: C.blueSoft, color: C.blue,
            borderRadius: 8, padding: "10px 14px", marginBottom: 14,
            fontWeight: 700, fontSize: 14,
          }}>
            מצב עריכה — האימון הנבנה יחליף את השבוע השמור. תוצאות שנרשמו נשמרות.
          </div>
        )}

        {/* ══ WEEK TAB ══ */}
        {tab === "week" && (
          <>
            {/* plan-ahead banner — build next week's plan without waiting for this one to finish */}
            {workouts && !editingWeekId && (
              <div style={{
                display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10,
                border: `1.5px dashed ${C.blue}`, borderRadius: 8, padding: "10px 14px", marginBottom: 14,
              }}>
                <span style={{ fontSize: 13, color: C.blue, fontWeight: 600 }}>
                  יש לך שבוע פעיל{(() => {
                    const d = weeks.find((w) => w.id === activeWeekId)?.date;
                    return d ? ` · ${d}` : "";
                  })()} — הוא ימשיך להישמר ולהיות זמין לתיעוד בלשונית "היסטוריה".
                </span>
                <Btn small onClick={planNextWeek}>📅 תכנן שבוע הבא</Btn>
              </div>
            )}

            {/* previous-week memory indicator */}
            {(() => {
              const ref = editingWeekId
                ? weeks[weeks.findIndex((w) => w.id === editingWeekId) + 1]
                : weeks[0];
              return ref ? (
                <div style={{ fontSize: 12, color: C.blue, fontWeight: 600, textAlign: "center", marginBottom: 8, opacity: 0.85 }}>
                  מותאם לפי סוף השבוע הקודם · {ref.date}
                </div>
              ) : null;
            })()}

            {/* week bar */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 5, marginBottom: 22 }}>
              {weekBarData.map((d) => {
                const s = dayTypeStyle(d.type);
                const isFriday = d.day === "שישי";
                return (
                  <div key={d.day} title={d.rationale || ""} style={{
                    textAlign: "center", padding: "8px 4px", borderRadius: 8,
                    border: s.border, background: s.bg,
                  }}>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>{d.day}</div>
                    <div style={{ fontSize: 10.5, color: s.textColor, fontWeight: s.bold ? 700 : 400 }}>
                      {d.type || "—"}
                    </div>
                    {d.source && (
                      <div style={{
                        fontSize: isFriday ? 11 : 9.5,
                        color: isFriday ? C.blue : C.sub,
                        fontWeight: isFriday ? 700 : 400,
                        marginTop: 3, lineHeight: 1.3, padding: "0 2px",
                      }}>
                        {d.source}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* end-of-cycle banner */}
            {(() => {
              const deloadLifts = CYCLE_LIFTS.filter((l) => {
                const cyc = profile.cycles?.[l];
                return cyc && (cyc.cycleWeek || 1) === (cyc.cycleLength || 4);
              });
              if (deloadLifts.length === 0) return null;
              return (
                <div style={{
                  border: `2px solid ${C.red}`, background: C.redSoft, borderRadius: 8,
                  padding: "12px 16px", marginBottom: 14,
                  display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10,
                }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 15, color: C.red, marginBottom: 3 }}>
                      סוף סייקל — שבוע הבא מומלץ לבדוק שיאים חדשים
                    </div>
                    <div style={{ fontSize: 13, color: C.red, opacity: 0.85 }}>
                      {deloadLifts.join(", ")} — שבוע דילוד. לאחר הדילוד: בדוק 1RM חדש ועדכן בפרופיל.
                    </div>
                  </div>
                  <button
                    onClick={() => setTab("profile")}
                    style={{
                      fontFamily: "inherit", fontWeight: 700, fontSize: 13,
                      padding: "7px 16px", borderRadius: 7,
                      border: `2px solid ${C.red}`, background: C.red, color: "#fff",
                      cursor: "pointer", whiteSpace: "nowrap",
                    }}
                  >
                    עדכן 1RM בפרופיל ←
                  </button>
                </div>
              );
            })()}

            {/* step 1 */}
            <Card accent={C.blue}>
              <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>
                <Plate color={C.blue} />שלב 1 — תמונות האימונים הקבוצתיים
              </h2>
              <p style={{ color: C.sub, fontSize: 13.5, margin: "0 0 12px" }}>
                העלה את הצילומים שהמכון שלח, ושייך כל תמונה ליום שלה.
                {editingWeekId && " (תמונות קודמות אינן שמורות — הניתוח הקיים נשאר זמין.)"}
              </p>
              <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: "none" }}
                onChange={(e) => { addFiles([...e.target.files]); e.target.value = ""; }} />
              <Btn onClick={() => fileRef.current.click()}>+ הוסף תמונות</Btn>

              {images.length > 0 && (
                <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
                  {images.map((im) => (
                    <div key={im.id} style={{ display: "flex", alignItems: "center", gap: 12, border: `1.5px solid ${im.day ? C.line : C.red}`, borderRadius: 8, padding: 8, flexWrap: "wrap" }}>
                      <img
                        src={`data:image/jpeg;base64,${im.base64}`} alt=""
                        onClick={() => setLightbox(`data:image/jpeg;base64,${im.base64}`)}
                        style={{ width: 54, height: 54, objectFit: "cover", borderRadius: 6, border: `1px solid ${C.line}`, cursor: "zoom-in" }}
                      />
                      <div style={{ display: "flex", gap: 5, flexWrap: "wrap", flex: 1 }}>
                        {WEEK.map((d) => (
                          <button key={d} onClick={() => setImgDay(im.id, d)} style={{
                            fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, padding: "4px 12px",
                            borderRadius: 14, cursor: "pointer",
                            border: `1.5px solid ${im.day === d ? C.blue : C.line}`,
                            background: im.day === d ? C.blue : "transparent",
                            color: im.day === d ? "#fff" : C.ink,
                          }}>
                            {d}
                          </button>
                        ))}
                      </div>
                      {!im.day && <span style={{ fontSize: 11.5, color: C.red, fontWeight: 700 }}>בחר יום ←</span>}
                      <button onClick={() => removeImg(im.id)} style={{ border: "none", background: "none", color: C.sub, cursor: "pointer", fontSize: 18, fontFamily: "inherit" }}>✕</button>
                    </div>
                  ))}
                </div>
              )}

              {/* week notes */}
              <div style={{ marginTop: 16 }}>
                <label style={{ fontSize: 13, fontWeight: 700, display: "block", marginBottom: 5 }}>
                  הערות לשבוע — אילוצים, דגשים, מה קורה השבוע
                </label>
                <textarea
                  value={weekNotes}
                  onChange={(e) => setWeekNotes(e.target.value)}
                  placeholder="למשל: אין אימון ראשון-שני / אין ריצה השבוע / דגש אירובי / שבוע עמוס — אימון אחד בלבד"
                  rows={2}
                  style={{ display: "block", width: "100%", boxSizing: "border-box", padding: "8px 10px", fontSize: 13.5, borderRadius: 7, border: `1.5px solid ${C.line}`, background: C.bg, fontFamily: "inherit", resize: "vertical", color: C.ink }}
                />
                {weekNotes.trim() && (
                  <div style={{ marginTop: 5, fontSize: 12, color: C.blue, fontWeight: 700 }}>
                    הערות פעילות — המנוע יתכנן בהתאם
                  </div>
                )}
              </div>

              <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <Btn primary disabled={analyzeDisabled} onClick={analyzeAndGenerate}>
                  {busy === "analyze" ? "מנתח את המכון…" : busy === "generate" ? "בונה את השבוע…" : "נתח ובנה שבוע"}
                </Btn>
                {images.length === 0 && !editingWeekId && <span style={{ fontSize: 12.5, color: C.sub }}>הוסף לפחות תמונה אחת כדי להמשיך</span>}
                {missingDays && <span style={{ fontSize: 12.5, color: C.red, fontWeight: 700 }}>שייך יום לכל תמונה כדי לפתוח את הכפתור</span>}
              </div>
            </Card>

            {/* step 2 */}
            {analysis && (
              <Card accent={C.blue}>
                <h2 style={{ margin: "0 0 8px", fontSize: 17 }}>
                  <Plate color={C.blue} />שלב 2 — מה הקבוצה מכסה
                </h2>
                <p style={{ fontSize: 14, lineHeight: 1.6, margin: "0 0 12px" }}>{analysis.weekSummary}</p>
                <div style={{ display: "grid", gap: 8 }}>
                  {(analysis.days || []).map((d) => (
                    <div key={d.day} style={{ border: `1.5px solid ${C.line}`, borderRadius: 8, padding: "10px 14px" }}>
                      <b>{d.day}</b> — <span style={{ fontSize: 13.5 }}>{d.summary}</span>
                      <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 7 }}>
                        {Object.entries(d.patterns || {}).filter(([, v]) => v > 0).map(([k, v]) => (
                          <span key={k} style={{
                            fontSize: 11.5, fontWeight: 700, padding: "2px 9px", borderRadius: 10,
                            background: v >= 3 ? C.red : v === 2 ? C.blue : C.line,
                            color: v >= 2 ? "#fff" : C.ink,
                          }}>
                            {patternHe[k]} {"●".repeat(v)}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 14 }}>
                  <Btn primary disabled={!!busy} onClick={() => generate()}>
                    {busy === "generate" ? "בונה אימונים…" : editingWeekId ? "בנה מחדש ועדכן שבוע" : "בנה מחדש"}
                  </Btn>
                </div>
              </Card>
            )}

            {/* step 3 */}
            {workouts && (
              <>
                <h2 style={{ fontSize: 17, margin: "22px 0 6px" }}>
                  <Plate color={C.red} />שלב 3 — האימונים העצמאיים שלך
                </h2>
                <div style={{ marginBottom: 16 }}>
                  {workouts.weekSummary && (
                    <p style={{ fontSize: 14, color: C.sub, lineHeight: 1.6, margin: "0 0 10px" }}>{workouts.weekSummary}</p>
                  )}
                  {workouts.weekRationale && (
                    <>
                      <button
                        onClick={() => setWeekWhyOpen((v) => !v)}
                        style={{
                          fontFamily: "inherit", fontWeight: 700, fontSize: 12,
                          padding: "4px 14px", borderRadius: 6,
                          border: `1.5px solid ${C.blue}`, background: "transparent", color: C.blue,
                          cursor: "pointer", letterSpacing: 0.3,
                        }}
                      >
                        למה חילקתי ככה?  {weekWhyOpen ? "▲" : "▼"}
                      </button>
                      {weekWhyOpen && (
                        <div style={{
                          marginTop: 10, padding: "14px 16px",
                          background: C.blueSoft, borderRadius: 8,
                          borderInlineStart: `3px solid ${C.blue}`,
                          fontSize: 13.5, color: C.blue, lineHeight: 1.8,
                        }}>
                          {workouts.weekRationale}
                        </div>
                      )}
                    </>
                  )}
                </div>
                {(workouts.independentWorkouts || []).map((w) => {
                  const cs = getChatState(w.day);
                  return (
                    <WorkoutCard
                      key={w.day}
                      w={w}
                      chatMessages={cs.messages}
                      chatBusy={cs.busy}
                      chatOpen={cs.open}
                      onToggleChat={() => toggleChat(w.day)}
                      onSendChat={(text) => sendChat(w.day, text)}
                      dayLog={currentWeekLogs[w.day] || {}}
                      onSaveLog={(section, field, value) => saveLog(activeWeekId, w.day, section, field, value)}
                      onExplicitSave={() => save("weeks", weeks)}
                      onCheckPR={checkPR}
                    />
                  );
                })}

                {/* group day logs */}
                {(workouts.week || []).filter((d) => d.type === "קבוצה").map((d) => {
                  const analysisDay = (analysis?.days || []).find((ad) => ad.day === d.day);
                  const groupWorkout = buildGroupWorkout(analysisDay);
                  return (
                    <Card key={d.day} accent={C.blue}>
                      <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>
                        {d.day}
                        {d.source && <span style={{ fontWeight: 400, color: C.sub, fontSize: 13, marginRight: 6 }}> — {d.source}</span>}
                      </div>
                      {analysisDay?.summary && (
                        <p style={{ fontSize: 12.5, color: C.sub, margin: "0 0 8px", lineHeight: 1.5 }}>{analysisDay.summary}</p>
                      )}
                      {groupWorkout ? (
                        <WorkoutLogPanel
                          workout={groupWorkout}
                          dayLog={currentWeekLogs[d.day] || {}}
                          onSave={(section, field, value) => saveLog(activeWeekId, d.day, section, field, value)}
                          onExplicitSave={() => save("weeks", weeks)}
                        />
                      ) : (
                        <GroupFlatLog
                          log={currentWeekLogs[d.day]?.GROUP}
                          onChange={(field, value) => saveLog(activeWeekId, d.day, "GROUP", field, value)}
                          onExplicitSave={() => save("weeks", weeks)}
                        />
                      )}
                    </Card>
                  );
                })}

                {/* week-level chat */}
                <div style={{ marginTop: 10, marginBottom: 14 }}>
                  <div style={{
                    background: C.card, border: `1.5px solid ${C.line}`,
                    borderInlineStart: `5px solid ${C.blue}`,
                    borderRadius: weekChat.open ? "10px 10px 0 0" : 10,
                    padding: "12px 18px",
                    display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10,
                  }}>
                    <div>
                      <span style={{ fontWeight: 800, fontSize: 14 }}>שיחה על השבוע כולו</span>
                      <span style={{ fontSize: 12.5, color: C.sub, marginRight: 10 }}>שאל על מבנה השבוע, בקש לשנות ימים, ועוד</span>
                    </div>
                    <Btn small primary={weekChat.open} onClick={() => setWeekChat((p) => ({ ...p, open: !p.open }))}>
                      {weekChat.open ? "סגור ↑" : "שוחח על השבוע ↓"}
                    </Btn>
                  </div>
                  {weekChat.open && (
                    <ChatArea
                      messages={weekChat.messages} busy={weekChat.busy}
                      placeholder="למשל: תזיז את האימון העצמאי ליום רביעי, תוסיף יותר עבודת רגליים…"
                      emptyText="שאל על מבנה השבוע כולו, בקש לשנות ימים, להחליף תרגילים, או לקבל הסבר על הבחירות."
                      onSend={sendWeekChat}
                    />
                  )}
                </div>
                <Btn small onClick={planNextWeek}>📅 תכנן שבוע הבא</Btn>
              </>
            )}
          </>
        )}

        {/* ══ PROFILE TAB ══ */}
        {tab === "profile" && (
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

              {/* new-cycle confirm prompt */}
              {newCyclePrompt && (
                <div style={{ border: `2px solid ${C.blue}`, background: C.blueSoft, borderRadius: 8, padding: "10px 14px", marginBottom: 14, fontSize: 13.5 }}>
                  <span style={{ fontWeight: 700 }}>עדכנת את {newCyclePrompt.lift} ל-{newCyclePrompt.value} ק"ג — האם זה מתחיל סייקל חדש?</span>
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <button onClick={() => startNewCycle(newCyclePrompt.lift)} style={{ fontFamily: "inherit", fontWeight: 700, fontSize: 13, padding: "5px 16px", borderRadius: 7, border: `2px solid ${C.blue}`, background: C.blue, color: "#fff", cursor: "pointer" }}>כן — התחל סייקל חדש</button>
                    <button onClick={() => setNewCyclePrompt(null)} style={{ fontFamily: "inherit", fontWeight: 700, fontSize: 13, padding: "5px 14px", borderRadius: 7, border: `1.5px solid ${C.line}`, background: C.bg, color: C.sub, cursor: "pointer" }}>לא — רק עדכון משקל</button>
                  </div>
                </div>
              )}

              {/* cycle-complete banner */}
              {CYCLE_LIFTS.some((l) => (profile.cycles?.[l]?.cycleWeek || 1) > (profile.cycles?.[l]?.cycleLength || 4)) && (
                <div style={{ border: `2px solid #C0622A`, background: "#FDF0E8", borderRadius: 8, padding: "10px 14px", marginBottom: 14, fontSize: 13.5 }}>
                  <div style={{ fontWeight: 700, color: "#C0622A", marginBottom: 6 }}>הסייקל הסתיים — הגיע הזמן לבדוק מקסימומים חדשים!</div>
                  <div style={{ fontSize: 13, color: C.sub, marginBottom: 10 }}>בדוק 1RM מעודכן לכל ליפט, עדכן למעלה, ואז התחל סייקל חדש.</div>
                  <button onClick={startFreshCycle} style={{ fontFamily: "inherit", fontWeight: 700, fontSize: 13, padding: "6px 18px", borderRadius: 7, border: "2px solid #C0622A", background: "#C0622A", color: "#fff", cursor: "pointer" }}>התחל סייקל חדש לכל הליפטים</button>
                </div>
              )}

              {/* per-lift rows */}
              <div style={{ display: "grid", gap: 10 }}>
                {CYCLE_LIFTS.map((lift) => {
                  const cyc = profile.cycles?.[lift] || { cycleWeek: 1, cycleLength: 4, cycleStartDate: "—", cycleStart1RM: null };
                  const currentRM = parseFloat(profile.rms[lift]) || null;
                  const startRM = parseFloat(cyc.cycleStart1RM) || null;
                  const delta = currentRM && startRM ? currentRM - startRM : null;
                  const isOver = (cyc.cycleWeek || 1) > (cyc.cycleLength || 4);
                  return (
                    <div key={lift} style={{ border: `1.5px solid ${isOver ? "#C0622A" : C.line}`, borderRadius: 8, padding: "10px 14px", background: isOver ? "#FDF0E8" : "transparent" }}>
                      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                        <span style={{ fontWeight: 800, fontSize: 14, minWidth: 110 }}>{lift}</span>

                        {/* cycle week / length */}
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

                        {/* 1RM info */}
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

              {/* advance button */}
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

            {/* ── Reset history ── */}
            <Card>
              <h3 style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 800, color: C.sub }}>אפס היסטוריה</h3>
              <p style={{ margin: "0 0 12px", fontSize: 13, color: C.sub, lineHeight: 1.65 }}>
                מוחק את כל השבועות השמורים כך שהמנוע מתחיל מהתחלה ללא זיכרון קודם. הפרופיל (1RM, ציוד, סייקלים) נשמר. פעולה זו אינה הפיכה.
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
        )}

        {/* ══ HISTORY TAB ══ */}
        {tab === "history" && (
          <>
            {weeks.length === 0 && (
              <Card><p style={{ margin: 0, color: C.sub }}>עוד אין שבועות שמורים. בנה את השבוע הראשון בלשונית "השבוע".</p></Card>
            )}
            {weeks.map((wk) => {
              const isNewFormat = Array.isArray(wk.workouts?.independentWorkouts);
              const workoutItems = isNewFormat
                ? wk.workouts.independentWorkouts.map((iw) => ({ key: iw.day, label: iw.day, main: iw.main, workout: iw }))
                : [
                    wk.workouts?.tuesday && { key: "tuesday", label: "שלישי", main: wk.workouts.tuesday.main },
                    wk.workouts?.thursday && { key: "thursday", label: "חמישי", main: wk.workouts.thursday.main },
                  ].filter(Boolean);

              return (
                <Card key={wk.id} accent={C.blue}>
                  {/* week header row */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, gap: 10 }}>
                    <div style={{ fontWeight: 800 }}>שבוע · {wk.date}</div>
                    <button
                      onClick={() => editWeek(wk.id)}
                      title="ערוך שבוע"
                      style={{
                        fontFamily: "inherit", fontWeight: 700, fontSize: 12,
                        padding: "4px 12px", borderRadius: 7,
                        border: `1.5px solid ${C.line}`, background: C.bg, color: C.sub,
                        cursor: "pointer", whiteSpace: "nowrap",
                        flexShrink: 0,
                      }}
                    >
                      ערוך
                    </button>
                  </div>

                  {wk.weekNotes && (
                    <p style={{ fontSize: 12.5, color: C.blue, margin: "0 0 6px", fontStyle: "italic", borderInlineStart: `3px solid ${C.blue}`, paddingInlineStart: 8 }}>
                      הערות שבוע: {wk.weekNotes}
                    </p>
                  )}
                  <p style={{ fontSize: 13, color: C.sub, margin: "0 0 6px" }}>{wk.analysis?.weekSummary}</p>
                  {isNewFormat && wk.workouts?.weekSummary && (
                    <p style={{ fontSize: 13, color: C.ink, margin: "0 0 10px", fontStyle: "italic" }}>{wk.workouts.weekSummary}</p>
                  )}

                  {workoutItems.map((item) => (
                    <div key={item.key} style={{ borderTop: `1px solid ${C.line}`, paddingTop: 10, marginTop: 10 }}>
                      <b style={{ color: C.red }}>{item.label}:</b>{" "}
                      <span style={{ fontFamily: "monospace", fontSize: 13 }}>
                        {item.main?.name}{item.main?.scheme ? ` — ${item.main.scheme}` : ""}
                      </span>
                      {wk.chats?.[item.key]?.length > 0 && (
                        <span style={{ fontSize: 11.5, color: C.sub, marginRight: 8 }}>
                          ({wk.chats[item.key].length} הודעות)
                        </span>
                      )}
                      <textarea
                        defaultValue={wk.results?.[item.key] || ""}
                        onBlur={(e) => saveResult(wk.id, item.key, e.target.value)}
                        placeholder="תוצאות בפועל: משקלים, תחושה…"
                        rows={1}
                        style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 6, padding: "7px 10px", fontSize: 13, borderRadius: 7, border: `1.5px dashed ${C.line}`, background: C.bg, resize: "vertical", fontFamily: "inherit" }}
                      />
                      {item.workout && (
                        <WorkoutLogPanel
                          workout={item.workout}
                          dayLog={wk.logs?.[item.key] || {}}
                          onSave={(section, field, value) => saveLog(wk.id, item.key, section, field, value)}
                          onExplicitSave={() => save("weeks", weeks)}
                        />
                      )}
                    </div>
                  ))}

                  {/* group day logs in history (only show days with logged data) */}
                  {isNewFormat && (() => {
                    const groupDaysLogged = (wk.workouts?.week || []).filter((d) => {
                      if (d.type !== "קבוצה") return false;
                      const dl = wk.logs?.[d.day] || {};
                      return dl.GROUP?.actualResult || dl.GROUP?.feeling ||
                        dl.STRENGTH?.main?.kg || dl.STRENGTH?.main?.feeling ||
                        dl.FINISHER?.time || dl.FINISHER?.rounds || dl.FINISHER?.feeling;
                    });
                    if (!groupDaysLogged.length) return null;
                    return (
                      <div style={{ borderTop: `1px solid ${C.line}`, paddingTop: 10, marginTop: 10 }}>
                        <b style={{ fontSize: 13, color: C.blue }}>יומן קבוצה</b>
                        {groupDaysLogged.map((d) => {
                          const analysisDay = (wk.analysis?.days || []).find((ad) => ad.day === d.day);
                          const groupWorkout = buildGroupWorkout(analysisDay);
                          return (
                            <div key={d.day} style={{ marginTop: 8 }}>
                              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>{d.day}</div>
                              {groupWorkout ? (
                                <WorkoutLogPanel
                                  workout={groupWorkout}
                                  dayLog={wk.logs?.[d.day] || {}}
                                  onSave={(section, field, value) => saveLog(wk.id, d.day, section, field, value)}
                                  onExplicitSave={() => save("weeks", weeks)}
                                />
                              ) : (
                                <GroupFlatLog
                                  log={wk.logs[d.day]?.GROUP}
                                  onChange={(field, value) => saveLog(wk.id, d.day, "GROUP", field, value)}
                                  onExplicitSave={() => save("weeks", weeks)}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </Card>
              );
            })}
          </>
        )}
        {/* ══ PROGRESS TAB ══ */}
        {tab === "progress" && (() => {
          const liftHistory = buildLiftHistory(weeks);

          // One point per date per lift: the max ACTUAL logged kg that date (never the planned number),
          // from independent sessions AND group-class days alike.
          const progressData = {};
          LIFTS.forEach((lift) => {
            const logged = (liftHistory[lift] || []).filter((s) => s.loggedKg);
            if (!logged.length) return;
            const byDate = {};
            logged.forEach((s) => {
              const cur = byDate[s.date];
              if (!cur || s.loggedKg > cur.kg) {
                byDate[s.date] = { kg: s.loggedKg, variation: s.variation, feeling: s.feeling, source: s.source };
              }
            });
            progressData[lift] = Object.entries(byDate)
              .sort(([a], [b]) => dateSortKey(a).localeCompare(dateSortKey(b)))
              .map(([date, v]) => ({ date, shortDate: date.slice(0, 5), ...v }));
          });

          const liftKeys = LIFTS.filter((l) => progressData[l]?.length);
          const hasData = liftKeys.length > 0;
          return (
            <>
              <h2 style={{ fontSize: 17, margin: "0 0 4px", fontWeight: 900 }}>
                <Plate color={C.blue} />התקדמות לאורך זמן
              </h2>
              <p style={{ fontSize: 12.5, color: C.sub, margin: "0 0 16px", lineHeight: 1.6 }}>
                הגרפים מציגים רק משקלים שתיעדת בפועל (לא משקלים מתוכננים) — מאימונים עצמאיים וגם מימי קבוצה. עברו עם העכבר / הקישו על נקודה לפרטים מלאים; * ליד המספר מציין תרגיל שונה מהשם הראשי (למשל Power Clean תחת Clean).
              </p>
              {!hasData && (
                <Card>
                  <p style={{ margin: 0, color: C.sub, lineHeight: 1.7 }}>
                    עוד אין משקלים מתועדים בפועל. תעד תוצאה אחרי כל אימון (כפתור "שמור תיעוד") כדי שהגרפים יתמלאו בנתונים אמיתיים.
                  </p>
                </Card>
              )}
              {liftKeys.map((lift) => {
                const points = progressData[lift];
                const color = LIFT_COLORS[lift] || C.blue;
                const latest = points[points.length - 1];
                const first = points[0];
                const delta = points.length > 1 ? latest.kg - first.kg : null;
                const current1RM = parseFloat(profile.rms[lift]) || null;
                const independentCount = points.filter((p) => p.source === "independent").length;
                const groupCount = points.filter((p) => p.source === "group").length;
                const variations = [...new Set(points.map((p) => p.variation).filter((v) => v !== lift))];
                return (
                  <Card key={lift} accent={color}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, flexWrap: "wrap", gap: 8 }}>
                      <span style={{ fontWeight: 800, fontSize: 15 }}>{lift}</span>
                      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                        {delta !== null && (
                          <span style={{ fontSize: 13, fontWeight: 700, color: delta >= 0 ? C.green : C.red }}>
                            {delta >= 0 ? "+" : ""}{delta} ק"ג
                          </span>
                        )}
                        <span style={{ fontSize: 14, fontWeight: 900, color }}>{latest.kg} ק"ג</span>
                        {current1RM > 0 && (
                          <span style={{ fontSize: 12, color: C.sub }}>({Math.round((latest.kg / current1RM) * 100)}% מ-1RM)</span>
                        )}
                      </div>
                    </div>
                    <div style={{ fontSize: 11.5, color: C.sub, marginBottom: 8, lineHeight: 1.6 }}>
                      {points.length} נקוד{points.length === 1 ? "ה" : "ות"} נתונים
                      {independentCount > 0 && groupCount > 0 && ` (${independentCount} מעצמאי · ${groupCount} מקבוצה)`}
                      {groupCount > 0 && independentCount === 0 && ` (כולן מימי קבוצה)`}
                      {variations.length > 0 && ` · וריאציות: ${variations.join(", ")}`}
                    </div>
                    {points.length === 1
                      ? <p style={{ margin: 0, fontSize: 12.5, color: C.sub }}>נקודת נתונים אחת — הגרף יופיע לאחר תיעוד נוסף.</p>
                      : <LiftChart lift={lift} points={points} />
                    }
                  </Card>
                );
              })}
              {hasData && liftKeys.length < LIFTS.length && (
                <Card>
                  <p style={{ margin: 0, fontSize: 12.5, color: C.sub, lineHeight: 1.7 }}>
                    ליפטים נוספים שעדיין אין להם תיעוד בפועל: {LIFTS.filter((l) => !liftKeys.includes(l)).join(", ")}.
                  </p>
                </Card>
              )}
            </>
          );
        })()}

        {/* ══ ANALYSIS TAB ══ */}
        {tab === "analysis" && (() => {
          // Same canonical history as the Progress tab — includes secondary lifts
          // and group-class days, not just independent main lifts.
          const liftHistory = buildLiftHistory(weeks);

          const prHistory = profile.prHistory || [];

          // Trend: compare last vs. first logged kg
          const getTrend = (sessions) => {
            const logged = sessions.filter((s) => s.loggedKg);
            if (logged.length < 2) return null;
            const first = logged[0].loggedKg, last = logged[logged.length - 1].loggedKg;
            if (last - first >= 5) return "מתקדם";
            if (first - last >= 5) return "יורד";
            return "תקוע";
          };
          const trendColor = (t) => t === "מתקדם" ? C.green : t === "יורד" ? C.red : C.sub;

          // Stall flag: last 2 or more sessions felt "קשה" or "נכשלתי"
          const isStalling = (sessions) => {
            const withFeel = sessions.filter((s) => s.feeling);
            if (withFeel.length < 2) return false;
            return withFeel.slice(-2).every((s) => s.feeling === "קשה" || s.feeling === "נכשלתי");
          };

          const trackedLifts = LIFTS.filter((l) => profile.rms[l] || liftHistory[l]?.length);
          const anyData = trackedLifts.length > 0;

          return (
            <>
              <h2 style={{ fontSize: 17, margin: "0 0 16px", fontWeight: 900 }}>
                <Plate color={C.blue} />ניתוח ביצועים
              </h2>

              {/* PR history strip */}
              {prHistory.length > 0 && (
                <Card accent={C.green}>
                  <h3 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 800, color: C.green }}>היסטוריית שיאים</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {prHistory.slice(0, 10).map((pr, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}>
                        <span style={{ color: C.sub, minWidth: 70 }}>{pr.date}</span>
                        <span style={{ fontWeight: 700, minWidth: 120 }}>{pr.lift}</span>
                        <span style={{ color: C.sub }}>{pr.oldRM > 0 ? `${pr.oldRM} → ` : ""}<strong style={{ color: C.green }}>{pr.newRM} ק"ג</strong></span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Coach summary */}
              <Card accent={C.blue}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: coachSummary || coachBusy ? 12 : 0, flexWrap: "wrap", gap: 8 }}>
                  <span style={{ fontWeight: 800, fontSize: 14 }}>סיכום מאמן</span>
                  <Btn small disabled={coachBusy || !anyData} onClick={() => generateCoachSummary(liftHistory)}>
                    {coachBusy ? "מנתח..." : coachSummary ? "רענן" : "נתח"}
                  </Btn>
                </div>
                {coachBusy && (
                  <p style={{ margin: 0, fontSize: 13.5, color: C.sub, fontStyle: "italic" }}>המאמן בודק את הנתונים...</p>
                )}
                {coachSummary && !coachBusy && (
                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.75, color: C.ink }}>{coachSummary}</p>
                )}
                {!coachSummary && !coachBusy && (
                  <p style={{ margin: 0, fontSize: 13, color: C.sub }}>{anyData ? "לחץ על \"נתח\" לקבלת פרשנות מאמן." : "תעד כמה אימונים ואז קבל פרשנות מאמן."}</p>
                )}
              </Card>

              {!anyData && (
                <Card>
                  <p style={{ margin: 0, color: C.sub, lineHeight: 1.7 }}>
                    עוד אין מספיק נתונים לניתוח. לאחר שתתעד כמה אימונים, הטבלה תתמלא בנתוני מגמה, תחושות ושיאים לכל ליפט.
                  </p>
                </Card>
              )}

              {trackedLifts.map((lift) => {
                const sessions = liftHistory[lift] || [];
                const current1RM = parseFloat(profile.rms[lift]) || null;
                const trend = getTrend(sessions);
                const stalling = isStalling(sessions);
                const lastPR = prHistory.find((pr) => pr.lift === lift);
                const lastLogged = sessions.filter((s) => s.loggedKg).slice(-1)[0];
                const color = LIFT_COLORS[lift] || C.blue;

                // Variation breakdown: group by variation name, count sessions + max logged
                const variationMap = {};
                sessions.forEach((s) => {
                  const v = s.variation || lift;
                  if (!variationMap[v]) variationMap[v] = { count: 0, maxKg: null };
                  variationMap[v].count++;
                  if (s.loggedKg && (!variationMap[v].maxKg || s.loggedKg > variationMap[v].maxKg)) {
                    variationMap[v].maxKg = s.loggedKg;
                  }
                });
                const variations = Object.entries(variationMap);
                const multiVariation = variations.length > 1 || (variations.length === 1 && variations[0][0] !== lift);

                return (
                  <Card key={lift} accent={color}>
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
                      <div>
                        <span style={{ fontWeight: 900, fontSize: 15 }}>{lift}</span>
                        {trend && (
                          <span style={{ marginRight: 10, fontSize: 12, fontWeight: 700, color: trendColor(trend) }}>
                            {trend === "מתקדם" ? "↑ " : trend === "יורד" ? "↓ " : "→ "}{trend}
                          </span>
                        )}
                        {!trend && sessions.length > 0 && (
                          <span style={{ marginRight: 10, fontSize: 12, color: C.sub }}>אין מספיק נתונים</span>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: 14, fontSize: 13, alignItems: "center" }}>
                        {current1RM && <span><span style={{ color: C.sub }}>1RM: </span><strong>{current1RM} ק"ג</strong></span>}
                        {lastLogged && <span><span style={{ color: C.sub }}>אחרון: </span><strong>{lastLogged.loggedKg} ק"ג</strong></span>}
                        {lastPR && <span style={{ color: C.green, fontSize: 12 }}>🏆 {lastPR.date}</span>}
                      </div>
                    </div>

                    {/* variation breakdown — only shown when multiple/non-exact variations exist */}
                    {multiVariation && (
                      <div style={{ fontSize: 11.5, color: C.sub, marginBottom: 8, lineHeight: 1.6 }}>
                        {variations.map(([v, info]) => (
                          <span key={v} style={{ marginInlineEnd: 12 }}>
                            <span style={{ fontWeight: 600, color: C.ink }}>{v}</span>
                            {` ×${info.count}`}
                            {info.maxKg ? ` (עד ${info.maxKg} ק"ג)` : ""}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* stall warning */}
                    {stalling && (
                      <div style={{ background: "#FDF0E8", border: `1px solid #C0622A`, borderRadius: 6, padding: "6px 10px", fontSize: 12.5, color: "#C0622A", fontWeight: 700, marginBottom: 8 }}>
                        ⚠️ הליפט הרגיש "קשה" או "נכשלתי" בשתי סשנים אחרונות — ייתכן שיש פלטו. שקול להוריד עצימות.
                      </div>
                    )}

                    {/* per-lift progress chart */}
                    {(() => {
                      const chartPoints = sessions
                        .filter((s) => s.loggedKg)
                        .map((s) => ({ kg: s.loggedKg, shortDate: s.date ? s.date.slice(0, 5) : "", date: s.date, variation: s.variation, feeling: s.feeling }));
                      if (chartPoints.length < 2) return null;
                      return (
                        <div style={{ marginBottom: 10 }}>
                          <LiftChart lift={lift} points={chartPoints} />
                        </div>
                      );
                    })()}

                    {/* session history */}
                    {sessions.length === 0 && !current1RM && (
                      <p style={{ margin: 0, fontSize: 12.5, color: C.sub }}>אין נתוני אימון עדיין.</p>
                    )}
                    {sessions.length === 0 && current1RM && (
                      <p style={{ margin: 0, fontSize: 12.5, color: C.sub }}>1RM מוגדר — עדיין לא תועד אימון עם ליפט זה.</p>
                    )}
                    {sessions.length > 0 && (
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        {sessions.slice(-6).map((s, i) => (
                          <div key={i} style={{ display: "flex", gap: 8, fontSize: 12.5, alignItems: "center", flexWrap: "wrap" }}>
                            <span style={{ color: C.sub, minWidth: 68 }}>{s.date}</span>
                            {s.variation && s.variation !== lift && (
                              <span style={{ fontSize: 11, color: C.sub, fontStyle: "italic", minWidth: 0 }}>{s.variation}</span>
                            )}
                            <span style={{ color: C.sub }}>מתוכנן: {s.plannedKg ? `${s.plannedKg} ק"ג` : "—"}</span>
                            <span style={{ fontWeight: s.loggedKg ? 700 : 400, color: s.loggedKg ? C.ink : C.sub }}>
                              בפועל: {s.loggedKg ? `${s.loggedKg} ק"ג` : "—"}
                            </span>
                            {s.feeling && (
                              <span style={{
                                fontSize: 11, fontWeight: 700, padding: "2px 7px", borderRadius: 8,
                                background: s.feeling === "קל" ? C.greenSoft : s.feeling === "נכשלתי" ? C.redSoft : s.feeling === "קשה" ? "#FDF0E8" : C.blueSoft,
                                color: s.feeling === "קל" ? C.green : s.feeling === "נכשלתי" ? C.red : s.feeling === "קשה" ? "#C0622A" : C.blue,
                              }}>{s.feeling}</span>
                            )}
                          </div>
                        ))}
                        {sessions.length > 6 && (
                          <p style={{ margin: "4px 0 0", fontSize: 11.5, color: C.sub }}>ועוד {sessions.length - 6} אימונים קודמים</p>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </>
          );
        })()}

      </main>
    </div>
    {lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}
    </ErrorBoundary>
  );
}
