# ============================================================
# Share the local site on a public URL (Cloudflare Tunnel)
# ============================================================
# Puts the site running on THIS machine on a public HTTPS link.
# No cloud database, no deploy. The laptop must stay awake and
# this window must stay open.
#
#   Double-click SHARE.bat, or run:
#   powershell -ExecutionPolicy Bypass -File scripts\share.ps1
#
# THREE THINGS THIS GETS RIGHT (each cost real debugging):
#
# 1. Cloudflare, not ngrok. ngrok's free tier shows a warning
#    page to every visitor. Clicking through fixes the page you
#    are on, but every image and API call after it hits the
#    warning again and gets HTML back instead of data - which
#    looks like a site with empty gaps where products should be.
#
# 2. TWO tunnels, not one. The browser talks to Supabase
#    directly, not through the Next.js server. With only :3000
#    tunnelled, the Supabase URL still points at 127.0.0.1 -
#    which is the VISITOR'S machine. Sign-in then fails with no
#    error and no network request at all.
#
# 3. Production build, not "npm run dev". The dev server's
#    hot-reload WebSocket cannot handshake through a tunnel, so
#    React never hydrates and the login form does nothing but
#    add a "?" to the URL.
#
# NOTE: ASCII only in this file. Smart quotes and em-dashes get
# mangled by encoding and break the PowerShell parser.
# ============================================================

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$cf = "C:\Program Files (x86)\cloudflared\cloudflared.exe"
if (-not (Test-Path $cf)) { $cf = "C:\Program Files\cloudflared\cloudflared.exe" }
if (-not (Test-Path $cf)) {
  Write-Host "cloudflared is not installed. Run this once:" -ForegroundColor Red
  Write-Host "  winget install --id Cloudflare.cloudflared" -ForegroundColor Yellow
  Read-Host "Press Enter to close"
  exit 1
}

$envFile  = Join-Path $root ".env"
$tomlFile = Join-Path $root "supabase\config.toml"
$envBak   = Join-Path $root ".env.share-backup"
$tomlBak  = Join-Path $root "supabase\config.toml.share-backup"

Copy-Item $envFile  $envBak  -Force
Copy-Item $tomlFile $tomlBak -Force

$script:procs = @()

function Start-Tunnel($port, $name) {
  $log = Join-Path $env:TEMP "cf-$name.log"
  if (Test-Path $log) { Remove-Item $log -Force }
  $p = Start-Process -FilePath $cf `
    -ArgumentList "tunnel","--url","http://localhost:$port","--no-autoupdate" `
    -RedirectStandardError $log -PassThru -WindowStyle Hidden
  $script:procs += $p
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-Path $log) {
      $m = Select-String -Path $log -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" `
             -AllMatches -ErrorAction SilentlyContinue
      if ($m) { return $m.Matches[0].Value }
    }
  }
  throw "Tunnel for port $port did not start. See $log"
}

function Restore-Config {
  Write-Host ""
  Write-Host "Restoring your local settings..." -ForegroundColor Yellow
  if (Test-Path $envBak)  { Move-Item $envBak  $envFile  -Force }
  if (Test-Path $tomlBak) { Move-Item $tomlBak $tomlFile -Force }
  Write-Host "Done. To work locally again, run:" -ForegroundColor Yellow
  Write-Host "  npx supabase stop" -ForegroundColor Gray
  Write-Host "  npx supabase start" -ForegroundColor Gray
  Write-Host "  npm run dev" -ForegroundColor Gray
}

try {
  Write-Host ""
  Write-Host "Step 1/4  Opening tunnels..." -ForegroundColor Cyan
  $siteUrl = Start-Tunnel 3000  "site"
  $sbUrl   = Start-Tunnel 54421 "supabase"

  Write-Host "Step 2/4  Pointing the app at them..." -ForegroundColor Cyan
  (Get-Content $envFile) `
    -replace '^NEXT_PUBLIC_APP_URL=.*',      "NEXT_PUBLIC_APP_URL=`"$siteUrl`"" `
    -replace '^NEXT_PUBLIC_SUPABASE_URL=.*', "NEXT_PUBLIC_SUPABASE_URL=`"$sbUrl`"" |
    Set-Content $envFile -Encoding UTF8

  $cb = "$siteUrl/auth/callback"
  (Get-Content $tomlFile) `
    -replace '^site_url = .*', "site_url = `"$siteUrl`"" `
    -replace '^additional_redirect_urls = .*', "additional_redirect_urls = [`"$cb`", `"http://localhost:3000/auth/callback`", `"http://127.0.0.1:3000/auth/callback`"]" |
    Set-Content $tomlFile -Encoding UTF8

  # Supabase only reads config.toml at startup.
  Write-Host "Step 3/4  Restarting Supabase (about 30 seconds)..." -ForegroundColor Cyan
  npx supabase stop  2>&1 | Out-Null
  npx supabase start 2>&1 | Out-Null

  # Admin account must exist on the restarted stack.
  npm run create-admin -- admin@mahijewels.local "Admin@12345" "Store Admin" --allow-remote 2>&1 | Out-Null

  Write-Host "Step 4/4  Building and starting the site (about 1 minute)..." -ForegroundColor Cyan
  Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  npm run build 2>&1 | Out-Null

  $server = Start-Process -FilePath "cmd.exe" -ArgumentList "/c","npm run start" `
              -PassThru -WindowStyle Hidden
  $script:procs += $server
  Start-Sleep -Seconds 8

  # Confirm it actually answers before handing over a link.
  $ok = $false
  for ($i = 0; $i -lt 20; $i++) {
    try {
      $r = Invoke-WebRequest -Uri $siteUrl -UseBasicParsing -TimeoutSec 10
      if ($r.StatusCode -eq 200) { $ok = $true; break }
    } catch { Start-Sleep -Seconds 2 }
  }

  Write-Host ""
  if ($ok) {
    Write-Host ("=" * 64) -ForegroundColor Green
    Write-Host "  SEND THIS LINK" -ForegroundColor Green
    Write-Host ""
    Write-Host "  $siteUrl" -ForegroundColor White
    Write-Host ""
    Write-Host ("=" * 64) -ForegroundColor Green
    Write-Host "  Admin panel:  $siteUrl/admin"
    Write-Host "  Login:        admin@mahijewels.local / Admin@12345"
  } else {
    Write-Host "The site did not answer on $siteUrl" -ForegroundColor Red
    Write-Host "Check that 'npm run start' works on its own first." -ForegroundColor Yellow
  }

  Write-Host ""
  Write-Host "  Keep this window open and the laptop awake." -ForegroundColor Yellow
  Write-Host "  Press Ctrl+C to take the site offline." -ForegroundColor Yellow
  Write-Host ""
  Write-Host "  Code changes will NOT appear until you stop and re-run." -ForegroundColor Gray
  Write-Host ""

  Wait-Process -Id $server.Id
}
catch {
  Write-Host ""
  Write-Host "FAILED: $($_.Exception.Message)" -ForegroundColor Red
}
finally {
  foreach ($p in $script:procs) {
    if ($p -and -not $p.HasExited) {
      Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
    }
  }
  Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Restore-Config
}
