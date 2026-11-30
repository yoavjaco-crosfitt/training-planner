export const LIFTS = [
  "Back Squat", "Front Squat", "Deadlift", "Strict Press",
  "Bench Press", "Weighted Pull-up", "Clean", "Snatch",
];
export const CYCLE_LIFTS = ["Clean", "Back Squat", "Deadlift", "Strict Press"];
export const PR_LIFTS = ["Back Squat", "Front Squat", "Deadlift", "Strict Press", "Bench Press", "Clean"];

export const WEEK = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

// Map any logged movement name to a canonical LIFTS key.
// Returns null for unknown movements OR movements that must NOT inflate a main lift's numbers.
export function mapLiftToMain(name) {
  if (!name) return null;
  const n = name.toLowerCase();
  // Exclude leg-drive pressing variants — they are NOT Strict Press loads
  if (n.includes("push press") || n.includes("push jerk") || n.includes("split jerk") || n.includes("power jerk")) return null;
  // Exclude accessory deadlift variants — their loads don't reflect true deadlift max
  if (n.includes("rdl") || n.includes("romanian") || n.includes("deficit deadlift") || n.includes("pause deadlift") || n.includes("stiff leg")) return null;
  // Most-specific matches first
  if (n.includes("front squat")) return "Front Squat";
  if (n.includes("back squat")) return "Back Squat";
  if (n.includes("snatch")) return "Snatch";
  if (n.includes("clean")) return "Clean"; // Power Clean, Hang Clean, Clean & Jerk, etc.
  if (n.includes("deadlift")) return "Deadlift";
  if (n.includes("bench")) return "Bench Press";
  if (n.includes("pull-up") || n.includes("pull up") || n.includes("pullup")) return "Weighted Pull-up";
  if (n.includes("strict press") || n.includes("shoulder press") || n.includes("overhead press")) return "Strict Press";
  // Plain "squat" without front/back/split/air → Back Squat
  if (n.includes("squat") && !n.includes("split") && !n.includes("air")) return "Back Squat";
  return null; // not a tracked main lift
}

// Epley 1RM estimate from working weight + reps extracted from scheme string
export function estimateOneRM(kg, scheme) {
  const m = (scheme || "").match(/[×x]\s*(\d+)/i) || (scheme || "").match(/^(\d+)\s*[×x]/i);
  const reps = m ? parseInt(m[1]) : 1;
  if (reps <= 1) return kg;
  return Math.round(kg * (1 + reps / 30));
}

// Week dates are stored as "DD.MM.YYYY" (toLocaleDateString("he-IL")). Comparing those strings
// directly is WRONG (e.g. "02.02.2026" sorts before "26.01.2026" lexicographically even though
// it's a later date) — always sort/compare via this key instead.
export function dateSortKey(d) {
  const m = (d || "").match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!m) return d || "";
  const [, dd, mm, yyyy] = m;
  return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
}
