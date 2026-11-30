import { C } from "../lib/theme.js";
import { LIFTS } from "../lib/lifts.js";
import { Card, Btn, Plate } from "../components/Atoms.jsx";
import { LiftChart, LIFT_COLORS } from "../components/LiftChart.jsx";

export function AnalysisTab({ liftHistory, profile, coachSummary, coachBusy, generateCoachSummary }) {
  const prHistory = profile.prHistory || [];

  // Trend: compare last vs. first logged kg
  const getTrend = (sessions) => {
    const logged = sessions.filter((s) => s.loggedKg);
    if (logged.length < 2) return null;
    const first = logged[0].loggedKg, last = logged[logged.length - 1].loggedKg;
    if (last - first >= 5) return "מתקדם";
    if (first - last >= 5) return "יורד";
    return "תקוע";
  };
  const trendColor = (t) => t === "מתקדם" ? C.green : t === "יורד" ? C.red : C.sub;

  // Stall flag: last 2 or more sessions felt "קשה" or "נכשלתי"
  const isStalling = (sessions) => {
    const withFeel = sessions.filter((s) => s.feeling);
    if (withFeel.length < 2) return false;
    return withFeel.slice(-2).every((s) => s.feeling === "קשה" || s.feeling === "נכשלתי");
  };

  const trackedLifts = LIFTS.filter((l) => profile.rms[l] || liftHistory[l]?.length);
  const anyData = trackedLifts.length > 0;

  return (
    <>
      <h2 style={{ fontSize: 17, margin: "0 0 16px", fontWeight: 900 }}>
        <Plate color={C.blue} />ניתוח ביצועים
      </h2>

      {/* PR history strip */}
      {prHistory.length > 0 && (
        <Card accent={C.green}>
          <h3 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 800, color: C.green }}>היסטוריית שיאים</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {prHistory.slice(0, 10).map((pr, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}>
                <span style={{ color: C.sub, minWidth: 70 }}>{pr.date}</span>
                <span style={{ fontWeight: 700, minWidth: 120 }}>{pr.lift}</span>
                <span style={{ color: C.sub }}>{pr.oldRM > 0 ? `${pr.oldRM} → ` : ""}<strong style={{ color: C.green }}>{pr.newRM} ק"ג</strong></span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Coach summary */}
      <Card accent={C.blue}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: coachSummary || coachBusy ? 12 : 0, flexWrap: "wrap", gap: 8 }}>
          <span style={{ fontWeight: 800, fontSize: 14 }}>סיכום מאמן</span>
          <Btn small disabled={coachBusy || !anyData} onClick={() => generateCoachSummary(liftHistory)}>
            {coachBusy ? "מנתח..." : coachSummary ? "רענן" : "נתח"}
          </Btn>
        </div>
        {coachBusy && (
          <p style={{ margin: 0, fontSize: 13.5, color: C.sub, fontStyle: "italic" }}>המאמן בודק את הנתונים...</p>
        )}
        {coachSummary && !coachBusy && (
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.75, color: C.ink }}>{coachSummary}</p>
        )}
        {!coachSummary && !coachBusy && (
          <p style={{ margin: 0, fontSize: 13, color: C.sub }}>{anyData ? "לחץ על \"נתח\" לקבלת פרשנות מאמן." : "תעד כמה אימונים ואז קבל פרשנות מאמן."}</p>
        )}
      </Card>

      {!anyData && (
        <Card>
          <p style={{ margin: 0, color: C.sub, lineHeight: 1.7 }}>
            עוד אין מספיק נתונים לניתוח. לאחר שתתעד כמה אימונים, הטבלה תתמלא בנתוני מגמה, תחושות ושיאים לכל ליפט.
          </p>
        </Card>
      )}

      {trackedLifts.map((lift) => {
        const sessions = liftHistory[lift] || [];
        const current1RM = parseFloat(profile.rms[lift]) || null;
        const trend = getTrend(sessions);
        const stalling = isStalling(sessions);
        const lastPR = prHistory.find((pr) => pr.lift === lift);
        const lastLogged = sessions.filter((s) => s.loggedKg).slice(-1)[0];
        const color = LIFT_COLORS[lift] || C.blue;

        // Variation breakdown: group by variation name, count sessions + max logged
        const variationMap = {};
        sessions.forEach((s) => {
          const v = s.variation || lift;
          if (!variationMap[v]) variationMap[v] = { count: 0, maxKg: null };
          variationMap[v].count++;
          if (s.loggedKg && (!variationMap[v].maxKg || s.loggedKg > variationMap[v].maxKg)) {
            variationMap[v].maxKg = s.loggedKg;
          }
        });
        const variations = Object.entries(variationMap);
        const multiVariation = variations.length > 1 || (variations.length === 1 && variations[0][0] !== lift);

        return (
          <Card key={lift} accent={color}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
              <div>
                <span style={{ fontWeight: 900, fontSize: 15 }}>{lift}</span>
                {trend && (
                  <span style={{ marginRight: 10, fontSize: 12, fontWeight: 700, color: trendColor(trend) }}>
                    {trend === "מתקדם" ? "↑ " : trend === "יורד" ? "↓ " : "→ "}{trend}
                  </span>
                )}
                {!trend && sessions.length > 0 && (
                  <span style={{ marginRight: 10, fontSize: 12, color: C.sub }}>אין מספיק נתונים</span>
                )}
              </div>
              <div style={{ display: "flex", gap: 14, fontSize: 13, alignItems: "center" }}>
                {current1RM && <span><span style={{ color: C.sub }}>1RM: </span><strong>{current1RM} ק"ג</strong></span>}
                {lastLogged && <span><span style={{ color: C.sub }}>אחרון: </span><strong>{lastLogged.loggedKg} ק"ג</strong></span>}
                {lastPR && <span style={{ color: C.green, fontSize: 12 }}>🏆 {lastPR.date}</span>}
              </div>
            </div>

            {multiVariation && (
              <div style={{ fontSize: 11.5, color: C.sub, marginBottom: 8, lineHeight: 1.6 }}>
                {variations.map(([v, info]) => (
                  <span key={v} style={{ marginInlineEnd: 12 }}>
                    <span style={{ fontWeight: 600, color: C.ink }}>{v}</span>
                    {` ×${info.count}`}
                    {info.maxKg ? ` (עד ${info.maxKg} ק"ג)` : ""}
                  </span>
                ))}
              </div>
            )}

            {stalling && (
              <div style={{ background: C.amberSoft, border: `1px solid ${C.amber}`, borderRadius: 6, padding: "6px 10px", fontSize: 12.5, color: C.amber, fontWeight: 700, marginBottom: 8 }}>
                ⚠️ הליפט הרגיש "קשה" או "נכשלתי" בשתי סשנים אחרונות — ייתכן שיש פלטו. שקול להוריד עצימות.
              </div>
            )}

            {(() => {
              const chartPoints = sessions
                .filter((s) => s.loggedKg)
                .map((s) => ({ kg: s.loggedKg, shortDate: s.date ? s.date.slice(0, 5) : "", date: s.date, variation: s.variation, feeling: s.feeling }));
              if (chartPoints.length < 2) return null;
              return (
                <div style={{ marginBottom: 10 }}>
                  <LiftChart lift={lift} points={chartPoints} />
                </div>
              );
            })()}

            {sessions.length === 0 && !current1RM && (
              <p style={{ margin: 0, fontSize: 12.5, color: C.sub }}>אין נתוני אימון עדיין.</p>
            )}
            {sessions.length === 0 && current1RM && (
              <p style={{ margin: 0, fontSize: 12.5, color: C.sub }}>1RM מוגדר — עדיין לא תועד אימון עם ליפט זה.</p>
            )}
            {sessions.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {sessions.slice(-6).map((s, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, fontSize: 12.5, alignItems: "center", flexWrap: "wrap" }}>
                    <span style={{ color: C.sub, minWidth: 68 }}>{s.date}</span>
                    {s.variation && s.variation !== lift && (
                      <span style={{ fontSize: 11, color: C.sub, fontStyle: "italic", minWidth: 0 }}>{s.variation}</span>
                    )}
                    <span style={{ color: C.sub }}>מתוכנן: {s.plannedKg ? `${s.plannedKg} ק"ג` : "—"}</span>
                    <span style={{ fontWeight: s.loggedKg ? 700 : 400, color: s.loggedKg ? C.ink : C.sub }}>
                      בפועל: {s.loggedKg ? `${s.loggedKg} ק"ג` : "—"}
                    </span>
                    {s.feeling && (
                      <span style={{
                        fontSize: 11, fontWeight: 700, padding: "2px 7px", borderRadius: 8,
                        background: s.feeling === "קל" ? C.greenSoft : s.feeling === "נכשלתי" ? C.redSoft : s.feeling === "קשה" ? C.amberSoft : C.blueSoft,
                        color: s.feeling === "קל" ? C.green : s.feeling === "נכשלתי" ? C.red : s.feeling === "קשה" ? C.amber : C.blue,
                      }}>{s.feeling}</span>
                    )}
                  </div>
                ))}
                {sessions.length > 6 && (
                  <p style={{ margin: "4px 0 0", fontSize: 11.5, color: C.sub }}>ועוד {sessions.length - 6} אימונים קודמים</p>
                )}
              </div>
            )}
          </Card>
        );
      })}
    </>
  );
}
