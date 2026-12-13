import { useCallback, useEffect, useRef, useState } from "react";

// Runs an async function and exposes { data, loading, error, reload }.
// Ignores out-of-date responses (race-safe) and supports retry via reload().
//   const { data, loading, error, reload } = useAsync(() => providerService.list(params), [params.q]);
//
// `deps` is supplied by the caller (like the array you pass to useEffect), so ESLint cannot check
// it for us — that is the one reason for the exhaustive-deps comment below.
export function useAsync(asyncFn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [tick, setTick] = useState(0);

  // useRef keeps the LATEST asyncFn without making the fetch effect re-run on every render.
  // This effect is declared first, so it always runs before the fetching effect below.
  const fnRef = useRef(asyncFn);
  useEffect(() => {
    fnRef.current = asyncFn;
  });

  useEffect(() => {
    let cancelled = false; // set to true on cleanup → an old, slower response can't overwrite a newer one
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((s) => ({ ...s, loading: true, error: null }));
    fnRef
      .current()
      .then((data) => !cancelled && setState({ data, loading: false, error: null }))
      .catch((error) => !cancelled && setState((s) => ({ ...s, loading: false, error })));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
