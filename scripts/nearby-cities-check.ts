/**
 * A touch reveals only nearby cities, nearest first, and an empty ocean reveals none.
 * Run: node --import ./scripts/register-ts.mjs --experimental-strip-types scripts/nearby-cities-check.ts
 */
import { DISCOVERY_LIMIT, nearbyCities } from "../src/lib/gate/nearby-cities.ts";

const failures: string[] = [];
const check = (ok: boolean, msg: string) => {
  if (!ok) failures.push(msg);
};

const nyc = nearbyCities(40.7128, -74.006);
check(nyc[0]?.name === "New York", `New York was not nearest: ${nyc.map((c) => c.name).join(", ")}`);
check(nyc.length >= 1 && nyc.length <= DISCOVERY_LIMIT, `New York count ${nyc.length}`);
check(nyc.every((c, i) => i === 0 || c.km >= nyc[i - 1].km), "New York results were not sorted");
check(!nyc.some((c) => c.name === "London" || c.name === "Tokyo"), "a far city was treated as nearby");

const london = nearbyCities(51.5074, -0.1278);
check(london[0]?.name === "London", `London was not nearest: ${london.map((c) => c.name).join(", ")}`);
check(!london.some((c) => c.name === "New York"), "New York was listed beside London");

const paulo = nearbyCities(-23.5505, -46.6333);
check(paulo[0]?.name === "São Paulo", `São Paulo was not nearest: ${paulo.map((c) => c.name).join(", ")}`);
check(!paulo.some((c) => c.name === "New York"), "New York was listed beside São Paulo");

const ocean = nearbyCities(0, -150);
check(ocean.length === 0, `mid-Pacific revealed ${ocean.map((c) => c.name).join(", ")}`);

check(nearbyCities(Number.NaN, 0).length === 0, "a non-finite touch revealed cities");
check(nearbyCities(40.8, -74, 1, 6).length === 0, "a 1 km radius revealed a city from 10 km away");

console.log(JSON.stringify({ ok: failures.length === 0, failures }));
process.exit(failures.length === 0 ? 0 : 1);
