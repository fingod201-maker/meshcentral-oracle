// functions/api/links.js
// Mint a short delivery record in KV. The sender console holds SENDER_TOKEN.
export async function onRequestPost({ env, request }) {
  if (request.headers.get("x-token") !== env.SENDER_TOKEN)
    return new Response("unauthorized", { status: 401 });

  const b = await request.json();
  for (const k of ["slug", "stem", "mesh", "host"]) {
    if (!b[k]) return new Response(`missing ${k}`, { status: 400 });
  }
  b.slug = b.slug.toLowerCase().replace(/[^a-z0-9-]/g, "");

  await env.LINKS.put(b.slug, JSON.stringify(b));
  const origin = new URL(request.url).origin;
  return Response.json({
    url: `${origin}/d/${b.slug}`,
    runUrl: `${origin}/d/${b.slug}?run=1`,
  });
}
