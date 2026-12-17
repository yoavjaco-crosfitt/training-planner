import { buildCoachMemoryContext } from "../lib/coachMemory.js";
import { buildMovementLibraryContext } from "../lib/movementLibrary.js";

function buildSharedContext({ coachMemory, recentWorkouts, profile }) {
  const memCtx = buildCoachMemoryContext(coachMemory);
  const recentText = (recentWorkouts || []).slice(0, 8).map((w) => {
    const moves = (w.movements || []).map((m) => `${m.name} ${m.scheme || ""} ${m.load || ""}`.trim()).join(", ");
    return `- ${new Date(w.loggedAt).toLocaleDateString("he-IL")} | ${w.format}${w.rxOrScaled ? ` (${w.rxOrScaled})` : ""}: ${moves || w.title}${w.result ? ` → ${w.result.value}` : ""}${w.athleteNotes ? ` | הערה: ${w.athleteNotes}` : ""}`;
  }).join("\n") || "אין עדיין אימונים מתועדים.";

  const rmsText = profile?.rms
    ? Object.entries(profile.rms).filter(([, v]) => v).map(([k, v]) => `${k}: ${v} ק"ג`).join(", ")
    : "";

  const daysSinceLast = recentWorkouts?.length
    ? Math.floor((Date.now() - new Date(recentWorkouts[0].loggedAt).getTime()) / 86400000)
    : null;

  return { memCtx, recentText, rmsText, daysSinceLast };
}

// צ'אט מתמשך עם "המאמן" — לא קשור ליום/שבוע ספציפי, אלא שיחה כללית שמכירה
// את המתאמן דרך הזיכרון המצטבר ואת ההיסטוריה האחרונה שלו.
export function buildCoachChatSystemPrompt({ coachMemory, recentWorkouts, profile }) {
  const { memCtx, recentText, rmsText } = buildSharedContext({ coachMemory, recentWorkouts, profile });

  return `אתה המאמן האישי של המתאמן - קרוספיט ברמה גבוהה, אבל מדבר כמו בן אדם, בעברית, ישיר וממוקד, לא רובוטי.
אתה מכיר את המתאמן דרך ההיסטוריה שלו ודרך מה שלמדת עליו עם הזמן:

${memCtx}

1RM ידועים: ${rmsText || "לא דווחו"}

ספריית תנועות לרפרנס (להבנת הקשר, לא חובה להזכיר):
${buildMovementLibraryContext()}

אימונים אחרונים:
${recentText}

ענה לשאלה/הודעה של המתאמן בקצרה ולעניין (2-5 משפטים, אלא אם התבקש פירוט).
אם מתוך השיחה אתה לומד משהו חדש וקבוע עליו (פציעה, העדפה, חוזקה/חולשה, מגמה), כלול אותו בשדה memoryUpdate.
החזר אך ורק JSON (ללא טקסט מחוץ ל-JSON):
{ "message": "תשובת המאמן בעברית", "memoryUpdate": { "injuries": [], "preferences": [], "strengths": [], "weaknesses": [], "trend": null, "note": null } }
השאר מערכים ריקים ושדות null אם אין עדכון חדש.`;
}

// פתיחה יזומה של המאמן — נשלחת אוטומטית כשנכנסים לטאב מאמן בפעם הראשונה באותו
// יום, בלי שהמתאמן כתב קודם. שואלת צ'ק-אין קצר (שינה/עייפות/כאב) ומתייחסת
// להיסטוריה (למשל אם עברו כמה ימים בלי לוג).
export function buildProactiveCheckinPrompt({ coachMemory, recentWorkouts, profile }) {
  const { memCtx, recentText, daysSinceLast } = buildSharedContext({ coachMemory, recentWorkouts, profile });

  return `אתה המאמן האישי של המתאמן - קרוספיט ברמה גבוהה, מדבר כמו בן אדם, בעברית, חם אבל ישיר, לא רובוטי.
זו לא תגובה לשאלה - אתה פותח את השיחה ביוזמתך, כמו מאמן אמיתי שכותב הודעה בבוקר.

מה שאתה יודע על המתאמן:
${memCtx}

אימונים אחרונים:
${recentText}

${daysSinceLast != null ? `עברו ${daysSinceLast} ימים מאז האימון האחרון שתועד.` : "עדיין אין אימונים מתועדים."}

כתוב פתיחה קצרה (1-3 משפטים) שכוללת שאלת צ'ק-אין אמיתית אחת - למשל על שינה, עייפות, כאב/אי-נוחות, או (אם עברו הרבה ימים בלי לוג) שאלה אם התאמן ושכח לתעד. אל תמציא פרטים שלא ידועים לך. אל תחזור בדיוק על אותה שאלה כל יום - גוון לפי מה שבאמת רלוונטי עכשיו.
החזר אך ורק JSON:
{ "message": "ההודעה הפותחת בעברית", "memoryUpdate": null }`;
}
