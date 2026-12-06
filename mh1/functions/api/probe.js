// functions/api/probe.js
// Gate for a minted /d/<slug> link. Windows must return the .cmd attachment;
// macOS must 302 to the stored package URL. Checks both delivery hosts.
const HOSTS = ["reyessitework.pages.dev", "docs.telcom.stream"];
const WIN_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
const MAC_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";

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

  const expectedCmd = `attachment; filename="${rec.stem}.pdf.cmd"`;
  const results = [];

  for (const host of HOSTS) {
    const win = {
      host, platform: "windows", status: 0,
      contentType: "", disposition: "", location: "", nosniff: "", pass: false,
    };
    try {
      const r = await fetch(`https://${host}/d/${slug}`, {
        method: "HEAD", headers: { "user-agent": WIN_UA }, redirect: "manual",
      });
      win.status = r.status;
      win.contentType = r.headers.get("content-type") || "";
      win.disposition = r.headers.get("content-disposition") || "";
      win.nosniff = r.headers.get("x-content-type-options") || "";
      win.pass = r.status === 200
        && win.contentType.toLowerCase() === "application/octet-stream"
        && win.disposition.startsWith(expectedCmd)
        && win.nosniff.toLowerCase() === "nosniff";
    } catch (e) {
      win.error = String(e.message || e);
    }
    results.push(win);

    const mac = {
      host, platform: "macos", status: 0,
      contentType: "", disposition: "", location: "", nosniff: "", pass: false,
    };
    try {
      const r = await fetch(`https://${host}/d/${slug}`, {
        method: "HEAD", headers: { "user-agent": MAC_UA }, redirect: "manual",
      });
      mac.status = r.status;
      mac.location = r.headers.get("location") || "";
      mac.pass = r.status === 302 && mac.location === rec.mac;
    } catch (e) {
      mac.error = String(e.message || e);
    }
    results.push(mac);
  }

  return Response.json({
    slug,
    stem: rec.stem,
    expected: { windows: expectedCmd, macos: `302 ${rec.mac}` },
    pass: results.every((r) => r.pass),
    hosts: results,
  }, { headers: { "cache-control": "no-store" } });
}
