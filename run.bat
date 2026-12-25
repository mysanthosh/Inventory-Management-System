@echo off
title Inventory Management System (Local Dev)
echo ===================================================
echo Starting Inventory Management System...
echo ===================================================

cd backend
if not exist node_modules (
  echo Installing backend dependencies...
  call npm install
)
start "Inventory Backend" /min cmd /c "npm run dev"

cd ..\frontend
if not exist node_modules (
  echo Installing frontend dependencies...
  call npm install
)
start "Inventory Frontend" /min cmd /c "npm run dev"

echo.
echo Servers are starting up. Browser will open http://localhost:5173 shortly.
echo Press any key to stop both servers...
pause > nul

taskkill /FI "WINDOWTITLE eq Inventory Backend*" /T /F > nul 2>&1
taskkill /FI "WINDOWTITLE eq Inventory Frontend*" /T /F > nul 2>&1
