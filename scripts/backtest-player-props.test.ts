import { afterEach, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const script = resolve("scripts/backtest-player-props.mjs");
let tempDir;

function run(rows) {
  tempDir = mkdtempSync(join(tmpdir(), "chalkpicks-prop-backtest-"));
  const file = join(tempDir, "predictions.jsonl");
  writeFileSync(file, rows.map(row => JSON.stringify(row)).join("\n"));
  return execFileSync(process.execPath, [script, file], { encoding: "utf8" });
}
function row(index, overrides = {}) {
  const day = String(index + 1).padStart(2, "0");
  return {
    prediction_key: `test-${index}`,
    predicted_at: `2026-01-${day}T10:00:00Z`,
    feature_cutoff_at: `2026-01-${day}T09:55:00Z`,
    event_start_at: `2026-01-${day}T19:00:00Z`,
    settled_at: `2026-01-${day}T22:00:00Z`,
    selection: "over",
    p_over: 0.55,
    p_under: 0.45,
    p_push: 0,
    outcome: "over",
    offered_american_odds: -110,
    ...overrides,
  };
}
afterEach(() => {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  tempDir = undefined;
});

describe("player-prop chronological evaluator", () => {
  it("scores chronological holdout records and excludes pushes from binary scoring", () => {
    const output = JSON.parse(run([
      row(0), row(1), row(2),
      row(3, { outcome: "push", p_over: 0.4, p_under: 0.4, p_push: 0.2 }),
    ]));
    expect(output.status).toBe("EVALUATED_PRECOMPUTED_PREDICTIONS");
    expect(output.warmup_records).toBe(2);
    expect(output.out_of_sample.records).toBe(2);
    expect(output.out_of_sample.graded).toBe(1);
    expect(output.out_of_sample.pushes).toBe(1);
    expect(output.out_of_sample.priced_records).toBe(1);
    expect(output.out_of_sample.flat_1u_roi).toBeGreaterThan(0);
  });

  it("rejects invalid American prices instead of treating zero as a price", () => {
    expect(() => run([row(0, { offered_american_odds: 0 })])).toThrow();
  });

  it("rejects feature timestamps that occur after prediction time", () => {
    expect(() => run([row(0, { feature_cutoff_at: "2026-01-01T10:01:00Z" })])).toThrow();
  });
});
