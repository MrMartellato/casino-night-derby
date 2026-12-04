# Casino Night Derby — local server for Windows
# Run from this folder:
#   powershell -ExecutionPolicy Bypass -File .\start-local.ps1
# Leave this window open while the race night is running.

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$port = 8765
$url = "http://127.0.0.1:$port/"

$python = Get-Command python -ErrorAction SilentlyContinue
if (-not $python) {
  $python = Get-Command py -ErrorAction SilentlyContinue
}

if (-not $python) {
  Write-Host ""
  Write-Host "Python was not found. Opening index.html directly (single-screen mode)." -ForegroundColor Yellow
  Write-Host "The page still works, but two-window sync is best with a local server."
  Write-Host ""
  Start-Process (Join-Path $PSScriptRoot "index.html")
  return
}

Write-Host "Starting Casino Night Derby at $url ..." -ForegroundColor Green
$server = Start-Process -FilePath $python.Source `
  -ArgumentList @("-m", "http.server", "$port", "--bind", "127.0.0.1") `
  -WorkingDirectory $PSScriptRoot `
  -WindowStyle Minimized `
  -PassThru

Start-Sleep -Seconds 1
Start-Process $url

Write-Host ""
Write-Host "Casino Night Derby is running at $url" -ForegroundColor Green
Write-Host "Keep this window open during the event."
Write-Host "Press Enter to stop the local server."
Read-Host | Out-Null

Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
Write-Host "Local server stopped."
