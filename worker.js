export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Lexo të gjitha postimet globalisht
    if (url.pathname === "/api/posts" && request.method === "GET") {
      const data = await env.POSTIMET.get("all_posts");
      return new Response(data || "[]", {
        headers: { "Content-Type": "application/json" }
      });
    }

    // 2. Ruaj postimet e reja nga Admin Paneli
    if (url.pathname === "/api/posts" && request.method === "POST") {
      const body = await request.text();
      await env.POSTIMET.put("all_posts", body);
      return new Response(JSON.stringify({ ok: true }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    // 3. Shfaq faqen normale (index.html)
    return env.ASSETS.fetch(request);
  }
};
