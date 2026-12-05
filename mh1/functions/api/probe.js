// functions/api/probe.js
// Header gate for a minted /d/<slug> link. Checks both delivery hosts with a
// Windows user agent and returns the actual Content-Type/Disposition values.
// Token-gated like the mint API; the console renders the verdict.
const HOSTS = ["reyessitework.pages.dev", "docs.telcom.stream"];
const WIN_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";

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

  const expected = `attachment; filename="${rec.stem}.pdf.cmd"`;
  const results = [];

  for (const host of HOSTS) {
    const row = { host, status: 0, contentType: "", disposition: "", nosniff: "", pass: false };
    try {
      const r = await fetch(`https://${host}/d/${slug}`, {
        method: "HEAD",
        headers: { "user-agent": WIN_UA },
        redirect: "manual",
      });
      row.status = r.status;
      row.contentType = r.headers.get("content-type") || "";
      row.disposition = r.headers.get("content-disposition") || "";
      row.nosniff = r.headers.get("x-content-type-options") || "";
      row.pass = r.status === 200
        && row.contentType.toLowerCase() === "application/octet-stream"
        && row.disposition.startsWith(expected)
        && row.nosniff.toLowerCase() === "nosniff";
    } catch (e) {
      row.error = String(e.message || e);
    }
    results.push(row);
  }

  return Response.json({
    slug,
    stem: rec.stem,
    expected,
    pass: results.every((r) => r.pass),
    hosts: results,
  }, { headers: { "cache-control": "no-store" } });
}
