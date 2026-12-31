import { errorMessage } from "./errors";

export async function request<T>(path: string, method = "GET", body?: unknown, extra: Record<string, string> = {}): Promise<T> {
  const res = await fetch(`/api/backend/${path}`, {
    method, headers: { ...(body !== undefined && { "content-type": "application/json" }), ...extra },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(errorMessage(data, `Request failed (${res.status})`));
  return data as T;
}
