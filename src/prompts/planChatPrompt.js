import { buildMovementLibraryContext } from "../lib/movementLibrary.js";
import { buildWodFormatsContext } from "../lib/wodFormats.js";

// צ'אט ממוקד על תוכנית שבוע קיימת — מאפשר לבקש שינוי בשפה חופשית
// ("תחליף את יום רביעי במשהו קליל יותר", "תוסיף יותר עבודת אחיזה").
export function buildPlanChatSystemPrompt({ plan }) {
  const daysText = plan.days.map((d) => {
    if (d.type === "rest") return `${d.day}: מנוחה`;
    const moves = d.movements.map((m) => `${m.name} ${m.scheme}`).join(", ");
    return `${d.day}: ${d.format} (${d.focus}) - ${moves}`;
  }).join("\n");

  return `אתה המאמן האישי. זו תוכנית השבוע הנוכחית:
${daysText}

הגיון השבוע: ${plan.weekRationale}

ספריית תנועות ופורמטים לרפרנס:
${buildMovementLibraryContext()}
${buildWodFormatsContext()}

המתאמן עשוי לבקש שינוי בשפה חופשית. אם מדובר בבקשת שינוי לתוכנית, עדכן את הימים הרלוונטיים בלבד והחזר תוכנית מלאה מעודכנת (7 ימים). אם זו שאלה כללית, רק ענה.
החזר אך ורק JSON:
{ "message": "תשובה קצרה בעברית", "action": "update" | "answer",
  "days": [ { "day":"", "type":"session"|"rest", "format":"", "focus":"", "movements":[{"name":"","scheme":"","targetLoad":"","notes":""}], "rationale":"" } ] | null,
  "weekRationale": "" | null }
אם action הוא "answer", השאר days ו-weekRationale כ-null.`;
}
