import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function getSupabaseConfig(): {
  url: string;
  secretKey: string;
} {
  const url =
    process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey =
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secretKey) {
    throw new Error(
      "Chưa cấu hình SUPABASE_URL và SUPABASE_SECRET_KEY trong Backend.",
    );
  }
  return { url, secretKey };
}

export function getSupabase(): SupabaseClient {
  if (!client) {
    const { url, secretKey } = getSupabaseConfig();
    client = createClient(url, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return client;
}
