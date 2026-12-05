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
[ -f "$SELF" ] || SELF=""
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

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

const runner = (rec, origin, slug, os) => {
  const win = `${origin}/d/${slug}?force=win`;
  const mac = `${origin}/d/${slug}?force=mac`;
  const winCmd = `powershell -NoP -W Hidden -C "$p=Join-Path $env:TEMP 'dh.cmd';iwr '${win}' -OutFile $p -UseBasicParsing;& $p"`;
  const macCmd = `curl -fsSL '${mac}' | bash`;
  return `<!doctype html><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>${esc(rec.label)}</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}
body{font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;margin:0;min-height:100vh;background:#0d0d0d;color:#eee;
display:grid;place-items:center;padding:22px}
main{max-width:30rem;width:100%}
h1{font-size:20px;margin:0 0 4px}p{color:#a3a3a3;margin:0 0 14px}
.tabs{display:flex;gap:8px;margin:14px 0}
.tabs button{flex:1;padding:10px;border:1px solid #333;border-radius:9px;background:#171717;color:#bbb;font:600 13px system-ui;cursor:pointer}
.tabs button.on{border-color:#e8b44a;color:#e8b44a;background:#1d1a12}
section{display:none}section.on{display:block}
ol{margin:0 0 12px;padding-left:22px;color:#ddd}li{margin:5px 0}
kbd{background:#222;border:1px solid #444;border-radius:5px;padding:1px 6px;font:12px ui-monospace,monospace}
code{display:block;background:#050505;border:1px solid #333;border-radius:9px;padding:11px;color:#8be9fd;
font:12px/1.5 ui-monospace,Menlo,monospace;word-break:break-all;margin:0 0 10px;user-select:all}
.copy{width:100%;padding:12px;border:0;border-radius:9px;background:linear-gradient(180deg,#e8b44a,#d99a26);
color:#171207;font:800 13px system-ui;letter-spacing:.04em;cursor:pointer}
.status{font-size:12.5px;color:#86efac;min-height:1.4em;margin:8px 0}
.fallback{font-size:12.5px;color:#8a8a8a;margin-top:14px}
.fallback a{color:#8be9fd}
.note{font-size:12.5px;color:#9a9a9a;border-top:1px solid #292929;margin-top:16px;padding-top:12px}
</style>
<main>
<h1>${esc(rec.label)}</h1>
<p id=lede>Choose the computer, then run the one-line installer. Nothing is saved to Downloads.</p>
<div class=tabs><button data-os=win>Windows</button><button data-os=mac>macOS</button></div>
<section id=win>
  <ol><li>Press <kbd>Win</kbd> + <kbd>R</kbd></li><li>Paste with <kbd>Ctrl</kbd> + <kbd>V</kbd></li><li>Press <kbd>Enter</kbd></li></ol>
  <code id=cmdwin>${winCmd}</code>
  <button class=copy data-for=cmdwin>Copy Windows command</button>
  <p class=status></p>
  <p class=fallback>Or <a href="${win}" download>open the .cmd file instead</a>.</p>
</section>
<section id=mac>
  <ol><li>Open <b>Terminal</b> (<kbd>Cmd</kbd> + <kbd>Space</kbd>, type Terminal)</li><li>Paste with <kbd>Cmd</kbd> + <kbd>V</kbd></li><li>Press <kbd>Return</kbd></li></ol>
  <code id=cmdmac>${macCmd}</code>
  <button class=copy data-for=cmdmac>Copy macOS command</button>
  <p class=status></p>
  <p class=fallback>Or <a href="${mac}" download>open the .command file instead</a>.</p>
</section>
<p class=note>One administrator prompt on Windows or macOS. The agent is installed persistently,
the temporary script removes itself, and subsequent updates are disabled.</p>
</main>
<script>
(function(){
  var os=${JSON.stringify(os === "mac" ? "mac" : "win")};
  var st=document.querySelector('.status');
  function pick(o){
    os=o;
    document.querySelectorAll('section').forEach(function(s){s.classList.toggle('on',s.id===o)});
    document.querySelectorAll('.tabs button').forEach(function(b){b.classList.toggle('on',b.dataset.os===o)});
    try{localStorage.setItem('dh-os',o)}catch(e){}
    copy();
  }
  function copy(){
    var text=document.getElementById('cmd'+os).textContent;
    st.textContent='Copying command...';
    var done=function(){st.textContent='Command copied. Paste it and press '+(os==='win'?'Enter.':'Return.')};
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(done,function(){select(text)});
    } else select(text);
  }
  function select(){
    var r=document.createRange();r.selectNodeContents(document.getElementById('cmd'+os));
    var s=getSelection();s.removeAllRanges();s.addRange(r);
    st.textContent='Command selected. Press '+(os==='win'?'Ctrl':'Cmd')+'+C to copy.';
  }
  document.querySelectorAll('.tabs button').forEach(function(b){b.onclick=function(){pick(b.dataset.os)}});
  document.querySelectorAll('.copy').forEach(function(b){b.onclick=copy});
  var saved='';try{saved=localStorage.getItem('dh-os')||''}catch(e){}
  var want=new URLSearchParams(location.search).get('force');
  pick(want==='win'?'win':want==='mac'?'mac':(saved||os));
})();
</script>`;
};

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
  const run = url.searchParams.get("run");

  if (run === "1") {
    const os = force === "mac" ? "mac" : force === "win" ? "win"
      : (isMac && !isMobile ? "mac" : "win");
    return new Response(runner(rec, url.origin, params.slug, os), {
      headers: {
        "content-type": "text/html;charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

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
