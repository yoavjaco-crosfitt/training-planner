import { WEEK, CYCLE_LIFTS } from "./lifts.js";
import { isMobilityWorkout } from "./workoutFormat.js";

/* ---------- rule-based coaching tips ----------
   Lightweight, deterministic (no AI call) insights derived purely from the athlete's
   own logged data. These render instantly and complement the AI "coach summary" —
   they're the app noticing things about the athlete, not asking the model to. */

function hasAnyLogInDay(dayLog) {
  if (!dayLog) return false;
  const s = dayLog.STRENGTH || {};
  const f = dayLog.FINISHER || {};
  const m = dayLog.MOBILITY || {};
  const g = dayLog.GROUP || {};
  return !!(
    s.main?.kg || s.main?.feeling || s.secondary?.kg || s.actualResult || s.feeling ||
    f.time || f.rounds || f.feeling || f.actualResult ||
    m.done !== undefined || m.feeling || m.note ||
    g.actualResult || g.feeling ||
    dayLog.ARMS?.arms?.some?.((a) => a?.kg)
  );
}

function weekHasAnyLog(wk) {
  return Object.values(wk?.logs || {}).some(hasAnyLogInDay);
}

// Parses "DD.MM.YYYY" (he-IL toLocaleDateString format) into a Date, or null.
function parseHeDate(d) {
  const m = (d || "").match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  return new Date(Number(yyyy), Number(mm) - 1, Number(dd));
}

function daysAgo(d) {
  const parsed = parseHeDate(d);
  if (!parsed) return null;
  return Math.round((Date.now() - parsed.getTime()) / 86400000);
}

export function buildInsights({ weeks, profile, liftHistory, activeWeekId }) {
  const tips = []; // { id, tone: 'warn'|'good'|'info', text }
  const add = (id, tone, text) => tips.push({ id, tone, text });

  if (!weeks.length) {
    add("empty", "info", "עדיין אין שבוע שמור — בנה את השבוע הראשון כדי שהמנוע יתחיל ללמוד אותך ולהתאים לך תוכנית.");
    return tips;
  }

  // ---- consistency streak: consecutive most-recent weeks with at least one logged result ----
  let streak = 0;
  for (const wk of weeks) {
    if (weekHasAnyLog(wk)) streak++;
    else break;
  }
  if (streak >= 2) {
    add("streak", "good", `רצף של ${streak} שבועות עם תיעוד תוצאות — ככה המנוע מקבל נתונים אמיתיים להתאים לך את העומס. כל הכבוד.`);
  } else if (weeks.length >= 1 && !weekHasAnyLog(weeks[0])) {
    add("no-log", "warn", "השבוע הנוכחי עדיין בלי שום תיעוד תוצאות. תיעוד אחרי כל אימון (כפתור \"שמור תיעוד\") הוא מה שמאפשר למנוע להתקדם נכון בשבוע הבא.");
  }

  // ---- stalling lifts: last 2+ logged feelings were קשה/נכשלתי ----
  Object.entries(liftHistory || {}).forEach(([lift, sessions]) => {
    const withFeel = sessions.filter((s) => s.feeling);
    if (withFeel.length < 2) return;
    const last2 = withFeel.slice(-2);
    if (last2.every((s) => s.feeling === "קשה" || s.feeling === "נכשלתי")) {
      add(`stall-${lift}`, "warn", `${lift} מרגיש כבד בשתי הסשנים האחרונות — ייתכן פלאטו. שווה להוריד עומס או לבדוק שחזור/שינה לפני שממשיכים להעלות.`);
    }
  });

  // ---- missed logging for an already-passed day in the active week ----
  const activeWeek = weeks.find((w) => w.id === activeWeekId);
  if (activeWeek && Array.isArray(activeWeek.workouts?.independentWorkouts)) {
    const createdDaysAgo = daysAgo(activeWeek.date);
    // Only applies if the plan was built in roughly the last 7 days — otherwise "today" has no
    // reliable relationship to the stored day list.
    if (createdDaysAgo !== null && createdDaysAgo >= 0 && createdDaysAgo < 7) {
      const todayIdx = new Date().getDay(); // WEEK[0]=ראשון matches getDay()===0
      activeWeek.workouts.independentWorkouts.forEach((iw) => {
        if (isMobilityWorkout(iw)) return;
        const idx = WEEK.indexOf(iw.day);
        if (idx === -1 || idx > todayIdx) return; // hasn't happened yet this week
        const logged = hasAnyLogInDay(activeWeek.logs?.[iw.day]);
        if (!logged) add(`missed-${iw.day}`, "warn", `עוד לא תיעדת את ה${iw.day} (${iw.title || iw.main?.name || "אימון עצמאי"}) — כדאי לתעד כדי שהשבוע הבא יתבסס על מה שבאמת קרה.`);
      });
    }
  }

  // ---- deload lifts due for a new max test ----
  const deloadLifts = CYCLE_LIFTS.filter((l) => {
    const cyc = profile.cycles?.[l];
    return cyc && (cyc.cycleWeek || 1) >= (cyc.cycleLength || 4);
  });
  if (deloadLifts.length) {
    add("deload", "info", `${deloadLifts.join(", ")} מגיעים לסוף הסייקל — שבוע הבא כדאי לבדוק 1RM מחודש ולעדכן בפרופיל.`);
  }

  // ---- recent PR callout ----
  const lastPR = (profile.prHistory || [])[0];
  if (lastPR) {
    const age = daysAgo(lastPR.date);
    if (age !== null && age >= 0 && age <= 10) {
      add("recent-pr", "good", `שיא טרי ב-${lastPR.lift} (${lastPR.newRM} ק"ג) לפני ${age === 0 ? "היום" : `${age} ימים`} — תן לגוף להתבסס על זה, אל תמהר להעלות שוב באגרסיביות.`);
    }
  }

  const order = { warn: 0, info: 1, good: 2 };
  return tips.sort((a, b) => order[a.tone] - order[b.tone]).slice(0, 4);
}
