const BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";

export type Team = {
  id: string;
  name: string;
  attack: number;   // stored out of 100
  midfield: number; // stored out of 100
  defense: number;  // stored out of 100
  createdAt: string;
};

export type Tactics = {
  formation: "433" | "442" | "4231" | "352" | "343";
  pressing: number;
  lineHeight: number;
  tempo: number;
  directness: number;
  width: number;
};

export type MatchEvent =
  | { minute: number; type: "SHOT"; team: "HOME" | "AWAY"; xg: number; onTarget: boolean }
  | { minute: number; type: "GOAL"; team: "HOME" | "AWAY"; xg: number; onTarget: true }
  | { minute: number; type: "CARD"; team: "HOME" | "AWAY"; card: "YELLOW" | "RED" };

export type SimulationResult = {
  home: { goals: number; xg: number; shots: number; sot: number; possession: number };
  away: { goals: number; xg: number; shots: number; sot: number; possession: number };
  reasons: string[];
  events: MatchEvent[];
};

export type Simulation = {
  id: string;
  createdAt: string;
  homeTeamId: string;
  awayTeamId: string;
  homeTactics: Tactics;
  awayTactics: Tactics;
  result: SimulationResult;
  homeTeam: Team;
  awayTeam: Team;
};

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} ${res.statusText}: ${text}`);
  }
  return res.json() as Promise<T>;
}

export function getTeams() {
  return http<Team[]>("/teams");
}

export function createSimulation(payload: {
  homeTeamId: string;
  awayTeamId: string;
  homeTactics: Tactics;
  awayTactics: Tactics;
  seed?: number;
}) {
  return http<Simulation>("/simulations", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// out of 10 -> out of 100 (integer)
export function to100(xOutOf10: number) {
  return Math.max(1, Math.min(100, Math.round(xOutOf10 * 10)));
}

export function updateTeam(teamId: string, patch: Partial<Pick<Team, "name" | "attack" | "midfield" | "defense">>) {
  return http<Team>(`/teams/${teamId}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}
