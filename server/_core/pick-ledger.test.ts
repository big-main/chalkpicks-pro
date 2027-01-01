import { describe, expect, it } from "vitest";
import {
  buildCanonicalPayload,
  hashLedgerPayload,
  commitPickToLedger,
  getLedgerByHash,
  getRecentLedger,
} from "./pick-ledger";

const baseFields = {
  pickId: 42,
  sportKey: "nfl",
  homeTeam: "Kansas City Chiefs",
  awayTeam: "Las Vegas Raiders",
  recommendation: "Kansas City Chiefs Moneyline",
  pickType: "moneyline",
  oddsAtLock: -115,
  confidenceScore: 61,
  edgeScore: 2.4,
  gameStartAt: "2099-01-01T20:00:00.000Z",
  marketSource: "TestBook",
  marketSnapshotAt: "2098-12-31T18:00:00.000Z",
  marketSelection: "home",
  marketPoint: null,
};

describe("pre-game Pick Ledger", () => {
  it("includes the exact game start, locked odds, confidence, and edge in the canonical payload", () => {
    const payload = JSON.parse(buildCanonicalPayload(baseFields));
    expect(payload.gameStartAt).toBe(baseFields.gameStartAt);
    expect(payload.oddsAtLock).toBe(-115);
    expect(payload.confidenceScore).toBe(61);
    expect(payload.edgeScore).toBe(2.4);
    expect(payload.marketSource).toBe("TestBook");
    expect(payload.marketSnapshotAt).toBe(baseFields.marketSnapshotAt);
    expect(payload.marketSelection).toBe(baseFields.marketSelection);
    expect(payload.marketPoint).toBeNull();
  });

  it("produces a deterministic SHA-256 hash for the canonical payload", () => {
    const payload = buildCanonicalPayload(baseFields);
    expect(hashLedgerPayload(payload)).toBe(hashLedgerPayload(payload));
    expect(hashLedgerPayload(payload)).toMatch(/^[a-f0-9]{64}$/);
  });

  it("refuses to lock a pick when exact event start is missing", async () => {
    const { gameStartAt, ...withoutStart } = baseFields;
    await expect(commitPickToLedger(withoutStart)).resolves.toBeNull();
  });

  it("refuses to lock a pick after the event has started", async () => {
    await expect(
      commitPickToLedger({
        ...baseFields,
        gameStartAt: "2000-01-01T00:00:00.000Z",
      })
    ).resolves.toBeNull();
  });

  it("does not treat a missing database as an empty verification result", async () => {
    await expect(getLedgerByHash("abcdefghijklmnop")).rejects.toThrow(
      "Database unavailable"
    );
    await expect(getRecentLedger(10)).rejects.toThrow("Database unavailable");
  });
});
