import { C } from "../lib/theme.js";

const TABS = [
  ["home", "🏠", "בית"],
  ["log", "📒", "יומן"],
  ["coach", "💬", "מאמן"],
  ["plan", "🗓️", "תוכנית"],
  ["profile", "👤", "פרופיל"],
];

export function BottomNav({ tab, setTab }) {
  return (
    <nav style={{
      position: "fixed", bottom: 0, insetInlineStart: 0, insetInlineEnd: 0,
      display: "flex", justifyContent: "space-around",
      background: C.card, borderTop: `2px solid ${C.ink}`,
      paddingBottom: "env(safe-area-inset-bottom, 0px)", zIndex: 10,
    }}>
      {TABS.map(([k, icon, label]) => (
        <button key={k} onClick={() => setTab(k)} style={{
          flex: 1, fontFamily: "inherit", background: "none", border: "none",
          padding: "9px 4px 8px", display: "flex", flexDirection: "column", alignItems: "center", gap: 2,
          color: tab === k ? C.red : C.sub, fontWeight: tab === k ? 800 : 600, fontSize: 11, cursor: "pointer",
        }}>
          <span style={{ fontSize: 20 }}>{icon}</span>
          {label}
        </button>
      ))}
    </nav>
  );
}
