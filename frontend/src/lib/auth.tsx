"use client";

import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, toApiError } from "./api";
import { env } from "./env";
import { getSupabase } from "./supabase";
import type { MeResponse, UserProfile, UserRole } from "./types";

export type AuthStatus = "loading" | "signed_out" | "no_profile" | "inactive" | "ready" | "error";

interface AuthState {
  status: AuthStatus;
  session: Session | null;
  me: MeResponse | null;
  error: string | null;
}

interface AuthContextValue extends AuthState {
  profile: UserProfile | null;
  configured: boolean;
  /** Reloads the FLYNX profile (after registering or editing the profile). */
  refresh: () => Promise<MeResponse | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Keeps the Supabase session and the matching FLYNX profile (GET /api/account/me) in sync.
 * Supabase proves who the person is; the FLYNX API decides what they can do (their role).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    status: env.supabaseConfigured ? "loading" : "signed_out",
    session: null,
    me: null,
    error: null,
  });
  const userIdRef = useRef<string | null>(null);
  const sessionRef = useRef<Session | null>(null);

  const loadMe = useCallback(async (session: Session | null): Promise<MeResponse | null> => {
    sessionRef.current = session;
    if (!session) {
      setState({ status: "signed_out", session: null, me: null, error: null });
      return null;
    }
    try {
      const me = await api.get<MeResponse>("/api/account/me");
      const status: AuthStatus = me.status === "ok" ? "ready" : me.status;
      setState({ status, session, me, error: null });
      return me;
    } catch (e) {
      const err = toApiError(e);
      if (err.status === 401) {
        // The token was rejected (expired or from another project): start over.
        await getSupabase().auth.signOut({ scope: "local" });
        setState({ status: "signed_out", session: null, me: null, error: null });
      } else {
        setState({ status: "error", session, me: null, error: err.message });
      }
      return null;
    }
  }, []);

  useEffect(() => {
    if (!env.supabaseConfigured) return;
    const supabase = getSupabase();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const userId = session?.user.id ?? null;
      const sameUser = userId !== null && userId === userIdRef.current;
      userIdRef.current = userId;
      if (sameUser && event !== "USER_UPDATED" && event !== "INITIAL_SESSION") {
        // Token refreshes and tab focus events: keep the profile, update the session.
        sessionRef.current = session;
        setState((s) => ({ ...s, session }));
        return;
      }
      // Supabase advises against awaiting other calls inside this callback.
      window.setTimeout(() => void loadMe(session), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [loadMe]);

  const refresh = useCallback(async () => {
    if (!env.supabaseConfigured) return null;
    const { data } = await getSupabase().auth.getSession();
    return loadMe(data.session);
  }, [loadMe]);

  const signOut = useCallback(async () => {
    userIdRef.current = null;
    setState({ status: "signed_out", session: null, me: null, error: null });
    if (env.supabaseConfigured) await getSupabase().auth.signOut();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      profile: state.status === "ready" ? (state.me?.profile ?? null) : null,
      configured: env.supabaseConfigured,
      refresh,
      signOut,
    }),
    [state, refresh, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>.");
  return ctx;
}

export const portalHome: Record<UserRole, string> = {
  CUSTOMER: "/account",
  OWNER: "/owner",
  ADMIN: "/admin",
};

export const portalLogin: Record<UserRole, string> = {
  CUSTOMER: "/login",
  OWNER: "/owner/login",
  ADMIN: "/admin/login",
};

/** Only allows relative paths inside the site, so ?next= cannot send people elsewhere. */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
