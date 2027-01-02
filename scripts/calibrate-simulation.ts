import { readFile } from "node:fs/promises";
import { calculateCalibration, type CalibrationRecord } from "../server/simulation/calibration.js";

const inputPath = process.argv[2];
if (!inputPath) {
  console.error("Usage: pnpm sim:calibrate <predictions.jsonl>");
  process.exit(2);
}
const source = await readFile(inputPath, "utf8");
const records: CalibrationRecord[] = source.split(/\r?\n/).filter(line => line.trim().length > 0).map((line, index) => {
  try {
    return JSON.parse(line) as CalibrationRecord;
  } catch {
    throw new Error("Invalid JSON on line " + (index + 1));
  }
});
const summary = calculateCalibration(records, Number(process.env.CALIBRATION_BINS ?? 10));
process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
