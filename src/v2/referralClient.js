import { createClient } from "@supabase/supabase-js";

let supabaseClient;

export function getReferralSupabase() {
  if (supabaseClient) return supabaseClient;
  const url = import.meta.env.VITE_SUPABASE_URL;
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) return null;
  supabaseClient = createClient(url, publishableKey, {
    auth: { persistSession: true, detectSessionInUrl: true, flowType: "pkce" },
  });
  return supabaseClient;
}

export async function referralApi(action, { method = "GET", token = "", body } = {}) {
  const response = await fetch(`/api/referrals?action=${encodeURIComponent(action)}`, {
    method,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "The referral service could not complete this request.");
  return result;
}
