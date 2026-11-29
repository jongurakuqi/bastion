"use client";

export type ApiError = { error?: { code?: string; message?: string } };

export async function call<T>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const csrf = document.cookie
    .split("; ")
    .find((c) => c.startsWith("__Host-bx_csrf="))
    ?.slice("__Host-bx_csrf=".length);
  const res = await fetch(path, {
    method,
    headers: {
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...(csrf ? { "x-csrf": decodeURIComponent(csrf) } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & ApiError;
  if (!res.ok) throw new Error(data.error?.message ?? "Something went wrong. Try again.");
  return data;
}
