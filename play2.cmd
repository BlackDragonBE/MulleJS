@echo off
title Miel Monteur - Recht door Zee! - close this window to stop
setlocal
rem The browser stores the save per address (including the port), so the port must never change.
set PORT=37470
start "" "http://127.0.0.1:%PORT%/"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\serve.ps1" -Port %PORT% -Root "%~dp0site2"
if errorlevel 1 pause
