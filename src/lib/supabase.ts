import { createClient, SupabaseClient } from "@supabase/supabase-js";

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  return { url, key };
}

function isValidConfig(url: string, key: string) {
  return (
    url.startsWith("http") &&
    key.length > 0 &&
    !url.includes("your_supabase")
  );
}

let browserClient: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  const { url, key } = getSupabaseConfig();
  if (!isValidConfig(url, key)) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local"
    );
  }
  if (!browserClient) {
    browserClient = createClient(url, key);
  }
  return browserClient;
}

/** @deprecated Use getSupabase() — kept for convenience in client components */
export const supabase = {
  from: (...args: Parameters<SupabaseClient["from"]>) =>
    getSupabase().from(...args),
  channel: (...args: Parameters<SupabaseClient["channel"]>) =>
    getSupabase().channel(...args),
  removeChannel: (...args: Parameters<SupabaseClient["removeChannel"]>) =>
    getSupabase().removeChannel(...args),
};

export function createServerSupabase(): SupabaseClient {
  const { url, key } = getSupabaseConfig();
  if (!isValidConfig(url, key)) {
    throw new Error("Supabase is not configured");
  }
  return createClient(url, key);
}
