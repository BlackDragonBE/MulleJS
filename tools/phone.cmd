@echo off
setlocal
rem Serves both games on the local network, for a phone or tablet in the same Wi-Fi.
rem Windows may ask to allow Node.js through the firewall: allow it on private networks.
cd /d "%~dp0.." || exit /b 1

set MULLE_HOST=0.0.0.0
set MULLE_PORT=37470
set MULLE_ROOT_DIR=site2
start "" /b node tests\e2e\serve.mjs
set MULLE_PORT=37465
set MULLE_ROOT_DIR=site
node tests\e2e\serve.mjs
if errorlevel 1 pause
