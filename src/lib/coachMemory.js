// "זיכרון המאמן" — פרופיל לומד שנבנה לאורך זמן מתוך לוגים ושיחות, ולא רק
// פרטי פרופיל סטטיים. מוזן לכל שיחה ולכל בניית תוכנית כהקשר שגורם לתשובות
// להרגיש כאילו המאמן "מכיר אותך", ומתעדכן אוטומטית ע"י ה-AI עצמו.

import { load, save } from "./storage.js";

const KEY = "coachMemory";

const EMPTY = {
  injuries: [],       // ["ברך שמאל רגישה בסקוואט עמוק"]
  preferences: [],    // ["אוהב EMOM", "לא אוהב ריצות ארוכות"]
  strengths: [],
  weaknesses: [],
  trends: [],          // תובנות מצטברות, כל אחת עם תאריך
  notes: [],           // הערות חופשיות מה-AI
};

export function loadCoachMemory() {
  return load(KEY, EMPTY);
}

export function saveCoachMemory(mem) {
  return save(KEY, mem);
}

// ממזג עדכון חלקי שמוחזר מה-AI לתוך הזיכרון הקיים — תוספתי בלבד, לא דורס.
export function mergeCoachMemoryUpdate(update) {
  const mem = loadCoachMemory();
  const merged = { ...mem };
  for (const key of ["injuries", "preferences", "strengths", "weaknesses"]) {
    if (Array.isArray(update?.[key])) {
      const set = new Set([...(mem[key] || []), ...update[key]]);
      merged[key] = Array.from(set);
    }
  }
  if (update?.trend) {
    merged.trends = [{ date: new Date().toLocaleDateString("he-IL"), text: update.trend }, ...(mem.trends || [])].slice(0, 30);
  }
  if (update?.note) {
    merged.notes = [{ date: new Date().toLocaleDateString("he-IL"), text: update.note }, ...(mem.notes || [])].slice(0, 30);
  }
  saveCoachMemory(merged);
  return merged;
}

export function buildCoachMemoryContext(mem) {
  const parts = [];
  if (mem.injuries?.length) parts.push(`פציעות/מגבלות ידועות: ${mem.injuries.join("; ")}`);
  if (mem.preferences?.length) parts.push(`העדפות: ${mem.preferences.join("; ")}`);
  if (mem.strengths?.length) parts.push(`חוזקות: ${mem.strengths.join("; ")}`);
  if (mem.weaknesses?.length) parts.push(`חולשות לעבודה: ${mem.weaknesses.join("; ")}`);
  if (mem.trends?.length) parts.push(`מגמות אחרונות: ${mem.trends.slice(0, 5).map((t) => t.text).join("; ")}`);
  return parts.length ? parts.join("\n") : "אין עדיין היכרות מצטברת — זו תחילת הדרך.";
}
