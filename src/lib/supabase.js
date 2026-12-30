const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabaseReady = Boolean(supabaseUrl && supabaseKey);

export async function supabaseRequest(path, options = {}) {
  if (!supabaseReady) throw new Error("Supabase is not configured. Set the project URL and publishable key in .env.");
  const authorization = supabaseKey.startsWith("sb_publishable_")
    ? {}
    : { authorization: `Bearer ${supabaseKey}` };
  const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: supabaseKey, ...authorization, "content-type": "application/json", ...options.headers },
  });
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.message || body?.error || "Supabase request failed.");
  return body;
}
