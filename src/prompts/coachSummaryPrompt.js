import { CYCLE_LIFTS, LIFTS } from "../lib/lifts.js";

// Builds the prompt for the Hebrew "coach summary" paragraph shown in the Analysis tab.
export function buildCoachSummaryPrompt({ profile, liftHistory }) {
  const cycles = profile.cycles || {};
  const cycleLines = CYCLE_LIFTS.map((l) => {
    const c = cycles[l];
    if (!c) return null;
    const cur = profile.rms?.[l];
    return `${l}: שבוע ${c.cycleWeek || 1}/${c.cycleLength || 4}${cur ? `, 1RM ${cur} ק"ג` : ""}`;
  }).filter(Boolean).join("; ");

  const liftLines = LIFTS.filter((l) => liftHistory[l]?.length).map((l) => {
    const sessions = liftHistory[l];
    const logged = sessions.filter((s) => s.loggedKg);
    if (!logged.length) return null;
    const trend = logged.length >= 2 ? logged[logged.length - 1].loggedKg - logged[0].loggedKg : 0;
    const trendStr = trend >= 5 ? "עלייה" : trend <= -5 ? "ירידה" : "יציב";
    const lastThree = logged.slice(-3)
      .map((s) => `${s.date}${s.variation !== l ? ` (${s.variation})` : ""}: ${s.loggedKg}kg${s.feeling ? ` [${s.feeling}]` : ""}`)
      .join(", ");
    const rm = parseFloat(profile.rms?.[l]);
    return `${l} (1RM: ${rm || "?"}): ${logged.length} סשנים, מגמה ${trendStr} | אחרון: ${lastThree}`;
  }).filter(Boolean).join("\n");

  const prLines = (profile.prHistory || []).slice(0, 5)
    .map((pr) => `${pr.date} ${pr.lift}: ${pr.oldRM} → ${pr.newRM} ק"ג`).join("; ");

  return `אתה מאמן כוח מנוסה ומקצועי. בהתבסס על הנתונים הבאים, כתוב פסקה אחת עד שתיים בעברית, בקול של מאמן שמדבר לספורטאי שלו — פרש מגמות, שים לב לתחושות, התייחס למיקום במחזור האימונים הנוכחי, ותן כיוון מעשי וברור לשבוע הבא. היה ישיר, תומך ומקצועי.

מחזור נוכחי:
${cycleLines || "לא מוגדר"}

ביצועים אחרונים:
${liftLines || "אין נתונים מתועדים"}

${prLines ? `שיאים אחרונים: ${prLines}` : ""}

כתוב פסקה אחת עד שתיים. אל תשתמש בכותרות או רשימות — רק פסקה רציפה.`;
}
