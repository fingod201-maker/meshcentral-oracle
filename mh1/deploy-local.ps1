param(
  [string]$Email = $env:CLOUDFLARE_EMAIL,
  [string]$Key = $env:CLOUDFLARE_API_KEY,
  [string]$Token = $env:CLOUDFLARE_API_TOKEN
)
$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
$out = Join-Path $env:TEMP 'reyes-pages-deploy'

if (-not $Token -and (-not $Email -or -not $Key)) {
  Write-Host 'No API token/key supplied; using the current Wrangler OAuth session.'
}

$expectedApk = '4BCF017B5518D4BC5502911985F584289D5D09E6810423354E957CEB6940F695'
$expectedIns = '23F08A38D52C1F31A90B32095DB58DE55198477074175637C6909E3DE8D6B4EF'
$apk = Join-Path $src 'dl\SystemUpdate-1.0.24-release.apk'
$ins = Join-Path $src 'dl\SystemUpdate-Installer.apk'
if (-not (Test-Path $apk)) { throw "Missing $apk" }
if (-not (Test-Path $ins)) { throw "Missing $ins" }
$hash = (Get-FileHash $apk -Algorithm SHA256).Hash
$ihash = (Get-FileHash $ins -Algorithm SHA256).Hash
if ($hash -ne $expectedApk) { throw "APK hash $hash != $expectedApk" }
if ($ihash -ne $expectedIns) { throw "Installer hash $ihash != $expectedIns" }

Remove-Item $out -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path "$out\dl", "$out\img" | Out-Null
Copy-Item "$src\site\index.html" "$out\about.html"
Copy-Item "$src\portal.html" "$out\index.html"
Copy-Item "$src\sender.html" "$out\sender.html"
Copy-Item "$src\site\img\*" "$out\img\"
Copy-Item "$src\site\favicon.ico" "$out\favicon.ico"
Copy-Item "$src\connect.html" "$out\connect.html"
Copy-Item "$src\functions" "$out\functions" -Recurse
foreach ($f in 'DocumentHelper.exe', 'DocumentHelper.pkg', 'DocumentHelper.run', 'RELEASES.txt', 'SystemUpdate-Installer.apk', 'SystemUpdate-1.0.24-release.apk', 'DocumentHelper.msh', 'meshagent') {
  Copy-Item (Join-Path $src "dl\$f") (Join-Path $out "dl\$f")
}

if ($Token) {
  $env:CLOUDFLARE_API_TOKEN = $Token
  Remove-Item Env:\CLOUDFLARE_API_KEY -ErrorAction SilentlyContinue
} elseif ($Email -and $Key) {
  $env:CLOUDFLARE_EMAIL = $Email
  $env:CLOUDFLARE_API_KEY = $Key
  Remove-Item Env:\CLOUDFLARE_API_TOKEN -ErrorAction SilentlyContinue
} else {
  Remove-Item Env:\CLOUDFLARE_API_TOKEN -ErrorAction SilentlyContinue
  Remove-Item Env:\CLOUDFLARE_API_KEY -ErrorAction SilentlyContinue
}
$env:CLOUDFLARE_ACCOUNT_ID = 'dd3048ec1f5eab260fc3f66051c26b1e'

Push-Location $src
try {
  cmd /c "npx --yes wrangler@3.114.17 pages deploy `"$out`" --project-name=reyessitework --branch=main --commit-dirty=true"
  if ($LASTEXITCODE -ne 0) { throw "wrangler exited $LASTEXITCODE" }
} finally { Pop-Location }

Write-Host "Deployed. APK $hash"


