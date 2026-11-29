"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

import { nearbyCities, type NearbyCity } from "@/lib/gate/nearby-cities";
import land from "@/lib/gate/land-dots.json";

import s from "./gate.module.css";

const RADIUS = 1;

type Label = { id: string; name: string; x: number; y: number };

type Drag = { on: boolean; x: number; y: number; moved: number; type: string };

type GlobeApi = {
  pick: (clientX: number, clientY: number) => { lat: number; lng: number } | null;
  spin: (dx: number, dy: number) => void;
  project: (cities: NearbyCity[]) => Label[];
  setCityDots: (cities: NearbyCity[]) => void;
};

function llToVec(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = (lat * Math.PI) / 180;
  const lam = (lng * Math.PI) / 180;
  return new THREE.Vector3(
    Math.cos(phi) * Math.cos(lam) * radius,
    Math.sin(phi) * radius,
    Math.cos(phi) * Math.sin(lam) * radius,
  );
}

function graticulePositions(): Float32Array {
  const pts: number[] = [];
  const push = (lat: number, lng: number) => {
    const v = llToVec(lat, lng, RADIUS * 1.004);
    pts.push(v.x, v.y, v.z);
  };
  for (let lat = -60; lat <= 80; lat += 20) {
    for (let lng = -180; lng < 180; lng += 3) {
      push(lat, lng);
      push(lat, lng + 3);
    }
  }
  for (let lng = -180; lng < 180; lng += 20) {
    for (let lat = -60; lat < 80; lat += 3) {
      push(lat, lng);
      push(Math.min(80, lat + 3), lng);
    }
  }
  return new Float32Array(pts);
}

/**
 * Sign-in globe only. It rotates itself. It does not touch the map camera.
 * Cities are drawn while a place is under the pointer or finger, then removed.
 */
export default function GateGlobe() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<GlobeApi | null>(null);
  const dragRef = useRef<Drag>({ on: false, x: 0, y: 0, moved: 0, type: "mouse" });
  const keyRef = useRef("");
  const seenRef = useRef(false);
  const [labels, setLabels] = useState<Label[]>([]);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    const canvas = renderer.domElement;
    wrap.appendChild(canvas);
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    camera.position.set(0, 0.15, 3.15);
    camera.lookAt(0, 0, 0);

    const group = new THREE.Group();
    group.rotation.y = THREE.MathUtils.degToRad(210);
    group.rotation.x = 0.2;
    scene.add(group);

    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS * 0.99, 64, 64),
      new THREE.MeshBasicMaterial({ color: 0x071410 }),
    );
    group.add(sphere);
    group.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(RADIUS * 1.035, 48, 48),
        new THREE.MeshBasicMaterial({
          color: 0x163f36,
          transparent: true,
          opacity: 0.28,
          side: THREE.BackSide,
        }),
      ),
    );

    const dots = land.dots;
    const count = Math.floor(dots.length / 2);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const v = llToVec(dots[i * 2], dots[i * 2 + 1], RADIUS);
      positions[i * 3] = v.x;
      positions[i * 3 + 1] = v.y;
      positions[i * 3 + 2] = v.z;
      const teal = (i * 17) % 11 === 0;
      colors[i * 3] = teal ? 0.49 : 0.93;
      colors[i * 3 + 1] = teal ? 0.95 : 0.96;
      colors[i * 3 + 2] = teal ? 0.86 : 0.94;
    }
    const landGeom = new THREE.BufferGeometry();
    landGeom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    landGeom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    landGeom.computeBoundingSphere();
    const landPoints = new THREE.Points(
      landGeom,
      new THREE.PointsMaterial({ size: 0.012, vertexColors: true, sizeAttenuation: true }),
    );
    group.add(landPoints);

    const gridGeom = new THREE.BufferGeometry();
    gridGeom.setAttribute("position", new THREE.BufferAttribute(graticulePositions(), 3));
    gridGeom.computeBoundingSphere();
    const grid = new THREE.LineSegments(
      gridGeom,
      new THREE.LineBasicMaterial({ color: 0x1d4a42, transparent: true, opacity: 0.55 }),
    );
    group.add(grid);

    const cityGeom = new THREE.BufferGeometry();
    cityGeom.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3), 3));
    cityGeom.setDrawRange(0, 0);
    const cityPoints = new THREE.Points(
      cityGeom,
      new THREE.PointsMaterial({ color: 0xb8fff4, size: 0.034, sizeAttenuation: true }),
    );
    cityPoints.visible = false;
    group.add(cityPoints);

    const pointer = new THREE.Vector2();
    const raycaster = new THREE.Raycaster();

    const resize = () => {
      const width = Math.max(1, wrap.clientWidth);
      const height = Math.max(1, wrap.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);

    apiRef.current = {
      pick(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) return null;
        pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hit = raycaster.intersectObject(sphere)[0];
        if (!hit) return null;
        const local = group.worldToLocal(hit.point.clone());
        const len = local.length() || 1;
        return {
          lat: (Math.asin(THREE.MathUtils.clamp(local.y / len, -1, 1)) * 180) / Math.PI,
          lng: (Math.atan2(local.z, local.x) * 180) / Math.PI,
        };
      },
      spin(dx, dy) {
        group.rotation.y += dx * 0.005;
        group.rotation.x = Math.max(-0.65, Math.min(0.75, group.rotation.x + dy * 0.0025));
      },
      project(cities) {
        group.updateMatrixWorld(true);
        const width = wrap.clientWidth;
        const height = wrap.clientHeight;
        const front = camera.position.clone().normalize();
        const out: Label[] = [];
        for (const city of cities) {
          const world = llToVec(city.lat, city.lng, RADIUS).applyMatrix4(group.matrixWorld);
          if (world.clone().normalize().dot(front) < 0.2) continue;
          const projected = world.project(camera);
          const x = (projected.x * 0.5 + 0.5) * width;
          const y = (-projected.y * 0.5 + 0.5) * height;
          if (x < 8 || y < 8 || x > width - 8 || y > height - 8) continue;
          out.push({ id: city.id, name: city.name, x, y });
        }
        return out;
      },
      setCityDots(cities) {
        const next = new Float32Array(Math.max(1, cities.length) * 3);
        cities.forEach((city, index) => {
          const v = llToVec(city.lat, city.lng, RADIUS * 1.012);
          next[index * 3] = v.x;
          next[index * 3 + 1] = v.y;
          next[index * 3 + 2] = v.z;
        });
        cityGeom.setAttribute("position", new THREE.BufferAttribute(next, 3));
        cityGeom.setDrawRange(0, cities.length);
        cityPoints.visible = cities.length > 0;
      },
    };

    let frames = 0;
    const started = performance.now();
    let raf = 0;
    const tick = () => {
      frames += 1;
      if (canvas.dataset.fps === undefined && performance.now() - started > 1000) {
        canvas.dataset.fps = String(Math.round((frames * 1000) / (performance.now() - started)));
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      apiRef.current = null;
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material?.dispose();
      });
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  function reveal(lat: number, lng: number) {
    const api = apiRef.current;
    if (!api) return;
    const cities = nearbyCities(lat, lng);
    const key = cities.map((city) => city.id).join(",");
    if (key === keyRef.current) return;
    keyRef.current = key;
    api.setCityDots(cities);
    setLabels(api.project(cities));
    if (cities.length > 0) seenRef.current = true;
    setAnnouncement(
      cities.length > 0
        ? `Nearby cities: ${cities.map((city) => city.name).join(", ")}`
        : seenRef.current
          ? "Cities hidden"
          : "",
    );
  }

  function conceal() {
    if (keyRef.current === "") return;
    keyRef.current = "";
    apiRef.current?.setCityDots([]);
    setLabels([]);
    if (seenRef.current) setAnnouncement("Cities hidden");
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("[data-gate-qr]")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { on: true, x: event.clientX, y: event.clientY, moved: 0, type: event.pointerType };
    if (event.pointerType === "mouse") return;
    const hit = apiRef.current?.pick(event.clientX, event.clientY);
    if (hit) reveal(hit.lat, hit.lng);
    else conceal();
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag.on) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved > 16) {
        apiRef.current?.spin(dx, dy);
        conceal();
        return;
      }
      if (drag.type !== "mouse") {
        const hit = apiRef.current?.pick(event.clientX, event.clientY);
        if (hit) reveal(hit.lat, hit.lng);
      }
      return;
    }
    if (event.pointerType !== "mouse") return;
    const hit = apiRef.current?.pick(event.clientX, event.clientY);
    if (hit) reveal(hit.lat, hit.lng);
    else conceal();
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    dragRef.current = { ...drag, on: false, moved: 0 };
    if (drag.type === "mouse") {
      const hit = apiRef.current?.pick(event.clientX, event.clientY);
      if (hit) reveal(hit.lat, hit.lng);
      else conceal();
      return;
    }
    conceal();
  }

  function onPointerLeave() {
    if (!dragRef.current.on) conceal();
  }

  return (
    <div
      ref={wrapRef}
      className={s.globe}
      role="application"
      aria-label="Dotted globe. Touch a place to see nearby cities. Lift off, or move the pointer away, and the cities disappear."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={onPointerLeave}
    >
      <div className={s.glow} aria-hidden="true" />
      {labels.map((label) => (
        <span key={label.id} className={s.label} style={{ left: label.x, top: label.y }}>
          <i />
          {label.name}
        </span>
      ))}
      <p className={s.sr} aria-live="polite">
        {announcement}
      </p>
      <a className={s.qr} data-gate-qr="" href="https://app.bastionsimulation.com">
        <span className={s.qrCode} aria-hidden="true" />
        <span>Scan to get the app</span>
      </a>
    </div>
  );
}
