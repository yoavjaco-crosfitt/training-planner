import { useMemo } from "react";
import { C } from "../lib/theme.js";
import { Btn, Card } from "../components/Atoms.jsx";
import { LIFTS } from "../lib/lifts.js";
import { exportBackup, importBackupFromFile } from "../lib/storage.js";
import { buildLiftProgressSeries, buildWeeklyVolume } from "../lib/progressStats.js";
import { ProgressChart } from "../components/ProgressChart.jsx";
import { supabase } from "../lib/supabaseClient.js";

export function ProfileTab({ profile, setProfile, workouts }) {
  const setRM = (lift, v) => setProfile((p) => ({ ...p, rms: { ...p.rms, [lift]: v } }));

  const handleImport = async (file) => {
    const res = await importBackupFromFile(file);
    if (res.ok) window.location.reload();
  };

  const fieldStyle = {
    fontFamily: "inherit", fontSize: 14, padding: "7px 10px", borderRadius: 7,
    border: `1.5px solid ${C.line}`, background: C.bg, color: C.ink, width: 90, boxSizing: "border-box",
  };

  const liftSeries = useMemo(() => buildLiftProgressSeries(workouts || []), [workouts]);
  const weeklyVolume = useMemo(() => buildWeeklyVolume(workouts || []), [workouts]);
  const liftsWithData = Object.keys(liftSeries).filter((l) => liftSeries[l].length >= 2);

  return (
    <div>
      {(liftsWithData.length > 0 || weeklyVolume.length >= 2) && (
        <Card accent={C.green}>
          <div style={{ fontWeight: 800, marginBottom: 10 }}>התקדמות</div>
          {weeklyVolume.length >= 2 && (
            <ProgressChart
              label="נפח אימונים שבועי"
              unit=""
              points={weeklyVolume.map((w) => ({ date: w.week, value: w.count }))}
            />
          )}
          {liftsWithData.map((lift) => (
            <ProgressChart
              key={lift}
              label={`1RM מוערך — ${lift}`}
              unit=" ק״ג"
              points={liftSeries[lift].map((p) => ({ date: p.date, value: p.value }))}
            />
          ))}
        </Card>
      )}

      <Card accent={C.blue}>
        <div style={{ fontWeight: 800, marginBottom: 10 }}>1RM ידועים</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {LIFTS.map((lift) => (
            <label key={lift} style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 4 }}>
              {lift}
              <input value={profile.rms?.[lift] || ""} onChange={(e) => setRM(lift, e.target.value)} style={fieldStyle} placeholder="ק&quot;ג" />
            </label>
          ))}
        </div>
      </Card>

      <Card>
        <div style={{ fontWeight: 800, marginBottom: 10 }}>ציוד ומגבלות</div>
        <textarea
          value={profile.equipment || ""}
          onChange={(e) => setProfile((p) => ({ ...p, equipment: e.target.value }))}
          placeholder="ציוד זמין, פציעות קבועות, מגבלות..."
          rows={3}
          style={{ ...fieldStyle, width: "100%", resize: "vertical" }}
        />
      </Card>

      <Card>
        <div style={{ fontWeight: 800, marginBottom: 10 }}>גיבוי ושחזור</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Btn onClick={exportBackup}>ייצוא גיבוי JSON</Btn>
          <label style={{ display: "inline-block" }}>
            <input type="file" accept="application/json" hidden onChange={(e) => e.target.files[0] && handleImport(e.target.files[0])} />
            <span onClick={(e) => e.currentTarget.previousSibling.click()} style={{
              fontFamily: "inherit", fontWeight: 700, fontSize: 15, padding: "11px 22px", borderRadius: 8,
              border: `2px solid ${C.ink}`, background: C.card, color: C.ink, cursor: "pointer", display: "inline-block",
            }}>
              ייבוא גיבוי
            </span>
          </label>
        </div>
      </Card>

      <Card>
        <div style={{ fontWeight: 800, marginBottom: 10 }}>חשבון</div>
        <Btn onClick={() => supabase.auth.signOut()}>התנתק</Btn>
      </Card>
    </div>
  );
}
