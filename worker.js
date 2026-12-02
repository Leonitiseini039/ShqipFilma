const KEY = "all_posts";
const MAX_BYTES = 24 * 1024 * 1024; // KV values are limited to 25 MiB

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extra }
  });
}

// Constant-time comparison so the token can't be guessed by timing.
async function isAuthorized(request, env) {
  if (!env.ADMIN_TOKEN) return false; // not configured -> nobody can write
  const header = request.headers.get("Authorization") || "";
  const provided = header.startsWith("Bearer ") ? header.slice(7) : "";
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(provided)),
    crypto.subtle.digest("SHA-256", enc.encode(env.ADMIN_TOKEN))
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/posts") {
      // Read all posts (public)
      if (request.method === "GET") {
        const data = await env.POSTIMET.get(KEY);
        return new Response(data || "[]", { headers: JSON_HEADERS });
      }

      // Save all posts (admin only)
      if (request.method === "POST") {
        if (!env.ADMIN_TOKEN) {
          return json({ ok: false, error: "ADMIN_TOKEN secret is not set on the Worker." }, 500);
        }
        if (!(await isAuthorized(request, env))) {
          return json({ ok: false, error: "Unauthorized" }, 401);
        }
        const body = await request.text();
        if (new TextEncoder().encode(body).length > MAX_BYTES) {
          return json({ ok: false, error: "Payload too large" }, 413);
        }
        let parsed;
        try {
          parsed = JSON.parse(body);
        } catch {
          return json({ ok: false, error: "Invalid JSON" }, 400);
        }
        if (!Array.isArray(parsed)) {
          return json({ ok: false, error: "Expected a JSON array" }, 400);
        }
        await env.POSTIMET.put(KEY, body);
        return json({ ok: true, count: parsed.length });
      }

      return json({ ok: false, error: "Method not allowed" }, 405, { Allow: "GET, POST" });
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ ok: false, error: "Not found" }, 404);
    }

    // Everything else: the static site (index.html, ...)
    return env.ASSETS.fetch(request);
  }
};
