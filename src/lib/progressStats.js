import { CYCLE_LIFTS, PR_LIFTS, mapLiftToMain, estimateOneRM } from "./lifts.js";

// שולף מתוך יומן האימונים סדרות זמן של 1RM מוערך לכל מעלית מפוקחת, ונפח
// אימונים שבועי — לגרפי התקדמות. לא תלוי במבנה השבוע הישן; עובד ישירות
// על workoutLog (האימונים המנותחים).
export function buildLiftProgressSeries(workouts) {
  const series = {}; // { liftName: [{date, value}] }
  const sorted = [...(workouts || [])].sort((a, b) => new Date(a.loggedAt) - new Date(b.loggedAt));

  for (const w of sorted) {
    for (const m of w.movements || []) {
      const lift = mapLiftToMain(m.name);
      if (!lift || !PR_LIFTS.concat(CYCLE_LIFTS).includes(lift)) continue;
      const nums = (m.load || "").match(/\d+(?:\.\d+)?/g);
      if (!nums?.length) continue;
      const kg = parseFloat(nums[nums.length - 1]);
      if (!kg) continue;
      const est = estimateOneRM(kg, m.scheme || "");
      (series[lift] ||= []).push({ date: w.loggedAt, value: est });
    }
  }
  return series;
}

// נפח אימונים (מספר אימונים מתועדים) לפי שבוע קלנדרי, 10 השבועות האחרונים.
export function buildWeeklyVolume(workouts) {
  const weekKey = (iso) => {
    const d = new Date(iso);
    const onejan = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((((d - onejan) / 86400000) + onejan.getDay() + 1) / 7);
    return `${d.getFullYear()}-W${week}`;
  };
  const counts = {};
  for (const w of workouts || []) {
    const k = weekKey(w.loggedAt);
    counts[k] = (counts[k] || 0) + 1;
  }
  return Object.entries(counts)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .slice(-10)
    .map(([week, count]) => ({ week, count }));
}
