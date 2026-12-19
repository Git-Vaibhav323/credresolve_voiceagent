# SwarmVoice AI – Start Backend (PowerShell)
# Run this script from the swarmvoice-ai\ root directory.

$ErrorActionPreference = "Stop"
$BackendDir = Join-Path $PSScriptRoot "backend"

Write-Host ""
Write-Host "══════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "  SwarmVoice AI – Backend Startup" -ForegroundColor Cyan
Write-Host "══════════════════════════════════════════" -ForegroundColor Cyan
Write-Host ""

Set-Location $BackendDir

# ── Virtual environment ───────────────────────────────────────────────────────
if (-not (Test-Path ".venv")) {
    Write-Host "[1/3] Creating Python virtual environment..." -ForegroundColor Yellow
    python -m venv .venv
}

Write-Host "[2/3] Activating virtual environment..." -ForegroundColor Yellow
& ".venv\Scripts\Activate.ps1"

Write-Host "[3/3] Installing dependencies..." -ForegroundColor Yellow
pip install -r requirements.txt --quiet

# ── Check .env ────────────────────────────────────────────────────────────────
if (-not (Test-Path ".env")) {
    Write-Host ""
    Write-Host "WARNING: backend\.env not found!" -ForegroundColor Red
    Write-Host "Copy .env.example to .env and add your API keys." -ForegroundColor Red
    Write-Host ""
}

# ── Start server ──────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "Starting FastAPI server on http://localhost:8000 ..." -ForegroundColor Green
Write-Host "Press Ctrl+C to stop." -ForegroundColor Gray
Write-Host ""
uvicorn main:app --reload --host 0.0.0.0 --port 8000
