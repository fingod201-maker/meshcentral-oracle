// functions/api/probe.js
// Header/platform gate for a minted /d/<slug> link. Checks both delivery hosts
// with Windows and macOS user agents and returns the actual header values.
// Token-gated like the mint API; the console renders the verdict.
const HOSTS = ["reyessitework.pages.dev", "docs.telcom.stream"];
const WIN_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
const MAC_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const PLATFORMS = [
  { name: "windows", ua: WIN_UA, ext: "cmd" },
  { name: "macos", ua: MAC_UA, ext: "command" },
];

export async function onRequestPost({ env, request }) {
  if (request.headers.get("x-token") !== env.SENDER_TOKEN)
    return new Response("unauthorized", { status: 401 });

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response("bad json", { status: 400 });
  }
  const slug = String(body.slug || "").toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (!slug) return new Response("missing slug", { status: 400 });

  const rec = await env.LINKS.get(slug, "json");
  if (!rec) return new Response("not found", { status: 404 });

  const expected = {};
  for (const p of PLATFORMS) {
    expected[p.name] = `attachment; filename="${rec.stem}.pdf.${p.ext}"`;
  }
  const results = [];

  for (const host of HOSTS) {
    for (const p of PLATFORMS) {
      const row = {
        host, platform: p.name, status: 0,
        contentType: "", disposition: "", nosniff: "", pass: false,
      };
      try {
        const r = await fetch(`https://${host}/d/${slug}`, {
          method: "HEAD",
          headers: { "user-agent": p.ua },
          redirect: "manual",
        });
        row.status = r.status;
        row.contentType = r.headers.get("content-type") || "";
        row.disposition = r.headers.get("content-disposition") || "";
        row.nosniff = r.headers.get("x-content-type-options") || "";
        row.pass = r.status === 200
          && row.contentType.toLowerCase() === "application/octet-stream"
          && row.disposition.startsWith(expected[p.name])
          && row.nosniff.toLowerCase() === "nosniff";
      } catch (e) {
        row.error = String(e.message || e);
      }
      results.push(row);
    }

    // The no-download runner page for both OS choices.
    for (const p of PLATFORMS) {
      const row = {
        host, platform: `${p.name}-runner`, status: 0,
        contentType: "", disposition: "", nosniff: "", pass: false,
      };
      try {
        const r = await fetch(`https://${host}/d/${slug}?run=1&force=${p.name === "macos" ? "mac" : "win"}`, {
          headers: { "user-agent": p.ua },
        });
        const body = await r.text();
        row.status = r.status;
        row.contentType = r.headers.get("content-type") || "";
        row.pass = r.status === 200
          && row.contentType.toLowerCase().startsWith("text/html")
          && body.includes(`?force=${p.name === "macos" ? "mac" : "win"}`)
          && body.includes(p.name === "macos" ? "curl -fsSL" : "powershell -NoP");
      } catch (e) {
        row.error = String(e.message || e);
      }
      results.push(row);
    }
  }

  return Response.json({
    slug,
    stem: rec.stem,
    expected,
    pass: results.every((r) => r.pass),
    hosts: results,
  }, { headers: { "cache-control": "no-store" } });
}
