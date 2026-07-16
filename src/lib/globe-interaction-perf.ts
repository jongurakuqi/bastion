/** Interaction throttling + paint refresh helpers (3D globe FPS). */

export function throttleMs(interval: number) {
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: (() => void) | null = null;

  return (fn: () => void) => {
    const run = () => {
      last = performance.now();
      timer = null;
      pending = null;
      fn();
    };
    const now = performance.now();
    if (now - last >= interval) {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      run();
      return;
    }
    pending = fn;
    if (!timer) {
      timer = setTimeout(() => {
        if (pending) run();
      }, interval - (now - last));
    }
  };
}

export function rafThrottle(fn: () => void) {
  let scheduled = false;
  return () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      fn();
    });
  };
}
