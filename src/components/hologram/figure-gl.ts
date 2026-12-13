/**
 * The still view of the one light figure, compiled from the city fill and wire shaders.
 * It has no pointer input, so it never becomes a second camera.
 */

import {
  FIGURE_EYE,
  FIGURE_FAR,
  buildFigure,
  figureFrame,
  type FigureMesh,
} from "@/lib/hologram/figure";
import {
  BLD_VS,
  DEPTH_FS,
  FILL_FS,
  KIND_COLORS,
  WIRE_FS,
  hologramFlicker,
  program,
  type GL,
  type Prog,
} from "@/lib/hologram/material";
import { getPrefs, subscribePrefs } from "@/lib/ui/prefs";

const UNIFORMS = ["u_mvp", "u_off", "u_unit", "u_far", "u_cam", "u_focus", "u_time", "u_flick", "u_sel", "u_hover", "u_tf", "u_kind"];
const KIND_ARR = new Float32Array(KIND_COLORS.flat());

type DrawSet = {
  gl: GL;
  fill: Prog;
  wire: Prog;
  depth: Prog;
  mesh: FigureMesh;
  vaoFill: WebGLVertexArrayObject;
  vaoWire: WebGLVertexArrayObject;
  bufs: WebGLBuffer[];
};

function upload(gl: GL, mesh: FigureMesh): { vaoFill: WebGLVertexArrayObject; vaoWire: WebGLVertexArrayObject; bufs: WebGLBuffer[] } | null {
  const verts = gl.createBuffer();
  const ids = gl.createBuffer();
  const fill = gl.createBuffer();
  const wire = gl.createBuffer();
  const vaoFill = gl.createVertexArray();
  const vaoWire = gl.createVertexArray();
  if (!verts || !ids || !fill || !wire || !vaoFill || !vaoWire) return null;

  gl.bindBuffer(gl.ARRAY_BUFFER, verts);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.verts, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, ids);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.ids, gl.STATIC_DRAW);

  const bind = (vao: WebGLVertexArrayObject, index: WebGLBuffer, data: Uint32Array) => {
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, verts);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, ids);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 4, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW);
  };
  bind(vaoFill, fill, mesh.fill);
  bind(vaoWire, wire, mesh.wire);
  gl.bindVertexArray(null);
  return { vaoFill, vaoWire, bufs: [verts, ids, fill, wire] };
}

export function createFigureDraw(gl: GL): DrawSet | null {
  const fill = program(gl, BLD_VS, FILL_FS, UNIFORMS);
  const wire = program(gl, BLD_VS, WIRE_FS, UNIFORMS);
  const depth = program(gl, BLD_VS, DEPTH_FS, ["u_mvp", "u_off", "u_unit", "u_far"]);
  if (!fill || !wire || !depth) return null;
  const mesh = buildFigure();
  const gpu = upload(gl, mesh);
  if (!gpu) return null;
  return { gl, fill, wire, depth, mesh, ...gpu };
}

function bindPass(gl: GL, prog: Prog, mvp: Float32Array, eye: { x: number; y: number; z: number }, focusX: number, focusY: number, time: number, flick: number, far: number) {
  gl.useProgram(prog.p);
  gl.uniformMatrix4fv(prog.u.u_mvp!, false, mvp);
  gl.uniform2f(prog.u.u_off!, focusX, focusY);
  gl.uniform1f(prog.u.u_unit!, 1);
  if (prog.u.u_far) gl.uniform1f(prog.u.u_far, far);
  if (prog.u.u_cam) gl.uniform3f(prog.u.u_cam, eye.x, eye.y, eye.z);
  if (prog.u.u_focus) gl.uniform3f(prog.u.u_focus, focusX, focusY, 0);
  if (prog.u.u_time) gl.uniform1f(prog.u.u_time, time);
  if (prog.u.u_flick) gl.uniform1f(prog.u.u_flick, flick);
  if (prog.u.u_sel) gl.uniform1f(prog.u.u_sel, -1);
  if (prog.u.u_hover) gl.uniform1f(prog.u.u_hover, -1);
  if (prog.u.u_tf) gl.uniform1f(prog.u.u_tf, 1);
  if (prog.u.u_kind) gl.uniform3fv(prog.u.u_kind, KIND_ARR);
}

export function drawFigure(set: DrawSet, mvp: Float32Array, eye: { x: number; y: number; z: number }, focusX: number, focusY: number, time: number, flick: number, far: number) {
  const { gl } = set;
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LESS);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.disable(gl.CULL_FACE);
  gl.colorMask(false, false, false, false);
  gl.enable(gl.POLYGON_OFFSET_FILL);
  gl.polygonOffset(1, 2);
  bindPass(gl, set.depth, mvp, eye, focusX, focusY, time, flick, far);
  gl.bindVertexArray(set.vaoFill);
  gl.drawElements(gl.TRIANGLES, set.mesh.fill.length, gl.UNSIGNED_INT, 0);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.colorMask(true, true, true, true);
  gl.depthMask(false);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  bindPass(gl, set.fill, mvp, eye, focusX, focusY, time, flick, far);
  gl.bindVertexArray(set.vaoFill);
  gl.drawElements(gl.TRIANGLES, set.mesh.fill.length, gl.UNSIGNED_INT, 0);
  bindPass(gl, set.wire, mvp, eye, focusX, focusY, time, flick, far);
  gl.bindVertexArray(set.vaoWire);
  gl.drawElements(gl.LINES, set.mesh.wire.length, gl.UNSIGNED_INT, 0);
  gl.bindVertexArray(null);
  gl.depthMask(true);
  gl.disable(gl.DEPTH_TEST);
}

export function disposeFigureDraw(set: DrawSet) {
  const { gl } = set;
  gl.deleteVertexArray(set.vaoFill);
  gl.deleteVertexArray(set.vaoWire);
  for (const buf of set.bufs) gl.deleteBuffer(buf);
  gl.deleteProgram(set.fill.p);
  gl.deleteProgram(set.wire.p);
  gl.deleteProgram(set.depth.p);
}

/** Fixed inspection view. No pointer input, so it never becomes a second camera. */
export function mountFigureStage(canvas: HTMLCanvasElement, onMs: (ms: number) => void): () => void {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!gl) {
    onMs(-1);
    return () => undefined;
  }
  const set = createFigureDraw(gl);
  if (!set) {
    onMs(-1);
    return () => undefined;
  }
  let flick = hologramFlicker(getPrefs());
  const unsub = subscribePrefs(() => {
    flick = hologramFlicker(getPrefs());
  });
  let raf = 0;
  let stopped = false;
  const mvp64 = new Float64Array(16);
  const mvp = new Float32Array(16);

  const frame = (now: number) => {
    if (stopped) return;
    const t0 = performance.now();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(2, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(2, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    mvp64.set(figureFrame(w / h));
    for (let i = 0; i < 16; i++) mvp[i] = mvp64[i]!;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.012, 0.028, 0.06, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawFigure(set, mvp, FIGURE_EYE, 0, 0, (now / 1000) % 3600, flick, FIGURE_FAR);
    onMs(performance.now() - t0);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    unsub();
    disposeFigureDraw(set);
  };
}
