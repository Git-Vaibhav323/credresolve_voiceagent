# SwarmVoice AI – Start Frontend (PowerShell)
# Run this script from the swarmvoice-ai\ root directory.

$ErrorActionPreference = "Stop"
$FrontendDir = Join-Path $PSScriptRoot "frontend"

Write-Host ""
Write-Host "══════════════════════════════════════════" -ForegroundColor Magenta
Write-Host "  SwarmVoice AI – Frontend Startup" -ForegroundColor Magenta
Write-Host "══════════════════════════════════════════" -ForegroundColor Magenta
Write-Host ""

Set-Location $FrontendDir

Write-Host "[1/2] Installing npm dependencies..." -ForegroundColor Yellow
npm install --silent

Write-Host "[2/2] Starting Vite dev server on http://localhost:5173 ..." -ForegroundColor Green
Write-Host "Press Ctrl+C to stop." -ForegroundColor Gray
Write-Host ""
npm run dev
