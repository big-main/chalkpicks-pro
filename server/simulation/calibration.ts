export interface CalibrationRecord {
  predictedProbability: number;
  actualOutcome?: 0 | 1 | "push" | "void" | null;
  predictedValue?: number;
  actualValue?: number;
  market?: string;
  platform?: string;
  tier?: string;
  openingNoVigProbability?: number;
  closingNoVigProbability?: number;
  openingDecimalOdds?: number;
  closingDecimalOdds?: number;
}
export interface ReliabilityBin {
  lower: number;
  upper: number;
  count: number;
  meanPredicted: number;
  observedRate: number;
}
export interface CalibrationSummary {
  sampleCount: number;
  scoredCount: number;
  brierScore: number | null;
  logLoss: number | null;
  mae: number | null;
  rmse: number | null;
  meanClvPct: number | null;
  positiveClvRate: number | null;
  reliability: ReliabilityBin[];
  groups: Record<string, { count: number; brierScore: number | null; logLoss: number | null; mae: number | null; rmse: number | null; meanClvPct: number | null }>;
}
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
function validProbability(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}
function metrics(records: CalibrationRecord[]) {
  const scored = records.filter(r => (r.actualOutcome === 0 || r.actualOutcome === 1) && validProbability(r.predictedProbability));
  const brier = scored.length ? scored.reduce((s, r) => s + (r.predictedProbability - (r.actualOutcome as number)) ** 2, 0) / scored.length : null;
  const logLoss = scored.length ? scored.reduce((s, r) => {
    const p = clamp(r.predictedProbability, 1e-12, 1 - 1e-12);
    return s - ((r.actualOutcome as number) * Math.log(p) + (1 - (r.actualOutcome as number)) * Math.log(1 - p));
  }, 0) / scored.length : null;
  const projected = records.filter(r => Number.isFinite(r.predictedValue) && Number.isFinite(r.actualValue));
  const mae = projected.length ? projected.reduce((s, r) => s + Math.abs(r.predictedValue! - r.actualValue!), 0) / projected.length : null;
  const rmse = projected.length ? Math.sqrt(projected.reduce((s, r) => s + (r.predictedValue! - r.actualValue!) ** 2, 0) / projected.length) : null;
  const clv = records.map(r => {
    const open = r.openingNoVigProbability ?? (r.openingDecimalOdds && r.openingDecimalOdds > 1 ? 1 / r.openingDecimalOdds : undefined);
    const close = r.closingNoVigProbability ?? (r.closingDecimalOdds && r.closingDecimalOdds > 1 ? 1 / r.closingDecimalOdds : undefined);
    return open !== undefined && close !== undefined && validProbability(open) && validProbability(close) ? (close - open) * 100 : null;
  }).filter((v): v is number => v !== null);
  return {
    count: records.length,
    scoredCount: scored.length,
    brierScore: brier,
    logLoss,
    mae,
    rmse,
    meanClvPct: clv.length ? clv.reduce((a, b) => a + b, 0) / clv.length : null,
    positiveClvRate: clv.length ? clv.filter(v => v > 0).length / clv.length : null,
  };
}
export function calculateCalibration(records: CalibrationRecord[], binCount = 10): CalibrationSummary {
  if (!Array.isArray(records) || records.length === 0) throw new Error("At least one calibration record is required");
  if (!Number.isInteger(binCount) || binCount < 2 || binCount > 50) throw new Error("binCount must be between 2 and 50");
  for (const r of records) {
    if (!Number.isFinite(r.predictedProbability) || r.predictedProbability < 0 || r.predictedProbability > 1) throw new Error("Invalid predicted probability");
    for (const v of [r.predictedValue, r.actualValue]) if (v !== undefined && !Number.isFinite(v)) throw new Error("Invalid projected/actual value");
  }
  const scored = records.filter(r => r.actualOutcome === 0 || r.actualOutcome === 1);
  const reliability: ReliabilityBin[] = Array.from({ length: binCount }, (_, i) => {
    const lower = i / binCount, upper = (i + 1) / binCount;
    const bucket = scored.filter(r => r.predictedProbability >= lower && (i === binCount - 1 ? r.predictedProbability <= upper : r.predictedProbability < upper));
    return {
      lower, upper, count: bucket.length,
      meanPredicted: bucket.length ? bucket.reduce((s, r) => s + r.predictedProbability, 0) / bucket.length : 0,
      observedRate: bucket.length ? bucket.reduce((s, r) => s + (r.actualOutcome as number), 0) / bucket.length : 0,
    };
  });
  const groups: CalibrationSummary["groups"] = {};
  for (const dimension of ["market", "platform", "tier"] as const) {
    const values = new Set(records.map(r => r[dimension]).filter((v): v is string => Boolean(v)));
    for (const value of values) {
      const key = dimension + ":" + value;
      const m = metrics(records.filter(r => r[dimension] === value));
      groups[key] = { count: m.count, brierScore: m.brierScore, logLoss: m.logLoss, mae: m.mae, rmse: m.rmse, meanClvPct: m.meanClvPct };
    }
  }
  const overall = metrics(records);
  return { sampleCount: records.length, scoredCount: overall.scoredCount, brierScore: overall.brierScore,
    logLoss: overall.logLoss, mae: overall.mae, rmse: overall.rmse, meanClvPct: overall.meanClvPct,
    positiveClvRate: overall.positiveClvRate, reliability, groups };
}
