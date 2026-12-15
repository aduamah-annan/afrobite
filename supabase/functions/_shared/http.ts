// ==================================================================
// http.ts – CORS and JSON replies (shared by both functions)
// ------------------------------------------------------------------
// Optional secret ALLOWED_ORIGINS = "https://your-site.com,https://www.your-site.com"
// (comma separated). Not set = any website may call (fine while developing).
//   npx supabase@latest secrets set ALLOWED_ORIGINS=https://your-site.com
// ==================================================================

const allowedOrigins = ((globalThis as any).Deno?.env.get("ALLOWED_ORIGINS") ?? "")
  .split(",").map((s: string) => s.trim()).filter(Boolean);

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allow = allowedOrigins.length === 0 ? "*" : (allowedOrigins.includes(origin) ? origin : allowedOrigins[0]);
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

export function reply(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8" },
  });
}

/** Reads a JSON body of at most maxBytes. Returns a Response to send back on failure. */
export async function readJson(req: Request, maxBytes: number): Promise<{ body: unknown } | { error: Response }> {
  if (req.method === "OPTIONS") return { error: new Response("ok", { headers: corsHeaders(req) }) };
  if (req.method !== "POST") return { error: reply(req, 405, { error: "method", message: "Use POST." }) };
  try {
    const text = await req.text();
    if (new TextEncoder().encode(text).length > maxBytes) {
      return { error: reply(req, 413, { error: "too_large", message: "This request is too large." }) };
    }
    return { body: JSON.parse(text) };
  } catch {
    return { error: reply(req, 400, { error: "invalid", message: "The request could not be read. Please try again.", fields: {} }) };
  }
}
