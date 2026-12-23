@echo off
title Starting AloeMithra...
echo ============================================================
echo           Launching AloeMithra Web Platform...
echo ============================================================
echo.

cd /d "%~dp0"

if not exist "frontend\node_modules" (
    echo [Setup] Installing frontend dependencies...
    pushd frontend
    call npm install
    popd
)

echo [1/3] Starting AloeMithra AI Backend (Port 5000)...
start "AloeMithra Backend (Port 5000)" cmd /k "python api/app.py"

echo [2/3] Starting AloeMithra React Frontend (Port 5173)...
start "AloeMithra Frontend (Port 5173)" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo [3/3] Waiting for frontend server to initialize...
powershell -NoProfile -Command "for ($i=0; $i -lt 20; $i++) { try { $r = Invoke-WebRequest -Uri 'http://localhost:5173' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { break } } catch {}; Start-Sleep -Seconds 1 }"

echo.
echo ============================================================
echo      AloeMithra is live! Opening browser...
echo      URL: http://localhost:5173
echo ============================================================
start http://localhost:5173

exit
