import { buildCoachMemoryContext } from "../lib/coachMemory.js";
import { buildMovementLibraryContext } from "../lib/movementLibrary.js";

// צ'אט מתמשך עם "המאמן" — לא קשור ליום/שבוע ספציפי, אלא שיחה כללית שמכירה
// את המתאמן דרך הזיכרון המצטבר ואת ההיסטוריה האחרונה שלו.
export function buildCoachChatSystemPrompt({ coachMemory, recentWorkouts, profile }) {
  const memCtx = buildCoachMemoryContext(coachMemory);
  const recentText = (recentWorkouts || []).slice(0, 8).map((w) => {
    const moves = (w.movements || []).map((m) => `${m.name} ${m.scheme || ""} ${m.load || ""}`.trim()).join(", ");
    return `- ${new Date(w.loggedAt).toLocaleDateString("he-IL")} | ${w.format}${w.rxOrScaled ? ` (${w.rxOrScaled})` : ""}: ${moves || w.title}${w.result ? ` → ${w.result.value}` : ""}${w.athleteNotes ? ` | הערה: ${w.athleteNotes}` : ""}`;
  }).join("\n") || "אין עדיין אימונים מתועדים.";

  const rmsText = profile?.rms
    ? Object.entries(profile.rms).filter(([, v]) => v).map(([k, v]) => `${k}: ${v} ק"ג`).join(", ")
    : "";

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
