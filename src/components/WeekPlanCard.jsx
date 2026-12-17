import { C } from "../lib/theme.js";
import { Card } from "./Atoms.jsx";

export function WeekPlanCard({ plan }) {
  return (
    <div>
      {plan.weekRationale && (
        <Card accent={C.blue}>
          <div style={{ fontSize: 14, fontStyle: "italic", color: C.blue }}>💡 {plan.weekRationale}</div>
        </Card>
      )}
      {plan.days.map((d) => (
        <Card key={d.day} accent={d.type === "rest" ? C.line : C.red}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 6 }}>
            <div style={{ fontWeight: 800, fontSize: 15 }}>{d.day}</div>
            {d.type === "session" && <div style={{ fontSize: 12, color: C.sub }}>{d.format}{d.focus ? ` · ${d.focus}` : ""}</div>}
          </div>
          {d.type === "rest" ? (
            <div style={{ color: C.sub, fontSize: 13, marginTop: 6 }}>מנוחה</div>
          ) : (
            <>
              <div style={{ fontSize: 13, color: C.ink, marginTop: 8 }}>
                {d.movements.map((m, i) => (
                  <div key={i}>{m.name}{m.scheme ? ` — ${m.scheme}` : ""}{m.targetLoad ? ` (${m.targetLoad})` : ""}</div>
                ))}
              </div>
              {d.rationale && <div style={{ fontSize: 12, color: C.sub, fontStyle: "italic", marginTop: 6 }}>{d.rationale}</div>}
            </>
          )}
        </Card>
      ))}
    </div>
  );
}
