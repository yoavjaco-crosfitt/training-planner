import { C } from "../lib/theme.js";
import { feelingStyle } from "./LoggingPanels.jsx";

export const LIFT_COLORS = {
  "Back Squat": "#B93227", "Front Squat": "#C0622A", "Deadlift": "#7A3B10",
  "Clean": "#3E5C76", "Snatch": "#5B4B8A", "Strict Press": "#3E6B4F",
  "Bench Press": "#1E6B5E", "Weighted Pull-up": "#555",
};

export function LiftChart({ lift, points }) {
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
