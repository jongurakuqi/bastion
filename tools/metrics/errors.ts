/**
 * Error ranking. There is no feed yet (PLAN-11 D5). This does not write a count of zero.
 */
import { writeReport } from "./report";

export function errorReport() {
  return {
    metric: "errors",
    generatedAt: new Date().toISOString(),
    measured: false,
    reason: "No error feed. The first-party log from PLAN-11 D5 is not built, and no hosted tracker is connected.",
  };
}

function main() {
  const body = errorReport();
  const file = writeReport("errors.json", body);
  console.log(JSON.stringify({ ok: true, file, measured: body.measured }));
}

if (process.argv[1]?.includes("errors.ts")) main();
