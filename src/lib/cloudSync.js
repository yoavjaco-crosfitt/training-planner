import { supabase } from "./supabaseClient.js";
import { load, save, setOnSaveHook, BACKUP_KEYS } from "./storage.js";

const TABLE = "app_state";
let pushTimer = null;
let currentUserId = null;

function buildLocalPayload() {
  return Object.fromEntries(BACKUP_KEYS.map((k) => [k, load(k, null)]));
}

function schedulePush() {
  if (!currentUserId) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(async () => {
    const payload = buildLocalPayload();
    await supabase.from(TABLE).upsert({
      user_id: currentUserId,
      data: payload,
      updated_at: new Date().toISOString(),
    });
  }, 1500);
}

// נקרא פעם אחת כשמתחברים (או כשכבר יש session בעת טעינת האפליקציה). מושך את
// הנתונים מהענן אם קיימים (והענן הוא מקור האמת אחרי ההתחברות הראשונה), או
// דוחף את הנתונים המקומיים כנקודת פתיחה אם זו ההתחברות הראשונה מכל מכשיר.
export async function initCloudSyncForUser(userId) {
  currentUserId = userId;
  setOnSaveHook(() => schedulePush());

  const { data, error } = await supabase.from(TABLE).select("data").eq("user_id", userId).maybeSingle();
  if (!error && data?.data) {
    BACKUP_KEYS.forEach((k) => {
      if (data.data[k] !== undefined && data.data[k] !== null) save(k, data.data[k]);
    });
    return { pulled: true };
  }
  // אין עדיין רשומה בענן — דוחפים את מה שיש מקומית כנקודת פתיחה
  await supabase.from(TABLE).upsert({ user_id: userId, data: buildLocalPayload(), updated_at: new Date().toISOString() });
  return { pulled: false };
}

export function stopCloudSync() {
  currentUserId = null;
  setOnSaveHook(null);
  clearTimeout(pushTimer);
}
