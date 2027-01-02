import { describe, expect, it, vi } from "vitest";
import {
  isUnknownColumnError,
  selectPickById,
  selectPickList,
} from "./services/picksSelect";

function unknownColumn(column: string) {
  const error = new Error(
    `Unknown column '${column}' in 'field list'`
  ) as Error & {
    code: string;
    errno: number;
  };
  error.code = "ER_BAD_FIELD_ERROR";
  error.errno = 1054;
  return error;
}

describe("picks schema fallback", () => {
  it("detects MySQL unknown-column failures", () => {
    expect(isUnknownColumnError(unknownColumn("picks.dedupeKey"))).toBe(true);
    expect(isUnknownColumnError(new Error("connection lost"))).toBe(false);
  });

  it("retries a full pick read without later migration columns", async () => {
    const limit = vi
      .fn()
      .mockRejectedValueOnce(unknownColumn("dedupeKey"))
      .mockResolvedValueOnce([{ id: 7, recommendation: "Over 5.5" }]);
    const db = {
      select: vi.fn(() => ({
        from: () => ({
          where: () => ({ limit }),
        }),
      })),
    };

    await expect(selectPickById(db, 7)).resolves.toEqual([
      { id: 7, recommendation: "Over 5.5" },
    ]);
    expect(limit).toHaveBeenCalledTimes(2);
  });

  it("retries the picks board without the games join when a column is missing", async () => {
    const offset = vi
      .fn()
      .mockRejectedValueOnce(unknownColumn("games.gameTime"))
      .mockRejectedValueOnce(unknownColumn("dedupeKey"))
      .mockResolvedValueOnce([{ id: 3, pickDate: "2026-12-14" }]);
    const chain = {
      from: () => chain,
      leftJoin: () => chain,
      where: () => chain,
      orderBy: () => chain,
      limit: () => ({ offset }),
    };
    const db = { select: vi.fn(() => chain) };

    await expect(selectPickList(db, [], 5, 0)).resolves.toEqual([
      { id: 3, pickDate: "2026-12-14" },
    ]);
    expect(offset).toHaveBeenCalledTimes(3);
  });
});
