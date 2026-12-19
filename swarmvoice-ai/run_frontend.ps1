$FrontendDir = "c:\Users\LOQ\OneDrive\Documents\credresolve hackathon\swarmvoice-ai\frontend"
$Vite        = "$FrontendDir\node_modules\vite\bin\vite.js"
Set-Location $FrontendDir
Write-Host "Frontend starting at http://localhost:5173" -ForegroundColor Magenta
node $Vite
