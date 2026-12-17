import { useMemo, useState } from "react";
import { C } from "../lib/theme.js";
import { WorkoutEntryCard } from "../components/WorkoutEntryCard.jsx";

export function LogTab({ workouts }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return workouts;
    return workouts.filter((w) =>
      w.title.toLowerCase().includes(q) ||
      w.format.toLowerCase().includes(q) ||
      (w.movements || []).some((m) => m.name.toLowerCase().includes(q))
    );
  }, [workouts, query]);

  return (
    <div>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="חפש לפי תרגיל / פורמט / שם אימון"
        style={{
          width: "100%", fontFamily: "inherit", fontSize: 15, padding: "10px 12px",
          borderRadius: 8, border: `1.5px solid ${C.line}`, background: C.card, color: C.ink,
          boxSizing: "border-box", marginBottom: 14,
        }}
      />
      {filtered.length === 0 && <div style={{ color: C.sub, fontSize: 14 }}>אין עדיין אימונים תואמים.</div>}
      {filtered.map((w) => <WorkoutEntryCard key={w.id} workout={w} />)}
    </div>
  );
}
