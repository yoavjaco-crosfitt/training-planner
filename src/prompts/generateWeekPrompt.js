import { buildMovementLibraryContext } from "../lib/movementLibrary.js";
import { buildWodFormatsContext, WOD_FORMAT_KEYS } from "../lib/wodFormats.js";
import { buildCoachMemoryContext } from "../lib/coachMemory.js";
import { WEEK } from "../lib/lifts.js";

// בונה את תוכן ההודעה ל-Claude לתכנון שבוע משולב (קבוצה + עצמאי). אם סופקו
// תמונות/טקסט של לוח האימונים הקבוצתיים של החדר לשבוע הקרוב, ה-AI קורא אותם,
// מחליט לכל יום אם להמליץ להשתתף או לדלג, ובונה סביב זה (ולסביב ימי המנוחה)
// את האימונים העצמאיים המשלימים. בלי קלט קבוצתי — בונה שבוע עצמאי מלא כרגיל.
export function buildGenerateWeekContent({ groupImages, groupText, recentWorkouts, coachMemory, profile }) {
  const recentText = (recentWorkouts || []).slice(0, 12).map((w) => {
    const moves = (w.movements || []).map((m) => `${m.name}${m.scheme ? ` ${m.scheme}` : ""}${m.load ? ` ${m.load}` : ""}`).join(", ");
    return `- ${new Date(w.loggedAt).toLocaleDateString("he-IL")} | ${w.format}${w.rxOrScaled ? ` (${w.rxOrScaled})` : ""}: ${moves || w.title}${w.result ? ` → ${w.result.value}` : ""}`;
  }).join("\n") || "אין עדיין היסטוריה — תכנן שבוע מאוזן ומבוא (לא קיצוני) להיכרות ראשונית.";

  const rmsText = profile?.rms
    ? Object.entries(profile.rms).filter(([, v]) => v).map(([k, v]) => `${k}: ${v} ק"ג`).join(", ")
    : "לא דווחו";

  const hasGroupInput = (groupImages && groupImages.length > 0) || !!groupText?.trim();

  const instructions = `אתה מתכנת ראשי (Head Coach) של קרוספיט ברמה גבוהה. תכנן שבוע אימונים מלא (${WEEK.join(", ")})
למתאמן שמשלב אימוני קרוספיט קבוצתיים בחדר (box) עם אימוני כוח/קונדישן עצמאיים.

${hasGroupInput ? `המתאמן צירף את לוח האימונים הקבוצתיים של החדר לשבוע הקרוב (תמונה ו/או טקסט, למטה).
לכל יום שיש בו אימון קבוצה: נתח את ה-WOD (פורמט, תנועות, דרישות) והחלט אם להמליץ "attend" (להשתתף) או "skip" (לדלג, ולבנות במקום אימון עצמאי/מנוחה) — תוך התחשבות בעומס המצטבר של השבוע, בהיסטוריה, ובמה שנלמד על המתאמן. נמק כל החלטה בקצרה.
סביב ימי הקבוצה (גם כשממליצים "attend" וגם "skip"), תכנן את שאר השבוע: אימונים עצמאיים משלימים (לא חוזרים על אותו גירוי של אימון הקבוצה) וימי מנוחה.` :
`לא סופק לוח אימוני קבוצה — תכנן שבוע עצמאי מלא בעצמך.`}

עקרונות תכנות שיש להקפיד עליהם:
- איזון בין מערכות אנרגיה (פוספגני/גליקוליטי/אירובי) לאורך השבוע.
- שונות בדפוסי תנועה (דחיפה/משיכה/סקוואט/המסה/מונוסטרוקטורלי).
- התאוששות: לפחות יום מנוחה אחד, ולא שני ימי עצימות מרבית ברצף.
- הצעת משקל חכמה: לכל תרגיל כוח עיקרי (Back Squat/Deadlift/Clean/Strict Press/Bench Press/Snatch) חשב targetLoad כ"X ק"ג (Y% מ-1RM)" לפי ה-1RM הידוע של המתאמן ואחוז סביר לסכמה (למשל 5x5→70-75%, 3x3→80-85%, 1RM attempt→90%+). אם אין 1RM ידוע לתרגיל, כתוב "לפי RPE" והסבר קצר.
- להתחשב בציוד ובמגבלות, ובזיכרון המאמן.
- להסתמך על ההיסטוריה בפועל.

ספריית תנועות קנונית:
${buildMovementLibraryContext()}

פורמטים אפשריים (${WOD_FORMAT_KEYS.join(", ")}):
${buildWodFormatsContext()}

מה שנלמד על המתאמן עד כה:
${buildCoachMemoryContext(coachMemory)}

1RM ידועים: ${rmsText}
ציוד/מגבלות: ${profile?.equipment || "לא דווח"}

היסטוריית אימונים אחרונה:
${recentText}

החזר אך ורק JSON (ללא טקסט/Markdown נוסף) בפורמט:
{
  "weekRationale": "2-3 משפטים שמסבירים את ההיגיון הכללי של השבוע הזה",
  "days": [
    { "day": "ראשון",
      "type": "rest" | "group" | "independent" | "both",
      "groupWorkout": { "title": "", "format": "", "summary": "תקציר קצר של ה-WOD הקבוצתי" } | null,
      "recommendation": "attend" | "skip" | "",
      "format": "אחד מהפורמטים למעלה (לחלק העצמאי, אם קיים)",
      "focus": "תחום מיקוד קצר",
      "movements": [ { "name": "שם קנוני", "scheme": "סכמה", "targetLoad": "יעד משקל עם הסבר %1RM או 'לפי RPE'", "notes": "" } ],
      "rationale": "משפט קצר שמסביר את ההחלטה ליום הזה (כולל המלצת attend/skip אם רלוונטי)" }
  ]
}
"type":"group" = רק אימון קבוצה (recommendation="attend", אין movements עצמאיים). "type":"independent" = רק עצמאי (אין groupWorkout). "type":"both" = קבוצה (attend) + תוספת עצמאית קצרה אותו יום. "type":"rest" = יום מנוחה (גם אם הייתה קבוצה והמליצו "skip" בלי תחליף).
החזר בדיוק 7 ימים, בסדר ${WEEK.join(", ")}.`;

  const content = [{ type: "text", text: instructions }];
  for (const img of groupImages || []) {
    content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: img.base64 } });
  }
  if (groupText?.trim()) {
    content.push({ type: "text", text: `לוח אימוני הקבוצה (טקסט):\n${groupText.trim()}` });
  }
  return content;
}
