// useAsync powers every "loading → success / error" screen in the app.
import { describe, expect, it } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useAsync } from "./useAsync.js";

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
};

describe("useAsync", () => {
  it("starts in the loading state, then exposes the data", async () => {
    const { result } = renderHook(() => useAsync(() => Promise.resolve({ items: [1, 2] }), []));
    expect(result.current).toMatchObject({ loading: true, data: null, error: null });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current).toMatchObject({ data: { items: [1, 2] }, error: null });
  });

  it("exposes the error when the promise rejects", async () => {
    const failure = new Error("Server down");
    const { result } = renderHook(() => useAsync(() => Promise.reject(failure), []));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe(failure);
    expect(result.current.data).toBeNull();
  });

  it("reload() runs the function again (the 'Try again' button)", async () => {
    let calls = 0;
    const { result } = renderHook(() => useAsync(() => Promise.resolve(++calls), []));
    await waitFor(() => expect(result.current.data).toBe(1));

    act(() => result.current.reload());
    await waitFor(() => expect(result.current.data).toBe(2));
  });

  it("recovers after an error when reload() succeeds", async () => {
    let calls = 0;
    const { result } = renderHook(() => useAsync(() => (++calls === 1 ? Promise.reject(new Error("first fails")) : Promise.resolve("ok")), []));
    await waitFor(() => expect(result.current.error).not.toBeNull());

    act(() => result.current.reload());
    await waitFor(() => expect(result.current.data).toBe("ok"));
    expect(result.current.error).toBeNull();
  });

  it("ignores a slow, out-of-date response when the inputs changed (race safety)", async () => {
    const slow = deferred();
    const fast = deferred();
    const { result, rerender } = renderHook(({ q }) => useAsync(() => (q === "a" ? slow.promise : fast.promise), [q]), { initialProps: { q: "a" } });

    rerender({ q: "b" });
    await act(async () => fast.resolve("result for b"));
    await waitFor(() => expect(result.current.data).toBe("result for b"));

    await act(async () => slow.resolve("late result for a")); // arrives last, must be ignored
    expect(result.current.data).toBe("result for b");
  });
});
