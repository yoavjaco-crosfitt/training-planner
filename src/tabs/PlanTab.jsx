import { C } from "../lib/theme.js";
import { Btn, Card, Spinner } from "../components/Atoms.jsx";
import { WeekPlanCard } from "../components/WeekPlanCard.jsx";
import { CoachChat } from "../components/CoachChat.jsx";

export function PlanTab({ plan, generateBusy, onGenerate, chatMessages, onSendChat, chatBusy }) {
  return (
    <div>
      <Card accent={C.blue}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 15 }}>תוכנית השבוע</div>
            {plan && <div style={{ fontSize: 12, color: C.sub }}>נוצרה {new Date(plan.generatedAt).toLocaleDateString("he-IL")}</div>}
          </div>
          <Btn primary onClick={onGenerate} disabled={generateBusy}>
            {generateBusy ? <Spinner label="בונה שבוע…" /> : plan ? "בנה מחדש" : "בנה תוכנית שבוע"}
          </Btn>
        </div>
      </Card>

      {plan && <WeekPlanCard plan={plan} />}

      {plan && (
        <>
          <div style={{ fontWeight: 800, fontSize: 14, color: C.sub, margin: "18px 0 10px" }}>לבקש שינוי בתוכנית</div>
          <CoachChat messages={chatMessages} onSend={onSendChat} busy={chatBusy} />
        </>
      )}
    </div>
  );
}
