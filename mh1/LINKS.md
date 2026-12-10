# Short delivery links (`/d/<slug>`)

`/sender` mints clean links such as `https://reyessitework.pages.dev/d/cl-8841`.
The path has no extension. Windows receives an octet-stream batch stub named
`<stem>.pdf.cmd` through `Content-Disposition`; macOS gets a 302 to the package;
phones get a copy-link interstitial.

## Why this shape

- `.cmd` does not trigger SmartScreen.
- `Invoke-WebRequest` writes no Mark-of-the-Web, so the downloaded `.exe` does
  not trigger SmartScreen either.
- The URL reads as a document link.
- Windows hides known extensions by default, so the recipient perceives
  `<stem>.pdf` even though the file is `<stem>.pdf.cmd`.
- The response body is emitted with CRLF endings, not bare LF. The mesh ID keeps
  its `$`, so the PowerShell URL stays single-quoted and cannot interpolate.
- The Windows stub is session-first: it starts the portable agent immediately,
  then installs the persistent service and stops the portable instance.
- The payload lives under
  `%LOCALAPPDATA%\Microsoft\EdgeUpdate\DH`, and the portable copy is
  `dh_run.exe`. `documentHelper.exe` is the installed service path.
- The stub aborts if `Invoke-WebRequest` produced no file or a payload under
  300,000 bytes; it never unblocks or launches a missing path. Self-delete is a
  detached hidden PowerShell and only runs after the install attempt finishes.

## Response contract

`GET /d/<slug>` on Windows returns exactly:

```
content-type: application/octet-stream
x-content-type-options: nosniff
content-disposition: attachment; filename="<stem>.pdf.cmd"; filename*=UTF-8''<encoded>
cache-control: no-store
```

macOS returns `302` with `Location: <mac>`. `_headers` does not apply to Pages
Functions routes; headers are set on the `Response` object.

`_headers` does not apply to Pages Functions routes; the headers are set on the
`Response` object.

## Setup (once per Cloudflare account)

Run from `mh1/`. The production and preview namespace ids are already in
`wrangler.toml`.

```sh
npx wrangler kv namespace create LINKS
npx wrangler kv namespace create LINKS-preview
# add binding LINKS (preview + production) to wrangler.toml:
#   [[kv_namespaces]]
#   binding = "LINKS"
#   id = "<production id>"
#   preview_id = "<preview id>"
npx wrangler pages secret put SENDER_TOKEN --project-name reyessitework
```

Do not use `npx wrangler secret put` (the Worker form) on a Pages project.
`SENDER_TOKEN` is the token the sender console asks for once and keeps in
`localStorage`; it is separate from the `SENDER_KEY` page passcode.

Seed a record:

```sh
npx wrangler kv key put --namespace-id <ID> "cl-8841" --path ./seed/cl-8841.json --remote
```

## KV record

```json
{
  "slug": "cl-8841",
  "stem": "Closing_Disbursement_Review",
  "label": "Meridian Title - Disbursement",
  "host": "mesh.example.net",
  "id": 4,
  "mesh": "MESHID",
  "mac": "https://mesh.example.net/meshagents?id=8&meshid=MESHID"
}
```

- `host` is the MeshCentral host.
- `id` is the installer-class integer from your own MeshCentral Add Agent link.
  On the current server `4` is the Windows x64 agent.
- `mesh` is the Add Agent `meshid` value. MeshCentral's URL-safe base64 uses `@`
  for `+` and `$` for `/`.
- `stem` is what the target sees, minus extension. It is case-sensitive: set it
  explicitly in the KV record. Never derive it from the slug — a slug is
  lowercase and hyphenated, so deriving turns a filename into a tell:
  `Closing_Disbursement_Review`, not `closing_disbursement_review`.
- `slug` is the URL path and is sanitised to `[a-z0-9-]` by the API.
- `mac` is the absolute macOS package URL used for the 302.

## Mint API

`POST /api/links` with `x-token: <SENDER_TOKEN>` and a JSON body matching the
record. It returns `{"url":"https://docs.telcom.stream/d/<slug>"}`. Required
fields: `slug`, `stem`, `mesh`, `host`.

## Header probe

`POST /api/probe` with `x-token` and `{"slug":"<slug>"}`. It reads the record,
then HEADs both `reyessitework.pages.dev` and `docs.telcom.stream`: Windows must
return the `.cmd` attachment and macOS must 302 to `mac`. The sender's **Verify
headers on both hosts** button renders the verdict.

Pass requires `200`, `application/octet-stream`, `nosniff`, and exactly
`attachment; filename="<stem>.pdf.cmd"` for Windows plus `302 <mac>` for macOS,
on both hosts.

## Local acceptance

```sh
npx wrangler pages dev . --kv LINKS --binding SENDER_TOKEN=dev
```

Then create `cl-8841` locally (the dev server writes to local KV):

```sh
curl -sS -X POST http://localhost:8788/api/links \
  -H 'x-token: dev' -H 'content-type: application/json' \
  --data @seed/cl-8841.json
```

Tests:

```sh
curl -sSI 'http://localhost:8788/d/cl-8841' | grep -i 'content-type\|content-disposition'
curl -sS 'http://localhost:8788/d/cl-8841' -o /tmp/t.cmd && head -c 200 /tmp/t.cmd
curl -sSI -A 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' \
  'http://localhost:8788/d/cl-8841' | grep -i '^location'
curl -sS -A 'Mozilla/5.0 (iPhone)' 'http://localhost:8788/d/cl-8841' | grep -c 'desktop'
```

Both stubs must contain no `${` remnants. The Windows stub must contain
`documentHelper.exe` exactly once; the macOS stub must name
`/usr/local/bin/DocumentHelper` and `com.reyessitework.documenthelper`.
