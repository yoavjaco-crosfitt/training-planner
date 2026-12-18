import { createClient } from "@supabase/supabase-js";

// מפתח publishable/anon — מיועד לשימוש בצד לקוח, לא סוד (ההגנה היא ב-RLS בשרת).
const SUPABASE_URL = "https://utumgjuglkqvvfzdzvvn.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_67wBBBKPep8FfkKSYwxO_w_ojDlI4kY";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
