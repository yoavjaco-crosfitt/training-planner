// מבנה נתונים לתוכנית שבוע משולבת (קבוצה + עצמאי) שנבנית ע"י ה-AI על בסיס
// ספריית התנועות/פורמטים, זיכרון המאמן, ההיסטוריה בפועל, ולוח האימונים
// הקבוצתיים של החדר (אם סופק).
// {
//   id, generatedAt, weekRationale,
//   days: [
//     { day: "ראשון".."שבת",
//       type: "rest" | "group" | "independent" | "both",
//       groupWorkout: { title, format, summary } | null,
//       recommendation: "attend" | "skip" | "",
//       format, focus, movements: [{name, scheme, targetLoad, notes}],
//       rationale }
//   ]
// }

import { WEEK } from "./lifts.js";

export function newWeekPlanId() {
  return `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeWeekPlan(raw) {
  const days = WEEK.map((dayName) => {
    const found = (raw.days || []).find((d) => d.day === dayName);
    if (!found || found.type === "rest") {
      return {
        day: dayName, type: "rest", groupWorkout: null, recommendation: "",
        format: "", focus: "", movements: [], rationale: found?.rationale || "",
      };
    }
    return {
      day: dayName,
      type: ["group", "independent", "both"].includes(found.type) ? found.type : "independent",
      groupWorkout: found.groupWorkout
        ? { title: found.groupWorkout.title || "", format: found.groupWorkout.format || "", summary: found.groupWorkout.summary || "" }
        : null,
      recommendation: found.recommendation || "",
      format: found.format || "",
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
