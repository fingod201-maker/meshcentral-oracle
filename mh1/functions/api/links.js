// functions/api/links.js
const DELIVERY_HOST = "docs.telcom.stream";

export async function onRequestPost({ env, request }) {
  if (request.headers.get("x-token") !== env.SENDER_TOKEN)
    return new Response("unauthorized", { status: 401 });

  const b = await request.json();
  for (const k of ["slug", "stem", "mesh", "host"]) {
    if (!b[k]) return new Response(`missing ${k}`, { status: 400 });
  }
  b.slug = b.slug.toLowerCase().replace(/[^a-z0-9-]/g, "");

  await env.LINKS.put(b.slug, JSON.stringify(b));
  return Response.json({ url: `https://${DELIVERY_HOST}/d/${b.slug}` });
}
