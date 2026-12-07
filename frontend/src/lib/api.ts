"use client";

import { env } from "./env";
import { getAccessToken } from "./supabase";

export type QueryValue = string | number | boolean | null | undefined;
export type Query = Record<string, QueryValue>;

/**
 * An error returned by the FLYNX API as RFC 7807 problem details.
 * Validation errors arrive keyed by JSON path ("passengers[0].fullName", "card.number");
 * only the first message for each field is kept, which is the one the form shows.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly title: string;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, message: string, title = "", fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.title = title;
    this.fieldErrors = fieldErrors;
  }

  get hasFieldErrors() {
    return Object.keys(this.fieldErrors).some((k) => k !== "_");
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof Error) return new ApiError(0, error.message);
  return new ApiError(0, String(error));
}

export function buildUrl(path: string, query?: Query): string {
  const url = new URL(env.apiUrl + path);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

type ProblemBody = { title?: string; detail?: string; errors?: Record<string, string[] | string> };

async function toError(res: Response): Promise<ApiError> {
  let body: ProblemBody | null = null;
  try {
    body = (await res.json()) as ProblemBody;
  } catch {
    body = null;
  }
  const fieldErrors: Record<string, string> = {};
  if (body?.errors && typeof body.errors === "object") {
    for (const [key, value] of Object.entries(body.errors)) {
      const first = Array.isArray(value) ? value[0] : value;
      if (first) fieldErrors[key || "_"] = String(first);
    }
  }
  const title = body?.title ?? res.statusText;
  let message = body?.detail || title || `Request failed (${res.status}).`;
  if (res.status === 401) message = "Your session has ended. Sign in again.";
  else if (res.status === 403 && !body?.detail) message = "Your account can't do this.";
  else if (res.status === 404 && !body?.detail) message = "We couldn't find that. It may have been removed.";
  else if (res.status >= 500 && !body?.detail) message = "The FLYNX server hit a problem. Try again in a moment.";
  return new ApiError(res.status, message, title, fieldErrors);
}

export interface RequestOptions {
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
}

export async function requestUrl<T>(method: string, url: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.auth !== false) {
    const token = await getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
      cache: "no-store",
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(0, `Can't reach the FLYNX API at ${env.apiUrl}. Check that the backend is running.`, "Network error");
  }
  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string, query?: Query, options?: RequestOptions) => requestUrl<T>("GET", buildUrl(path, query), options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    requestUrl<T>("POST", buildUrl(path), { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) => requestUrl<T>("PUT", buildUrl(path), { ...options, body }),
  del: (path: string, options?: RequestOptions) => requestUrl<void>("DELETE", buildUrl(path), options),
};

/** Downloads a file (e.g. a CSV report) using the signed-in user's token. */
export async function downloadFile(path: string, query?: Query): Promise<void> {
  const token = await getAccessToken();
  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new ApiError(0, `Can't reach the FLYNX API at ${env.apiUrl}.`);
  }
  if (!res.ok) throw await toError(res);
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(disposition);
  const name = match ? decodeURIComponent(match[1] ?? match[2]) : "flynx-export.csv";
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}
