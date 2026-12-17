import { C } from "../lib/theme.js";
import { Card } from "./Atoms.jsx";

export function WorkoutEntryCard({ workout }) {
  const date = new Date(workout.loggedAt).toLocaleDateString("he-IL");
  return (
    <Card accent={workout.rxOrScaled === "RX" ? C.red : C.blue}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
        <div style={{ fontWeight: 800, fontSize: 15 }}>{workout.title}</div>
        <div style={{ fontSize: 12, color: C.sub }}>{date}</div>
      </div>
      <div style={{ fontSize: 12, color: C.sub, marginTop: 2, marginBottom: 8 }}>
        {workout.format}{workout.rxOrScaled ? ` · ${workout.rxOrScaled}` : ""}{workout.result?.value ? ` · ${workout.result.value}` : ""}
      </div>
      {workout.movements?.length > 0 && (
        <div style={{ fontSize: 13, color: C.ink, marginBottom: workout.athleteNotes ? 6 : 0 }}>
          {workout.movements.map((m) => `${m.name}${m.scheme ? ` ${m.scheme}` : ""}${m.load ? ` ${m.load}` : ""}`).join(" · ")}
        </div>
      )}
      {workout.athleteNotes && (
        <div style={{ fontSize: 13, color: C.sub, fontStyle: "italic" }}>"{workout.athleteNotes}"</div>
      )}
    </Card>
  );
}
