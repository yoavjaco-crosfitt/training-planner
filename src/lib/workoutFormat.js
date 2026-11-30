/* ---------- workout type detection ---------- */
// Mobility shape: has name/duration/description/workout but no main/title (or explicit type)
export function isMobilityWorkout(w) {
  if (!w) return false;
  if (w.type === "mobility") return true;
  // Legacy mobility shape produced by chat before type field was introduced
  if (!w.main && !w.title && (w.name || w.duration || w.description || w.workout)) return true;
  return false;
}

/* ---------- mobility text formatter ---------- */
export function buildMobilityText(w) {
  const lines = [];
  const title = w.title || w.name || "MOBILITY";
  lines.push(`── ${title.toUpperCase()} ──`);
  if (w.duration) { lines.push(""); lines.push(`Duration: ${w.duration}`); }
  if (w.description) { lines.push(""); lines.push("DESCRIPTION"); lines.push(`  ${w.description}`); }
  if (w.workout) {
    lines.push("");
    lines.push("WORKOUT");
    String(w.workout).split("\n").forEach((l) => lines.push(`  ${l}`));
  }
  return lines.join("\n");
}

/* ---------- workout text formatter ---------- */
export function buildWorkoutText(w) {
  if (isMobilityWorkout(w)) return buildMobilityText(w);

  const lines = [];
  const header = w.title ? `── ${w.title.toUpperCase()} ──` : `── ${w.day} ──`;
  lines.push(header);

  if (w.warmup?.length) {
    lines.push("");
    lines.push("WARMUP");
    w.warmup.forEach((item) => lines.push(`  ${item}`));
  }

  lines.push("");
  lines.push("STRENGTH");
  if (w.main) {
    lines.push(`  ${w.main.name}`);
    lines.push(`  ${w.main.scheme}${w.main.kg ? `  →  ${w.main.kg}` : ""}`);
    const mainMeta = [w.main.tempo && `Tempo ${w.main.tempo}`, w.main.rest && `Rest ${w.main.rest}`].filter(Boolean);
    if (mainMeta.length) lines.push(`  ${mainMeta.join("  |  ")}`);
    if (w.main.cue) lines.push(`  ↳ ${w.main.cue}`);
  }
  if (w.secondary) {
    lines.push("");
    lines.push(`  Secondary: ${w.secondary.name}`);
    lines.push(`  ${w.secondary.scheme}${w.secondary.kg ? `  →  ${w.secondary.kg}` : ""}`);
    const secMeta = [w.secondary.tempo && `Tempo ${w.secondary.tempo}`, w.secondary.rest && `Rest ${w.secondary.rest}`].filter(Boolean);
    if (secMeta.length) lines.push(`  ${secMeta.join("  |  ")}`);
    if (w.secondary.cue) lines.push(`  ↳ ${w.secondary.cue}`);
  }
  if (w.accessories?.length) {
    lines.push("");
    w.accessories.forEach((a) => lines.push(`  Accessory: ${a.name}  —  ${a.scheme}`));
  }

  if (w.finisher) {
    lines.push("");
    lines.push("FINISHER");
    const finHead = [w.finisher.format, w.finisher.name].filter(Boolean).join("  —  ");
    lines.push(`  ${finHead}`);
    if (w.finisher.detail) {
      // Break long detail lines at ' + '
      const parts = w.finisher.detail.split(" + ");
      if (parts.length > 1) {
        lines.push(`  ${parts[0]}`);
        parts.slice(1).forEach((p) => lines.push(`  + ${p}`));
      } else {
        lines.push(`  ${w.finisher.detail}`);
      }
    }
    if (w.finisher.targetTime) lines.push(`  Target: ${w.finisher.targetTime}`);
  }

  if (w.arms?.length) {
    lines.push("");
    lines.push("ARMS");
    w.arms.forEach((a) => lines.push(`  ${a.name}  —  ${a.scheme}`));
  }

  return lines.join("\n");
}

// Build a workout-like object from an analysis day so WorkoutLogPanel can log it
export function buildGroupWorkout(analysisDay) {
  if (!analysisDay) return null;
  const strength = analysisDay.strength || [];
  if (!strength.length && !analysisDay.metcon) return null;
  return {
    main: strength[0] ? { name: strength[0].name, scheme: strength[0].scheme } : null,
    secondary: strength[1] ? { name: strength[1].name, scheme: strength[1].scheme } : null,
    accessories: strength.slice(2),
    finisher: analysisDay.metcon
      ? { format: analysisDay.metcon.format || "METCON", targetTime: analysisDay.metcon.movements || "" }
      : null,
    arms: [],
  };
}
