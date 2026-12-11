#!/usr/bin/env node
/**
 * Chronological evaluation of immutable, pregame player-prop predictions.
 * Input: JSONL, one record per settled prediction. No synthetic rows are generated.
 * Usage: node scripts/backtest-player-props.mjs path/to/settled-predictions.jsonl
 */
import fs from "node:fs";

const input = process.argv[2];
if (!input) {
  console.error("Usage: node scripts/backtest-player-props.mjs <settled-predictions.jsonl>");
  process.exit(2);
}
const rows = fs.readFileSync(input, "utf8").split(/\r?\n/).filter(Boolean).map((line, i) => {
  try { return JSON.parse(line); }
  catch { throw new Error(`Invalid JSON on line ${i + 1}`); }
});
const required = ["prediction_key","predicted_at","event_start_at","settled_at","selection","p_over","p_under","p_push","outcome"];
for (const [i, r] of rows.entries()) {
  for (const k of required) if (r[k] === undefined || r[k] === null) throw new Error(`Row ${i+1}: missing ${k}`);
  const pred = Date.parse(r.predicted_at), start = Date.parse(r.event_start_at), settled = Date.parse(r.settled_at);
  if (![pred,start,settled].every(Number.isFinite) || pred >= start || settled < start) throw new Error(`Row ${i+1}: invalid chronology`);
  const probs = [Number(r.p_over),Number(r.p_under),Number(r.p_push)];
  if (probs.some(p => !Number.isFinite(p) || p < 0 || p > 1) || Math.abs(probs.reduce((a,b)=>a+b,0)-1)>0.0001) throw new Error(`Row ${i+1}: probabilities must sum to 1`);
  if (!["over","under"].includes(r.selection) || !["over","under","push","void"].includes(r.outcome)) throw new Error(`Row ${i+1}: unsupported selection/outcome`);
  if (r.selection === "over" && !Number.isFinite(Number(r.p_over)) || r.selection === "under" && !Number.isFinite(Number(r.p_under))) throw new Error(`Row ${i+1}: invalid selected probability`);
}
rows.sort((a,b)=>Date.parse(a.predicted_at)-Date.parse(b.predicted_at));
const keys = new Set();
for (const r of rows) { if(keys.has(r.prediction_key)) throw new Error(`Duplicate prediction_key: ${r.prediction_key}`); keys.add(r.prediction_key); }
const warmup = Math.max(1, Math.floor(rows.length * 0.5));
const test = rows.slice(warmup);
const americanToDecimal = odds => odds > 0 ? 1 + odds/100 : 1 + 100/Math.abs(odds);
function score(sample) {
  let brier=0, logLoss=0, wins=0, losses=0, pushes=0, voids=0, profit=0, priced=0;
  const eps=1e-12;
  for (const r of sample) {
    const p = Number(r[r.selection === "over" ? "p_over" : "p_under"]);
    const y = r.outcome === r.selection ? 1 : 0;
    if (r.outcome === "void") { voids++; continue; }
    if (r.outcome === "push") { pushes++; continue; }
    brier += (p-y)**2;
    logLoss -= y*Math.log(Math.max(eps,p)) + (1-y)*Math.log(Math.max(eps,1-p));
    if (y) wins++; else losses++;
    if (Number.isInteger(Number(r.offered_american_odds))) {
      const d=americanToDecimal(Number(r.offered_american_odds));
      profit += y ? d-1 : -1;
      priced++;
    }
  }
  const graded=wins+losses;
  return {records:sample.length,graded,wins,losses,pushes,voids,win_rate:graded?wins/graded:null,brier:graded?brier/graded:null,log_loss:graded?logLoss/graded:null,priced_records:priced,flat_1u_roi:priced?profit/priced:null};
}
const folds=[];
const chunk=Math.max(1,Math.ceil(test.length/5));
for(let i=0;i<test.length;i+=chunk) {
  const fold=test.slice(i,i+chunk);
  folds.push({fold:folds.length+1,from:fold[0].predicted_at,to:fold.at(-1).predicted_at,...score(fold)});
}
const output={
  status: test.length ? "EVALUATED_PRECOMPUTED_PREDICTIONS" : "INSUFFICIENT_OUT_OF_SAMPLE_ROWS",
  methodology:"Chronological holdout: earliest 50% is warmup; remaining predictions are evaluated in up to five ordered folds. This evaluates stored point-in-time forecasts; it does not retrain a model.",
  total_records:rows.length,warmup_records:warmup,out_of_sample:score(test),folds,
  limitations:["No model fitting or hyperparameter selection occurs in this evaluator.","Predictions must have been generated and persisted before event_start_at.","Only supplied odds are used for flat 1-unit ROI; missing prices are excluded from ROI, not imputed.","Brier/log loss are calculated on non-push, non-void settled selections.","A proper model walk-forward requires retraining within each fold using only earlier rows and point-in-time features."]
};
console.log(JSON.stringify(output,null,2));
