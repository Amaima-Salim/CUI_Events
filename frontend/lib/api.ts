import type { EventItem, Page } from "./types";
import { errorMessage } from "./errors";

export const apiUrl = (path: string) => `${(process.env.API_BASE_URL || "http://localhost:4000").replace(/\/+$/, "")}/api/v1${path}`;

export async function apiGet<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(apiUrl(path), init);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(errorMessage(body, `API request failed (${res.status})`));
  return body as T;
}

export const getEvents = (query: Record<string, string>, init?: RequestInit) =>
  apiGet<Page<EventItem>>(`/resources?${new URLSearchParams(query)}`, init);

/** null means "show the 404 page". */
export async function getEvent(id: string, init?: RequestInit): Promise<EventItem | null> {
  if (!/^[a-f\d]{24}$/i.test(id)) return null;
  const res = await fetch(apiUrl(`/resources/${id}`), init);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Event failed to load (${res.status})`);
  return res.json();
}
