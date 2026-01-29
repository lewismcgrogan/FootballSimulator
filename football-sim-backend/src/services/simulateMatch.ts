type TeamStrength = { attack: number; midfield: number; defense: number };

type Tactics = {
  formation: "433" | "442" | "4231" | "352" | "343";
  pressing: number; // 0..100
  lineHeight: number; // 0..100
  tempo: number; // 0..100
  directness: number; // 0..100
  width: number; // 0..100
};

type TeamSide = "HOME" | "AWAY";

type MatchEvent =
  | { minute: number; type: "SHOT"; team: TeamSide; xg: number; onTarget: boolean }
  | { minute: number; type: "GOAL"; team: TeamSide; xg: number; onTarget: true }
  | { minute: number; type: "CARD"; team: TeamSide; card: "YELLOW" | "RED" };

export type SimOutput = {
  home: { goals: number; xg: number; shots: number; sot: number; possession: number };
  away: { goals: number; xg: number; shots: number; sot: number; possession: number };
  reasons: string[];
  events: MatchEvent[];
};

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const clamp01 = (x: number) => clamp(x, 0, 1);

const rnd = (seed: number) => {
  let t = seed + 0x6d2b79f5;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
};

const randInt = (random: () => number, min: number, max: number) =>
  Math.floor(random() * (max - min + 1)) + min;

const pickMinute = (random: () => number) => {
  const r = random();
  if (r < 0.12) return randInt(random, 1, 15);
  if (r < 0.48) return randInt(random, 16, 45);
  if (r < 0.58) return randInt(random, 46, 60);
  if (r < 0.88) return randInt(random, 61, 85);
  return randInt(random, 86, 95);
};

function formationBiasMidfield(formation: Tactics["formation"]) {
  switch (formation) {
    case "352": return 0.06;
    case "4231": return 0.05;
    case "433": return 0.04;
    case "343": return 0.02;
    case "442": return 0.0;
  }
}

function formationBiasWidth(formation: Tactics["formation"]) {
  switch (formation) {
    case "343": return 0.06;
    case "433": return 0.04;
    case "4231": return 0.02;
    case "442": return 0.02;
    case "352": return 0.0;
  }
}

export function simulateMatch(
  home: TeamStrength,
  away: TeamStrength,
  homeTac: Tactics,
  awayTac: Tactics,
  seed = Date.now()
): SimOutput {
  const random = rnd(seed);
  const events: MatchEvent[] = [];
  const reasons: string[] = [];

  // strengths 1..100 -> 0..1, mild home advantage
  const hAtk = clamp01(home.attack / 100 + 0.02);
  const hMid = clamp01(home.midfield / 100 + 0.015);
  const hDef = clamp01(home.defense / 100);

  const aAtk = clamp01(away.attack / 100);
  const aMid = clamp01(away.midfield / 100);
  const aDef = clamp01(away.defense / 100);

  // tactics 0..100 -> 0..1
  const hPress = homeTac.pressing / 100;
  const hLine = homeTac.lineHeight / 100;
  const hTempo = homeTac.tempo / 100;
  const hDirect = homeTac.directness / 100;
  const hWidth = homeTac.width / 100;

  const aPress = awayTac.pressing / 100;
  const aLine = awayTac.lineHeight / 100;
  const aTempo = awayTac.tempo / 100;
  const aDirect = awayTac.directness / 100;
  const aWidth = awayTac.width / 100;

  // possession
  const hPossRaw =
    0.50 +
    (hMid - aMid) * 0.28 +
    (hTempo - aTempo) * 0.06 +
    formationBiasMidfield(homeTac.formation) -
    aPress * 0.04 +
    (random() - 0.5) * 0.06;

  const hPoss = clamp01(hPossRaw);
  const aPoss = 1 - hPoss;

  // tactical matchups
  const hTransition = clamp01(aLine * hDirect * 0.22);
  const aTransition = clamp01(hLine * aDirect * 0.22);

  const hWidthBonus = clamp01((hWidth + formationBiasWidth(homeTac.formation)) * 0.08);
  const aWidthBonus = clamp01((aWidth + formationBiasWidth(awayTac.formation)) * 0.08);

  const hPressEdge = (hPress - aPress) * 0.12;
  const aPressEdge = (aPress - hPress) * 0.12;

  // quality edges
  const hQualityEdge =
    (hAtk - aDef) * 0.45 +
    hTransition * 0.35 +
    hWidthBonus -
    aPress * 0.05 +
    (random() - 0.5) * 0.08;

  const aQualityEdge =
    (aAtk - hDef) * 0.45 +
    aTransition * 0.35 +
    aWidthBonus -
    hPress * 0.05 +
    (random() - 0.5) * 0.08;

  // cards
  const addCards = (team: TeamSide, press: number, line: number) => {
    const aggression = clamp01((press + line) / 2);
    const yellowMean = 0.7 + aggression * 1.2;
    const base = Math.floor(yellowMean);
    const extra = random() < (yellowMean - base) ? 1 : 0;
    const bonus = random() < 0.18 ? 1 : 0;
    const yellows = clamp(base + extra + bonus, 0, 4);

    for (let i = 0; i < yellows; i++) {
      events.push({ minute: pickMinute(random), type: "CARD", team, card: "YELLOW" });
    }

    if (random() < 0.015 + aggression * 0.02) {
      events.push({ minute: pickMinute(random), type: "CARD", team, card: "RED" });
    }
  };

  addCards("HOME", hPress, hLine);
  addCards("AWAY", aPress, aLine);

  const homeReds = events.filter((e) => e.type === "CARD" && e.team === "HOME" && e.card === "RED").length;
  const awayReds = events.filter((e) => e.type === "CARD" && e.team === "AWAY" && e.card === "RED").length;

  // shot volume (wider range; typical 9–18)
  const hShotsBase =
    8.5 +
    hPoss * 10.5 +
    hPressEdge * 8 +
    hTempo * 3.0 +
    hQualityEdge * 5 +
    (random() - 0.5) * 4.0;

  const aShotsBase =
    8.5 +
    aPoss * 10.5 +
    aPressEdge * 8 +
    aTempo * 3.0 +
    aQualityEdge * 5 +
    (random() - 0.5) * 4.0;

  let hShots = Math.round(clamp(hShotsBase, 6, 26));
  let aShots = Math.round(clamp(aShotsBase, 6, 26));

  if (homeReds > 0) {
    hShots = Math.max(5, Math.round(hShots * 0.72));
    aShots = Math.min(30, Math.round(aShots * 1.15));
  }
  if (awayReds > 0) {
    aShots = Math.max(5, Math.round(aShots * 0.72));
    hShots = Math.min(30, Math.round(hShots * 1.15));
  }

  // BIG FIX: shot xG distribution was too conservative — raise baselines slightly
  function bigChanceProb(team: TeamSide) {
    const isHome = team === "HOME";
    const transition = isHome ? hTransition : aTransition;
    const direct = isHome ? hDirect : aDirect;
    const q = isHome ? hQualityEdge : aQualityEdge;

    // still rare, but not “never”
    return clamp01(0.06 + transition * 0.18 + direct * 0.06 + clamp01(q) * 0.03);
  }

  function makeShotXg(team: TeamSide) {
    const isHome = team === "HOME";
    const q = isHome ? hQualityEdge : aQualityEdge;

    // raised bases -> team totals often exceed 1.5 when shot volume is decent
    const lowBase = clamp(0.030 + q * 0.030, 0.014, 0.085);
    const medBase = clamp(0.095 + q * 0.055, 0.060, 0.190);
    const highBase = clamp(0.240 + q * 0.070, 0.150, 0.400);

    const r = random();
    const bigP = bigChanceProb(team);

    if (r < bigP) {
      return +clamp(highBase * (0.85 + random() * 0.45), 0.15, 0.50).toFixed(2);
    }
    if (r < bigP + 0.36) {
      return +clamp(medBase * (0.75 + random() * 0.70), 0.04, 0.30).toFixed(2);
    }
    return +clamp(lowBase * (0.65 + random() * 0.95), 0.01, 0.18).toFixed(2);
  }

  // finishing variance: modest
  const homeFinish = clamp(0.90 + random() * 0.25, 0.80, 1.18);
  const awayFinish = clamp(0.90 + random() * 0.25, 0.80, 1.18);

  function isOnTarget(xg: number, atk: number) {
    const p = clamp01(0.22 + xg * 1.55 + (atk - 0.75) * 0.18 + (random() - 0.5) * 0.06);
    return random() < p;
  }

  let homeGoals = 0;
  let awayGoals = 0;

  function scoreEffectMultiplier(team: TeamSide, minute: number) {
    if (minute < 60) return 1.0;
    const diff = homeGoals - awayGoals;
    const isHome = team === "HOME";
    const teamDiff = isHome ? diff : -diff;

    if (teamDiff < 0) return 1.08 + Math.min(0.10, (-teamDiff) * 0.04);
    if (teamDiff > 0) return 0.94 - Math.min(0.08, (teamDiff) * 0.03);
    return 1.0;
  }

  function buildTeamShots(team: TeamSide, count: number) {
    const isHome = team === "HOME";
    const atk = isHome ? hAtk : aAtk;
    const finish = isHome ? homeFinish : awayFinish;

    for (let i = 0; i < count; i++) {
      const minute = pickMinute(random);
      const mult = scoreEffectMultiplier(team, minute);

      if (mult < 1.0 && random() > mult) continue;
      if (mult > 1.0 && random() < (mult - 1.0) * 0.30) count += 1;

      const xg = makeShotXg(team);
      const onTarget = isOnTarget(xg, atk);

      events.push({ minute, type: "SHOT", team, xg, onTarget });

      const goalProb = clamp01(xg * finish);
      if (random() < goalProb) {
        events.push({ minute, type: "GOAL", team, xg, onTarget: true });
        if (team === "HOME") homeGoals++;
        else awayGoals++;
      }
    }
  }

  buildTeamShots("HOME", hShots);
  buildTeamShots("AWAY", aShots);

  const homeShotEvents = events.filter((e) => e.type === "SHOT" && e.team === "HOME") as Extract<
    MatchEvent,
    { type: "SHOT" }
  >[];
  const awayShotEvents = events.filter((e) => e.type === "SHOT" && e.team === "AWAY") as Extract<
    MatchEvent,
    { type: "SHOT" }
  >[];

  const homeSot = homeShotEvents.filter((s) => s.onTarget).length;
  const awaySot = awayShotEvents.filter((s) => s.onTarget).length;

  const homeXg = +homeShotEvents.reduce((sum, s) => sum + s.xg, 0).toFixed(2);
  const awayXg = +awayShotEvents.reduce((sum, s) => sum + s.xg, 0).toFixed(2);

  if (hPoss > 0.56) reasons.push("Home controlled midfield and territory.");
  if (hPoss < 0.44) reasons.push("Away controlled midfield and territory.");

  if (hTransition > 0.11) reasons.push("Home created danger in behind the defensive line.");
  if (aTransition > 0.11) reasons.push("Away created danger in behind the defensive line.");

  if (hPress > aPress + 0.16) reasons.push("Home press disrupted build-up and forced turnovers.");
  if (aPress > hPress + 0.16) reasons.push("Away press disrupted build-up and forced turnovers.");

  if (homeReds > 0) reasons.push("Home played with 10 men for parts of the match.");
  if (awayReds > 0) reasons.push("Away played with 10 men for parts of the match.");

  events.sort((a, b) => {
    if (a.minute !== b.minute) return a.minute - b.minute;
    const order = (e: MatchEvent) => (e.type === "SHOT" ? 0 : e.type === "GOAL" ? 1 : 2);
    return order(a) - order(b);
  });

  homeGoals = clamp(homeGoals, 0, 7);
  awayGoals = clamp(awayGoals, 0, 7);

  return {
    home: {
      goals: homeGoals,
      xg: homeXg,
      shots: homeShotEvents.length,
      sot: homeSot,
      possession: Math.round(hPoss * 100),
    },
    away: {
      goals: awayGoals,
      xg: awayXg,
      shots: awayShotEvents.length,
      sot: awaySot,
      possession: Math.round(aPoss * 100),
    },
    reasons: Array.from(new Set(reasons)).slice(0, 6),
    events,
  };
}
