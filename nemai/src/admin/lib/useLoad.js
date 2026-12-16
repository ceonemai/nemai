import { useCallback, useEffect, useState } from "react";

// Loads data with an abortable fetcher; reload() refetches. Keeps the last data while reloading.
export function useLoad(fetcher, deps = []) {
  const [state, setState] = useState({ status: "loading", data: null, error: null });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    fetcher(controller.signal)
      .then((data) => active && setState({ status: "ready", data, error: null }))
      .catch((error) => {
        if (!active || error?.name === "AbortError") return;
        setState((previous) => ({ status: "error", data: previous.data, error }));
      });
    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  return { ...state, reload, setData: (data) => setState((s) => ({ ...s, data })) };
}

// Warns before leaving the tab with unsaved changes.
export function useUnsavedWarning(dirty) {
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
}
