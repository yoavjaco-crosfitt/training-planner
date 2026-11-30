import { useState, useEffect, useRef, useMemo } from "react";

import { C } from "./lib/theme.js";
import { LIFTS, CYCLE_LIFTS, PR_LIFTS, estimateOneRM } from "./lib/lifts.js";
import { load, save } from "./lib/storage.js";
import { callClaude, callClaudeWithRaw, fileToResizedBase64 } from "./lib/claudeApi.js";
import { buildPrevWeekSummary, buildLiftHistory } from "./lib/history.js";
import { isMobilityWorkout } from "./lib/workoutFormat.js";
import { buildInsights } from "./lib/insights.js";

import { buildAnalysisContent } from "./prompts/analyzePrompt.js";
import { buildGenerateWeekPrompt } from "./prompts/generateWeekPrompt.js";
import { buildWorkoutChatSystemPrompt } from "./prompts/workoutChatPrompt.js";
import { buildWeekChatSystemPrompt } from "./prompts/weekChatPrompt.js";
import { buildCoachSummaryPrompt } from "./prompts/coachSummaryPrompt.js";

import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { Lightbox } from "./components/Lightbox.jsx";

import { WeekTab } from "./tabs/WeekTab.jsx";
import { ProfileTab } from "./tabs/ProfileTab.jsx";
import { HistoryTab } from "./tabs/HistoryTab.jsx";
import { ProgressTab } from "./tabs/ProgressTab.jsx";
import { AnalysisTab } from "./tabs/AnalysisTab.jsx";

/* ---------- main app ---------- */
export default function App() {
  const [tab, setTab] = useState("week");
  const [profile, setProfile] = useState(() => {
    const raw = load("profile", { rms: {}, equipment: "", weaknesses: "" });
    const today = new Date().toLocaleDateString("he-IL");
    const cycles = raw.cycles ? { ...raw.cycles } : {};
    CYCLE_LIFTS.forEach((lift) => {
      if (!cycles[lift]) {
        cycles[lift] = { cycleWeek: 1, cycleLength: 4, cycleStartDate: today, cycleStart1RM: raw.rms?.[lift] || null };
      }
    });
    return { ...raw, cycles };
  });
  const [weeks, setWeeks] = useState(() => load("weeks", []));

  const [images, setImages] = useState(() => load("workingState", {}).images || []);
  const [analysis, setAnalysis] = useState(() => load("workingState", {}).analysis || null);
  const [workouts, setWorkouts] = useState(() => load("workingState", {}).workouts || null);
  const [weekNotes, setWeekNotes] = useState(() => load("workingState", {}).weekNotes || "");
  const [busy, setBusy] = useState(null);
  const [status, setStatus] = useState(null); // {type:'ok'|'err', text, retry?:bool}
  const [editingWeekId, setEditingWeekId] = useState(null);
  const [activeWeekId, setActiveWeekId] = useState(() => load("workingState", {}).activeWeekId || null);
  const fileRef = useRef(null);

  // chat state: { [day]: { open, messages: [{role, text, rawJson?, action?}], busy } }
  const [chatStates, setChatStates] = useState({});
  const [weekWhyOpen, setWeekWhyOpen] = useState(false);
  const [weekChat, setWeekChat] = useState({ open: false, messages: [], busy: false });
  const [lightbox, setLightbox] = useState(null); // base64 data URL or null

  useEffect(() => { save("weeks", weeks); }, [weeks]);
  useEffect(() => { save("profile", profile); }, [profile]);
  useEffect(() => {
    const imagesForStorage = images.map(({ base64Small, base64, ...rest }) => ({
      ...rest, base64: base64Small || base64,
    }));
    const ok = save("workingState", { images: imagesForStorage, analysis, workouts, weekNotes, activeWeekId });
    if (!ok) setStatus({ type: "err", text: "לא ניתן לשמור — אחסון הדפדפן מלא. ייתכן שחלק מהנתונים לא ישמרו." });
  }, [images, analysis, workouts, weekNotes, activeWeekId]);

  const missingDays = images.some((i) => !i.day);
  const analyzeDisabled = !!busy || images.length === 0 || missingDays;

  const [newCyclePrompt, setNewCyclePrompt] = useState(null); // { lift, value } | null
  const [prPrompt, setPrPrompt] = useState(null); // { lift, estimatedRM, actualKg, scheme, oldRM } | null

  // ---- shared derived data (computed once, reused across Week/Progress/Analysis tabs) ----
  const liftHistory = useMemo(() => buildLiftHistory(weeks), [weeks]);
  const tips = useMemo(
    () => buildInsights({ weeks, profile, liftHistory, activeWeekId }),
    [weeks, profile, liftHistory, activeWeekId]
  );

  // Check if a logged weight implies a new 1RM; only prompt, never auto-update
  const checkPR = (liftName, scheme, kgStr) => {
    if (!liftName || !kgStr || !PR_LIFTS.includes(liftName)) return;
    const nums = kgStr.match(/\d+(?:\.\d+)?/g);
    if (!nums?.length) return;
    const topKg = parseFloat(nums[nums.length - 1]);
    if (!topKg) return;
    const estimated1RM = estimateOneRM(topKg, scheme || "");
    const current1RM = parseFloat(profile.rms[liftName]) || 0;
    if (estimated1RM > current1RM + 1) {
      setPrPrompt({ lift: liftName, estimatedRM: estimated1RM, actualKg: topKg, scheme, oldRM: current1RM });
    }
  };

  // Confirm a PR — only runs on explicit user click; additive only (prHistory + rms update)
  const confirmPR = () => {
    if (!prPrompt) return;
    const { lift, estimatedRM, oldRM } = prPrompt;
    setProfile((p) => ({
      ...p,
      rms: { ...p.rms, [lift]: String(estimatedRM) },
      prHistory: [
        { date: new Date().toLocaleDateString("he-IL"), lift, oldRM, newRM: estimatedRM },
        ...(p.prHistory || []),
      ],
    }));
    if (CYCLE_LIFTS.includes(lift)) setNewCyclePrompt({ lift, value: estimatedRM });
    setStatus({ type: "ok", text: `🎉 שיא חדש ב-${lift} עודכן ל-${estimatedRM} ק"ג! ההיסטוריה נשמרה.` });
    setPrPrompt(null);
  };

  const setRM = (lift, v) => setProfile((p) => ({ ...p, rms: { ...p.rms, [lift]: v } }));
  const saveProfile = () => setStatus({ type: "ok", text: "הפרופיל נשמר" });

  const setCycleField = (lift, field, value) =>
    setProfile((p) => ({ ...p, cycles: { ...p.cycles, [lift]: { ...p.cycles[lift], [field]: value } } }));

  const startNewCycle = (lift) => {
    const today = new Date().toLocaleDateString("he-IL");
    setProfile((p) => ({
      ...p,
      cycles: { ...p.cycles, [lift]: { ...p.cycles[lift], cycleWeek: 1, cycleStartDate: today, cycleStart1RM: p.rms[lift] || null } },
    }));
    setNewCyclePrompt(null);
  };

  const advanceCycleWeek = () => {
    setProfile((p) => {
      const cycles = { ...p.cycles };
      CYCLE_LIFTS.forEach((lift) => {
        if (cycles[lift]) cycles[lift] = { ...cycles[lift], cycleWeek: (cycles[lift].cycleWeek || 1) + 1 };
      });
      return { ...p, cycles };
    });
  };

  const startFreshCycle = () => {
    const today = new Date().toLocaleDateString("he-IL");
    setProfile((p) => {
      const cycles = { ...p.cycles };
      CYCLE_LIFTS.forEach((lift) => {
        cycles[lift] = { ...cycles[lift], cycleWeek: 1, cycleStartDate: today, cycleStart1RM: p.rms[lift] || null };
      });
      return { ...p, cycles };
    });
  };

  const addFiles = async (files) => {
    setStatus(null);
    const arr = [];
    for (const f of files) {
      try {
        const b64 = await fileToResizedBase64(f);
        const b64Small = await fileToResizedBase64(f, 1000, 0.7);
        arr.push({ id: Math.random().toString(36).slice(2), base64: b64, base64Small: b64Small, day: null, name: f.name });
      } catch { setStatus({ type: "err", text: "קריאת אחת התמונות נכשלה — נסה שוב." }); }
    }
    setImages((prev) => [...prev, ...arr]);
  };

  const setImgDay = (id, day) => setImages((p) => p.map((im) => (im.id === id ? { ...im, day } : im)));
  const removeImg = (id) => setImages((p) => p.filter((im) => im.id !== id));

  const analyzeAndGenerate = async () => {
    setBusy("analyze");
    setStatus({ type: "ok", text: "מנתח את אימוני המכון…" });
    let analysisResult;
    try {
      const content = buildAnalysisContent(images);
      analysisResult = await callClaude([{ role: "user", content }], 3500);
      setAnalysis(analysisResult);
      setWorkouts(null);
      setChatStates({});
    } catch (e) {
      setStatus({ type: "err", text: "הניתוח נכשל: " + e.message });
      setBusy(null);
      return;
    }
    setStatus({ type: "ok", text: "בונה את השבוע…" });
    await generate(analysisResult);
  };

  const generate = async (analysisOverride = null) => {
    const currentAnalysis = analysisOverride || analysis;
    setBusy("generate");
    if (!analysisOverride) setStatus({ type: "ok", text: "בונה את האימונים העצמאיים…" });
    try {
      const rmsText =
        LIFTS.filter((l) => profile.rms[l]).map((l) => `${l}: ${profile.rms[l]} kg`).join(", ")
        || "Not provided — use RPE instead of percentages";

      // Previous week: if editing, take the week after the one being edited in the array; else take weeks[0]
      const prevWk = editingWeekId
        ? weeks[weeks.findIndex((w) => w.id === editingWeekId) + 1] || null
        : weeks[0] || null;
      const prevWeekSummary = buildPrevWeekSummary(prevWk);

      // Explicit log deltas — list lifts where actual ≠ planned, to make memory visible in rationale
      const logDeltaLines = [];
      if (prevWk && Array.isArray(prevWk.workouts?.independentWorkouts)) {
        prevWk.workouts.independentWorkouts.forEach((iw) => {
          if (isMobilityWorkout(iw) || !iw.main) return;
          const sLog = prevWk.logs?.[iw.day]?.STRENGTH || {};
          const actualKgStr = sLog.main?.kg || sLog.actualResult || "";
          const feeling = sLog.main?.feeling || sLog.feeling || "";
          if (!actualKgStr && !feeling) return;
          const kgNums = actualKgStr.match(/\d+(?:\.\d+)?/g);
          const topKg = kgNums?.length ? parseFloat(kgNums[kgNums.length - 1]) : null;
          const line = `${iw.main.name}: planned ${iw.main.kg || "?"}, logged ${topKg ? topKg + " kg" : "—"}${feeling ? `, felt "${feeling}"` : ""}`;
          logDeltaLines.push(line);
        });
      }
      const logDeltaSection = logDeltaLines.length > 0
        ? `\n## Previous week logged data — QUOTE these numbers in weekRationale\n${logDeltaLines.join("\n")}\nIf logged > planned → athlete is stronger than programmed; increase next week load and say so. If "נכשלתי"/"קשה" → hold or reduce and say so. Always name the lift and the weight in weekRationale.`
        : "";

      // Compact cycle context — one line per CYCLE_LIFT
      const cycleContextLines = CYCLE_LIFTS.map((lift) => {
        const cyc = profile.cycles?.[lift];
        if (!cyc) return null;
        const cur1RM = parseFloat(profile.rms[lift]) || null;
        const start1RM = parseFloat(cyc.cycleStart1RM) || null;
        const week = cyc.cycleWeek || 1;
        const length = cyc.cycleLength || 4;
        const isDeload = week === length;
        return `${lift}: week ${week}/${length}${isDeload ? " (DELOAD)" : ""}` +
          (cur1RM ? `, 1RM ${cur1RM} kg` : ", 1RM unknown") +
          (start1RM && start1RM !== cur1RM ? `, cycle-start ${start1RM} kg` : "");
      }).filter(Boolean);
      const cycleContextText = cycleContextLines.join("\n");

      const prompt = buildGenerateWeekPrompt({
        weekNotes, rmsText, cycleContextText, logDeltaSection, prevWeekSummary, currentAnalysis,
        equipment: profile.equipment, weaknesses: profile.weaknesses,
      });

      const result = await callClaude([{ role: "user", content: prompt }], 8000);

      // ── Validation: independentWorkouts count must match days marked עצמאי in week ──
      const expectedCount = (result.week || []).filter((d) => d.type === "עצמאי").length;
      const actualCount = result.independentWorkouts?.length ?? 0;
      if (actualCount !== expectedCount) {
        throw new Error(
          `המנוע תכנן ${expectedCount} ימים עצמאיים אך החזיר ${actualCount} אימונים. לחץ "נסה שוב" כדי לייצר מחדש.`,
          { cause: "retry" }
        );
      }

      // ── Validation: if notes specify a total session count, verify non-rest days match ──
      const notesSessionMatch = weekNotes.match(/(\d+)\s*(אימונים|sessions?)/i);
      if (notesSessionMatch) {
        const targetSessions = parseInt(notesSessionMatch[1], 10);
        const actualSessions = (result.week || []).filter((d) => d.type !== "מנוחה").length;
        if (actualSessions !== targetSessions) {
          throw new Error(
            `ביקשת ${targetSessions} אימונים אך התוצאה מכילה ${actualSessions}. לחץ "נסה שוב".`,
            { cause: "retry" }
          );
        }
      }

      setWorkouts(result);
      setChatStates({});
      setWeekWhyOpen(false);
      setWeekChat({ open: false, messages: [], busy: false });

      if (editingWeekId) {
        // Update existing week — preserve results and logs
        setWeeks((prev) =>
          prev.map((wk) =>
            wk.id === editingWeekId
              ? { ...wk, workouts: result, chats: {}, date: new Date().toLocaleDateString("he-IL"), weekNotes }
              : wk
          )
        );
        setActiveWeekId(editingWeekId);
        setEditingWeekId(null);
        setStatus({ type: "ok", text: "השבוע עודכן בהיסטוריה ✓" });
      } else {
        const newId = Date.now();
        setWeeks((prev) => [
          { id: newId, date: new Date().toLocaleDateString("he-IL"), analysis, workouts: result, results: {}, chats: {}, weekNotes, logs: {} },
          ...prev,
        ]);
        setActiveWeekId(newId);
        setStatus({ type: "ok", text: "האימונים נבנו ונשמרו בהיסטוריה ✓" });
      }
    } catch (e) {
      const isRetry = e.cause === "retry" || e.message.includes("נסה שוב");
      setStatus({ type: "err", text: e.message, retry: isRetry });
    }
    setBusy(null);
  };

  /* ---------- chat ---------- */
  const getChatState = (day) => chatStates[day] || { open: false, messages: [], busy: false };

  const toggleChat = (day) => {
    setChatStates((prev) => {
      const cs = prev[day] || { open: false, messages: [], busy: false };
      return { ...prev, [day]: { ...cs, open: !cs.open } };
    });
  };

  const sendChat = async (day, userText) => {
    const workout = workouts?.independentWorkouts?.find((w) => w.day === day);
    if (!workout) return;

    const cs = getChatState(day);
    const newMessages = [...cs.messages, { role: "user", text: userText }];
    setChatStates((prev) => ({ ...prev, [day]: { ...cs, messages: newMessages, busy: true, open: true } }));

    const systemContext = buildWorkoutChatSystemPrompt(workout);

    // Build multi-turn API messages
    const apiMessages = [];
    if (cs.messages.length === 0) {
      apiMessages.push({ role: "user", content: `${systemContext}\n\n---\n\nYoav: ${userText}` });
    } else {
      cs.messages.forEach((m, i) => {
        if (m.role === "user") {
          apiMessages.push({
            role: "user",
            content: i === 0 ? `${systemContext}\n\n---\n\nYoav: ${m.text}` : m.text,
          });
        } else {
          apiMessages.push({ role: "assistant", content: m.rawJson || m.text });
        }
      });
      apiMessages.push({ role: "user", content: userText });
    }

    try {
      const { parsed: result, raw } = await callClaudeWithRaw(apiMessages, 2500);
      const assistantMsg = { role: "assistant", text: result.message || "", rawJson: raw, action: result.action };
      const updatedMessages = [...newMessages, assistantMsg];

      if (result.action === "update" && result.workout) {
        const updatedWorkout = { ...result.workout, day };
        setWorkouts((prev) => ({
          ...prev,
          independentWorkouts: prev.independentWorkouts.map((w) => w.day === day ? updatedWorkout : w),
        }));
        setWeeks((prev) => prev.map((wk, idx) =>
          idx === 0 ? {
            ...wk,
            workouts: { ...wk.workouts, independentWorkouts: wk.workouts.independentWorkouts.map((w) => w.day === day ? updatedWorkout : w) },
            chats: { ...wk.chats, [day]: updatedMessages },
          } : wk
        ));
      } else {
        setWeeks((prev) => prev.map((wk, idx) =>
          idx === 0 ? { ...wk, chats: { ...wk.chats, [day]: updatedMessages } } : wk
        ));
      }

      setChatStates((prev) => ({ ...prev, [day]: { messages: updatedMessages, busy: false, open: true } }));
    } catch (e) {
      const errMsg = { role: "assistant", text: "שגיאה: " + e.message, action: "error" };
      setChatStates((prev) => ({
        ...prev,
        [day]: { messages: [...newMessages, errMsg], busy: false, open: true },
      }));
    }
  };

  /* ---------- week-level chat ---------- */
  const sendWeekChat = async (userText) => {
    const newMessages = [...weekChat.messages, { role: "user", text: userText }];
    setWeekChat((prev) => ({ ...prev, messages: newMessages, busy: true, open: true }));

    const systemContext = buildWeekChatSystemPrompt({
      analysis, week: workouts?.week, independentWorkouts: workouts?.independentWorkouts,
    });

    const apiMessages = [];
    if (weekChat.messages.length === 0) {
      apiMessages.push({ role: "user", content: `${systemContext}\n\n---\n\nYoav: ${userText}` });
    } else {
      weekChat.messages.forEach((m, i) => {
        if (m.role === "user") {
          apiMessages.push({ role: "user", content: i === 0 ? `${systemContext}\n\n---\n\nYoav: ${m.text}` : m.text });
        } else {
          apiMessages.push({ role: "assistant", content: m.rawJson || m.text });
        }
      });
      apiMessages.push({ role: "user", content: userText });
    }

    try {
      const { parsed: result, raw } = await callClaudeWithRaw(apiMessages, 3000);
      const assistantMsg = { role: "assistant", text: result.message || "", rawJson: raw, action: result.action };
      const updatedMessages = [...newMessages, assistantMsg];

      if (result.action === "update") {
        const updated = {
          ...workouts,
          ...(result.week && { week: result.week }),
          ...(result.independentWorkouts && { independentWorkouts: result.independentWorkouts }),
        };
        setWorkouts(updated);
        setWeeks((prev) => prev.map((wk, idx) => idx === 0 ? { ...wk, workouts: updated } : wk));
      }
      setWeekChat({ open: true, messages: updatedMessages, busy: false });
    } catch (e) {
      const errMsg = { role: "assistant", text: "שגיאה: " + e.message, action: "error" };
      setWeekChat({ open: true, messages: [...newMessages, errMsg], busy: false });
    }
  };

  /* ---------- history editing ---------- */
  const editWeek = (weekId) => {
    const wk = weeks.find((w) => w.id === weekId);
    if (!wk) return;
    setAnalysis(wk.analysis || null);
    setWorkouts(null);
    setImages([]);
    setChatStates({});
    setEditingWeekId(weekId);
    setActiveWeekId(weekId);
    setWeekNotes(wk.weekNotes || "");
    setStatus({ type: "ok", text: `שבוע מ-${wk.date} נטען לעריכה — לחץ "בנה מחדש" בשלב 2 כדי לייצר אימונים חדשים.` });
    setTab("week");
  };

  /* ---------- other handlers ---------- */
  const saveResult = (weekId, dayKey, text) =>
    setWeeks((prev) => prev.map((w) => (w.id === weekId ? { ...w, results: { ...w.results, [dayKey]: text } } : w)));

  const resetWeek = () => {
    setImages([]); setAnalysis(null); setWorkouts(null);
    setStatus(null); setChatStates({}); setEditingWeekId(null); setActiveWeekId(null); setWeekWhyOpen(false);
    setWeekChat({ open: false, messages: [], busy: false }); setWeekNotes("");
  };

  // Clears the working area to start building the NEXT week's plan — the current week is
  // already saved in "weeks" and stays fully available (and loggable) under "היסטוריה".
  const planNextWeek = () => {
    const prevDate = weeks.find((w) => w.id === activeWeekId)?.date;
    resetWeek();
    setStatus({
      type: "ok",
      text: prevDate
        ? `השבוע מ-${prevDate} נשמר בהיסטוריה ואפשר לתעד בו תוצאות בכל שלב — בוא נתכנן את השבוע הבא.`
        : "בוא נתכנן שבוע חדש.",
    });
  };

  const [historyResetConfirm, setHistoryResetConfirm] = useState(false);
  const [coachSummary, setCoachSummary] = useState(null);
  const [coachBusy, setCoachBusy] = useState(false);

  const generateCoachSummary = async (history) => {
    setCoachBusy(true);
    setCoachSummary(null);
    try {
      const prompt = buildCoachSummaryPrompt({ profile, liftHistory: history });
      const { raw } = await callClaudeWithRaw([{ role: "user", content: prompt }], 800);
      setCoachSummary(raw);
    } catch (e) {
      setCoachSummary("שגיאה בטעינת סיכום המאמן — נסה שוב.");
    }
    setCoachBusy(false);
  };

  const resetHistory = () => {
    setWeeks([]);
    // Also clear working state so nothing stale remains
    setImages([]); setAnalysis(null); setWorkouts(null);
    setStatus(null); setChatStates({}); setEditingWeekId(null); setActiveWeekId(null); setWeekWhyOpen(false);
    setWeekChat({ open: false, messages: [], busy: false }); setWeekNotes("");
    setHistoryResetConfirm(false);
    setStatus({ type: "ok", text: "ההיסטוריה נמחקה — המערכת מוכנה להתחלה חדשה." });
  };

  /* ---------- performance log ---------- */
  const saveLog = (weekId, day, section, field, value) => {
    if (!weekId) return;
    setWeeks((prev) => prev.map((wk) => {
      if (wk.id !== weekId) return wk;
      const logs = { ...(wk.logs || {}) };
      const dayLogs = { ...(logs[day] || {}) };
      dayLogs[section] = { ...(dayLogs[section] || { actualResult: "", feeling: "", note: "" }), [field]: value };
      logs[day] = dayLogs;
      return { ...wk, logs };
    }));
  };
  const currentWeekLogs = weeks.find((w) => w.id === activeWeekId)?.logs || {};
  const explicitSaveWeeks = () => save("weeks", weeks);

  return (
    <ErrorBoundary>
    <div dir="rtl" style={{ background: C.bg, minHeight: "100vh", fontFamily: "'Heebo','Segoe UI',system-ui,sans-serif", color: C.ink }}>
      <header style={{ borderBottom: `2px solid ${C.ink}`, padding: "18px 20px 14px", background: C.card }}>
        <div style={{ maxWidth: 860, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.red, letterSpacing: 2 }}>STRENGTH FIRST</div>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 900 }}>מתכנן השבוע של יואב</h1>
          </div>
          <nav style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[["week", "השבוע"], ["profile", "פרופיל"], ["history", "היסטוריה"], ["progress", "התקדמות"], ["analysis", "ניתוח"]].map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} style={{
                fontFamily: "inherit", fontSize: 14, fontWeight: 700, padding: "7px 16px",
                borderRadius: 20, cursor: "pointer",
                border: `2px solid ${tab === k ? C.ink : C.line}`,
                background: tab === k ? C.ink : "transparent",
                color: tab === k ? C.bg : C.ink,
              }}>
                {l}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main style={{ maxWidth: 860, margin: "0 auto", padding: "20px 20px 60px" }}>

        {/* status banner */}
        {status && (
          <div style={{
            border: `2px solid ${status.type === "err" ? C.red : C.green}`,
            background: status.type === "err" ? C.redSoft : C.greenSoft,
            color: status.type === "err" ? C.red : C.green,
            borderRadius: 8, padding: "10px 14px", marginBottom: 14,
            fontWeight: 700, fontSize: 14,
            display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap",
          }}>
            <span>{status.text}</span>
            {status.retry && (
              <button
                onClick={() => generate()}
                disabled={!!busy}
                style={{
                  fontFamily: "inherit", fontWeight: 700, fontSize: 13,
                  padding: "5px 14px", borderRadius: 7,
                  border: `2px solid ${C.red}`, background: C.red, color: "#fff",
                  cursor: "pointer", whiteSpace: "nowrap",
                }}
              >
                נסה שוב
              </button>
            )}
          </div>
        )}

        {/* PR celebration banner */}
        {prPrompt && (
          <div style={{
            border: `2px solid ${C.green}`, background: C.greenSoft, borderRadius: 8,
            padding: "12px 16px", marginBottom: 14,
            display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10,
          }}>
            <div style={{ flex: 1, fontWeight: 700, fontSize: 14, color: C.green }}>
              🎉 שיא חדש אפשרי ב-{prPrompt.lift}!{" "}
              רשמת {prPrompt.actualKg} ק"ג → מוערך 1RM: <strong>{prPrompt.estimatedRM} ק"ג</strong>
              {prPrompt.oldRM > 0 && ` (הקודם: ${prPrompt.oldRM} ק"ג)`}.{" "}
              לעדכן את הפרופיל?
            </div>
            <button onClick={confirmPR} style={{ fontFamily: "inherit", fontWeight: 800, fontSize: 13, padding: "6px 18px", borderRadius: 7, border: `2px solid ${C.green}`, background: C.green, color: "#fff", cursor: "pointer" }}>
              כן — עדכן 1RM
            </button>
            <button onClick={() => setPrPrompt(null)} style={{ fontFamily: "inherit", fontWeight: 700, fontSize: 13, padding: "6px 14px", borderRadius: 7, border: `1.5px solid ${C.line}`, background: C.bg, color: C.sub, cursor: "pointer" }}>
              לא עכשיו
            </button>
          </div>
        )}

        <div className="tp-tab-content" key={tab}>
        {tab === "week" && (
          <WeekTab
            tips={tips}
            editingWeekId={editingWeekId} workouts={workouts} weeks={weeks} activeWeekId={activeWeekId}
            profile={profile} setTab={setTab}
            images={images} fileRef={fileRef} addFiles={addFiles} setImgDay={setImgDay} removeImg={removeImg}
            missingDays={missingDays} analyzeDisabled={analyzeDisabled} busy={busy}
            weekNotes={weekNotes} setWeekNotes={setWeekNotes}
            analyzeAndGenerate={analyzeAndGenerate} generate={generate}
            analysis={analysis}
            weekWhyOpen={weekWhyOpen} setWeekWhyOpen={setWeekWhyOpen}
            getChatState={getChatState} toggleChat={toggleChat} sendChat={sendChat}
            currentWeekLogs={currentWeekLogs} saveLog={saveLog} onExplicitSave={explicitSaveWeeks} checkPR={checkPR}
            weekChat={weekChat} setWeekChat={setWeekChat} sendWeekChat={sendWeekChat}
            planNextWeek={planNextWeek}
            setLightbox={setLightbox}
          />
        )}

        {tab === "profile" && (
          <ProfileTab
            profile={profile} setProfile={setProfile} setRM={setRM} saveProfile={saveProfile}
            setCycleField={setCycleField} newCyclePrompt={newCyclePrompt} setNewCyclePrompt={setNewCyclePrompt}
            startNewCycle={startNewCycle} advanceCycleWeek={advanceCycleWeek} startFreshCycle={startFreshCycle}
            historyResetConfirm={historyResetConfirm} setHistoryResetConfirm={setHistoryResetConfirm} resetHistory={resetHistory}
          />
        )}

        {tab === "history" && (
          <HistoryTab weeks={weeks} editWeek={editWeek} saveResult={saveResult} saveLog={saveLog} onExplicitSave={explicitSaveWeeks} />
        )}

        {tab === "progress" && <ProgressTab liftHistory={liftHistory} profile={profile} />}

        {tab === "analysis" && (
          <AnalysisTab
            liftHistory={liftHistory} profile={profile}
            coachSummary={coachSummary} coachBusy={coachBusy} generateCoachSummary={generateCoachSummary}
          />
        )}
        </div>

      </main>
    </div>
    {lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}
    </ErrorBoundary>
  );
}
