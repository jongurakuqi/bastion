/** Hosts the optical proxy may call. The browser never sees these hosts. */

const ALLOWED = new Set(["earth-search.aws.element84.com", "sentinel-cogs.s3.us-west-2.amazonaws.com"]);

export function assertAllowedOpticalUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:") throw new Error("optical upstream must be https");
  if (!ALLOWED.has(url.hostname)) throw new Error("optical upstream host is not allowed");
  return url;
}

export function opticalHostAllowed(hostname: string): boolean {
  return ALLOWED.has(hostname);
}
