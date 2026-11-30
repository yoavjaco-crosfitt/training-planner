import { C, dayTypeStyle } from "../lib/theme.js";
import { WEEK, CYCLE_LIFTS } from "../lib/lifts.js";
import { buildGroupWorkout } from "../lib/workoutFormat.js";
import { Btn, Card, Plate } from "../components/Atoms.jsx";
import { ChatArea } from "../components/ChatArea.jsx";
import { WorkoutCard } from "../components/WorkoutCard.jsx";
import { WorkoutLogPanel, GroupFlatLog } from "../components/LoggingPanels.jsx";
import { InsightsCard } from "../components/InsightsCard.jsx";
import { TodayCard } from "../components/TodayCard.jsx";

const patternHe = { squat: "סקוואט", hinge: "הינג'", push: "דחיקה", pull: "משיכה", olympic: "אולימפי", run: "ריצה", core: "ליבה" };

export function WeekTab({
  tips,
  editingWeekId, workouts, weeks, activeWeekId, profile, setTab,
  images, fileRef, addFiles, setImgDay, removeImg, missingDays, analyzeDisabled, busy,
  weekNotes, setWeekNotes,
  analyzeAndGenerate, generate,
  analysis,
  weekWhyOpen, setWeekWhyOpen,
  getChatState, toggleChat, sendChat,
  currentWeekLogs, saveLog, onExplicitSave, checkPR,
  weekChat, setWeekChat, sendWeekChat,
  planNextWeek,
  setLightbox,
}) {
  const weekBarData = workouts?.week
    ? workouts.week
    : WEEK.map((d) => ({ day: d, type: null, source: "" }));

  const deloadLifts = CYCLE_LIFTS.filter((l) => {
    const cyc = profile.cycles?.[l];
    return cyc && (cyc.cycleWeek || 1) === (cyc.cycleLength || 4);
  });

  return (
    <>
      {editingWeekId && (
        <div style={{
          border: `2px solid ${C.blue}`, background: C.blueSoft, color: C.blue,
          borderRadius: 8, padding: "10px 14px", marginBottom: 14,
          fontWeight: 700, fontSize: 14,
        }}>
          מצב עריכה — האימון הנבנה יחליף את השבוע השמור. תוצאות שנרשמו נשמרות.
        </div>
      )}

      {workouts && !editingWeekId && (
        <TodayCard
          weekPlan={workouts.week}
          independentWorkouts={workouts.independentWorkouts}
          analysisDays={analysis?.days}
          getChatState={getChatState} toggleChat={toggleChat} sendChat={sendChat}
          currentWeekLogs={currentWeekLogs} saveLog={saveLog} activeWeekId={activeWeekId}
          onExplicitSave={onExplicitSave} checkPR={checkPR}
        />
      )}

      <InsightsCard tips={tips} />

      {/* plan-ahead banner — build next week's plan without waiting for this one to finish */}
      {workouts && !editingWeekId && (
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10,
          border: `1.5px dashed ${C.blue}`, borderRadius: 8, padding: "10px 14px", marginBottom: 14,
        }}>
          <span style={{ fontSize: 13, color: C.blue, fontWeight: 600 }}>
            יש לך שבוע פעיל{(() => {
              const d = weeks.find((w) => w.id === activeWeekId)?.date;
              return d ? ` · ${d}` : "";
            })()} — הוא ימשיך להישמר ולהיות זמין לתיעוד בלשונית "היסטוריה".
          </span>
          <Btn small onClick={planNextWeek}>📅 תכנן שבוע הבא</Btn>
        </div>
      )}

      {/* previous-week memory indicator */}
      {(() => {
        const ref = editingWeekId
          ? weeks[weeks.findIndex((w) => w.id === editingWeekId) + 1]
          : weeks[0];
        return ref ? (
          <div style={{ fontSize: 12, color: C.blue, fontWeight: 600, textAlign: "center", marginBottom: 8, opacity: 0.85 }}>
            מותאם לפי סוף השבוע הקודם · {ref.date}
          </div>
        ) : null;
      })()}

      {/* week bar */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 5, marginBottom: 22 }}>
        {weekBarData.map((d) => {
          const s = dayTypeStyle(d.type);
          const isFriday = d.day === "שישי";
          return (
            <div key={d.day} title={d.rationale || ""} style={{
              textAlign: "center", padding: "8px 4px", borderRadius: 8,
              border: s.border, background: s.bg,
            }}>
              <div style={{ fontWeight: 800, fontSize: 13 }}>{d.day}</div>
              <div style={{ fontSize: 10.5, color: s.textColor, fontWeight: s.bold ? 700 : 400 }}>
                {d.type || "—"}
              </div>
              {d.source && (
                <div style={{
                  fontSize: isFriday ? 11 : 9.5,
                  color: isFriday ? C.blue : C.sub,
                  fontWeight: isFriday ? 700 : 400,
                  marginTop: 3, lineHeight: 1.3, padding: "0 2px",
                }}>
                  {d.source}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* end-of-cycle banner */}
      {deloadLifts.length > 0 && (
        <div style={{
          border: `2px solid ${C.red}`, background: C.redSoft, borderRadius: 8,
          padding: "12px 16px", marginBottom: 14,
          display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10,
        }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, color: C.red, marginBottom: 3 }}>
              סוף סייקל — שבוע הבא מומלץ לבדוק שיאים חדשים
            </div>
            <div style={{ fontSize: 13, color: C.red, opacity: 0.85 }}>
              {deloadLifts.join(", ")} — שבוע דילוד. לאחר הדילוד: בדוק 1RM חדש ועדכן בפרופיל.
            </div>
          </div>
          <button
            onClick={() => setTab("profile")}
            style={{
              fontFamily: "inherit", fontWeight: 700, fontSize: 13,
              padding: "7px 16px", borderRadius: 7,
              border: `2px solid ${C.red}`, background: C.red, color: "#fff",
              cursor: "pointer", whiteSpace: "nowrap",
            }}
          >
            עדכן 1RM בפרופיל ←
          </button>
        </div>
      )}

      {/* step 1 */}
      <Card accent={C.blue}>
        <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>
          <Plate color={C.blue} />שלב 1 — תמונות האימונים הקבוצתיים
        </h2>
        <p style={{ color: C.sub, fontSize: 13.5, margin: "0 0 12px" }}>
          העלה את הצילומים שהמכון שלח, ושייך כל תמונה ליום שלה.
          {editingWeekId && " (תמונות קודמות אינן שמורות — הניתוח הקיים נשאר זמין.)"}
        </p>
        <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: "none" }}
          onChange={(e) => { addFiles([...e.target.files]); e.target.value = ""; }} />
        <Btn onClick={() => fileRef.current.click()}>+ הוסף תמונות</Btn>

        {images.length > 0 && (
          <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
            {images.map((im) => (
              <div key={im.id} style={{ display: "flex", alignItems: "center", gap: 12, border: `1.5px solid ${im.day ? C.line : C.red}`, borderRadius: 8, padding: 8, flexWrap: "wrap" }}>
                <img
                  src={`data:image/jpeg;base64,${im.base64}`} alt=""
                  onClick={() => setLightbox(`data:image/jpeg;base64,${im.base64}`)}
                  style={{ width: 54, height: 54, objectFit: "cover", borderRadius: 6, border: `1px solid ${C.line}`, cursor: "zoom-in" }}
                />
                <div style={{ display: "flex", gap: 5, flexWrap: "wrap", flex: 1 }}>
                  {WEEK.map((d) => (
                    <button key={d} onClick={() => setImgDay(im.id, d)} style={{
                      fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, padding: "4px 12px",
                      borderRadius: 14, cursor: "pointer",
                      border: `1.5px solid ${im.day === d ? C.blue : C.line}`,
                      background: im.day === d ? C.blue : "transparent",
                      color: im.day === d ? "#fff" : C.ink,
                    }}>
                      {d}
                    </button>
                  ))}
                </div>
                {!im.day && <span style={{ fontSize: 11.5, color: C.red, fontWeight: 700 }}>בחר יום ←</span>}
                <button onClick={() => removeImg(im.id)} style={{ border: "none", background: "none", color: C.sub, cursor: "pointer", fontSize: 18, fontFamily: "inherit" }}>✕</button>
              </div>
            ))}
          </div>
        )}

        {/* week notes */}
        <div style={{ marginTop: 16 }}>
          <label style={{ fontSize: 13, fontWeight: 700, display: "block", marginBottom: 5 }}>
            הערות לשבוע — אילוצים, דגשים, מה קורה השבוע
          </label>
          <textarea
            value={weekNotes}
            onChange={(e) => setWeekNotes(e.target.value)}
            placeholder="למשל: אין אימון ראשון-שני / אין ריצה השבוע / דגש אירובי / שבוע עמוס — אימון אחד בלבד"
            rows={2}
            style={{ display: "block", width: "100%", boxSizing: "border-box", padding: "8px 10px", fontSize: 13.5, borderRadius: 7, border: `1.5px solid ${C.line}`, background: C.bg, fontFamily: "inherit", resize: "vertical", color: C.ink }}
          />
          {weekNotes.trim() && (
            <div style={{ marginTop: 5, fontSize: 12, color: C.blue, fontWeight: 700 }}>
              הערות פעילות — המנוע יתכנן בהתאם
            </div>
          )}
        </div>

        <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <Btn primary disabled={analyzeDisabled} onClick={analyzeAndGenerate}>
            {busy === "analyze" ? "מנתח את המכון…" : busy === "generate" ? "בונה את השבוע…" : "נתח ובנה שבוע"}
          </Btn>
          {images.length === 0 && !editingWeekId && <span style={{ fontSize: 12.5, color: C.sub }}>הוסף לפחות תמונה אחת כדי להמשיך</span>}
          {missingDays && <span style={{ fontSize: 12.5, color: C.red, fontWeight: 700 }}>שייך יום לכל תמונה כדי לפתוח את הכפתור</span>}
        </div>
      </Card>

      {/* step 2 */}
      {analysis && (
        <Card accent={C.blue}>
          <h2 style={{ margin: "0 0 8px", fontSize: 17 }}>
            <Plate color={C.blue} />שלב 2 — מה הקבוצה מכסה
          </h2>
          <p style={{ fontSize: 14, lineHeight: 1.6, margin: "0 0 12px" }}>{analysis.weekSummary}</p>
          <div style={{ display: "grid", gap: 8 }}>
            {(analysis.days || []).map((d) => (
              <div key={d.day} style={{ border: `1.5px solid ${C.line}`, borderRadius: 8, padding: "10px 14px" }}>
                <b>{d.day}</b> — <span style={{ fontSize: 13.5 }}>{d.summary}</span>
                <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 7 }}>
                  {Object.entries(d.patterns || {}).filter(([, v]) => v > 0).map(([k, v]) => (
                    <span key={k} style={{
                      fontSize: 11.5, fontWeight: 700, padding: "2px 9px", borderRadius: 10,
                      background: v >= 3 ? C.red : v === 2 ? C.blue : C.line,
                      color: v >= 2 ? "#fff" : C.ink,
                    }}>
                      {patternHe[k]} {"●".repeat(v)}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 14 }}>
            <Btn primary disabled={!!busy} onClick={() => generate()}>
              {busy === "generate" ? "בונה אימונים…" : editingWeekId ? "בנה מחדש ועדכן שבוע" : "בנה מחדש"}
            </Btn>
          </div>
        </Card>
      )}

      {/* step 3 */}
      {workouts && (
        <>
          <h2 style={{ fontSize: 17, margin: "22px 0 6px" }}>
            <Plate color={C.red} />שלב 3 — האימונים העצמאיים שלך
          </h2>
          <div style={{ marginBottom: 16 }}>
            {workouts.weekSummary && (
              <p style={{ fontSize: 14, color: C.sub, lineHeight: 1.6, margin: "0 0 10px" }}>{workouts.weekSummary}</p>
            )}
            {workouts.weekRationale && (
              <>
                <button
                  onClick={() => setWeekWhyOpen((v) => !v)}
                  style={{
                    fontFamily: "inherit", fontWeight: 700, fontSize: 12,
                    padding: "4px 14px", borderRadius: 6,
                    border: `1.5px solid ${C.blue}`, background: "transparent", color: C.blue,
                    cursor: "pointer", letterSpacing: 0.3,
                  }}
                >
                  למה חילקתי ככה?  {weekWhyOpen ? "▲" : "▼"}
                </button>
                {weekWhyOpen && (
                  <div style={{
                    marginTop: 10, padding: "14px 16px",
                    background: C.blueSoft, borderRadius: 8,
                    borderInlineStart: `3px solid ${C.blue}`,
                    fontSize: 13.5, color: C.blue, lineHeight: 1.8,
                  }}>
                    {workouts.weekRationale}
                  </div>
                )}
              </>
            )}
          </div>
          {(workouts.independentWorkouts || []).map((w) => {
            const cs = getChatState(w.day);
            return (
              <WorkoutCard
                key={w.day}
                w={w}
                chatMessages={cs.messages}
                chatBusy={cs.busy}
                chatOpen={cs.open}
                onToggleChat={() => toggleChat(w.day)}
                onSendChat={(text) => sendChat(w.day, text)}
                dayLog={currentWeekLogs[w.day] || {}}
                onSaveLog={(section, field, value) => saveLog(activeWeekId, w.day, section, field, value)}
                onExplicitSave={onExplicitSave}
                onCheckPR={checkPR}
              />
            );
          })}

          {/* group day logs */}
          {(workouts.week || []).filter((d) => d.type === "קבוצה").map((d) => {
            const analysisDay = (analysis?.days || []).find((ad) => ad.day === d.day);
            const groupWorkout = buildGroupWorkout(analysisDay);
            return (
              <Card key={d.day} accent={C.blue}>
                <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>
                  {d.day}
                  {d.source && <span style={{ fontWeight: 400, color: C.sub, fontSize: 13, marginRight: 6 }}> — {d.source}</span>}
                </div>
                {analysisDay?.summary && (
                  <p style={{ fontSize: 12.5, color: C.sub, margin: "0 0 8px", lineHeight: 1.5 }}>{analysisDay.summary}</p>
                )}
                {groupWorkout ? (
                  <WorkoutLogPanel
                    workout={groupWorkout}
                    dayLog={currentWeekLogs[d.day] || {}}
                    onSave={(section, field, value) => saveLog(activeWeekId, d.day, section, field, value)}
                    onExplicitSave={onExplicitSave}
                  />
                ) : (
                  <GroupFlatLog
                    log={currentWeekLogs[d.day]?.GROUP}
                    onChange={(field, value) => saveLog(activeWeekId, d.day, "GROUP", field, value)}
                    onExplicitSave={onExplicitSave}
                  />
                )}
              </Card>
            );
          })}

          {/* week-level chat */}
          <div style={{ marginTop: 10, marginBottom: 14 }}>
            <div style={{
              background: C.card, border: `1.5px solid ${C.line}`,
              borderInlineStart: `5px solid ${C.blue}`,
              borderRadius: weekChat.open ? "10px 10px 0 0" : 10,
              padding: "12px 18px",
              display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10,
            }}>
              <div>
                <span style={{ fontWeight: 800, fontSize: 14 }}>שיחה על השבוע כולו</span>
                <span style={{ fontSize: 12.5, color: C.sub, marginRight: 10 }}>שאל על מבנה השבוע, בקש לשנות ימים, ועוד</span>
              </div>
              <Btn small primary={weekChat.open} onClick={() => setWeekChat((p) => ({ ...p, open: !p.open }))}>
                {weekChat.open ? "סגור ↑" : "שוחח על השבוע ↓"}
              </Btn>
            </div>
            {weekChat.open && (
              <ChatArea
                messages={weekChat.messages} busy={weekChat.busy}
                placeholder="למשל: תזיז את האימון העצמאי ליום רביעי, תוסיף יותר עבודת רגליים…"
                emptyText="שאל על מבנה השבוע כולו, בקש לשנות ימים, להחליף תרגילים, או לקבל הסבר על הבחירות."
                onSend={sendWeekChat}
              />
            )}
          </div>
          <Btn small onClick={planNextWeek}>📅 תכנן שבוע הבא</Btn>
        </>
      )}
    </>
  );
}
