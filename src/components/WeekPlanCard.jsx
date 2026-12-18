import { C } from "../lib/theme.js";
import { Card } from "./Atoms.jsx";

function RecommendationChip({ recommendation }) {
  if (!recommendation) return null;
  const attend = recommendation === "attend";
  return (
    <span style={{
      fontSize: 11, fontWeight: 800, padding: "2px 10px", borderRadius: 12,
      background: attend ? C.greenSoft : C.amberSoft, color: attend ? C.green : C.amber,
    }}>
      {attend ? "✓ להשתתף" : "✕ לדלג"}
    </span>
  );
}

export function WeekPlanCard({ plan }) {
  return (
    <div>
      {plan.weekRationale && (
        <Card accent={C.blue}>
          <div style={{ fontSize: 14, fontStyle: "italic", color: C.blue }}>💡 {plan.weekRationale}</div>
        </Card>
      )}
      {plan.days.map((d) => (
        <Card key={d.day} accent={d.type === "rest" ? C.line : d.groupWorkout ? C.amber : C.red}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 6 }}>
            <div style={{ fontWeight: 800, fontSize: 15 }}>{d.day}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {d.groupWorkout && <RecommendationChip recommendation={d.recommendation} />}
              {(d.type === "independent" || d.type === "both") && (
                <div style={{ fontSize: 12, color: C.sub }}>{d.format}{d.focus ? ` · ${d.focus}` : ""}</div>
              )}
            </div>
          </div>

          {d.type === "rest" && !d.groupWorkout && (
            <div style={{ color: C.sub, fontSize: 13, marginTop: 6 }}>מנוחה</div>
          )}

          {d.groupWorkout && (
            <div style={{ fontSize: 13, color: C.ink, marginTop: 8, background: C.amberSoft, borderRadius: 8, padding: "6px 10px" }}>
              <strong>{d.groupWorkout.title || "אימון קבוצה"}</strong>{d.groupWorkout.format ? ` (${d.groupWorkout.format})` : ""}
              {d.groupWorkout.summary && <div style={{ marginTop: 2 }}>{d.groupWorkout.summary}</div>}
            </div>
          )}

          {d.movements?.length > 0 && (
            <div style={{ fontSize: 13, color: C.ink, marginTop: 8 }}>
              {d.movements.map((m, i) => (
                <div key={i}>{m.name}{m.scheme ? ` — ${m.scheme}` : ""}{m.targetLoad ? ` · ${m.targetLoad}` : ""}</div>
              ))}
            </div>
          )}

          {d.rationale && <div style={{ fontSize: 12, color: C.sub, fontStyle: "italic", marginTop: 6 }}>{d.rationale}</div>}
        </Card>
      ))}
    </div>
  );
}
