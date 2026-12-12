import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  QUANT_ORCHESTRATOR_PROMPT,
  QUANT_WRITER_PROMPT,
} from "./quantPromptPack";

describe("quant prompt contracts", () => {
  it("requires deterministic pricing and explicit PASS behavior", () => {
    expect(QUANT_ORCHESTRATOR_PROMPT).toContain(
      "Odds conversion, devigging, fees, simulation, EV, and Kelly sizing are deterministic application outputs."
    );
    expect(QUANT_ORCHESTRATOR_PROMPT).toContain(
      "Missing or stale required data is DATA MISSING and PASS."
    );
    expect(QUANT_ORCHESTRATOR_PROMPT).toContain("Gates override edge");
  });

  it("rejects guarantees and win-rate claims in writer instructions", () => {
    expect(QUANT_WRITER_PROMPT).toContain(
      "Never use lock, guaranteed, sure, can't lose, or win-rate claims."
    );
    expect(QUANT_WRITER_PROMPT).toContain(
      "Copy names, prices, timestamps, EV and stake exactly."
    );
  });

  it("keeps scheduled picks independent of LLM-supplied probabilities", () => {
    const scheduler = readFileSync(
      new URL("../scheduler.ts", import.meta.url),
      "utf8"
    );
    expect(scheduler).not.toContain("invokeLLM");
    expect(scheduler).not.toContain("modelProbability");
    expect(scheduler).toContain(
      "independent deterministic probability unavailable"
    );
  });
});
