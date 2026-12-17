import { useEffect, useState } from "react";

import { C } from "./lib/theme.js";
import { load, save } from "./lib/storage.js";
import { callClaude, callClaudeWithRaw } from "./lib/claudeApi.js";
import { normalizeParsedWorkout } from "./lib/workoutSchema.js";
import { loadCoachMemory, mergeCoachMemoryUpdate, buildCoachMemoryContext } from "./lib/coachMemory.js";
import { normalizeWeekPlan } from "./lib/weekPlan.js";
import { buildParseWorkoutContent } from "./prompts/parseWorkoutPrompt.js";
import { buildCoachChatSystemPrompt } from "./prompts/coachChatPrompt.js";
import { buildGenerateWeekPrompt } from "./prompts/generateWeekPrompt.js";
import { buildPlanChatSystemPrompt } from "./prompts/planChatPrompt.js";

import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { BottomNav } from "./components/BottomNav.jsx";

import { HomeTab } from "./tabs/HomeTab.jsx";
import { LogTab } from "./tabs/LogTab.jsx";
import { CoachTab } from "./tabs/CoachTab.jsx";
import { PlanTab } from "./tabs/PlanTab.jsx";
import { ProfileTab } from "./tabs/ProfileTab.jsx";

export default function App() {
  const [tab, setTab] = useState("home");

  const [workouts, setWorkouts] = useState(() => load("workoutLog", []));
  const [profile, setProfile] = useState(() => load("profile", { rms: {}, equipment: "" }));
  const [chatMessages, setChatMessages] = useState(() => load("coachChatHistory", []));
  const [plan, setPlan] = useState(() => load("weekPlan", null));
  const [planChatMessages, setPlanChatMessages] = useState(() => load("planChatHistory", []));

  const [pendingWorkout, setPendingWorkout] = useState(null);
  const [parseBusy, setParseBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [planBusy, setPlanBusy] = useState(false);
  const [planChatBusy, setPlanChatBusy] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => { save("workoutLog", workouts); }, [workouts]);
  useEffect(() => { save("profile", profile); }, [profile]);
  useEffect(() => { save("coachChatHistory", chatMessages); }, [chatMessages]);
  useEffect(() => { save("weekPlan", plan); }, [plan]);
  useEffect(() => { save("planChatHistory", planChatMessages); }, [planChatMessages]);

  const parseWorkout = async ({ images, textInput }) => {
    setParseBusy(true);
    setStatus(null);
    try {
      const coachMemoryContext = buildCoachMemoryContext(loadCoachMemory());
      const content = buildParseWorkoutContent({ images, textInput, coachMemoryContext });
      const result = await callClaude([{ role: "user", content }], 3000);
      const source = images.length && textInput?.trim() ? "mixed" : images.length ? "photo" : "text";
      setPendingWorkout(normalizeParsedWorkout(result, source));
    } catch (e) {
      setStatus({ type: "err", text: "הניתוח נכשל: " + e.message });
    }
    setParseBusy(false);
  };

  const saveParsedWorkout = (w) => {
    setWorkouts((prev) => [w, ...prev]);
    setPendingWorkout(null);
    setStatus({ type: "ok", text: "האימון נשמר ✓" });
  };

  const sendCoachMessage = async (text) => {
    const newMessages = [...chatMessages, { role: "user", text }];
    setChatMessages(newMessages);
    setChatBusy(true);

    const systemPrompt = buildCoachChatSystemPrompt({
      coachMemory: loadCoachMemory(), recentWorkouts: workouts, profile,
    });

    const apiMessages = [];
    chatMessages.forEach((m, i) => {
      if (m.role === "user") {
        apiMessages.push({ role: "user", content: i === 0 ? `${systemPrompt}\n\n---\n\nיואב: ${m.text}` : m.text });
      } else {
        apiMessages.push({ role: "assistant", content: m.rawJson || m.text });
      }
    });
    apiMessages.push({ role: "user", content: chatMessages.length === 0 ? `${systemPrompt}\n\n---\n\nיואב: ${text}` : text });

    try {
      const { parsed: result, raw } = await callClaudeWithRaw(apiMessages, 1200);
      if (result.memoryUpdate) mergeCoachMemoryUpdate(result.memoryUpdate);
      setChatMessages([...newMessages, { role: "assistant", text: result.message || raw, rawJson: raw }]);
    } catch (e) {
      setChatMessages([...newMessages, { role: "assistant", text: "שגיאה: " + e.message }]);
    }
    setChatBusy(false);
  };

  const generatePlan = async () => {
    setPlanBusy(true);
    setStatus(null);
    try {
      const prompt = buildGenerateWeekPrompt({ recentWorkouts: workouts, coachMemory: loadCoachMemory(), profile });
      const result = await callClaude([{ role: "user", content: prompt }], 4000);
      setPlan(normalizeWeekPlan(result));
      setPlanChatMessages([]);
    } catch (e) {
      setStatus({ type: "err", text: "בניית התוכנית נכשלה: " + e.message });
    }
    setPlanBusy(false);
  };

  const sendPlanChat = async (text) => {
    if (!plan) return;
    const newMessages = [...planChatMessages, { role: "user", text }];
    setPlanChatMessages(newMessages);
    setPlanChatBusy(true);

    const systemPrompt = buildPlanChatSystemPrompt({ plan });
    const apiMessages = [];
    planChatMessages.forEach((m, i) => {
      if (m.role === "user") {
        apiMessages.push({ role: "user", content: i === 0 ? `${systemPrompt}\n\n---\n\nיואב: ${m.text}` : m.text });
      } else {
        apiMessages.push({ role: "assistant", content: m.rawJson || m.text });
      }
    });
    apiMessages.push({ role: "user", content: planChatMessages.length === 0 ? `${systemPrompt}\n\n---\n\nיואב: ${text}` : text });

    try {
      const { parsed: result, raw } = await callClaudeWithRaw(apiMessages, 3000);
      setPlanChatMessages([...newMessages, { role: "assistant", text: result.message || raw, rawJson: raw }]);
      if (result.action === "update" && result.days) {
        setPlan(normalizeWeekPlan({ days: result.days, weekRationale: result.weekRationale || plan.weekRationale }));
      }
    } catch (e) {
      setPlanChatMessages([...newMessages, { role: "assistant", text: "שגיאה: " + e.message }]);
    }
    setPlanChatBusy(false);
  };

  return (
    <ErrorBoundary>
      <div dir="rtl" style={{ background: C.bg, minHeight: "100vh", fontFamily: "'Heebo','Segoe UI',system-ui,sans-serif", color: C.ink, paddingBottom: 76 }}>
        <header style={{ borderBottom: `2px solid ${C.ink}`, padding: "16px 18px 12px", background: C.card }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.red, letterSpacing: 2 }}>STRENGTH FIRST</div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900 }}>המאמן של יואב</h1>
        </header>

        <main style={{ maxWidth: 560, margin: "0 auto", padding: "16px 16px 10px" }}>
          {status && (
            <div style={{
              border: `2px solid ${status.type === "err" ? C.red : C.green}`,
              background: status.type === "err" ? C.redSoft : C.greenSoft,
              color: status.type === "err" ? C.red : C.green,
              borderRadius: 8, padding: "10px 14px", marginBottom: 14, fontWeight: 700, fontSize: 14,
            }}>
              {status.text}
            </div>
          )}

          <div className="tp-tab-content" key={tab}>
            {tab === "home" && (
              <HomeTab
                recentWorkouts={workouts}
                pendingWorkout={pendingWorkout}
                parseBusy={parseBusy}
                onParse={parseWorkout}
                onSaveParsed={saveParsedWorkout}
                onDiscardParsed={() => setPendingWorkout(null)}
              />
            )}
            {tab === "log" && <LogTab workouts={workouts} />}
            {tab === "coach" && <CoachTab messages={chatMessages} onSend={sendCoachMessage} busy={chatBusy} />}
            {tab === "plan" && (
              <PlanTab
                plan={plan} generateBusy={planBusy} onGenerate={generatePlan}
                chatMessages={planChatMessages} onSendChat={sendPlanChat} chatBusy={planChatBusy}
              />
            )}
            {tab === "profile" && <ProfileTab profile={profile} setProfile={setProfile} workouts={workouts} />}
          </div>
        </main>

        <BottomNav tab={tab} setTab={setTab} />
      </div>
    </ErrorBoundary>
  );
}
