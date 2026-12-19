$BackendDir = "c:\Users\LOQ\OneDrive\Documents\credresolve hackathon\swarmvoice-ai\backend"
$Uvicorn    = "$BackendDir\.venv\Scripts\uvicorn.exe"
Set-Location $BackendDir
Write-Host "Backend starting at http://localhost:8000" -ForegroundColor Green
& $Uvicorn main:app --reload --host 0.0.0.0 --port 8000
