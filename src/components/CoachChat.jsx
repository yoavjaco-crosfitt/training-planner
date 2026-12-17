import { useState } from "react";
import { C } from "../lib/theme.js";
import { Btn, Card, Spinner } from "./Atoms.jsx";

export function CoachChat({ messages, onSend, busy }) {
  const [text, setText] = useState("");

  const send = () => {
    if (!text.trim() || busy) return;
    onSend(text.trim());
    setText("");
  };

  return (
    <div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 12 }}>
        {messages.length === 0 && (
          <Card>
            <div style={{ color: C.sub, fontSize: 14 }}>
              תשאל אותי כל דבר - על האימון האחרון, על התקדמות, על תחושה, על מה לשפר. אני לומד אותך עם הזמן.
            </div>
          </Card>
        )}
        {messages.map((m, i) => (
          <div key={i} style={{
            alignSelf: m.role === "user" ? "flex-end" : "flex-start",
            maxWidth: "85%",
            background: m.role === "user" ? C.ink : C.card,
            color: m.role === "user" ? C.bg : C.ink,
            border: m.role === "user" ? "none" : `1.5px solid ${C.line}`,
            borderRadius: 12, padding: "9px 14px", fontSize: 14, whiteSpace: "pre-wrap",
          }}>
            {m.text}
          </div>
        ))}
        {busy && <div style={{ alignSelf: "flex-start" }}><Spinner label="המאמן חושב…" /></div>}
      </div>

      <div style={{ display: "flex", gap: 8, position: "sticky", bottom: 70 }}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="כתוב למאמן…"
          style={{
            flex: 1, fontFamily: "inherit", fontSize: 15, padding: "10px 12px",
            borderRadius: 20, border: `1.5px solid ${C.line}`, background: C.card, color: C.ink,
          }}
        />
        <Btn primary onClick={send} disabled={busy || !text.trim()} small>שלח</Btn>
      </div>
    </div>
  );
}
