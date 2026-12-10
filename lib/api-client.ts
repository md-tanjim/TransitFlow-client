const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  code?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

/**
 * Credentialed, no-store API transport for the Express business API.
 * Better Auth calls should continue to use authClient from lib/auth-client.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");

  const hasBody = options.body !== undefined;
  if (hasBody && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(API_BASE_URL + path, {
      ...options,
      headers,
      body: hasBody
        ? options.body instanceof FormData
          ? options.body
          : JSON.stringify(options.body)
        : undefined,
      credentials: "include",
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(
      "Unable to reach the TransitFlow API. Check that the backend is running.",
      0,
    );
  }

  const raw = await response.text();
  let payload: ApiEnvelope<T> | null = null;
  if (raw) {
    try {
      payload = JSON.parse(raw) as ApiEnvelope<T>;
    } catch {
      throw new ApiError(
        "The server returned an invalid response. Please try again.",
        response.status,
      );
    }
  }

  if (!response.ok || !payload?.success || payload.data === undefined) {
    throw new ApiError(
      payload?.message || "The request could not be completed. Please try again.",
      response.status,
      payload?.code,
      payload,
    );
  }

  return payload.data;
}

export function buildQuery(
  values: Record<string, string | number | boolean | null | undefined>,
): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === "") continue;
    query.set(key, String(value));
  }
  const serialized = query.toString();
  return serialized ? "?" + serialized : "";
}

export const apiGet = <T>(path: string, signal?: AbortSignal) =>
  apiRequest<T>(path, { method: "GET", signal });

export const apiPost = <T>(path: string, body?: unknown, signal?: AbortSignal) =>
  apiRequest<T>(path, { method: "POST", body, signal });

export const apiPatch = <T>(path: string, body: unknown, signal?: AbortSignal) =>
  apiRequest<T>(path, { method: "PATCH", body, signal });

export const apiDelete = <T>(path: string, signal?: AbortSignal) =>
  apiRequest<T>(path, { method: "DELETE", signal });
