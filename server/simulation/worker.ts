import { parentPort } from "node:worker_threads";
import { performance } from "node:perf_hooks";
import type {
  Cs2MapInput, Cs2MapSummary, Cs2PlayerRateInput, Cs2PropScope, PropSimulationResult, SimulationRequest,
  SimulationResponse, SimulationSlip, SlipSimulationResult
} from "./types.js";

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const logit = (p: number) => { const v = clamp(p, 0.005, 0.995); return Math.log(v / (1 - v)); };
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

export class Rng {
  private state: number;
  private spare: number | null = null;
  constructor(seed: number) { this.state = seed >>> 0 || 0x9e3779b9; }
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const v = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return clamp(v, 1e-12, 1 - 1e-12);
  }
  normal(): number {
    if (this.spare !== null) { const v = this.spare; this.spare = null; return v; }
    const r = Math.sqrt(-2 * Math.log(this.next()));
    const a = 2 * Math.PI * this.next();
    this.spare = r * Math.sin(a);
    return r * Math.cos(a);
  }
  gamma(shape: number, scale: number): number {
    if (shape <= 0 || scale <= 0) return 0;
    if (shape < 1) return this.gamma(shape + 1, scale) * Math.pow(this.next(), 1 / shape);
    const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      const x = this.normal(); let v = 1 + c * x;
      if (v <= 0) continue;
      v = v * v * v;
      const u = this.next();
      if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * scale;
    }
  }
  poisson(lambda: number): number {
    if (lambda <= 0) return 0;
    if (lambda < 30) {
      const limit = Math.exp(-lambda); let product = 1, count = 0;
      do { count++; product *= this.next(); } while (product > limit);
      return count - 1;
    }
    // Hörmann PTRS transformed rejection; exact Poisson sampling for large lambda.
    const root = Math.sqrt(lambda), b = 0.931 + 2.53 * root, a = -0.059 + 0.02483 * b;
    const invAlpha = 1.1239 + 1.1328 / (b - 3.4), vr = 0.9277 - 3.6224 / (b - 2);
    const logLambda = Math.log(lambda);
    const logFact = (k: number) => {
      if (k < 2) return 0;
      if (k < 128) { let s = 0; for (let i = 2; i <= k; i++) s += Math.log(i); return s; }
      return (k + 0.5) * Math.log(k) - k + 0.9189385332046727 + 1 / (12 * k);
    };
    for (;;) {
      const u = this.next() - 0.5, v = this.next(), us = 0.5 - Math.abs(u);
      const k = Math.floor(((2 * a) / us + b) * u + lambda + 0.43);
      if (us >= 0.07 && v <= vr && k >= 0) return k;
      if (k < 0 || (us < 0.013 && v > us)) continue;
      if (Math.log(v * invAlpha / (a / (us * us) + b)) <= -lambda + k * logLambda - logFact(k)) return k;
    }
  }
  negBin(mu: number, k: number | null): number {
    if (mu <= 0) return 0;
    return k === null ? this.poisson(mu) : this.poisson(this.gamma(k, mu / k));
  }
}

function validate(req: SimulationRequest): void {
  if (!req || typeof req.requestId !== "string" || !req.requestId.trim()) throw new Error("requestId is required");
  if (!Number.isInteger(req.trials) || req.trials < 100 || req.trials > 100_000) throw new Error("trials must be an integer from 100 to 100000");
  if (req.players.length < 1 || req.players.length > 60) throw new Error("players must contain 1..60 entries");
  if (req.props.length < 1 || req.props.length > 60) throw new Error("props must contain 1..60 entries");
  if ((req.slips?.length ?? 0) > 30) throw new Error("slips cannot exceed 30");
  if (req.gamePaceVolatility !== undefined && (!Number.isFinite(req.gamePaceVolatility) || req.gamePaceVolatility < 0 || req.gamePaceVolatility > 0.5)) throw new Error("gamePaceVolatility must be between 0 and 0.5");
  const playerIds = new Set<string>();
  for (const p of req.players) {
    if (!p.playerId || playerIds.has(p.playerId)) throw new Error("playerId values must be unique and non-empty");
    playerIds.add(p.playerId);
    if (!p.teamId || !Number.isFinite(p.mean) || p.mean < 0 || p.mean > 1000) throw new Error(`invalid player projection: ${p.playerId}`);
    if (p.dispersionK !== null && (!Number.isFinite(p.dispersionK) || p.dispersionK <= 0)) throw new Error(`invalid dispersionK: ${p.playerId}`);
    if (p.paceLoading !== undefined && (!Number.isFinite(p.paceLoading) || p.paceLoading < 0 || p.paceLoading > 2)) throw new Error(`invalid paceLoading: ${p.playerId}`);
  }
  const propIds = new Set<string>();
  for (const p of req.props) {
    if (!p.propId || propIds.has(p.propId)) throw new Error("propId values must be unique and non-empty");
    propIds.add(p.propId);
    if (!playerIds.has(p.playerId)) throw new Error(`unknown playerId for prop ${p.propId}`);
    if (!Number.isFinite(p.line) || p.line < 0) throw new Error(`invalid line for prop ${p.propId}`);
    if (p.mean !== undefined && (!Number.isFinite(p.mean) || p.mean < 0 || p.mean > 1000)) throw new Error(`invalid prop mean: ${p.propId}`);
    if (p.dispersionK !== undefined && p.dispersionK !== null && (!Number.isFinite(p.dispersionK) || p.dispersionK <= 0)) throw new Error(`invalid prop dispersion: ${p.propId}`);
    if (p.decimalOdds != null && (!Number.isFinite(p.decimalOdds) || p.decimalOdds <= 1)) throw new Error(`invalid decimal odds for prop ${p.propId}`);
  }
  for (const slip of req.slips ?? []) {
    if (!slip.slipId || !slip.propIds.length || slip.propIds.length > 12) throw new Error("slips require an ID and 1..12 legs");
    if (new Set(slip.propIds).size !== slip.propIds.length) throw new Error(`duplicate prop IDs in slip ${slip.slipId}`);
    for (const id of slip.propIds) if (!propIds.has(id)) throw new Error(`unknown prop ${id} in slip ${slip.slipId}`);
    if (!Number.isFinite(slip.offeredMultiplier) || slip.offeredMultiplier < 0) throw new Error(`invalid offered multiplier in ${slip.slipId}`);
    if (slip.pushMode === "tier_drop" && !slip.payoutTableByActiveAndHits) throw new Error(`tier_drop requires an exact payout table: ${slip.slipId}`);
    if (slip.pushMode === "refund_single" && slip.propIds.length !== 1) throw new Error(`refund_single is valid only for one-leg slips: ${slip.slipId}`);
    if (slip.payoutTableByActiveAndHits) {
      for (let active = 0; active <= slip.propIds.length; active++) {
        for (let hits = 0; hits <= active; hits++) {
          const key = `${active}:${hits}`;
          const value = slip.payoutTableByActiveAndHits[key];
          if (!Number.isFinite(value) || value < 0) throw new Error(`incomplete or invalid payout table for ${slip.slipId}: missing ${key}`);
        }
      }
    }
  }
  if (req.sport === "cs2") {
    if (!req.cs2Maps?.length || req.cs2Maps.length > 5) throw new Error("CS2 requests require 1..5 map inputs");
    const mapNumbers = new Set<number>();
    for (const m of req.cs2Maps) {
      if (!Number.isInteger(m.mapNumber) || m.mapNumber < 1 || m.mapNumber > 5 || mapNumbers.has(m.mapNumber) || !m.mapName.trim()) {
        throw new Error("CS2 map numbers must be unique integers 1..5 and map names are required");
      }
      mapNumbers.add(m.mapNumber);
      if (m.startingCtTeam !== null && m.startingCtTeam !== 0 && m.startingCtTeam !== 1) throw new Error(`invalid starting side on map ${m.mapNumber}`);
      for (const [label, p] of [["CT", m.team0CtRoundWinProb], ["T", m.team0TRoundWinProb]] as const) {
        if (!Number.isFinite(p) || p <= 0 || p >= 1) throw new Error(`invalid Team 0 ${label} round probability on map ${m.mapNumber}`);
      }
      for (const [label, p] of [["CT pistol", m.team0CtPistolWinProb], ["T pistol", m.team0TPistolWinProb]] as const) {
        if (p !== undefined && (!Number.isFinite(p) || p <= 0 || p >= 1)) throw new Error(`invalid ${label} probability on map ${m.mapNumber}`);
      }
      if (m.mapSkillVolatility !== undefined && (!Number.isFinite(m.mapSkillVolatility) || m.mapSkillVolatility < 0 || m.mapSkillVolatility > 1)) throw new Error(`invalid mapSkillVolatility on map ${m.mapNumber}`);
      if (m.pistolConversionLogitBoost !== undefined && (!Number.isFinite(m.pistolConversionLogitBoost) || Math.abs(m.pistolConversionLogitBoost) > 2)) throw new Error(`invalid pistol conversion boost on map ${m.mapNumber}`);
    }
  }
  validateCs2Roster(req);
}

interface MapOutcome {
  rounds: number;
  team0Win: boolean;
  team0Rounds: number;
  team1Rounds: number;
  team0CtRounds: number;
  team0TRounds: number;
}
function simulateCs2Map(rng: Rng, map: Cs2MapInput): MapOutcome {
  const startCt0 = map.startingCtTeam === null ? rng.next() < 0.5 : map.startingCtTeam === 0;
  const shock = rng.normal() * (map.mapSkillVolatility ?? 0.22);
  const ct = logit(map.team0CtRoundWinProb) + shock;
  const t = logit(map.team0TRoundWinProb) + shock;
  const pistolCt = logit(map.team0CtPistolWinProb ?? map.team0CtRoundWinProb) + shock;
  const pistolT = logit(map.team0TPistolWinProb ?? map.team0TRoundWinProb) + shock;
  const boost = map.pistolConversionLogitBoost ?? 0.5;
  let s0 = 0, s1 = 0, pistolEdge = 0, team0CtRounds = 0, team0TRounds = 0;
  const result = (): MapOutcome => ({
    rounds: s0 + s1, team0Win: s0 > s1, team0Rounds: s0, team1Rounds: s1,
    team0CtRounds, team0TRounds,
  });
  for (let r = 0; r < 24; r++) {
    const team0Ct = r < 12 ? startCt0 : !startCt0;
    const pistol = r === 0 || r === 12, conversion = r === 1 || r === 13;
    let z = pistol ? (team0Ct ? pistolCt : pistolT) : (team0Ct ? ct : t);
    if (conversion) z += pistolEdge;
    if (team0Ct) team0CtRounds++; else team0TRounds++;
    if (rng.next() < sigmoid(z)) { s0++; if (pistol) pistolEdge = boost; }
    else { s1++; if (pistol) pistolEdge = -boost; }
    if (conversion) pistolEdge = 0;
    if (s0 === 13 || s1 === 13) return result();
  }
  // MR3: each six-round OT block starts on the same side order; sides swap after round 3.
  const otStartTeam0Ct = !startCt0;
  let target = 16;
  for (let block = 0; block < 1000; block++) {
    for (let r = 0; r < 6; r++) {
      const team0Ct = r < 3 ? otStartTeam0Ct : !otStartTeam0Ct;
      if (team0Ct) team0CtRounds++; else team0TRounds++;
      if (rng.next() < sigmoid(team0Ct ? ct : t)) s0++; else s1++;
      if (s0 >= target && s0 - s1 >= 2) return result();
      if (s1 >= target && s1 - s0 >= 2) return result();
    }
    target += 3;
  }
  throw new Error("CS2 overtime safety limit exceeded");
}
function binomial(rng: Rng, n: number, p: number): number {
  if (n <= 0 || p <= 0) return 0;
  if (p >= 1) return n;
  let hits = 0;
  for (let i = 0; i < n; i++) if (rng.next() < p) hits++;
  return hits;
}
interface Cs2PlayerMapStats { kills: number; headshots: number; assists: number; deaths: number; }
function scopeRange(scope: Cs2PropScope | undefined, mapCount: number): [number, number] {
  switch (scope ?? "series") {
    case "map_1": return [0, 0];
    case "map_2": return [1, 1];
    case "map_3": return [2, 2];
    case "maps_1_2": return [0, 1];
    case "maps_1_3": return [0, 2];
    default: return [0, mapCount - 1];
  }
}
function validateCs2Roster(req: SimulationRequest): void {
  if (req.sport !== "cs2") return;
  const expectedMaps = req.cs2Format === "BO1" ? 1 : req.cs2Format === "BO3" ? 3 : req.cs2Format === "BO5" ? 5 : 0;
  if (!expectedMaps || req.cs2Maps?.length !== expectedMaps) throw new Error("CS2 requires a format and exactly 1/3/5 ordered map inputs");
  if (!req.cs2PlayerRates || req.cs2PlayerRates.length !== 10) throw new Error("CS2 requires all 10 confirmed starting players");
  const ids = new Set(req.cs2PlayerRates.map(p => p.playerId));
  if (ids.size !== 10) throw new Error("CS2 player rates must contain 10 unique players");
  const teams = [0, 0];
  for (const rate of req.cs2PlayerRates) {
    if (!req.players.some(p => p.playerId === rate.playerId)) throw new Error("Every CS2 rate must match a simulation player");
    if (![rate.ctKpr, rate.tKpr, rate.hsRate].every(Number.isFinite) || rate.ctKpr < 0 || rate.tKpr < 0 || rate.hsRate < 0 || rate.hsRate > 1) throw new Error("Invalid CS2 side rate or headshot share");
    if (rate.killDispersionK !== null && (!Number.isFinite(rate.killDispersionK) || rate.killDispersionK <= 0)) throw new Error("Invalid CS2 kill dispersion");
    for (const v of [rate.ctApr ?? 0, rate.tApr ?? 0, rate.dpr ?? 0, rate.ecoKillMultiplier ?? 1]) if (!Number.isFinite(v) || v < 0) throw new Error("Invalid CS2 assist/death/economy rate");
    teams[rate.teamIndex]++;
  }
  if (teams[0] !== 5 || teams[1] !== 5) throw new Error("CS2 roster must contain exactly five players per team");
  for (let i = 0; i < req.cs2Maps!.length; i++) {
    if (req.cs2Maps![i].mapNumber !== i + 1) throw new Error("CS2 map inputs must be ordered and numbered consecutively from 1");
  }
  for (const prop of req.props) {
    if (!ids.has(prop.playerId)) throw new Error("Every CS2 prop must reference a confirmed starting player");
    if (!["kills", "headshots", "assists", "deaths", "fantasy_pts"].includes(prop.market)) throw new Error("Unsupported CS2 prop market");
    const [start, end] = scopeRange(prop.cs2Scope, expectedMaps);
    if (start >= expectedMaps || end >= expectedMaps) throw new Error("CS2 prop scope references a map outside the match format");
  }
}
function quantile(sorted: Float64Array, q: number): number {
  const pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function run(req: SimulationRequest): SimulationResponse {
  validate(req);
  validateCs2Roster(req);
  const started = performance.now();
  const trials = req.trials, rng = new Rng(req.seed ?? (Date.now() ^ 0x51ed270b));
  const isCs2 = req.sport === "cs2";
  const playerIndex = new Map(req.players.map((p, i) => [p.playerId, i]));
  const values = req.props.map(() => new Float64Array(trials));
  const hits = req.props.map(() => new Uint8Array(trials));
  const propIndex = new Map(req.props.map((p, i) => [p.propId, i]));
  const groupByProp = req.props.map(p => p.playerId + "|" + p.market + "|" + (p.scopeKey ?? "series"));
  const groupDefs = new Map<string, { playerIndex: number; mean: number; dispersionK: number | null }>();
  if (!isCs2) req.props.forEach((p, i) => {
    const key = groupByProp[i], pi = playerIndex.get(p.playerId)!;
    const def = { playerIndex: pi, mean: p.mean ?? req.players[pi].mean, dispersionK: p.dispersionK === undefined ? req.players[pi].dispersionK : p.dispersionK };
    const prior = groupDefs.get(key);
    if (prior && (prior.mean !== def.mean || prior.dispersionK !== def.dispersionK)) throw new Error("alternate lines for " + key + " must share identical mean and dispersion");
    groupDefs.set(key, def);
  });
  const groupValues = new Map<string, Float64Array>();
  for (const key of groupDefs.keys()) groupValues.set(key, new Float64Array(trials));
  const maps = req.cs2Maps ?? [];
  const mapSamples = maps.map(() => new Int16Array(trials));
  const mapPlayedCount = new Int32Array(maps.length);
  const mapWins = new Int32Array(maps.length), mapBlowouts = new Int32Array(maps.length);
  const mapClose = new Int32Array(maps.length), mapOt = new Int32Array(maps.length);
  const teamRoster: [Cs2PlayerRateInput[], Cs2PlayerRateInput[]] = [[], []];
  for (const rate of req.cs2PlayerRates ?? []) teamRoster[rate.teamIndex].push(rate);
  let team0SeriesWins = 0, reachedMap3 = 0;

  for (let trial = 0; trial < trials; trial++) {
    if (isCs2) {
      const mapStats: Array<Map<string, Cs2PlayerMapStats> | undefined> = new Array(maps.length);
      let seriesWins0 = 0, seriesWins1 = 0;
      const winsNeeded = req.cs2Format === "BO1" ? 1 : req.cs2Format === "BO3" ? 2 : 3;
      for (let m = 0; m < maps.length; m++) {
        if (seriesWins0 >= winsNeeded || seriesWins1 >= winsNeeded) break;
        const outcome = simulateCs2Map(rng, maps[m]);
        const playedIndex = mapPlayedCount[m]++;
        mapSamples[m][playedIndex] = outcome.rounds;
        if (m === 2) reachedMap3++;
        if (outcome.team0Win) { seriesWins0++; mapWins[m]++; } else seriesWins1++;
        if (outcome.rounds <= 18) mapBlowouts[m]++;
        if (outcome.rounds >= 22) mapClose[m]++;
        if (outcome.rounds >= 28) mapOt[m]++;

        const paceFactor = Math.max(0.75, 1 + rng.normal() * 0.06);
        const rawKills = new Map<string, number>();
        for (const rate of req.cs2PlayerRates!) {
          const ctRounds = rate.teamIndex === 0 ? outcome.team0CtRounds : outcome.team0TRounds;
          const tRounds = rate.teamIndex === 0 ? outcome.team0TRounds : outcome.team0CtRounds;
          const eco = rate.ecoKillMultiplier ?? 1;
          const muCt = rate.ctKpr * ctRounds * paceFactor * eco;
          const muT = rate.tKpr * tRounds * paceFactor * eco;
          rawKills.set(rate.playerId, Math.min(5 * outcome.rounds,
            rng.negBin(muCt, rate.killDispersionK) + rng.negBin(muT, rate.killDispersionK)));
        }
        for (const teamIndex of [0, 1] as const) {
          const roster = teamRoster[teamIndex];
          const sum = roster.reduce((acc, rate) => acc + (rawKills.get(rate.playerId) ?? 0), 0);
          const ownWins = teamIndex === 0 ? outcome.team0Rounds : outcome.team1Rounds;
          const oppWins = teamIndex === 0 ? outcome.team1Rounds : outcome.team0Rounds;
          const softMax = Math.min(5 * outcome.rounds, 4.9 * ownWins + 4.0 * oppWins);
          if (sum > softMax && sum > 0) {
            const scale = softMax / sum;
            for (const rate of roster) {
              const scaled = (rawKills.get(rate.playerId) ?? 0) * scale;
              const floor = Math.floor(scaled);
              rawKills.set(rate.playerId, floor + (rng.next() < scaled - floor ? 1 : 0));
            }
          }
        }
        const stats = new Map<string, Cs2PlayerMapStats>();
        for (const rate of req.cs2PlayerRates!) {
          const kills = Math.min(5 * outcome.rounds, rawKills.get(rate.playerId) ?? 0);
          const headshots = binomial(rng, kills, rate.hsRate);
          const ctRounds = rate.teamIndex === 0 ? outcome.team0CtRounds : outcome.team0TRounds;
          const tRounds = rate.teamIndex === 0 ? outcome.team0TRounds : outcome.team0CtRounds;
          const assistsMean = ((rate.ctApr ?? 0) * ctRounds + (rate.tApr ?? 0) * tRounds) * paceFactor;
          const assists = assistsMean > 0 ? rng.poisson(assistsMean) : 0;
          const ownWins = rate.teamIndex === 0 ? outcome.team0Rounds : outcome.team1Rounds;
          const ownLosses = outcome.rounds - ownWins;
          const ratio = clamp((rate.dpr ?? 0.68) / 0.68, 0.72, 1.25);
          const pDieLoss = clamp(0.86 * ratio, 0.55, 0.99);
          const pDieWin = clamp(0.45 * ratio, 0.18, 0.80);
          const deaths = binomial(rng, ownWins, pDieWin) + binomial(rng, ownLosses, pDieLoss);
          stats.set(rate.playerId, { kills, headshots, assists, deaths });
        }
        mapStats[m] = stats;
      }
      if (seriesWins0 >= winsNeeded) team0SeriesWins++;
      for (let i = 0; i < req.props.length; i++) {
        const prop = req.props[i];
        const range = scopeRange(prop.cs2Scope, maps.length);
        let total = 0;
        for (let m = range[0]; m <= range[1]; m++) {
          const stats = mapStats[m]?.get(prop.playerId);
          if (!stats) continue;
          switch (prop.market) {
            case "kills": total += stats.kills; break;
            case "headshots": total += stats.headshots; break;
            case "assists": total += stats.assists; break;
            case "deaths": total += stats.deaths; break;
            case "fantasy_pts": total += 2 * stats.kills + stats.assists - stats.deaths; break;
          }
        }
        values[i][trial] = total;
      }
    } else {
      const sigma = req.gamePaceVolatility ?? 0.06;
      const shared = Math.exp(sigma * rng.normal() - 0.5 * sigma * sigma);
      const playerShock = req.players.map(p => Math.exp(Math.log(shared) * (p.paceLoading ?? 1)));
      for (const [key, def] of groupDefs) {
        groupValues.get(key)![trial] = rng.negBin(def.mean * playerShock[def.playerIndex], def.dispersionK);
      }
      for (let i = 0; i < req.props.length; i++) values[i][trial] = groupValues.get(groupByProp[i])![trial];
    }
    for (let i = 0; i < req.props.length; i++) {
      const prop = req.props[i], value = values[i][trial];
      hits[i][trial] = value === prop.line ? 2 : (prop.side === "over" ? value > prop.line : value < prop.line) ? 1 : 0;
    }
  }

  const propResults: PropSimulationResult[] = req.props.map((prop, i) => {
    const samples = values[i], sorted = Float64Array.from(samples).sort();
    let sum = 0, over = 0, under = 0, push = 0;
    for (let t = 0; t < trials; t++) {
      sum += samples[t];
      if (samples[t] > prop.line) over++; else if (samples[t] < prop.line) under++; else push++;
    }
    const mean = sum / trials;
    let variance = 0;
    for (let t = 0; t < trials; t++) variance += (samples[t] - mean) ** 2;
    const pOver = over / trials, pUnder = under / trials, pPush = push / trials;
    const pSide = prop.side === "over" ? pOver : pUnder;
    const pBreakeven = prop.decimalOdds == null ? null : (1 - pPush) / prop.decimalOdds;
    const straightEvPct = prop.decimalOdds == null ? null : (pSide * prop.decimalOdds + pPush - 1) * 100;
    return { propId: prop.propId, playerId: prop.playerId, market: prop.market, line: prop.line, side: prop.side,
      mean, median: quantile(sorted, 0.5), std: Math.sqrt(variance / trials), p25: quantile(sorted, 0.25), p75: quantile(sorted, 0.75),
      pOver, pUnder, pPush, pSide, pBreakeven, straightEvPct };
  });
  const slipResults: SlipSimulationResult[] = (req.slips ?? []).map((slip: SimulationSlip) => {
    const indices = slip.propIds.map(id => propIndex.get(id)!);
    const independent = indices.reduce((p, i) => p * propResults[i].pSide, 1);
    let joint = 0, returns = 0;
    const hitHist = new Int32Array(indices.length + 1);
    for (let t = 0; t < trials; t++) {
      let wins = 0, pushes = 0;
      for (const i of indices) { const h = hits[i][t]; if (h === 1) wins++; else if (h === 2) pushes++; }
      hitHist[wins]++;
      if (wins === indices.length && pushes === 0) joint++;
      const active = indices.length - pushes;
      let payout = 0;
      if (slip.payoutTableByActiveAndHits) payout = slip.payoutTableByActiveAndHits[active + ":" + wins];
      else if (slip.pushMode === "refund_single" && indices.length === 1 && pushes === 1) payout = 1;
      else if (slip.pushMode === "tier_drop" && active === 0) payout = 1;
      else if (pushes === 0 && wins === indices.length) payout = slip.offeredMultiplier;
      returns += payout;
    }
    const jointProbAllHit = joint / trials, expectedReturn = returns / trials;
    const hitCountProbs: Record<string, number> = {};
    for (let i = 0; i < hitHist.length; i++) hitCountProbs[String(i)] = hitHist[i] / trials;
    return { slipId: slip.slipId, platform: slip.platform, propIds: slip.propIds, jointProbAllHit,
      independentProbAllHit: independent, correlationFactor: independent > 0 ? jointProbAllHit / independent : 0,
      offeredMultiplier: slip.offeredMultiplier, expectedReturn, slipEvPct: (expectedReturn - 1) * 100, hitCountProbs };
  });
  const cs2Maps: Cs2MapSummary[] = maps.map((map, i) => {
    const played = mapPlayedCount[i];
    if (played === 0) return { mapNumber: map.mapNumber, mapName: map.mapName, meanRounds: 0, medianRounds: 0,
      pBlowoutLe18: 0, pCloseGe22: 0, pOvertime: 0, pTeam0Win: 0, pPlayed: 0 };
    const slice = mapSamples[i].subarray(0, played), sorted = Float64Array.from(slice).sort();
    let sum = 0;
    for (let j = 0; j < played; j++) sum += slice[j];
    return { mapNumber: map.mapNumber, mapName: map.mapName, meanRounds: sum / played, medianRounds: quantile(sorted, 0.5),
      pBlowoutLe18: mapBlowouts[i] / played, pCloseGe22: mapClose[i] / played,
      pOvertime: mapOt[i] / played, pTeam0Win: mapWins[i] / played, pPlayed: played / trials };
  });
  return { requestId: req.requestId, sport: req.sport, trialsRun: trials,
    durationMs: Math.round((performance.now() - started) * 10) / 10, props: propResults, slips: slipResults, cs2Maps,
    pSeriesReachesMap3: isCs2 && maps.length >= 3 ? reachedMap3 / trials : null,
    pTeam0SeriesWin: isCs2 ? team0SeriesWins / trials : null };
}

if (parentPort) {
  parentPort.on("message", (request: SimulationRequest) => {
    try { parentPort!.postMessage({ ok: true, requestId: request.requestId, result: run(request) }); }
    catch (error) { parentPort!.postMessage({ ok: false, requestId: request?.requestId ?? "unknown", error: error instanceof Error ? error.message : String(error) }); }
  });
}

export { run as runSimulation, simulateCs2Map };
