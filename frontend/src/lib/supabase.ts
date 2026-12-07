"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

let client: SupabaseClient | null = null;

/**
 * Browser Supabase client, used only for sign-in (Google or email) and for the access token.
 * FLYNX data never goes through Supabase's Data API: every read and write is a call to the
 * ASP.NET Core API, which checks the token and talks to Postgres through Entity Framework Core.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client;
  client = createClient(
    env.supabaseConfigured ? env.supabaseUrl : "http://localhost:54321",
    env.supabaseConfigured ? env.supabaseKey : "not-configured",
    {
      auth: {
        flowType: "pkce",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "flynx-auth",
      },
    },
  );
  return client;
}

/** The signed-in user's access token, or null when signed out. */
export async function getAccessToken(): Promise<string | null> {
  if (!env.supabaseConfigured) return null;
  const { data } = await getSupabase().auth.getSession();
  return data.session?.access_token ?? null;
}

/** Turns Supabase Auth error messages into plain instructions. */
export function authErrorMessage(message: string | undefined | null): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match. Check them and try again.";
  if (m.includes("email not confirmed")) return "Confirm your email first. Open the link we sent to your inbox, then sign in.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "An account with this email already exists. Sign in instead.";
  if (m.includes("password should be") || m.includes("weak password"))
    return "Use a stronger password: at least 8 characters with letters and numbers.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Wait a minute, then try again.";
  if (m.includes("failed to fetch") || m.includes("network"))
    return "Can't reach the sign-in service. Check your connection and the Supabase URL in .env.local.";
  return message || "Sign-in failed. Try again.";
}
