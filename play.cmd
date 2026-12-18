@echo off
title Miel Monteur Bouwt Auto's (native) - close this window to stop
setlocal
rem The browser stores the save per address (including the port), so the port must never change.
set PORT=37465
where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found in PATH. Install Python 3 and try again.
  pause
  exit /b 1
)
python -c "import socket,sys;s=socket.socket();s.bind(('127.0.0.1',%PORT%))" >nul 2>nul
if errorlevel 1 (
  echo Port %PORT% is already in use. If the game is already running, just open http://127.0.0.1:%PORT%/
  echo Otherwise stop the program that uses this port, or your save will not be found.
  pause
  exit /b 1
)
cd /d "%~dp0site"
start "" "http://127.0.0.1:%PORT%/"
echo Serving the game on http://127.0.0.1:%PORT%/
echo Close this window to stop the game server.
python -m http.server %PORT% --bind 127.0.0.1
