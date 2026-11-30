import { useState } from "react";
import { C } from "../lib/theme.js";
import { buildWorkoutText, isMobilityWorkout } from "../lib/workoutFormat.js";
import { Btn } from "./Atoms.jsx";
import { ChatArea } from "./ChatArea.jsx";
import { WorkoutLogPanel, MobilityLogPanel } from "./LoggingPanels.jsx";

/* ---------- WorkoutCard with monospace format + chat ---------- */
export function WorkoutCard({ w, chatMessages, chatBusy, chatOpen, onToggleChat, onSendChat, dayLog, onSaveLog, onExplicitSave, onCheckPR }) {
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
