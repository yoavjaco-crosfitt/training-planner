import { useState } from "react";
import { C } from "../lib/theme.js";

const W = 300, H = 110, PAD_X = 10, PAD_Y = 16;

function formatPointDate(raw) {
  const d = new Date(raw);
  return isNaN(d) ? raw : d.toLocaleDateString("he-IL");
}

// גרף קו בודד (סדרה אחת) — 1RM מוערך או נפח לאורך זמן. ללא תלות בספריית צ'ארטים
// חיצונית; SVG פשוט עם קו/נקודות/תווית ישירה בקצה + tooltip בהובר.
export function ProgressChart({ label, unit, points }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!points || points.length < 2) {
    return (
      <div style={{ fontSize: 13, color: C.sub, padding: "8px 2px" }}>
        {label}: עדיין אין מספיק נתונים לגרף ({points?.length || 0} נקודות)
      </div>
    );
  }

  const values = points.map((p) => p.value);
  const min = Math.min(...values), max = Math.max(...values);
  const range = max - min || 1;
  const xStep = (W - PAD_X * 2) / (points.length - 1);
  const xy = (p, i) => ({
    x: PAD_X + i * xStep,
    y: H - PAD_Y - ((p.value - min) / range) * (H - PAD_Y * 2),
  });
  const coords = points.map(xy);
  const path = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  const lastXY = coords[coords.length - 1];
  const hovered = hoverIdx != null ? points[hoverIdx] : null;
  const hoveredXY = hoverIdx != null ? coords[hoverIdx] : null;

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    let idx = Math.round((relX - PAD_X) / xStep);
    idx = Math.max(0, Math.min(points.length - 1, idx));
    setHoverIdx(idx);
  };

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: C.ink, marginBottom: 4 }}>{label}</div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}
        onMouseMove={onMove} onMouseLeave={() => setHoverIdx(null)}
        style={{ display: "block", touchAction: "none" }}>
        <line x1={PAD_X} y1={H - PAD_Y} x2={W - PAD_X} y2={H - PAD_Y} stroke={C.line} strokeWidth="1" />
        <path d={path} fill="none" stroke={C.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={lastXY.x} cy={lastXY.y} r="5" fill={C.blue} stroke={C.card} strokeWidth="2" />
        <text x={lastXY.x} y={lastXY.y - 10} fontSize="11" fontWeight="700" fill={C.ink} textAnchor="end">
          {last.value}{unit}
        </text>
        {hoveredXY && (
          <>
            <line x1={hoveredXY.x} y1={PAD_Y / 2} x2={hoveredXY.x} y2={H - PAD_Y} stroke={C.sub} strokeWidth="1" strokeDasharray="3,3" />
            <circle cx={hoveredXY.x} cy={hoveredXY.y} r="5" fill={C.blue} stroke={C.card} strokeWidth="2" />
          </>
        )}
      </svg>
      {hovered && (
        <div style={{ fontSize: 12, color: C.sub, textAlign: "center" }}>
          {formatPointDate(hovered.date)} — {hovered.value}{unit}
        </div>
      )}
    </div>
  );
}
