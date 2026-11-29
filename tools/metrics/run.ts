import { errorReport } from "./errors";
import { friction } from "./friction";
import { patternHealth } from "./patterns";
import { writeReport } from "./report";

async function main() {
  const frictionBody = await friction();
  const patterns = patternHealth();
  const errors = errorReport();

  const files = {
    friction: writeReport("friction.json", {
      metric: "friction",
      generatedAt: new Date().toISOString(),
      note: "httpMs is the document response only. INP, layout shift and dead clicks are not measured.",
      ...frictionBody,
    }),
    patterns: writeReport("patterns.json", { metric: "patterns", generatedAt: new Date().toISOString(), ...patterns }),
    errors: writeReport("errors.json", errors),
  };

  console.log(JSON.stringify({
    ok: true,
    files,
    frictionMeasured: frictionBody.journeys.filter((j) => j.measured).length,
    frictionUnmeasured: frictionBody.journeys.filter((j) => !j.measured).length,
    patternsMeasured: patterns.templateVariations.measured,
    errorsMeasured: errors.measured,
  }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
