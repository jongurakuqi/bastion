import { statusColor, type MaritimeStatus } from "@/lib/maritime-eval";

export function formatMaritimeCoords(lat: number, lng: number): string {
  return `${lat.toFixed(3)}°, ${lng.toFixed(3)}°`;
}

export function maritimeKindGlyph(kind: "choke" | "port"): string {
  return kind === "choke" ? "◇" : "⬡";
}

export function maritimeKindLabel(kind: "choke" | "port"): string {
  return kind === "choke" ? "CHOKEPOINT" : "PORT";
}

export function maritimeStatusBlurb(
  kind: "choke" | "port",
  status: MaritimeStatus
): string {
  if (kind === "choke") {
    if (status === "ALERT") return "Elevated disruption risk on this corridor — monitor Brent, news, and traffic proxies.";
    if (status === "WATCH") return "Stress building on the strait — watch vessel density and headline flow.";
    return "Corridor operating within normal baselines — routine maritime traffic.";
  }
  if (status === "ALERT") return "Harbor congestion or disruption signals elevated — expect delays and rerouting.";
  if (status === "WATCH") return "Port throughput under watch — anchored traffic or news flow is elevated.";
  return "Harbor flows look routine against 30-day traffic and news baselines.";
}

export function maritimeZonePopupHtml(
  zone: {
    kind: "choke" | "port";
    name: string;
    lat: number;
    lng: number;
    status: MaritimeStatus;
    stress?: number;
    vesselCount?: number;
    trafficCount?: number;
    news72h?: number;
    draftRestrictionPct?: number;
  },
  opts?: { showClose?: boolean }
): string {
  const color = statusColor(zone.status);
  const glyph = maritimeKindGlyph(zone.kind);
  const kindLabel = maritimeKindLabel(zone.kind);
  const closeBtn = opts?.showClose
    ? `<button type="button" class="conflict-popup-close" aria-label="Close">×</button>`
    : "";
  const stress =
    zone.stress != null && Number.isFinite(zone.stress) ? zone.stress.toFixed(2) : "—";
  const vessels = zone.vesselCount != null ? String(zone.vesselCount) : "—";
  const traffic = zone.trafficCount != null ? String(zone.trafficCount) : "—";
  const news = zone.news72h != null ? String(zone.news72h) : "—";
  const draft =
    zone.kind === "choke" && zone.draftRestrictionPct != null && zone.draftRestrictionPct > 0
      ? `<div class="conflict-popup-k">DRAFT</div>
         <div class="conflict-popup-v">${zone.draftRestrictionPct}% restriction</div>`
      : "";

  return `<div class="conflict-popup-inner maritime-popup-inner" data-kind="${zone.kind}" style="font-family:ui-monospace,monospace">
    <div class="conflict-popup-head">
      <span class="conflict-popup-glyph" style="color:${color}" aria-hidden="true">${glyph}</span>
      <div class="conflict-popup-title" style="color:${color}">${zone.name.toUpperCase()}</div>
      ${closeBtn}
    </div>
    <p class="conflict-popup-lead">${kindLabel} · live maritime zone</p>
    <div class="conflict-popup-grid">
      <div class="conflict-popup-k">STATUS</div>
      <div class="conflict-popup-v" style="color:${color}">${zone.status}</div>
      <div class="conflict-popup-k">STRESS</div>
      <div class="conflict-popup-v">${stress}</div>
      <div class="conflict-popup-k">VESSELS</div>
      <div class="conflict-popup-v">${vessels}</div>
      <div class="conflict-popup-k">TRAFFIC</div>
      <div class="conflict-popup-v">${traffic}</div>
      <div class="conflict-popup-k">NEWS 72H</div>
      <div class="conflict-popup-v">${news}</div>
      ${draft}
      <div class="conflict-popup-k">COORDS</div>
      <div class="conflict-popup-v">${formatMaritimeCoords(zone.lat, zone.lng)}</div>
    </div>
    <p class="conflict-popup-detail">${maritimeStatusBlurb(zone.kind, zone.status)}</p>
    <p class="hud-label" style="margin-top:8px;opacity:0.65;font-size:10px">click for assessment · double-click to open detail map</p>
  </div>`;
}
