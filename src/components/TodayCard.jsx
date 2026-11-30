import { C } from "../lib/theme.js";
import { WEEK } from "../lib/lifts.js";
import { buildGroupWorkout } from "../lib/workoutFormat.js";
import { WorkoutCard } from "./WorkoutCard.jsx";
import { WorkoutLogPanel, GroupFlatLog } from "./LoggingPanels.jsx";

// A "what do I do today" glance card, pulled straight from the active week's plan.
// Opening the app should answer this in one look, not require reading the whole week.
export function TodayCard({
  weekPlan, independentWorkouts, analysisDays,
  getChatState, toggleChat, sendChat,
  currentWeekLogs, saveLog, activeWeekId, onExplicitSave, checkPR,
}) {
  const today = WEEK[new Date().getDay()];
  const dayEntry = (weekPlan || []).find((d) => d.day === today);
  if (!dayEntry) return null;

  const Badge = () => (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
      <span style={{
        fontSize: 11.5, fontWeight: 800, letterSpacing: 0.5, padding: "3px 11px",
        borderRadius: 20, background: C.ink, color: C.bg,
      }}>
        📅 היום · {today}
      </span>
    </div>
  );

  if (dayEntry.type === "עצמאי") {
    const iw = (independentWorkouts || []).find((w) => w.day === today);
    if (!iw) return null;
    const cs = getChatState(today);
    return (
      <div style={{ marginBottom: 14 }}>
        <Badge />
        <WorkoutCard
          w={iw}
          chatMessages={cs.messages}
          chatBusy={cs.busy}
          chatOpen={cs.open}
          onToggleChat={() => toggleChat(today)}
          onSendChat={(text) => sendChat(today, text)}
          dayLog={currentWeekLogs[today] || {}}
          onSaveLog={(section, field, value) => saveLog(activeWeekId, today, section, field, value)}
          onExplicitSave={onExplicitSave}
          onCheckPR={checkPR}
        />
      </div>
    );
  }

  if (dayEntry.type === "קבוצה") {
    const analysisDay = (analysisDays || []).find((ad) => ad.day === today);
    const groupWorkout = buildGroupWorkout(analysisDay);
    return (
      <div style={{ marginBottom: 14 }}>
        <Badge />
        <div style={{ background: C.card, border: `1.5px solid ${C.line}`, borderInlineStart: `5px solid ${C.blue}`, borderRadius: 10, padding: "16px 18px" }}>
          <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>
            אימון קבוצה{dayEntry.source && <span style={{ fontWeight: 400, color: C.sub, fontSize: 13, marginRight: 6 }}> — {dayEntry.source}</span>}
          </div>
          {analysisDay?.summary && (
            <p style={{ fontSize: 12.5, color: C.sub, margin: "0 0 8px", lineHeight: 1.5 }}>{analysisDay.summary}</p>
          )}
          {groupWorkout ? (
            <WorkoutLogPanel
              workout={groupWorkout}
              dayLog={currentWeekLogs[today] || {}}
              onSave={(section, field, value) => saveLog(activeWeekId, today, section, field, value)}
              onExplicitSave={onExplicitSave}
            />
          ) : (
            <GroupFlatLog
              log={currentWeekLogs[today]?.GROUP}
              onChange={(field, value) => saveLog(activeWeekId, today, "GROUP", field, value)}
              onExplicitSave={onExplicitSave}
            />
          )}
        </div>
      </div>
    );
  }

  if (dayEntry.type === "מנוחה") {
    return (
      <div style={{ marginBottom: 14 }}>
        <Badge />
        <div style={{ background: C.card, border: `1.5px dashed ${C.line}`, borderRadius: 10, padding: "16px 18px", textAlign: "center" }}>
          <div style={{ fontSize: 22, marginBottom: 6 }}>😌</div>
          <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>היום מנוחה</div>
          <p style={{ margin: 0, fontSize: 13, color: C.sub }}>תן לגוף להתאושש — שינה טובה ותזונה נכונה הן חלק מהאימון.</p>
        </div>
      </div>
    );
  }

  return null;
}
