"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, buildUrl, requestUrl, toApiError, type Query } from "./api";

interface ApiState<T> {
  key: string | null;
  data?: T;
  error?: ApiError;
  /** True once a response arrived (a 204 has no data but is still loaded). */
  loaded?: boolean;
}

/**
 * Loads JSON from the FLYNX API and reloads it when the path or query changes.
 * Pass `null` as the path to wait (for example until a required value is known).
 * `refreshMs` polls in the background, used for live flight tracking.
 */
export function useApi<T>(path: string | null, query?: Query, options?: { auth?: boolean; refreshMs?: number }) {
  const key = path ? buildUrl(path, query) : null;
  const auth = options?.auth ?? true;
  const refreshMs = options?.refreshMs;
  const [state, setState] = useState<ApiState<T>>({ key: null });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const load = () =>
      requestUrl<T>("GET", key, { auth, signal: controller.signal }).then(
        (data) => setState({ key, data, loaded: true }),
        (error: unknown) => {
          if (controller.signal.aborted) return;
          setState((prev) => ({ key, data: prev.key === key ? prev.data : undefined, error: toApiError(error), loaded: true }));
        },
      );
    void load();
    const timer = refreshMs ? window.setInterval(() => void load(), refreshMs) : undefined;
    return () => {
      controller.abort();
      if (timer) window.clearInterval(timer);
    };
  }, [key, auth, refreshMs, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const matches = state.key === key;
  const data = matches ? state.data : undefined;
  const error = matches ? state.error : undefined;

  return {
    data,
    /** The last data loaded for any key, to keep tables steady while the next page loads. */
    previous: state.data,
    error,
    loading: key !== null && !(matches && state.loaded),
    reload,
    setData: (next: T) => setState({ key, data: next, loaded: true }),
  };
}

export type FieldErrors = Record<string, string>;

/**
 * Small form helper: keeps values, maps API validation errors onto fields,
 * and shows the API's message when a request fails for another reason.
 */
export function useForm<T extends object>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = useCallback(<K extends keyof T>(name: K, value: T[K]) => {
    const key = String(name);
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => {
      if (!(key in e)) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  }, []);

  const submit = useCallback(async (action: () => Promise<void>) => {
    setSubmitting(true);
    setErrors({});
    setFormError(null);
    try {
      await action();
    } catch (e) {
      const err = toApiError(e);
      setErrors(err.fieldErrors);
      if (err.hasFieldErrors) setFormError(err.fieldErrors._ ?? "Please correct the highlighted fields.");
      else setFormError(err.fieldErrors._ ?? err.message);
    } finally {
      setSubmitting(false);
    }
  }, []);

  return { values, setValues, set, errors, setErrors, formError, setFormError, submitting, submit };
}

/** The value, updated only after it has stopped changing for `ms` milliseconds (for search boxes). */
export function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/** Re-renders every `ms` milliseconds; used for countdowns. Returns the current time. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(timer);
  }, [ms]);
  return now;
}

/** True when the visitor asked the OS to reduce motion. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    const raf = window.requestAnimationFrame(update);
    return () => {
      query.removeEventListener("change", update);
      window.cancelAnimationFrame(raf);
    };
  }, []);
  return reduced;
}
