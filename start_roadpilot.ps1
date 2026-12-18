# RoadPilot One-Click Multi-Process Launcher
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "   RoadPilot - Autonomous Road Hazard Intelligence" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "[1/2] Starting Backend Gateway on port 8001..." -ForegroundColor Yellow
Write-Host "      (Automatically connects to MongoDB & auto-launches AI Service on port 5001)" -ForegroundColor Gray
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend; npm start"

Write-Host "[2/2] Starting Frontend Vite Server on port 5173..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd frontend; npm run dev"

Write-Host ""
Write-Host "========================================================" -ForegroundColor Green
Write-Host " System Launch Initiated:" -ForegroundColor Green
Write-Host "   - Web Dashboard:     http://localhost:5173" -ForegroundColor White
Write-Host "   - Telemetry Ingest:  http://localhost:8001/api/v1/telemetry" -ForegroundColor White
Write-Host "   - AI Microservice:   http://127.0.0.1:5001/predict" -ForegroundColor White
Write-Host "========================================================" -ForegroundColor Green

