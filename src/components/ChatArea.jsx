import { useState, useEffect, useRef } from "react";
import { C } from "../lib/theme.js";
import { Btn } from "./Atoms.jsx";

export function ChatArea({ messages, busy, placeholder, onSend, emptyText }) {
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
