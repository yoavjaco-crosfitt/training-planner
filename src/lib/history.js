import { isMobilityWorkout, buildGroupWorkout } from "./workoutFormat.js";
import { mapLiftToMain } from "./lifts.js";

/* ---------- compact previous-week summary for sequence memory ---------- */
export function buildPrevWeekSummary(wk) {
  if (!wk) return null;
  const lines = [`Previous week (${wk.date}):`];

  if (wk.workouts?.week?.length) {
    lines.push("Split: " + wk.workouts.week.map((d) => `${d.day}=${d.type || "?"}`).join(", "));
    const fri = wk.workouts.week.find((d) => d.day === "שישי");
    if (fri?.source) lines.push(`Friday: ${fri.source}`);
    lines.push("Saturday: intense group partner workout (always very demanding)");
  }

  if (Array.isArray(wk.workouts?.independentWorkouts)) {
    wk.workouts.independentWorkouts.forEach((iw) => {
      const result = wk.results?.[iw.day]?.trim() || "";
      const dayLog = wk.logs?.[iw.day] || {};

      if (isMobilityWorkout(iw)) {
        const mLog = dayLog.MOBILITY || {};
        const label = iw.title || iw.name || "Mobility";
        const parts = [];
        if (mLog.done !== undefined) parts.push(mLog.done ? "completed" : "skipped");
        if (mLog.feeling) parts.push(`felt ${mLog.feeling}`);
        if (mLog.note) parts.push(`"${mLog.note}"`);
        if (parts.length) lines.push(`Mobility ${iw.day} ("${label}"): ${parts.join(", ")}`);
        return;
      }

      const sLog = dayLog.STRENGTH || {};
      const fLog = dayLog.FINISHER || {};
      // Support new structured format (main.kg/feeling) and legacy flat format (actualResult/feeling)
      const mainKg = sLog.main?.kg || sLog.actualResult || "";
      const mainFeeling = sLog.main?.feeling || sLog.feeling || "";
      const secKg = sLog.secondary?.kg || "";
      const secFeeling = sLog.secondary?.feeling || "";
      lines.push(`Independent ${iw.day} ("${iw.title || ""}"):`);
      if (iw.main) {
        const mainLine = `  Main: ${iw.main.name} ${iw.main.scheme}${iw.main.kg ? ` @ ${iw.main.kg}` : ""}` +
          (mainKg ? ` | actual: ${mainKg}` : "") +
          (mainFeeling ? ` | felt: ${mainFeeling}` : "");
        lines.push(mainLine);
        if (sLog.note) lines.push(`  Strength note: "${sLog.note}"`);
      }
      if (iw.secondary) {
        const secLine = `  Secondary: ${iw.secondary.name} ${iw.secondary.scheme}` +
          (secKg ? ` | actual: ${secKg}` : "") + (secFeeling ? ` | felt: ${secFeeling}` : "");
        lines.push(secLine);
      }
      const finResult = fLog.time || fLog.rounds || fLog.actualResult || "";
      const finFeeling = fLog.feeling || "";
      if (finResult || finFeeling) {
        lines.push(`  Finisher: ${finResult || "—"}${fLog.reps ? `+${fLog.reps}r` : ""}${finFeeling ? ` (${finFeeling})` : ""}`);
      }
      if (result) lines.push(`  Legacy log: "${result}"`);
    });
  }

  // Group day logs (compact — only non-empty; supports both structured and legacy flat)
  if (wk.logs) {
    (wk.workouts?.week || []).filter((d) => d.type === "קבוצה").forEach((d) => {
      const dl = wk.logs[d.day] || {};
      const sLog = dl.STRENGTH || {};
      const fLog = dl.FINISHER || {};
      const oldLog = dl.GROUP || {};
      const mainKg = sLog.main?.kg || "";
      const mainFeeling = sLog.main?.feeling || "";
      const finResult = fLog.time || fLog.rounds || fLog.completed || "";
      const legacyResult = oldLog.actualResult || "";
      const legacyFeeling = oldLog.feeling || "";
      if (mainKg || mainFeeling || finResult || fLog.feeling || legacyResult || legacyFeeling) {
        const analysisDay = (wk.analysis?.days || []).find((ad) => ad.day === d.day);
        const mainName = analysisDay?.strength?.[0]?.name || "";
        const parts = [];
        if (mainKg) parts.push(`${mainName ? mainName + ": " : ""}${mainKg}${mainFeeling ? ` (${mainFeeling})` : ""}`);
        else if (mainFeeling) parts.push(`strength felt ${mainFeeling}`);
        if (finResult) parts.push(`metcon: ${finResult}${fLog.feeling ? ` (${fLog.feeling})` : ""}`);
        else if (fLog.feeling) parts.push(`metcon felt ${fLog.feeling}`);
        if (legacyResult) parts.push(legacyResult);
        if (legacyFeeling && !mainFeeling) parts.push(`felt ${legacyFeeling}`);
        lines.push(`Group ${d.day}: ${parts.join(", ")}${oldLog.note ? ` — "${oldLog.note}"` : ""}`);
      }
    });
  }

  if (wk.weekNotes) lines.push(`Week notes that week: "${wk.weekNotes}"`);
  return lines.join("\n");
}

/* ---------- shared lift history builder (Progress + Analysis tabs) ----------
   Builds per-canonical-lift session history from BOTH independent workouts
   (main AND secondary slots) and group-class days (main + secondary strength
   movements from that day's analysis). Uses ONLY actually-logged weights —
   never the planned/prescribed number — so trends reflect what really
   happened, not what was programmed. */
export function buildLiftHistory(weeks) {
  const history = {}; // lift -> [{ date, variation, source, slot, plannedKg, loggedKg, feeling }]
  const add = (lift, entry) => {
    if (!history[lift]) history[lift] = [];
    history[lift].push(entry);
  };

  [...weeks].reverse().forEach((wk) => {
    // Independent sessions — both main and secondary lifts count
    (wk.workouts?.independentWorkouts || []).forEach((iw) => {
      if (isMobilityWorkout(iw)) return;
      const sLog = wk.logs?.[iw.day]?.STRENGTH || {};
      ["main", "secondary"].forEach((slot) => {
        const mv = iw[slot];
        if (!mv?.name) return;
        const lift = mapLiftToMain(mv.name);
        if (!lift) return;
        const slotLog = sLog[slot] || {};
        // "main" supports the legacy flat log shape (actualResult/feeling); secondary never had one
        const rawKgStr = slotLog.kg || (slot === "main" ? sLog.actualResult : "") || "";
        const kgNums = rawKgStr.match(/\d+(?:\.\d+)?/g);
        const loggedKg = kgNums?.length ? parseFloat(kgNums[kgNums.length - 1]) : null;
        const feeling = slotLog.feeling || (slot === "main" ? sLog.feeling : "") || "";
        add(lift, {
          date: wk.date, variation: mv.name, source: "independent", slot,
          plannedKg: parseFloat(mv.kg) || null, loggedKg, feeling,
        });
      });
    });

    // Group-class days — the gym's own main/secondary strength movement, when logged.
    // There is no AI-prescribed load here, so these only count once an actual kg is logged.
    (wk.workouts?.week || []).filter((d) => d.type === "קבוצה").forEach((d) => {
      const analysisDay = (wk.analysis?.days || []).find((ad) => ad.day === d.day);
      const groupWorkout = buildGroupWorkout(analysisDay);
      const sLog = wk.logs?.[d.day]?.STRENGTH || {};
      ["main", "secondary"].forEach((slot) => {
        const mv = groupWorkout?.[slot];
        if (!mv?.name) return;
        const lift = mapLiftToMain(mv.name);
        if (!lift) return;
        const slotLog = sLog[slot] || {};
        const rawKgStr = slotLog.kg || "";
        const kgNums = rawKgStr.match(/\d+(?:\.\d+)?/g);
        const loggedKg = kgNums?.length ? parseFloat(kgNums[kgNums.length - 1]) : null;
        if (!loggedKg) return;
        add(lift, {
          date: wk.date, variation: mv.name, source: "group", slot,
          plannedKg: null, loggedKg, feeling: slotLog.feeling || "",
        });
      });
    });
  });

  return history;
}
