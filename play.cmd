@echo off
title Miel Monteur Bouwt Auto's - close this window to stop
setlocal
rem The browser stores the save per address (including the port), so the port must never change.
set PORT=37465
start "" "http://127.0.0.1:%PORT%/"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\serve.ps1" -Port %PORT%
if errorlevel 1 pause
