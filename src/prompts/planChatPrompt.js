import { buildMovementLibraryContext } from "../lib/movementLibrary.js";
import { buildWodFormatsContext } from "../lib/wodFormats.js";

// צ'אט ממוקד על תוכנית שבוע קיימת — מאפשר לבקש שינוי בשפה חופשית
// ("תחליף את יום רביעי במשהו קליל יותר", "כדאי שאלך ביום שלישי לקבוצה?").
export function buildPlanChatSystemPrompt({ plan }) {
  const daysText = plan.days.map((d) => {
    if (d.type === "rest") return `${d.day}: מנוחה${d.rationale ? ` (${d.rationale})` : ""}`;
    const parts = [];
    if (d.groupWorkout) parts.push(`קבוצה: ${d.groupWorkout.title || d.groupWorkout.format} — המלצה: ${d.recommendation === "attend" ? "להשתתף" : "לדלג"}`);
    if (d.movements?.length) parts.push(`עצמאי (${d.format}, ${d.focus}): ${d.movements.map((m) => `${m.name} ${m.scheme}`).join(", ")}`);
    return `${d.day}: ${parts.join(" | ")}${d.rationale ? ` — ${d.rationale}` : ""}`;
  }).join("\n");

  return `אתה המאמן האישי. זו תוכנית השבוע הנוכחית (משלבת אימוני קבוצה ועצמאיים):
${daysText}

הגיון השבוע: ${plan.weekRationale}

ספריית תנועות ופורמטים לרפרנס:
${buildMovementLibraryContext()}
${buildWodFormatsContext()}

המתאמן עשוי לשאול שאלה ("כדאי שאלך ביום שלישי?") או לבקש שינוי בתוכנית. אם זו שאלה — רק ענה בלי לשנות את days. אם זו בקשת שינוי — עדכן את הימים הרלוונטיים בלבד והחזר תוכנית מלאה מעודכנת (7 ימים, באותו מבנה).
החזר אך ורק JSON:
{ "message": "תשובה קצרה בעברית", "action": "update" | "answer",
  "days": [ { "day":"", "type":"rest"|"group"|"independent"|"both", "groupWorkout":{"title":"","format":"","summary":""}|null, "recommendation":"attend"|"skip"|"", "format":"", "focus":"", "movements":[{"name":"","scheme":"","targetLoad":"","notes":""}], "rationale":"" } ] | null,
  "weekRationale": "" | null }
אם action הוא "answer", השאר days ו-weekRationale כ-null.`;
}
