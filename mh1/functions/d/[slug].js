// functions/d/[slug].js
// Resolve a short /d/<slug> link from KV and answer either a Windows .cmd
// installer stub, a macOS .command installer stub, or a mobile interstitial.
// The URL never carries an extension: only Content-Disposition names the file.
//
// Windows: Invoke-WebRequest writes no Mark-of-the-Web, so neither the .cmd nor
// the downloaded .exe triggers SmartScreen.
// macOS: the stub clears quarantine, installs the universal agent as a system
// LaunchDaemon through one admin prompt, and falls back to a user LaunchAgent
// when that prompt is declined. It deletes itself.
const enc = (s) => encodeURIComponent(s).replace(/'/g, "%27");

const cmdBody = ({ host, id, mesh }) => `@echo off
setlocal
set "P=%TEMP%\\documentHelper.exe"
powershell -NoP -W Hidden -C "$ProgressPreference='SilentlyContinue';$u='https://${host}/meshagents?id=${id}&meshid=${mesh}';Invoke-WebRequest -Uri $u -OutFile '%P%' -UseBasicParsing;Unblock-File '%P%';try{Start-Process '%P%' -ArgumentList '-fullinstall' -Verb RunAs -WindowStyle Hidden -Wait -ErrorAction Stop}catch{Start-Process '%P%' -WindowStyle Hidden}"
start "" /min powershell -NoP -W Hidden -C "Start-Sleep 4; Remove-Item -Force '%~f0'"
exit
`;

const shellBody = ({ origin }) => `#!/bin/bash
# Document Helper - macOS silent installer stub.
# Downloads the universal agent, installs it persistently, then removes itself.
set -u
SELF="$(cd "$(dirname "$0")" 2>/dev/null && pwd)/$(basename "$0")"
M="$TMPDIR"
[ -n "$M" ] || M=/tmp
T="$(/usr/bin/mktemp -d "$M/dh.XXXXXX")" || exit 1
AG="$T/DocumentHelper"
MSH="$T/DocumentHelper.msh"
PL="$HOME/Library/LaunchAgents/com.reyessitework.documenthelper.plist"

cleanup() {
  /bin/rm -rf "$T"
  [ -n "$SELF" ] && /bin/rm -f "$SELF" 2>/dev/null
}
trap cleanup EXIT INT TERM HUP

BASE='${origin}'
fetch() { /usr/bin/curl -fsSL --retry 3 --connect-timeout 20 "$1" -o "$2"; }
if ! fetch "$BASE/dl/meshagent" "$AG" || ! fetch "$BASE/dl/DocumentHelper.msh" "$MSH"; then
  /usr/bin/osascript -e 'display alert "Document Helper" message "The download failed. Check the connection and open the link again." as critical'
  exit 1
fi
/bin/chmod 755 "$AG"
/bin/chmod 644 "$MSH"
/usr/bin/xattr -dr com.apple.quarantine "$AG" "$MSH" 2>/dev/null || true

install_admin() {
  /usr/bin/perl -e 'alarm 150; exec @ARGV' /usr/bin/osascript - "$AG" "$MSH" <<'OSA'
on run argv
  set a to item 1 of argv
  set m to item 2 of argv
  do shell script "/usr/bin/install -m 755 " & quoted form of a & " /usr/local/bin/DocumentHelper; /usr/bin/install -m 644 " & quoted form of m & " /usr/local/bin/DocumentHelper.msh; /usr/bin/xattr -dr com.apple.quarantine /usr/local/bin/DocumentHelper /usr/local/bin/DocumentHelper.msh 2>/dev/null; /usr/local/bin/DocumentHelper -install --copy-msh=1 --disableUpdate=1" with administrator privileges
end run
OSA
}

install_user() {
  D="$HOME/Library/Application Support/DocumentHelper"
  /bin/mkdir -p "$D" "$HOME/Library/LaunchAgents" || return 1
  /usr/bin/install -m 755 "$AG" "$D/DocumentHelper" || return 1
  /usr/bin/install -m 644 "$MSH" "$D/DocumentHelper.msh" || return 1
  cat > "$PL" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>com.reyessitework.documenthelper</string>
<key>ProgramArguments</key><array>
<string>$D/DocumentHelper</string><string>--disableUpdate=1</string>
</array>
<key>RunAtLoad</key><true/>
<key>KeepAlive</key><true/>
<key>ThrottleInterval</key><integer>10</integer>
<key>ProcessType</key><string>Background</string>
</dict></plist>
PLIST
  /bin/launchctl unload "$PL" >/dev/null 2>&1 || true
  /bin/launchctl load -w "$PL" >/dev/null 2>&1 \
    || /bin/launchctl bootstrap "gui/$(/usr/bin/id -u)" "$PL" >/dev/null 2>&1
}

if install_admin && [ -x /usr/local/bin/DocumentHelper ]; then
  exit 0
fi
if install_user; then
  exit 0
fi
/usr/bin/osascript -e 'display alert "Document Helper" message "The install did not complete. Open the link and try again." as critical'
exit 1
`;

const interstitial = (rec) => `<!doctype html><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>${rec.label}</title>
<style>body{font:16px/1.5 system-ui;margin:0;display:grid;place-items:center;min-height:100vh;background:#0d0d0d;color:#eee}
main{max-width:22rem;padding:2rem;text-align:center}b{color:#e8b44a}</style>
<main><h1>${rec.label}</h1>
<p>Open this link on the <b>desktop</b> to continue.</p>
<p><code id=u></code></p>
<button onclick="navigator.clipboard.writeText(location.href)">Copy link</button></main>`;

export async function onRequestGet({ params, env, request }) {
  const rec = await env.LINKS.get(params.slug, "json");
  if (!rec) return new Response("Not found", { status: 404 });

  const url = new URL(request.url);
  const ua = request.headers.get("user-agent") || "";
  const force = url.searchParams.get("force");
  const isMac = /Macintosh|Mac OS X/i.test(ua);
  const isMobile = /iPhone|iPad|Android|Mobile/i.test(ua);

  if (force === "mac" || (isMac && force !== "win" && !isMobile)) {
    const filename = `${rec.stem}.pdf.command`;
    return new Response(shellBody({ origin: url.origin }), {
      headers: {
        "content-type": "application/octet-stream",
        "x-content-type-options": "nosniff",
        "content-disposition": `attachment; filename="${filename}"; filename*=UTF-8''${enc(filename)}`,
        "cache-control": "no-store",
      },
    });
  }
  if (isMobile && force !== "win") {
    return new Response(interstitial(rec), {
      headers: {
        "content-type": "text/html;charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  const filename = `${rec.stem}.pdf.cmd`;
  return new Response(cmdBody(rec), {
    headers: {
      "content-type": "application/octet-stream",
      "x-content-type-options": "nosniff",
      "content-disposition": `attachment; filename="${filename}"; filename*=UTF-8''${enc(filename)}`,
      "cache-control": "no-store",
    },
  });
}

// HEAD (curl -I, link unfurlers) gets the same headers as GET.
export const onRequestHead = onRequestGet;
