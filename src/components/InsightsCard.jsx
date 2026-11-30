import { C } from "../lib/theme.js";

const TONE_STYLE = {
  warn: { border: C.amber, bg: C.amberSoft, fg: C.amber, icon: "⚠️" },
  good: { border: C.green, bg: C.greenSoft, fg: C.green, icon: "💪" },
  info: { border: C.blue, bg: C.blueSoft, fg: C.blue, icon: "💡" },
};

// Compact feed of rule-based coaching tips (see src/lib/insights.js). Renders nothing
// if there's nothing worth saying, so it never adds empty visual noise.
export function InsightsCard({ tips }) {
  if (!tips?.length) return null;
  return (
    <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
      {tips.map((tip) => {
        const s = TONE_STYLE[tip.tone] || TONE_STYLE.info;
        return (
          <div key={tip.id} style={{
            display: "flex", gap: 10, alignItems: "flex-start",
            border: `1.5px solid ${s.border}`, background: s.bg,
            borderRadius: 8, padding: "10px 14px",
          }}>
            <span style={{ fontSize: 15, lineHeight: 1.4 }}>{s.icon}</span>
            <span style={{ fontSize: 13.5, lineHeight: 1.6, color: s.fg, fontWeight: 600 }}>{tip.text}</span>
          </div>
        );
      })}
    </div>
  );
}
