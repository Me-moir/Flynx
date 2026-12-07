// Public configuration. Next.js inlines NEXT_PUBLIC_* values at build time,
// so these must be read with their full literal names.
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5080";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const env = {
  apiUrl: apiUrl.replace(/\/+$/, ""),
  supabaseUrl,
  supabaseKey,
  /** False until real Supabase values are pasted into .env.local. */
  supabaseConfigured:
    /^https?:\/\//.test(supabaseUrl) && supabaseKey.length > 10 && !supabaseUrl.includes("YOUR-") && !supabaseKey.includes("YOUR-"),
};
