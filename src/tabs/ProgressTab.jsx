import { useMemo } from "react";
import { C } from "../lib/theme.js";
import { LIFTS, dateSortKey } from "../lib/lifts.js";
import { Card, Plate } from "../components/Atoms.jsx";
import { LiftChart, LIFT_COLORS } from "../components/LiftChart.jsx";

export function ProgressTab({ liftHistory, profile }) {
  // One point per date per lift: the max ACTUAL logged kg that date (never the planned number),
  // from independent sessions AND group-class days alike.
  const progressData = useMemo(() => {
    const data = {};
    LIFTS.forEach((lift) => {
      const logged = (liftHistory[lift] || []).filter((s) => s.loggedKg);
      if (!logged.length) return;
      const byDate = {};
      logged.forEach((s) => {
        const cur = byDate[s.date];
        if (!cur || s.loggedKg > cur.kg) {
          byDate[s.date] = { kg: s.loggedKg, variation: s.variation, feeling: s.feeling, source: s.source };
        }
      });
      data[lift] = Object.entries(byDate)
        .sort(([a], [b]) => dateSortKey(a).localeCompare(dateSortKey(b)))
        .map(([date, v]) => ({ date, shortDate: date.slice(0, 5), ...v }));
    });
    return data;
  }, [liftHistory]);

  const liftKeys = LIFTS.filter((l) => progressData[l]?.length);
  const hasData = liftKeys.length > 0;

  return (
    <>
      <h2 style={{ fontSize: 17, margin: "0 0 4px", fontWeight: 900 }}>
        <Plate color={C.blue} />התקדמות לאורך זמן
      </h2>
      <p style={{ fontSize: 12.5, color: C.sub, margin: "0 0 16px", lineHeight: 1.6 }}>
        הגרפים מציגים רק משקלים שתיעדת בפועל (לא משקלים מתוכננים) — מאימונים עצמאיים וגם מימי קבוצה. עברו עם העכבר / הקישו על נקודה לפרטים מלאים; * ליד המספר מציין תרגיל שונה מהשם הראשי (למשל Power Clean תחת Clean).
      </p>
      {!hasData && (
        <Card>
          <p style={{ margin: 0, color: C.sub, lineHeight: 1.7 }}>
            עוד אין משקלים מתועדים בפועל. תעד תוצאה אחרי כל אימון (כפתור "שמור תיעוד") כדי שהגרפים יתמלאו בנתונים אמיתיים.
          </p>
        </Card>
      )}
      {liftKeys.map((lift) => {
        const points = progressData[lift];
        const color = LIFT_COLORS[lift] || C.blue;
        const latest = points[points.length - 1];
        const first = points[0];
        const delta = points.length > 1 ? latest.kg - first.kg : null;
        const current1RM = parseFloat(profile.rms[lift]) || null;
        const independentCount = points.filter((p) => p.source === "independent").length;
        const groupCount = points.filter((p) => p.source === "group").length;
        const variations = [...new Set(points.map((p) => p.variation).filter((v) => v !== lift))];
        return (
          <Card key={lift} accent={color}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, flexWrap: "wrap", gap: 8 }}>
              <span style={{ fontWeight: 800, fontSize: 15 }}>{lift}</span>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                {delta !== null && (
                  <span style={{ fontSize: 13, fontWeight: 700, color: delta >= 0 ? C.green : C.red }}>
                    {delta >= 0 ? "+" : ""}{delta} ק"ג
                  </span>
                )}
                <span style={{ fontSize: 14, fontWeight: 900, color }}>{latest.kg} ק"ג</span>
                {current1RM > 0 && (
                  <span style={{ fontSize: 12, color: C.sub }}>({Math.round((latest.kg / current1RM) * 100)}% מ-1RM)</span>
                )}
              </div>
            </div>
            <div style={{ fontSize: 11.5, color: C.sub, marginBottom: 8, lineHeight: 1.6 }}>
              {points.length} נקוד{points.length === 1 ? "ה" : "ות"} נתונים
              {independentCount > 0 && groupCount > 0 && ` (${independentCount} מעצמאי · ${groupCount} מקבוצה)`}
              {groupCount > 0 && independentCount === 0 && ` (כולן מימי קבוצה)`}
              {variations.length > 0 && ` · וריאציות: ${variations.join(", ")}`}
            </div>
            {points.length === 1
              ? <p style={{ margin: 0, fontSize: 12.5, color: C.sub }}>נקודת נתונים אחת — הגרף יופיע לאחר תיעוד נוסף.</p>
              : <LiftChart lift={lift} points={points} />
            }
          </Card>
        );
      })}
      {hasData && liftKeys.length < LIFTS.length && (
        <Card>
          <p style={{ margin: 0, fontSize: 12.5, color: C.sub, lineHeight: 1.7 }}>
            ליפטים נוספים שעדיין אין להם תיעוד בפועל: {LIFTS.filter((l) => !liftKeys.includes(l)).join(", ")}.
          </p>
        </Card>
      )}
    </>
  );
}
