// Builds the multimodal Claude message content for analyzing this week's group-class images.
export function buildAnalysisContent(images) {
  const content = [];
  images.forEach((im) => {
    content.push({ type: "text", text: `Workout for ${im.day}:` });
    content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: im.base64 } });
  });
  content.push({
    type: "text",
    text: `These are this week's CrossFit group class images, each tagged with a day.
Analyze each day: which movement patterns are covered and at what intensity.
Return JSON only — no Markdown, no extra text — in this exact structure:
{"days":[{"day":"ראשון","summary":"short Hebrew summary","patterns":{"squat":0,"hinge":0,"push":0,"pull":0,"olympic":0,"run":0,"core":0},"heavyLifts":["heavy lifts if any"],"strength":[{"name":"Back Squat","scheme":"5x5 @ 80%"}],"metcon":{"format":"For Time","movements":"3 rounds: 10 thrusters 43kg, 20 pull-ups"}}],"weekSummary":"2-3 sentences in Hebrew: what the week covers and what is missing"}
Pattern intensity values: 0=absent, 1=light, 2=moderate, 3=heavy/high-volume.
strength: list 1-3 main strength/skill movements from the class (name + prescribed scheme). Use [] if there is no dedicated strength block.
metcon: object with format (e.g. "For Time","AMRAP 12","EMOM 20") and movements (brief one-line description). Use null if there is no conditioning piece.
Write day-level summaries and weekSummary in HEBREW.`,
  });
  return content;
}
