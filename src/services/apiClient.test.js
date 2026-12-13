// Tests the API layer in its TWO modes. The two modes are kept apart on purpose:
//   1. MOCK mode  – no VITE_API_BASE_URL: no HTTP request is sent, the in-browser mock server answers.
//   2. REAL mode  – VITE_API_BASE_URL is set: real fetch() is used. Here we replace fetch with a fake
//                   (vi.fn) so we can test our error handling without any real server.
import { afterEach, describe, expect, it, vi } from "vitest";

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetModules();
});

// Loads a fresh copy of apiClient so it re-reads the environment variable.
async function loadClient(apiBase) {
  vi.resetModules();
  vi.stubEnv("VITE_API_BASE_URL", apiBase);
  return import("./apiClient.js");
}

describe("apiClient – mock mode (no real network)", () => {
  it("answers from the in-browser mock server and never calls fetch", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const { request, USING_MOCK_API } = await loadClient("");

    const res = await request("GET", "/providers", { params: { status: "active" } });

    expect(USING_MOCK_API).toBe(true);
    expect(res.items.length).toBeGreaterThan(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("turns a mock-server failure into an ApiError with a status code", async () => {
    const { request } = await loadClient("");
    await expect(request("GET", "/bookings/BK-DOES-NOT-EXIST")).rejects.toMatchObject({ name: "ApiError", status: 404 });
  });
});

describe("apiClient – real HTTP mode (fetch is faked)", () => {
  it("sends a real fetch() request with query params and returns parsed JSON", async () => {
    const fetchSpy = vi.fn().mockResolvedValue(jsonResponse({ items: [{ id: 1 }] }));
    vi.stubGlobal("fetch", fetchSpy);
    const { request, USING_MOCK_API } = await loadClient("http://api.test/api");

    const data = await request("GET", "/providers", { params: { q: "clean", page: 2, empty: "" } });

    expect(USING_MOCK_API).toBe(false);
    expect(data).toEqual({ items: [{ id: 1 }] });
    const [url, options] = fetchSpy.mock.calls[0];
    expect(String(url)).toBe("http://api.test/api/providers?q=clean&page=2"); // empty params are skipped
    expect(options.method).toBe("GET");
  });

  it("retries a GET once after a 500 and then succeeds", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ message: "boom" }, 500))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchSpy);
    const { request } = await loadClient("http://api.test/api");

    await expect(request("GET", "/providers")).resolves.toEqual({ ok: true });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("does NOT retry a POST (retrying could create a duplicate booking)", async () => {
    const fetchSpy = vi.fn().mockResolvedValue(jsonResponse({ message: "boom" }, 500));
    vi.stubGlobal("fetch", fetchSpy);
    const { request } = await loadClient("http://api.test/api");

    await expect(request("POST", "/bookings", { body: { a: 1 } })).rejects.toMatchObject({ status: 500 });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("does not retry client errors such as 404 and uses the server's message", async () => {
    const fetchSpy = vi.fn().mockResolvedValue(jsonResponse({ message: "Booking not found." }, 404));
    vi.stubGlobal("fetch", fetchSpy);
    const { request } = await loadClient("http://api.test/api");

    await expect(request("GET", "/bookings/x")).rejects.toMatchObject({ status: 404, message: "Booking not found." });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("reports a network failure as a friendly ApiError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { request } = await loadClient("http://api.test/api");

    await expect(request("POST", "/auth/login", { body: {} })).rejects.toMatchObject({
      name: "ApiError",
      status: 0,
      message: expect.stringMatching(/network error/i),
    });
  });

  it("rejects a 200 response whose body is not valid JSON (response validation)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>oops</html>", { status: 200 })));
    const { request } = await loadClient("http://api.test/api");

    await expect(request("POST", "/bookings", { body: {} })).rejects.toMatchObject({ status: 502 });
  });

  it("aborts a request that takes longer than the timeout", async () => {
    vi.useFakeTimers();
    // A fetch that never answers, but rejects when the AbortController cancels it.
    vi.stubGlobal(
      "fetch",
      vi.fn((url, { signal }) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))))),
    );
    const { request, REQUEST_TIMEOUT_MS } = await loadClient("http://api.test/api");

    const pending = request("POST", "/bookings", { body: {} });
    const assertion = expect(pending).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/too long/i) });
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 10);
    await assertion;
  });

  it("also aborts when the server sends headers but stalls while sending the body", async () => {
    vi.useFakeTimers();
    // Headers arrive at once, but res.json() never finishes until the AbortController cancels it.
    const stalledResponse = {
      ok: true,
      status: 200,
      json: (signal) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })))),
    };
    vi.stubGlobal(
      "fetch",
      vi.fn((url, { signal }) => Promise.resolve({ ...stalledResponse, json: () => stalledResponse.json(signal) })),
    );
    const { request, REQUEST_TIMEOUT_MS } = await loadClient("http://api.test/api");

    const pending = request("POST", "/bookings", { body: {} });
    const assertion = expect(pending).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/too long/i) });
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 10);
    await assertion;
  });
});

describe("ensureList (response validation)", () => {
  it("passes a valid list response through and rejects a malformed one", async () => {
    const { ensureList } = await loadClient("");
    const ok = { items: [], total: 0 };
    expect(ensureList(ok)).toBe(ok);
    expect(() => ensureList({ nope: true })).toThrow(/unexpected response/i);
    expect(() => ensureList(null)).toThrow();
  });
});
