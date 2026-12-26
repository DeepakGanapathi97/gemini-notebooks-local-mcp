@echo off
cd /d "%~dp0"
echo Starting Gemini Notebooks Local MCP. Keep this window open.
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22 or later from https://nodejs.org/en/download
  pause
  exit /b 1
)
if not exist ".bridge-local.json" (
  node src\pair.mjs
  if errorlevel 1 exit /b 1
  echo Import the pairing file in the Chrome extension's connection settings.
)
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" "https://notebook.google.com/"
) else (
  echo Open https://notebook.google.com/ in Chrome manually.
)
node src\desktop-check.mjs
pause
