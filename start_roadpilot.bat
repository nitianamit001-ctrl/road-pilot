@echo off
echo ========================================================
echo   RoadPilot - Autonomous Road Hazard Intelligence
echo ========================================================
echo.
echo [1/2] Launching Backend Gateway on port 8001...
echo       (Automatically connects to MongoDB and launches AI Service on port 5001)
start "RoadPilot Gateway & AI" cmd /k "cd backend && npm start"

echo.
echo [2/2] Launching Frontend Interface on port 5173...
start "RoadPilot Frontend" cmd /k "cd frontend && npm run dev"

echo.
echo ========================================================
echo System is launching:
echo   - Web Dashboard:     http://localhost:5173
echo   - Telemetry Ingest:  http://localhost:8001/api/v1/telemetry
echo   - AI Microservice:   http://127.0.0.1:5001/predict
echo ========================================================
echo.
pause

