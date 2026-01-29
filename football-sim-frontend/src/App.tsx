import { useEffect, useMemo, useState } from "react";
import { createSimulation, getTeams, updateTeam, to100 } from "./api";
import type { Team, Tactics, Simulation, MatchEvent } from "./api";

const defaultTactics = (formation: Tactics["formation"]): Tactics => ({
  formation,
  pressing: 60,
  lineHeight: 55,
  tempo: 60,
  directness: 50,
  width: 55,
});

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function to10(xOutOf100: number) {
  return Math.max(1, Math.min(10, Math.round(xOutOf100 / 10)));
}

function eventLabel(e: MatchEvent) {
  if (e.type === "GOAL") return `⚽️ Goal (xG ${e.xg.toFixed(2)})`;
  if (e.type === "SHOT") return `${e.onTarget ? "🎯" : "🥅"} Shot (xG ${e.xg.toFixed(2)})`;
  if (e.type === "CARD") return e.card === "RED" ? "🟥 Red card" : "🟨 Yellow card";
  return e.type;
}

export default function App() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loadingTeams, setLoadingTeams] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [homeTeamId, setHomeTeamId] = useState("");
  const [awayTeamId, setAwayTeamId] = useState("");

  const [homeTac, setHomeTac] = useState<Tactics>(() => defaultTactics("433"));
  const [awayTac, setAwayTac] = useState<Tactics>(() => defaultTactics("4231"));

  const [running, setRunning] = useState(false);
  const [sim, setSim] = useState<Simulation | null>(null);

  // Team editor state
  const [editTeamId, setEditTeamId] = useState<string>("");
  const [editName, setEditName] = useState<string>("");
  const [editAtk10, setEditAtk10] = useState<number>(7);
  const [editMid10, setEditMid10] = useState<number>(7);
  const [editDef10, setEditDef10] = useState<number>(7);
  const [savingTeam, setSavingTeam] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string>("");

  async function loadTeams() {
    setError(null);
    try {
      setLoadingTeams(true);
      const t = await getTeams();
      setTeams(t);

      if (t.length >= 2) {
        setHomeTeamId((prev) => prev || t[0].id);
        setAwayTeamId((prev) => prev || t[1].id);
      }

      if (t.length > 0) {
        setEditTeamId((prev) => prev || t[0].id);
      }
    } catch (e: any) {
      setError(e?.message ?? "Failed to load teams");
    } finally {
      setLoadingTeams(false);
    }
  }

  useEffect(() => {
    loadTeams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const homeTeam = useMemo(() => teams.find((t) => t.id === homeTeamId) ?? null, [teams, homeTeamId]);
  const awayTeam = useMemo(() => teams.find((t) => t.id === awayTeamId) ?? null, [teams, awayTeamId]);

  const canSimulate = !loadingTeams && !!homeTeamId && !!awayTeamId && homeTeamId !== awayTeamId && !running;

  async function runSim() {
    setError(null);
    setRunning(true);
    setSim(null);
    try {
      const res = await createSimulation({
        homeTeamId,
        awayTeamId,
        homeTactics: homeTac,
        awayTactics: awayTac,
      });
      setSim(res);
    } catch (e: any) {
      setError(e?.message ?? "Simulation failed");
    } finally {
      setRunning(false);
    }
  }

  useEffect(() => {
    const t = teams.find((x) => x.id === editTeamId);
    if (!t) return;
    setEditName(t.name);
    setEditAtk10(to10(t.attack));
    setEditMid10(to10(t.midfield));
    setEditDef10(to10(t.defense));
  }, [editTeamId, teams]);

  async function saveTeamEdits() {
    setError(null);
    setSaveMsg("");
    if (!editTeamId) return;

    setSavingTeam(true);
    try {
      await updateTeam(editTeamId, {
        name: editName.trim(),
        attack: to100(editAtk10),
        midfield: to100(editMid10),
        defense: to100(editDef10),
      });
      setSaveMsg("Saved ✅");
      await loadTeams();
      setTimeout(() => setSaveMsg(""), 1200);
    } catch (e: any) {
      setError(e?.message ?? "Failed to save team");
    } finally {
      setSavingTeam(false);
    }
  }

  return (
    <div className="container">
      <div className="header">
        <div className="brand">
          <h1>Football Simulator</h1>
          <p>Pick teams + tactics, simulate a match, and tweak team strength out of 10.</p>
        </div>
        <div className="pill mono">API: http://localhost:4000</div>
      </div>

      {error && (
        <div className="toast" style={{ marginBottom: 16 }}>
          <b>Error:</b> <span className="mono"> {error}</span>
        </div>
      )}

      <div className="row cols-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2>Match Setup</h2>
          <div className="sub">Select teams and hit simulate.</div>

          <div className="row" style={{ marginTop: 14 }}>
            <div>
              <label>
                <span>Home team</span>
                <span className="mono">
                  {homeTeam ? `${to10(homeTeam.attack)}/${to10(homeTeam.midfield)}/${to10(homeTeam.defense)}` : ""}
                </span>
              </label>

              <select value={homeTeamId} onChange={(e) => setHomeTeamId(e.target.value)} disabled={loadingTeams}>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} (A{to10(t.attack)}/M{to10(t.midfield)}/D{to10(t.defense)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label>
                <span>Away team</span>
                <span className="mono">
                  {awayTeam ? `${to10(awayTeam.attack)}/${to10(awayTeam.midfield)}/${to10(awayTeam.defense)}` : ""}
                </span>
              </label>

              <select value={awayTeamId} onChange={(e) => setAwayTeamId(e.target.value)} disabled={loadingTeams}>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} (A{to10(t.attack)}/M{to10(t.midfield)}/D{to10(t.defense)})
                  </option>
                ))}
              </select>
            </div>

            <button onClick={runSim} disabled={!canSimulate}>
              {running ? "Simulating..." : "Simulate Match"}
            </button>

            {homeTeamId === awayTeamId && (
              <div className="small" style={{ color: "rgba(251, 113, 133, 0.95)" }}>
                Home and away teams must be different.
              </div>
            )}
          </div>
        </div>

        <div className="card soft">
          <h2>Result</h2>
          <div className="sub">Scoreline, KPIs and match notes.</div>

          {!sim ? (
            <p className="sub" style={{ marginTop: 12 }}>
              Run a simulation to see the scoreline, xG and timeline.
            </p>
          ) : (
            <>
              <div className="scoreline">
                <div className="teamSide">
                  <span className="badge">{sim.homeTeam.name}</span>
                  <span className="small">
                    A{to10(sim.homeTeam.attack)} / M{to10(sim.homeTeam.midfield)} / D{to10(sim.homeTeam.defense)}
                  </span>
                </div>

                <div className="mono score">
                  {sim.result.home.goals} - {sim.result.away.goals}
                </div>

                <div className="teamSide right">
                  <span className="badge">{sim.awayTeam.name}</span>
                  <span className="small">
                    A{to10(sim.awayTeam.attack)} / M{to10(sim.awayTeam.midfield)} / D{to10(sim.awayTeam.defense)}
                  </span>
                </div>
              </div>

              <div className="kpi">
                <div className="box">
                  <b>xG</b>
                  <div className="big mono">
                    {sim.result.home.xg.toFixed(2)} - {sim.result.away.xg.toFixed(2)}
                  </div>
                </div>
                <div className="box">
                  <b>Shots (SOT)</b>
                  <div className="big mono">
                    {sim.result.home.shots}({sim.result.home.sot}) - {sim.result.away.shots}({sim.result.away.sot})
                  </div>
                </div>
                <div className="box">
                  <b>Possession</b>
                  <div className="big mono">
                    {sim.result.home.possession}% - {sim.result.away.possession}%
                  </div>
                </div>
              </div>

              <hr className="sep" />

              <div style={{ fontWeight: 800, marginBottom: 6 }}>Tactical notes</div>
              {sim.result.reasons.length === 0 ? (
                <div className="small">No major tactical edges flagged.</div>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 18, color: "rgba(255,255,255,0.88)" }}>
                  {sim.result.reasons.map((r, i) => (
                    <li key={i} style={{ marginBottom: 6 }}>
                      {r}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>

      <div className="row cols-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2>Home Tactics</h2>
          <div className="sub">Pressing, line height, tempo, directness, width.</div>
          <TacticsPanel value={homeTac} onChange={setHomeTac} />
        </div>

        <div className="card">
          <h2>Away Tactics</h2>
          <div className="sub">Set the away side’s style.</div>
          <TacticsPanel value={awayTac} onChange={setAwayTac} />
        </div>
      </div>

      <div className="row cols-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2>Team Editor</h2>
          <div className="sub">Adjust strength out of 10. Saved as out of 100 in DB.</div>

          <div className="row" style={{ marginTop: 14 }}>
            <div>
              <label>
                <span>Select team</span>
                <span />
              </label>
              <select value={editTeamId} onChange={(e) => setEditTeamId(e.target.value)} disabled={loadingTeams}>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} (A{to10(t.attack)}/M{to10(t.midfield)}/D{to10(t.defense)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label>
                <span>Team name</span>
                <span />
              </label>
              <input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>

            <Slider10 label="Attack" value={editAtk10} onChange={setEditAtk10} />
            <Slider10 label="Midfield" value={editMid10} onChange={setEditMid10} />
            <Slider10 label="Defense" value={editDef10} onChange={setEditDef10} />

            <button onClick={saveTeamEdits} disabled={savingTeam || !editTeamId || editName.trim().length < 2}>
              {savingTeam ? "Saving..." : "Save Team"}
            </button>

            {saveMsg && <div className="toast good">{saveMsg}</div>}
          </div>
        </div>

        <div className="card soft">
          <h2>Match Timeline</h2>
          <div className="sub">Event feed with shots, goals and cards.</div>

          {!sim ? (
            <p className="sub" style={{ marginTop: 12 }}>
              Simulate a match to populate the event feed.
            </p>
          ) : (
            <div className="timeline">
              {sim.result.events.map((e, idx) => (
                <div className="event" key={idx}>
                  <div className="minute">{e.minute}'</div>
                  <div className="team">{e.team === "HOME" ? sim.homeTeam.name : sim.awayTeam.name}</div>
                  <div>
                    <div style={{ fontWeight: 700 }}>{eventLabel(e)}</div>
                    {e.type === "SHOT" && (
                      <small>
                        {e.onTarget ? "On target" : "Off target"} • xG {e.xg.toFixed(2)}
                      </small>
                    )}
                    {e.type === "GOAL" && <small>On target • xG {e.xg.toFixed(2)}</small>}
                    {e.type === "CARD" && <small>{e.card}</small>}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ marginTop: 10 }} className="small mono">
            Tip: Try high line + directness for more transition chances.
          </div>
        </div>
      </div>
    </div>
  );
}

function TacticsPanel({ value, onChange }: { value: Tactics; onChange: (t: Tactics) => void }) {
  return (
    <div className="row" style={{ marginTop: 14 }}>
      <div>
        <label>
          <span>Formation</span>
          <span />
        </label>
        <select
          value={value.formation}
          onChange={(e) => onChange({ ...value, formation: e.target.value as Tactics["formation"] })}
        >
          <option value="433">4-3-3</option>
          <option value="442">4-4-2</option>
          <option value="4231">4-2-3-1</option>
          <option value="352">3-5-2</option>
          <option value="343">3-4-3</option>
        </select>
      </div>

      <Slider label="Pressing" value={value.pressing} onChange={(v) => onChange({ ...value, pressing: v })} />
      <Slider label="Line height" value={value.lineHeight} onChange={(v) => onChange({ ...value, lineHeight: v })} />
      <Slider label="Tempo" value={value.tempo} onChange={(v) => onChange({ ...value, tempo: v })} />
      <Slider label="Directness" value={value.directness} onChange={(v) => onChange({ ...value, directness: v })} />
      <Slider label="Width" value={value.width} onChange={(v) => onChange({ ...value, width: v })} />
    </div>
  );
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <label>
        <span>{label}</span>
        <span className="mono">({value})</span>
      </label>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        style={{ ["--val" as any]: `${value}%` }}
        onChange={(e) => onChange(clamp(Number(e.target.value), 0, 100))}
      />
    </div>
  );
}

function Slider10({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const pct = ((value - 1) / 9) * 100;

  return (
    <div>
      <label>
        <span>{label}</span>
        <span className="mono">({value}/10)</span>
      </label>
      <input
        type="range"
        min={1}
        max={10}
        step={1}
        value={value}
        style={{ ["--val" as any]: `${pct}%` }}
        onChange={(e) => onChange(clamp(Number(e.target.value), 1, 10))}
      />
    </div>
  );
}
