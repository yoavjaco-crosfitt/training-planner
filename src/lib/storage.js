export const load = (k, fb) => {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : fb;
  } catch {
    return fb;
  }
};

// נקודת חיבור אופציונלית לסנכרון ענן — מוגדרת ע"י lib/cloudSync.js כשהמשתמש
// מחובר, כדי שכל save() קיים (מכל רכיב באפליקציה) ידחוף אוטומטית לענן, בלי
// לשנות את כל קריאות ה-save המפוזרות באפליקציה.
let onSaveHook = null;
export function setOnSaveHook(fn) {
  onSaveHook = fn;
}

export const save = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    if (onSaveHook) onSaveHook(k, v);
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
};

// ---------- full-app backup / restore ----------
// Everything the app needs to fully reconstruct itself lives under a small set of
// localStorage keys. Bundle them into one portable JSON file so data isn't only
// one browser-storage-wipe away from being lost. Also the set of keys synced to
// the cloud (see lib/cloudSync.js).
export const BACKUP_KEYS = ["profile", "workoutLog", "coachMemory", "coachChatHistory", "weekPlan", "planChatHistory"];

export function exportBackup() {
  const payload = {
    app: "training-planner",
    version: 1,
    exportedAt: new Date().toISOString(),
    data: Object.fromEntries(BACKUP_KEYS.map((k) => [k, load(k, null)])),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `training-planner-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Returns { ok: true } or { ok: false, error }. Caller is responsible for reloading
// any in-memory state (or prompting a page refresh) after a successful import.
export function importBackupFromFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const data = parsed?.data || parsed; // tolerate a raw {profile, weeks, workingState} dump too
        if (!data || typeof data !== "object") throw new Error("קובץ לא תקין");
        BACKUP_KEYS.forEach((k) => {
          if (data[k] !== undefined && data[k] !== null) save(k, data[k]);
        });
        resolve({ ok: true });
      } catch (e) {
        resolve({ ok: false, error: e.message || String(e) });
      }
    };
    reader.onerror = () => resolve({ ok: false, error: "קריאת הקובץ נכשלה" });
    reader.readAsText(file);
  });
}
