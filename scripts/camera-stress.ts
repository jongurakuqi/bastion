import { notchesFromWheel, stressCamera } from "../src/lib/camera/rig.ts";

const report = stressCamera(500, 7);
const wheel = notchesFromWheel({ deltaX: 0, deltaY: 4.000244140625, deltaMode: 0 });
const pinch = notchesFromWheel({ deltaX: 0, deltaY: 40, deltaMode: 0, ctrlKey: true });
const burst = Array.from({ length: 40 }, () => wheel.notches).reduce((a, b) => a + b, 0);

console.log(JSON.stringify({ ...report, end: undefined, wheel, pinch, burst }, null, 2));
if (!report.ok || wheel.notches !== -1 || Math.abs(pinch.notches + 1) > 1e-9 || burst !== -40) {
  process.exit(1);
}
