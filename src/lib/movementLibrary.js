// ספריית תנועות קרוספיט — משמשת כהקשר ל-AI כדי שזיהוי וניתוח האימונים יהיה
// עקבי ומבוסס ידע תחום, ולא רק "ניחוש" חופשי מהתמונה/הטקסט.

export const MOVEMENT_CATEGORIES = {
  weightlifting: "הרמת משקולות (אולימפי/כוח)",
  gymnastics: "התעמלות/משקל גוף",
  monostructural: "קרדיו/מונוסטרוקטורלי",
  strongman: "סטרונגמן/נשיאות",
  accessory: "עזר/תוספת",
};

// name -> { category, loadType: "load"|"bodyweight"|"distance"|"time"|"calories"|"reps",
//           energySystemHint, scalingNotes }
export const MOVEMENTS = {
  "Back Squat": { category: "weightlifting", loadType: "load", energySystemHint: "phosphagen/glycolytic", scalingNotes: "להוריד משקל או לעבור ל-Goblet/Air Squat" },
  "Front Squat": { category: "weightlifting", loadType: "load", energySystemHint: "phosphagen/glycolytic" },
  "Overhead Squat": { category: "weightlifting", loadType: "load", energySystemHint: "phosphagen/glycolytic", scalingNotes: "דורש ניידות כתפיים/קרסול — להוריד משקל משמעותית" },
  Deadlift: { category: "weightlifting", loadType: "load", energySystemHint: "phosphagen" },
  "Sumo Deadlift High Pull": { category: "weightlifting", loadType: "load" },
  "Clean": { category: "weightlifting", loadType: "load", energySystemHint: "phosphagen" },
  "Power Clean": { category: "weightlifting", loadType: "load" },
  "Hang Clean": { category: "weightlifting", loadType: "load" },
  "Clean and Jerk": { category: "weightlifting", loadType: "load" },
  Snatch: { category: "weightlifting", loadType: "load", energySystemHint: "phosphagen", scalingNotes: "טכני מאוד — לעבוד על Power Snatch או DB Snatch" },
  "Power Snatch": { category: "weightlifting", loadType: "load" },
  "Strict Press": { category: "weightlifting", loadType: "load" },
  "Push Press": { category: "weightlifting", loadType: "load" },
  "Push Jerk": { category: "weightlifting", loadType: "load" },
  "Split Jerk": { category: "weightlifting", loadType: "load" },
  "Thruster": { category: "weightlifting", loadType: "load", energySystemHint: "glycolytic", scalingNotes: "קלאסי ל-Fran/Chipper — להוריד משקל כדי לשמור קצב" },
  "Wall Ball": { category: "weightlifting", loadType: "reps", energySystemHint: "glycolytic", scalingNotes: "כדור קל יותר / מטרה נמוכה יותר" },
  "Kettlebell Swing": { category: "weightlifting", loadType: "reps" },
  "Dumbbell Snatch": { category: "weightlifting", loadType: "reps" },
  "Bench Press": { category: "weightlifting", loadType: "load" },

  "Pull-up": { category: "gymnastics", loadType: "reps", scalingNotes: "Banded / Ring Rows / Jumping Pull-up" },
  "Chest-to-Bar Pull-up": { category: "gymnastics", loadType: "reps", scalingNotes: "לרדת ל-Pull-up רגיל" },
  "Bar Muscle-up": { category: "gymnastics", loadType: "reps", scalingNotes: "Jumping Muscle-up / Ring Dips + Pull-ups נפרדים" },
  "Ring Muscle-up": { category: "gymnastics", loadType: "reps" },
  "Toes-to-Bar": { category: "gymnastics", loadType: "reps", scalingNotes: "Knees-to-Chest / Hanging Leg Raise / Sit-ups" },
  "Handstand Push-up": { category: "gymnastics", loadType: "reps", scalingNotes: "Pike Push-up / HSPU על קופסה" },
  "Handstand Walk": { category: "gymnastics", loadType: "distance" },
  "Push-up": { category: "gymnastics", loadType: "reps" },
  "Ring Dip": { category: "gymnastics", loadType: "reps", scalingNotes: "Bar/Box Dips" },
  "Pistol Squat": { category: "gymnastics", loadType: "reps", scalingNotes: "Assisted Pistol / Box Pistol" },
  "Box Jump": { category: "gymnastics", loadType: "reps", scalingNotes: "Step-up בגובה נמוך יותר" },
  "Double Under": { category: "gymnastics", loadType: "reps", scalingNotes: "Single Unders ביחס 2:1 או 3:1" },
  "Rope Climb": { category: "gymnastics", loadType: "reps", scalingNotes: "Rope Pulls משוכב / חצי טיפוס" },
  "Sit-up": { category: "gymnastics", loadType: "reps" },
  "Burpee": { category: "gymnastics", loadType: "reps", energySystemHint: "glycolytic" },
  "Air Squat": { category: "gymnastics", loadType: "reps" },
  "GHD Sit-up": { category: "gymnastics", loadType: "reps" },

  Run: { category: "monostructural", loadType: "distance", energySystemHint: "aerobic/glycolytic" },
  Row: { category: "monostructural", loadType: "distance", energySystemHint: "aerobic/glycolytic" },
  "Bike Erg": { category: "monostructural", loadType: "calories" },
  "Ski Erg": { category: "monostructural", loadType: "calories" },
  "Assault Bike": { category: "monostructural", loadType: "calories", energySystemHint: "glycolytic/anaerobic" },
  Swim: { category: "monostructural", loadType: "distance" },

  "Sled Push": { category: "strongman", loadType: "distance" },
  "Sled Pull": { category: "strongman", loadType: "distance" },
  "Farmers Carry": { category: "strongman", loadType: "distance" },
  "Yoke Carry": { category: "strongman", loadType: "distance" },
  "Sandbag Carry": { category: "strongman", loadType: "distance" },
  "Tire Flip": { category: "strongman", loadType: "reps" },
};

export function movementNames() {
  return Object.keys(MOVEMENTS);
}

// Compact text block fed into AI prompts as grounding context — not exhaustive,
// just a backbone of canonical names + categories so the model normalizes
// movement names consistently instead of inventing variants per request.
export function buildMovementLibraryContext() {
  const byCategory = {};
  for (const [name, info] of Object.entries(MOVEMENTS)) {
    (byCategory[info.category] ||= []).push(name);
  }
  return Object.entries(byCategory)
    .map(([cat, names]) => `${MOVEMENT_CATEGORIES[cat] || cat}: ${names.join(", ")}`)
    .join("\n");
}
