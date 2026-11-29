/** What the services know about the incoming request. Built by the HTTP layer, faked by tests. */
export type RequestContext = {
  ip: string | null;
  userAgent: string | null;
  deviceId: string | null;
};

export const testContext = (over: Partial<RequestContext> = {}): RequestContext => ({
  ip: "203.0.113.10",
  userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  deviceId: "test-device-1",
  ...over,
});
