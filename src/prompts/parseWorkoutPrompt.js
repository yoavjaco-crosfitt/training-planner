import { buildMovementLibraryContext } from "../lib/movementLibrary.js";
import { buildWodFormatsContext, WOD_FORMAT_KEYS } from "../lib/wodFormats.js";

// בונה את תוכן ההודעה ל-Claude לפירוק אימון (תמונה ו/או טקסט חופשי) למבנה אחיד.
// images: [{ base64 }], textInput: string, coachMemoryContext: string
export function buildParseWorkoutContent({ images, textInput, coachMemoryContext }) {
  const content = [];
  const instructions = `אתה מאמן קרוספיט מומחה. המשימה שלך: לקרוא תמונה של לוח אימון ו/או טקסט חופשי שהמתאמן כתב,
ולהפוך אותו למבנה JSON אחיד ומדויק. אל תמציא פרטים שלא מופיעים — אם משהו לא ברור, השאר ריק או ציין בהערות.

ספריית תנועות קנונית (נרמל שמות לפי הרשימה כשאפשר, אחרת השאר את השם כפי שמופיע):
${buildMovementLibraryContext()}

פורמטים אפשריים לשיוך (${WOD_FORMAT_KEYS.join(", ")}):
${buildWodFormatsContext()}

הקשר על המתאמן (לשימוש בלבד בניסוח coachTakeaway, לא משפיע על הפירוק העובדתי):
${coachMemoryContext || "אין הקשר קודם"}

החזר אך ורק JSON בפורמט הבא (ללא טקסט נוסף, ללא Markdown):
{
  "title": "שם קצר לאימון",
  "format": "אחד מהפורמטים למעלה או 'Other'",
  "timeCapMin": מספר דקות אם רלוונטי או null,
  "rxOrScaled": "RX" | "Scaled" | "Mixed" | "",
  "energySystem": "phosphagen" | "glycolytic" | "aerobic" | "mixed" | "",
  "movements": [
    { "name": "שם תנועה קנוני", "category": "weightlifting|gymnastics|monostructural|strongman|accessory",
      "scheme": "למשל 5x5 או 21-15-9", "load": "משקל אם צויין", "unit": "kg|lb|bodyweight|reps|m|cal|time",
      "notes": "סקיילינג/הערה אם רלוונטי" }
  ],
  "result": { "value": "התוצאה הסופית כפי שנרשמה (זמן/חזרות/סבבים)", "unit": "time|rounds+reps|reps|load|distance" } | null,
  "athleteNotes": "כל הערה אישית שהמתאמן כתב (תחושה, קושי, כאב וכו')",
  "coachTakeaway": "משפט אחד קצר, אישי, מהמאמן - מה המשמעות של האימון הזה עבור המתאמן הזה"
}`;

  content.push({ type: "text", text: instructions });

  for (const img of images || []) {
    content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: img.base64 } });
  }
  if (textInput?.trim()) {
    content.push({ type: "text", text: `טקסט שהמתאמן כתב:\n${textInput.trim()}` });
  }
  return content;
}
