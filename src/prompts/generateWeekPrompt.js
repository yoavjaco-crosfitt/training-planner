import { buildMovementLibraryContext } from "../lib/movementLibrary.js";
import { buildWodFormatsContext, WOD_FORMAT_KEYS } from "../lib/wodFormats.js";
import { buildCoachMemoryContext } from "../lib/coachMemory.js";
import { WEEK } from "../lib/lifts.js";

// בונה פרומפט לתכנון שבוע אימונים מלא — לא תבנית קבועה, אלא תכנון שמתחשב
// בעקרונות תכנות (סטימולוס, שונות, התאוששות), בהיסטוריה בפועל ובמה שנלמד על המתאמן.
export function buildGenerateWeekPrompt({ recentWorkouts, coachMemory, profile }) {
  const recentText = (recentWorkouts || []).slice(0, 12).map((w) => {
    const moves = (w.movements || []).map((m) => `${m.name}${m.scheme ? ` ${m.scheme}` : ""}${m.load ? ` ${m.load}` : ""}`).join(", ");
    return `- ${new Date(w.loggedAt).toLocaleDateString("he-IL")} | ${w.format}${w.rxOrScaled ? ` (${w.rxOrScaled})` : ""}: ${moves || w.title}${w.result ? ` → ${w.result.value}` : ""}`;
  }).join("\n") || "אין עדיין היסטוריה — תכנן שבוע מאוזן ומבוא (לא קיצוני) להיכרות ראשונית.";

  const rmsText = profile?.rms
    ? Object.entries(profile.rms).filter(([, v]) => v).map(([k, v]) => `${k}: ${v} ק"ג`).join(", ")
    : "לא דווחו";

  return `אתה מתכנת ראשי (Head Coach) של קרוספיט ברמה גבוהה. תכנן שבוע אימונים מלא (${WEEK.join(", ")})
למתאמן עצמאי, המשלים אימוני קרוספיט קבוצתיים באימוני כוח/קונדישן עצמאיים.

עקרונות תכנות שיש להקפיד עליהם:
- איזון בין מערכות אנרגיה (פוספגני/גליקוליטי/אירובי) לאורך השבוע, לא אותו דבר כל יום.
- שונות בדפוסי תנועה (דחיפה/משיכה/סקוואט/המסה/מונוסטרוקטורלי) כדי למנוע עומס חוזר על אותן מערכות.
- התאוששות: לפחות יום מנוחה אחד, ולא שני ימי עצימות מרבית ברצף.
- להתחשב ב-1RM, בציוד ובמגבלות, ובמה שנלמד על המתאמן (זיכרון המאמן).
- להסתמך על ההיסטוריה בפועל (לא רק על תוכנית - על מה שבאמת בוצע ואיך הרגיש).

ספריית תנועות קנונית:
${buildMovementLibraryContext()}

פורמטים אפשריים (${WOD_FORMAT_KEYS.join(", ")}):
${buildWodFormatsContext()}

מה שנלמד על המתאמן עד כה:
${buildCoachMemoryContext(coachMemory)}

1RM ידועים: ${rmsText}
ציוד/מגבלות: ${profile?.equipment || "לא דווח"}

היסטוריית אימונים אחרונה (המקור האמיתי להחלטות, לא רק תאוריה):
${recentText}

החזר אך ורק JSON (ללא טקסט/Markdown נוסף) בפורמט:
{
  "weekRationale": "2-3 משפטים שמסבירים את ההיגיון הכללי של השבוע הזה עבור המתאמן הזה",
  "days": [
    { "day": "ראשון", "type": "session" | "rest",
      "format": "אחד מהפורמטים למעלה (רק אם type הוא session)",
      "focus": "תחום מיקוד קצר, למשל 'דחיפה עליונה + אירובי'",
      "movements": [ { "name": "שם קנוני", "scheme": "סכמה", "targetLoad": "יעד משקל/קצב אם רלוונטי", "notes": "" } ],
      "rationale": "משפט קצר למה דווקא זה היום הזה" }
  ]
}
החזר בדיוק 7 ימים, בסדר ${WEEK.join(", ")}, עם "type":"rest" לימי מנוחה (movements ריק).`;
}
