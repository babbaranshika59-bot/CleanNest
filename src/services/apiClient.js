// Single entry point for every network call in the app.
//
//  • If VITE_API_BASE_URL is set (e.g. http://localhost:4000/api) → REAL HTTP request using native fetch().
//  • Otherwise → the in-browser MOCK REST server (mockServer.js). No network request is sent;
//    the "server" is just a JavaScript function reading/writing localStorage.
//
// Either way the services call request(method, path, { body, params }) and receive parsed JSON,
// or an ApiError. USING_MOCK_API tells the rest of the app which of the two is active.
//
// Reliability rules (see README → API Layer):
//  • Every real HTTP request has a timeout (AbortController) so the UI never loads forever.
//  • A successful response must contain valid JSON (else ApiError 502) — no silent `null` data.
//  • GET requests are retried once on network errors, timeouts and 5xx responses.
//    POST / PUT / PATCH / DELETE are NOT retried (retrying a "create booking" could duplicate it).
import { ApiError } from "./apiError.js";
import { mockRequest } from "./mockServer.js";

const API_BASE = (import.meta.env?.VITE_API_BASE_URL || "").replace(/\/$/, "");
export const USING_MOCK_API = !API_BASE;

export const REQUEST_TIMEOUT_MS = 10000;
const RETRY_DELAY_MS = 400;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Real HTTP call using the browser's fetch().
async function fetchJson(method, path, { body, params }) {
  const url = new URL(API_BASE + path, window.location.origin);
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
  });

  // AbortController lets us cancel the request if the server is too slow.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  // The timer stays active until the BODY is read too, so a server that sends headers and then stalls
  // cannot hang the UI forever.
  let res;
  let data;
  try {
    res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (res.status === 204) return null; // "No Content" (e.g. a DELETE) is a valid empty success.
    data = await res.json().catch((err) => {
      if (controller.signal.aborted) throw err; // timeout while reading the body → handled below
      return null; // body is not valid JSON → handled after the try block
    });
  } catch (err) {
    if (err?.name === "AbortError" || controller.signal.aborted) throw new ApiError("The server took too long to respond. Please try again.", 0);
    throw new ApiError("Network error. Please check your connection.", 0);
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) throw new ApiError(data?.message || `Request failed (${res.status}).`, res.status);
  if (data === null) throw new ApiError("The server sent an invalid response.", 502);
  return data;
}

// Only temporary problems are worth retrying: no status (network/timeout) or a 5xx server error.
const isRetryable = (err) => !err.status || err.status >= 500;

export async function request(method, path, { body, params, retries } = {}) {
  const maxRetries = retries ?? (method === "GET" ? 1 : 0);
  let attempt = 0;
  for (;;) {
    try {
      return USING_MOCK_API
        ? await mockRequest(method, path, { body, params })
        : await fetchJson(method, path, { body, params });
    } catch (err) {
      if (attempt >= maxRetries || !isRetryable(err)) throw err;
      attempt += 1;
      await wait(RETRY_DELAY_MS * attempt);
    }
  }
}

// Response validation for list endpoints: they must return { items: [...] }.
// Used by the services so a malformed response becomes a clear ApiError instead of a crash
// like "Cannot read properties of undefined (reading 'map')".
export function ensureList(data) {
  if (!data || !Array.isArray(data.items)) throw new ApiError("The server sent an unexpected response.", 502);
  return data;
}
