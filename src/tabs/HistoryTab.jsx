import { C } from "../lib/theme.js";
import { buildGroupWorkout } from "../lib/workoutFormat.js";
import { Card } from "../components/Atoms.jsx";
import { WorkoutLogPanel, GroupFlatLog } from "../components/LoggingPanels.jsx";

export function HistoryTab({ weeks, editWeek, saveResult, saveLog, onExplicitSave }) {
  if (weeks.length === 0) {
    return <Card><p style={{ margin: 0, color: C.sub }}>עוד אין שבועות שמורים. בנה את השבוע הראשון בלשונית "השבוע".</p></Card>;
  }

  return (
    <>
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
                    onExplicitSave={onExplicitSave}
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
                            onExplicitSave={onExplicitSave}
                          />
                        ) : (
                          <GroupFlatLog
                            log={wk.logs[d.day]?.GROUP}
                            onChange={(field, value) => saveLog(wk.id, d.day, "GROUP", field, value)}
                            onExplicitSave={onExplicitSave}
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
  );
}
