// מבנה נתונים אחיד לאימון מנותח (מוחלף על גבי טקסט/תמונה חופשיים).
// {
//   id, loggedAt (ISO), source: "photo"|"text"|"mixed",
//   title, format: one of WOD_FORMAT_KEYS, timeCapMin, rxOrScaled: "RX"|"Scaled"|"Mixed",
//   energySystem: "phosphagen"|"glycolytic"|"aerobic"|"mixed",
//   movements: [{ name, category, scheme, load, unit, notes }],
//   result: { value, unit }, // e.g. {value:"8:42", unit:"time"} or {value:5, unit:"rounds+reps"}
//   athleteNotes, coachTakeaway,
// }

import { MOVEMENTS } from "./movementLibrary.js";

export function normalizeMovementName(name) {
  if (!name) return name;
  const exact = Object.keys(MOVEMENTS).find((m) => m.toLowerCase() === name.toLowerCase());
  return exact || name;
}

export function newWorkoutId() {
  return `w_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeParsedWorkout(raw, source) {
  const movements = Array.isArray(raw.movements)
    ? raw.movements.map((m) => ({
        name: normalizeMovementName(m.name || ""),
        category: m.category || MOVEMENTS[normalizeMovementName(m.name)]?.category || "accessory",
        scheme: m.scheme || "",
        load: m.load || "",
        unit: m.unit || "",
        notes: m.notes || "",
      }))
    : [];
  return {
    id: newWorkoutId(),
    loggedAt: new Date().toISOString(),
    source,
    title: raw.title || "אימון",
    format: raw.format || "Other",
    timeCapMin: raw.timeCapMin || null,
    rxOrScaled: raw.rxOrScaled || "",
    energySystem: raw.energySystem || "",
    movements,
    result: raw.result || null,
    athleteNotes: raw.athleteNotes || "",
    coachTakeaway: raw.coachTakeaway || "",
  };
}
