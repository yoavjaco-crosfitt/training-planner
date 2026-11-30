import { C } from "../lib/theme.js";

export function Plate({ color }) {
  return (
    <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: "50%", background: color, border: `2.5px solid ${C.ink}`, marginInlineEnd: 7, verticalAlign: "middle" }} />
  );
}

export function Btn({ children, onClick, primary, disabled, small }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      fontFamily: "inherit", fontWeight: 700, fontSize: small ? 13 : 15,
      padding: small ? "6px 14px" : "11px 22px", borderRadius: 8,
      border: `2px solid ${C.ink}`,
      background: disabled ? C.line : primary ? C.ink : C.card,
      color: disabled ? C.sub : primary ? C.bg : C.ink,
      cursor: disabled ? "default" : "pointer",
      boxShadow: disabled ? "none" : `3px 3px 0 ${primary ? C.red : C.line}`,
      transition: "transform 0.08s",
    }}>
      {children}
    </button>
  );
}

export function Card({ children, accent }) {
  return (
    <div className="tp-card" style={{
      background: C.card, border: `1.5px solid ${C.line}`,
      borderInlineStart: accent ? `5px solid ${accent}` : `1.5px solid ${C.line}`,
      borderRadius: 10, padding: "16px 18px", marginBottom: 14,
    }}>
      {children}
    </div>
  );
}

export function Spinner({ label }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <span style={{
        width: 13, height: 13, borderRadius: "50%",
        border: `2.5px solid ${C.line}`, borderTopColor: C.blue,
        animation: "tp-spin 0.7s linear infinite", display: "inline-block",
      }} />
      {label}
    </span>
  );
}
