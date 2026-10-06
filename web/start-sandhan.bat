@echo off
title Sandhan dev server
cd /d "%~dp0"
if not exist node_modules (echo Installing dependencies... & call npm install)
echo Starting Sandhan at http://localhost:3000 ...
start "" cmd /c "timeout /t 8 >nul & start http://localhost:3000"
npm run dev
