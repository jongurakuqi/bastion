/** Local imagery requests. Nothing is sent to a paid provider from this form. */

export type ImageryKind = "view" | "radar" | "optical" | "detail";

export type ImageryRequest = {
  id: string;
  kind: ImageryKind;
  place: string;
  lng: number;
  lat: number;
  zoom: number;
  createdAt: string;
  note: string;
};

const KEY = "bastion.hyperion-imagery-requests.v1";

export function readImageryRequests(): ImageryRequest[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ImageryRequest[];
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function saveImageryRequest(request: ImageryRequest): ImageryRequest[] {
  const next = [request, ...readImageryRequests().filter((item) => item.id !== request.id)].slice(0, 20);
  window.localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export function imageryNote(kind: ImageryKind): string {
  switch (kind) {
    case "view":
      return "Saved the current map view on this device.";
    case "radar":
      return "Opened the Sentinel-1 radar view for this area.";
    case "optical":
      return "Opened the Sentinel-2 optical view for this area.";
    case "detail":
      return "Recorded a request for a closer image. Licensed 0.5 m imagery stays unavailable until a contract exists.";
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}
