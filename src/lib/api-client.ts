/**
 * Client-side fetch helper for the app's own /api routes.
 *
 * - Throws ApiError (with the server's error message) on any non-2xx, so a
 *   401/500 body like {error: "..."} is never stored as if it were data.
 * - 401 → redirect to /login (session expired or revoked).
 * - Network failures become ApiError with status 0.
 */

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export async function apiFetch<T = unknown>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(url, { ...init, headers });
  } catch {
    throw new ApiError("Connection error. Please check your internet and try again.", 0);
  }

  let data: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const body = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
    if (res.status === 401 && typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
    const message = typeof body.error === "string" ? body.error : `Request failed (${res.status})`;
    throw new ApiError(message, res.status, body);
  }

  return data as T;
}

/** User-facing message for any error thrown by apiFetch (or anything else). */
export function errorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/**
 * fetch() that alerts the server's error message on failure and still returns
 * the Response. For simple admin mutations that previously failed silently.
 */
export async function fetchOrAlert(url: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    window.alert("Connection error. Please try again.");
    throw new ApiError("Connection error", 0);
  }
  if (!res.ok) {
    const data = await res.clone().json().catch(() => ({}));
    window.alert((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return res;
}
