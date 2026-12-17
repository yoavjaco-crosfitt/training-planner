// מבנה נתונים לתוכנית שבוע שנבנית ע"י ה-AI על בסיס ספריית התנועות/פורמטים,
// זיכרון המאמן וההיסטוריה בפועל (לא רק תבנית קבועה).
// {
//   id, generatedAt, days: [
//     { day: "ראשון".."שבת", type: "session"|"rest",
//       format, movements: [{name, scheme, targetLoad, notes}],
//       focus, rationale }
//   ],
//   weekRationale
// }

import { WEEK } from "./lifts.js";

export function newWeekPlanId() {
  return `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeWeekPlan(raw) {
  const days = WEEK.map((dayName) => {
    const found = (raw.days || []).find((d) => d.day === dayName);
    if (!found || found.type === "rest") {
      return { day: dayName, type: "rest", format: "", movements: [], focus: "", rationale: found?.rationale || "" };
    }
    return {
      day: dayName,
      type: "session",
      format: found.format || "Other",
      focus: found.focus || "",
      movements: Array.isArray(found.movements)
        ? found.movements.map((m) => ({ name: m.name || "", scheme: m.scheme || "", targetLoad: m.targetLoad || "", notes: m.notes || "" }))
        : [],
      rationale: found.rationale || "",
    };
  });
  return {
    id: newWeekPlanId(),
    generatedAt: new Date().toISOString(),
    days,
    weekRationale: raw.weekRationale || "",
  };
}
