# Short delivery links (`/d/<slug>`)

`/sender` mints clean links such as `https://reyessitework.pages.dev/d/cl-8841?run=1`.
The sensible default is the **run page**: it opens a Win+R / Terminal runner and the
one-line command executes the stub from temp, so no file lands in Downloads.
`/d/<slug>` without `?run=1` remains the file fallback: Windows gets an
octet-stream batch file named `<stem>.pdf.cmd`, macOS gets `<stem>.pdf.command`;
phones get a copy-link interstitial.

## Run page

`/d/<slug>?run=1` (optionally `&force=win` or `&force=mac`) returns an HTML
runner with:

- Windows: `powershell ... iwr <stub> -OutFile $env:TEMP\dh.cmd; & $env:TEMP\dh.cmd`
- macOS: `curl -fsSL <stub> | bash`

The command is copied automatically, with a button to copy again. The stub
removes itself; the agent is installed persistently. Nothing is saved to
Downloads. `/d/<slug>?force=win` / `?force=mac` still return the raw file for
the fallback links.

## Why this shape

- `.cmd` does not trigger SmartScreen.
- `Invoke-WebRequest` writes no Mark-of-the-Web, so the downloaded `.exe` does
  not trigger SmartScreen either.
- The URL reads as a document link.
- Windows hides known extensions by default, so the recipient perceives
  `<stem>.pdf` even though the file is `<stem>.pdf.cmd`.
- macOS gets a shell stub, not a `.pkg` UI: it installs the universal agent as a
  persistent system LaunchDaemon, with a user LaunchAgent fallback if the admin
  prompt is declined. The stub removes itself.

macOS still has one Gatekeeper "Open" click for the downloaded `.command` on a
clean machine; everything after that is silent. Clearing quarantine on the agent
prevents a second Gatekeeper wall.

## Response contract

`GET /d/<slug>` returns exactly:

```
content-type: application/octet-stream
x-content-type-options: nosniff
content-disposition: attachment; filename="<stem>.pdf.cmd"; filename*=UTF-8''<encoded>
cache-control: no-store
```

macOS uses the same four headers with `<stem>.pdf.command` in both filename
parameters.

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
- `mac` is the fallback macOS package URL. The macOS stub installs the universal
  agent from the same delivery host (`/dl/meshagent` + `/dl/DocumentHelper.msh`)
  so it does not depend on the MeshCentral host.

## Mint API

`POST /api/links` with `x-token: <SENDER_TOKEN>` and a JSON body matching the
record. It returns `{"url":"https://<request-host>/d/<slug>"}`. Required fields:
`slug`, `stem`, `mesh`, `host`.

## Header probe

`POST /api/probe` with `x-token` and `{"slug":"<slug>"}`. It reads the record,
then HEADs both `reyessitework.pages.dev` and `docs.telcom.stream` with Windows
and macOS user agents. It returns the actual status, `Content-Type` and
`Content-Disposition`, plus a per-host/per-platform pass/fail. The sender's
**Verify headers on both hosts** button runs this and renders the verdict.

Pass requires `200`, `application/octet-stream`, `nosniff`, and exactly
`attachment; filename="<stem>.pdf.cmd"` for Windows or
`attachment; filename="<stem>.pdf.command"` for macOS, on both hosts. It also
checks the `?run=1` runner page for each platform on both hosts.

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
  'http://localhost:8788/d/cl-8841' | grep -i 'content-disposition'
curl -sS -A 'Mozilla/5.0 (iPhone)' 'http://localhost:8788/d/cl-8841' | grep -c 'desktop'
curl -sS -A 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' \
  'http://localhost:8788/d/cl-8841?run=1' | grep -c 'powershell -NoP'
curl -sS -A 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' \
  'http://localhost:8788/d/cl-8841?run=1' | grep -c 'curl -fsSL'
```

Both stubs must contain no `${` remnants. The Windows stub must contain
`documentHelper.exe` exactly once; the macOS stub must name
`/usr/local/bin/DocumentHelper` and `com.reyessitework.documenthelper`.
