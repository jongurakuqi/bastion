"use client";

import { memo, useState } from "react";
import Link from "next/link";

import type { Place } from "@/data/places";
import { SHIP_CATEGORIES, VESSEL_SOURCE_NOTE, type ShipCategory, type VesselRow } from "@/lib/hyperion/catalog";
import {
  imageryNote,
  readImageryRequests,
  saveImageryRequest,
  type ImageryKind,
  type ImageryRequest,
} from "@/lib/hyperion/imagery-request";
import HoloPanel from "./HoloPanel";

function categoryLabel(category: ShipCategory): string {
  return SHIP_CATEGORIES.find((item) => item.id === category)?.label ?? "Other vessels";
}

function dash(value: string | number | null | undefined): string {
  if (value == null || value === "") return "—";
  return String(value);
}

type SummaryProps = {
  place: Place | null;
  vessels: VesselRow[];
  radarDate: string | null;
  sarOn: boolean;
  phone?: boolean;
  onHow: () => void;
  onRequest: () => void;
  onClose: () => void;
};

function HyperionPlaceSummaryPanel({
  place,
  vessels,
  radarDate,
  sarOn,
  phone = false,
  onHow,
  onRequest,
  onClose,
}: SummaryProps) {
  const title = place ? (place.kind === "port" ? "Place summary" : "Chokepoint summary") : "Network summary";
  const kicker = place?.kind === "chokepoint" ? "Chokepoint summary" : place ? "Place summary" : "Network summary";
  return (
    <HoloPanel
      id="hyperion-summary"
      title={title}
      kind="work"
      width={300}
      pinned
      summonKey={phone ? "phone-summary" : undefined}
      onClose={place ? onClose : undefined}
      closeLabel="Close place summary"
      defaultPos={() => ({ x: 16, y: 64 })}
    >
      <div className="cc-body">
        <p className="hyperion-summary-kicker">{kicker}</p>
        <h2 className="hyperion-summary-title">{place?.name ?? "World"}</h2>
        {!place && (
          <dl className="cc-list">
            <div className="cc-row">
              <dt>Ships tracked, last 2 h</dt>
              <dd>{vessels.length}</dd>
            </div>
            <div className="cc-row">
              <dt>AIS</dt>
              <dd>Not loaded</dd>
            </div>
            <div className="cc-row">
              <dt>Underway</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>At anchor</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>In port</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>Busiest chokepoint</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>Waiting at anchor, top</dt>
              <dd>—</dd>
            </div>
          </dl>
        )}
        {place?.kind === "chokepoint" && (
          <dl className="cc-list">
            <div className="cc-row">
              <dt>Crossed the gate today</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>7-day average</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>Ships in view</dt>
              <dd>{vessels.length}</dd>
            </div>
            <div className="cc-row">
              <dt>Waiting at anchor</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>AIS coverage</dt>
              <dd>Not loaded</dd>
            </div>
            <div className="cc-row">
              <dt>No AIS match</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>Radar scene</dt>
              <dd>{sarOn ? radarDate ?? "None in the last 12 days" : "Zoom in for SAR"}</dd>
            </div>
          </dl>
        )}
        {place?.kind === "port" && (
          <dl className="cc-list">
            <div className="cc-row">
              <dt>Ships now</dt>
              <dd>{vessels.length}</dd>
            </div>
            <div className="cc-row">
              <dt>Underway / anchor / moored</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>Waiting at anchor</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>Median wait so far</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>In / out, 24 h</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>No AIS match</dt>
              <dd>—</dd>
            </div>
            <div className="cc-row">
              <dt>Radar scene</dt>
              <dd>{sarOn ? radarDate ?? "None in the last 12 days" : "Zoom in for SAR"}</dd>
            </div>
          </dl>
        )}
        <p className="cc-note">{VESSEL_SOURCE_NOTE}</p>
        <button type="button" className="hyperion-text-btn" onClick={onHow}>
          How this is calculated
        </button>
        <button type="button" className="hyperion-request-btn" onClick={onRequest}>
          Request view or image
        </button>
      </div>
    </HoloPanel>
  );
}

function HyperionShipSummaryPanel({
  vessel,
  phone = false,
  onTrack,
  onClose,
}: {
  vessel: VesselRow;
  phone?: boolean;
  onTrack: () => void;
  onClose: () => void;
}) {
  const size =
    vessel.lengthM && vessel.beamM ? `${Math.round(vessel.lengthM)} m by ${Math.round(vessel.beamM)} m` : "Size not reported";
  return (
    <HoloPanel
      id="hyperion-ship"
      title="Ship summary"
      kind="work"
      width={300}
      pinned
      summonKey={phone ? "phone-ship" : undefined}
      onClose={onClose}
      closeLabel="Close ship summary"
      defaultPos={(vw) => ({ x: Math.max(16, vw - 324), y: 64 })}
    >
      <div className="cc-body">
        <p className="hyperion-summary-kicker">Ship summary</p>
        <h2 className="hyperion-summary-title">{vessel.name}</h2>
        <p className="cc-note">
          {categoryLabel(vessel.category)} / {size}
        </p>
        <dl className="cc-list">
          <div className="cc-row">
            <dt>Status</dt>
            <dd>{vessel.speedKn != null ? `${vessel.speedKn.toFixed(1)} kn` : "—"}</dd>
          </div>
          <div className="cc-row">
            <dt>Heading</dt>
            <dd>{vessel.course != null ? `${Math.round(vessel.course)} degrees` : "—"}</dd>
          </div>
          <div className="cc-row">
            <dt>Came from</dt>
            <dd>{dash(vessel.cameFrom)}</dd>
          </div>
          <div className="cc-row">
            <dt>Next stop</dt>
            <dd>{dash(vessel.nextStop)}</dd>
          </div>
          <div className="cc-row">
            <dt>Last AIS message</dt>
            <dd>{dash(vessel.seenAt)}</dd>
          </div>
          <div className="cc-row">
            <dt>Radar match</dt>
            <dd>—</dd>
          </div>
        </dl>
        <div className="hyperion-ship-actions">
          <button type="button" className="hyperion-request-btn" onClick={onTrack}>
            Track 24 h
          </button>
          <button
            type="button"
            className="hyperion-text-btn"
            onClick={() => {
              void navigator.clipboard?.writeText(vessel.mmsi);
            }}
          >
            Copy ID
          </button>
        </div>
      </div>
    </HoloPanel>
  );
}

function HyperionHowPanel({ place, onClose }: { place: Place | null; onClose: () => void }) {
  const heading = place?.kind === "port" ? "Waiting at anchor" : place?.kind === "chokepoint" ? "Ships in view" : "Ships tracked";
  return (
    <div className="hyperion-how glass-panel pointer-events-auto" role="dialog" aria-label="How this is calculated">
      <p className="hyperion-summary-kicker">How this is calculated</p>
      <h2>{heading}</h2>
      <dl className="cc-list">
        <div className="cc-row">
          <dt>Source</dt>
          <dd>AIS, not loaded</dd>
        </div>
        <div className="cc-row">
          <dt>Updated</dt>
          <dd>Not loaded</dd>
        </div>
      </dl>
      <p className="cc-note">
        A ship counts as waiting when its speed is under 0.5 knots, it is inside the anchorage zone, and it is not
        moored. A position is used only when a source reports it.
      </p>
      <p className="cc-note">
        Radar is never live. The raw Sentinel-1 picture carries speckle, bright streaks, and ghost echoes. The operator
        map shows a cleaned radar picture so those interference patterns stay off the view. No ship is drawn from clutter.
      </p>
      <p className="cc-note hyperion-gap-note">Gap: ships silent for more than 30 min are not counted.</p>
      <Link href="/sources" className="hyperion-text-btn">
        See the full method
      </Link>
      <button type="button" className="hyperion-text-btn" onClick={onClose}>
        Close
      </button>
    </div>
  );
}

type RequestProps = {
  placeLabel: string;
  lng: number;
  lat: number;
  zoom: number;
  onRadar: () => void;
  onOptical: () => void;
  onSaveView: () => void;
  onClose: () => void;
};

function HyperionRequestPanel({ placeLabel, lng, lat, zoom, onRadar, onOptical, onSaveView, onClose }: RequestProps) {
  const [requests, setRequests] = useState<ImageryRequest[]>(() => readImageryRequests());
  const [status, setStatus] = useState<string | null>(null);

  const record = (kind: ImageryKind) => {
    const note = imageryNote(kind);
    const next = saveImageryRequest({
      id: `${kind}-${Date.now()}`,
      kind,
      place: placeLabel,
      lng,
      lat,
      zoom,
      createdAt: new Date().toISOString(),
      note,
    });
    setRequests(next);
    setStatus(note);
    switch (kind) {
      case "view":
        onSaveView();
        onClose();
        return;
      case "radar":
        onRadar();
        onClose();
        return;
      case "optical":
        onOptical();
        onClose();
        return;
      case "detail":
        return;
      default: {
        const exhaustive: never = kind;
        return exhaustive;
      }
    }
  };

  return (
    <div className="hyperion-request glass-panel pointer-events-auto" role="dialog" aria-label="Request view or image">
      <p className="hyperion-summary-kicker">Request view or image</p>
      <h2>{placeLabel}</h2>
      <p className="cc-note">Choose the picture you want for this area. Free radar and optical scenes can open now.</p>
      <div className="hyperion-compare">
        <p>
          <strong>Free radar, about 10 m.</strong> Big ships are found. Detail is not visible.
        </p>
        <p>
          <strong>Licensed radar, 0.5 m.</strong> Hull, bridge, cargo, and cranes. Unavailable until a written contract
          exists.
        </p>
      </div>
      <div className="hyperion-request-actions">
        <button type="button" onClick={() => record("view")}>
          Save this view
        </button>
        <button type="button" onClick={() => record("radar")}>
          Request radar view
        </button>
        <button type="button" onClick={() => record("optical")}>
          Request optical image
        </button>
        <button type="button" onClick={() => record("detail")}>
          Request closer image
        </button>
      </div>
      {status && <p className="cc-note">{status}</p>}
      {requests[0] && (
        <p className="cc-note">
          Last request: {requests[0].place} · {requests[0].kind}
        </p>
      )}
      <button type="button" className="hyperion-text-btn" onClick={onClose}>
        Close
      </button>
    </div>
  );
}

function HyperionModeIntro({ onClose }: { onClose: () => void }) {
  return (
    <div className="hyperion-intro glass-panel pointer-events-auto" role="dialog" aria-label="Two modes, one app">
      <p className="hyperion-summary-kicker">New</p>
      <h2>Two modes, one app</h2>
      <p className="hyperion-intro-row">
        <span className="hyperion-intro-icon" aria-hidden="true">
          ◎
        </span>
        Hyperion watches the world’s ships.
      </p>
      <p className="hyperion-intro-row">
        <span className="hyperion-intro-icon" aria-hidden="true">
          ▦
        </span>
        Simulation rehearses an outbreak response.
      </p>
      <p className="cc-note">Press M to switch at any time.</p>
      <button type="button" className="hyperion-request-btn" onClick={onClose}>
        Got it
      </button>
    </div>
  );
}

function HyperionNotice({ text }: { text: string }) {
  return (
    <div className="hyperion-notice pointer-events-none" role="status">
      {text}
    </div>
  );
}

function HyperionRadarGap({ place }: { place: string }) {
  return (
    <div className="hyperion-radar-gap glass-panel pointer-events-none" role="status">
      <p className="hyperion-summary-kicker">Radar</p>
      <h2>No scene for this place yet</h2>
      <p className="cc-note">
        No Sentinel-1 pass over {place} is available in the last 12 days. The Simulation map stays until a radar scene
        arrives. Until then you see ships that broadcast AIS, and nothing else.
      </p>
    </div>
  );
}

const FILTER_GATES = [
  { id: "water", label: "Water gate", note: "Drops returns that sit on land or quay clutter." },
  { id: "shape", label: "Shape gate", note: "Drops blobs that are not hull-shaped." },
  { id: "layover", label: "Layover gate", note: "Drops crane streaks and roof layover." },
  { id: "persistence", label: "Persistence gate", note: "Drops one-scene flashes that do not stay." },
  { id: "ambiguity", label: "Ambiguity gate", note: "Drops azimuth ghosts beside a bright target." },
  { id: "kept", label: "Kept as ships", note: "Candidates that survive every gate." },
  { id: "ais", label: "AIS-assisted", note: "Kept ships that also match a broadcast." },
] as const;

function HyperionFilterPanel({
  raw,
  onRaw,
  onClean,
}: {
  raw: boolean;
  onRaw: () => void;
  onClean: () => void;
}) {
  return (
    <HoloPanel
      id="hyperion-filters"
      title="Filter results"
      kind="work"
      width={300}
      pinned
      defaultPos={() => ({ x: 16, y: 64 })}
    >
      <div className="cc-body">
        <p className="hyperion-summary-kicker">Clutter removed</p>
        <h2 className="hyperion-summary-title">Filter results</h2>
        <dl className="cc-list">
          {FILTER_GATES.map((gate) => (
            <div className="cc-row" key={gate.id} title={gate.note}>
              <dt>{gate.label}</dt>
              <dd>—</dd>
            </div>
          ))}
        </dl>
        <p className="cc-note">
          Radar detections are derived, not ground truth. This build does not run a ship detector, so no candidate is kept
          or rejected. Counts stay empty rather than invented.
        </p>
        <p className="cc-note">
          Raw radar shows the interference. Clean view is the operator picture: quieter speckle, darker water, and the
          Bastion streets still drawn on top.
        </p>
        <div className="hyperion-ship-actions">
          <button type="button" className={raw ? "hyperion-text-btn" : "hyperion-request-btn"} onClick={onClean}>
            Clean view
          </button>
          <button type="button" className={raw ? "hyperion-request-btn" : "hyperion-text-btn"} onClick={onRaw}>
            Raw radar
          </button>
        </div>
      </div>
    </HoloPanel>
  );
}

function HyperionDeveloperBadge() {
  return (
    <div className="hyperion-dev-badge pointer-events-none" role="status">
      Developer view
    </div>
  );
}

function HyperionCoverageGap() {
  return (
    <div className="hyperion-coverage-gap glass-panel pointer-events-none" role="status">
      <p className="hyperion-summary-kicker">Gap in the picture</p>
      <p className="cc-note">
        No AIS feed is connected, so shore receivers are not reporting ships. Names are unknown. This is a gap, not a
        finding. No position is invented.
      </p>
    </div>
  );
}

export const HyperionPlaceSummary = memo(HyperionPlaceSummaryPanel);
export const HyperionShipSummary = memo(HyperionShipSummaryPanel);
export const HyperionHow = memo(HyperionHowPanel);
export const HyperionRequest = memo(HyperionRequestPanel);
export const HyperionIntro = memo(HyperionModeIntro);
export const HyperionBanner = memo(HyperionNotice);
export const HyperionRadarNotice = memo(HyperionRadarGap);
export const HyperionGapNotice = memo(HyperionCoverageGap);
export const HyperionFilters = memo(HyperionFilterPanel);
export const HyperionDevBadge = memo(HyperionDeveloperBadge);
