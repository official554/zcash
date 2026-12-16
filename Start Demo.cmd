@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 24 from https://nodejs.org/ first.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:4788/ in your browser once the demo starts.
node demo.mjs
if errorlevel 1 pause
