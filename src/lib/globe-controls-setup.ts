import { GLOBE_NAV } from "@/lib/globe-navigation";

/** Apply Stellar navigation feel to globe.gl OrbitControls. */
export async function applyGlobeControls(controls: {
  autoRotate: boolean;
  autoRotateSpeed: number;
  enableDamping: boolean;
  dampingFactor: number;
  rotateSpeed: number;
  zoomSpeed: number;
  minDistance: number;
  maxDistance: number;
  enablePan: boolean;
  mouseButtons?: object;
  touches?: object;
}) {
  controls.autoRotate = true;
  controls.autoRotateSpeed = GLOBE_NAV.autoRotateSpeed;
  controls.enableDamping = GLOBE_NAV.enableDamping;
  controls.dampingFactor = GLOBE_NAV.dampingFactor;
  controls.rotateSpeed = GLOBE_NAV.rotateSpeed;
  controls.zoomSpeed = GLOBE_NAV.zoomSpeed;
  const c = controls as {
    enableZoom?: boolean;
    zoomToCursor?: boolean;
    screenSpacePanning?: boolean;
  };
  if ("enableZoom" in c) c.enableZoom = true;
  /** zoomToCursor forces extra raycasts per wheel — keep off for orbit FPS */
  if ("zoomToCursor" in c) c.zoomToCursor = false;
  if ("screenSpacePanning" in c) c.screenSpacePanning = false;
  controls.minDistance = GLOBE_NAV.minDistance;
  controls.maxDistance = GLOBE_NAV.maxDistance;
  controls.enablePan = GLOBE_NAV.enablePan;

  try {
    const { MOUSE, TOUCH } = await import("three");
    controls.mouseButtons = {
      LEFT: MOUSE.ROTATE,
      MIDDLE: MOUSE.DOLLY,
      RIGHT: MOUSE.ROTATE,
    };
    controls.touches = {
      ONE: TOUCH.ROTATE,
      TWO: TOUCH.DOLLY_ROTATE,
    };
  } catch {
    /* three optional at runtime */
  }
}
