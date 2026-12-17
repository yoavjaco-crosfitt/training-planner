import { C } from "../lib/theme.js";
import { QuickLogCard } from "../components/QuickLogCard.jsx";
import { ParsedWorkoutReview } from "../components/ParsedWorkoutReview.jsx";
import { WorkoutEntryCard } from "../components/WorkoutEntryCard.jsx";

export function HomeTab({ recentWorkouts, pendingWorkout, parseBusy, onParse, onSaveParsed, onDiscardParsed }) {
  return (
    <div>
      {!pendingWorkout && <QuickLogCard onParse={onParse} busy={parseBusy} />}
      {pendingWorkout && (
        <ParsedWorkoutReview workout={pendingWorkout} onSave={onSaveParsed} onDiscard={onDiscardParsed} />
      )}

      {recentWorkouts.length > 0 && (
        <>
          <div style={{ fontWeight: 800, fontSize: 14, color: C.sub, margin: "18px 0 10px" }}>אימונים אחרונים</div>
          {recentWorkouts.slice(0, 5).map((w) => <WorkoutEntryCard key={w.id} workout={w} />)}
        </>
      )}
    </div>
  );
}
