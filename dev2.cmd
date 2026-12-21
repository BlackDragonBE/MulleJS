@echo off
setlocal
cd /d "%~dp0" || exit /b 1

if not exist node_modules\vite (
  echo Installing build tools...
  call npm i --no-save --no-audit --no-fund --ignore-scripts vite vitest || exit /b 1
)

rem Same as dev.cmd, for the boat game in site2/ (port 8081).
rem Opens with ?dev=Dev, which skips the start and login scenes and opens the quay.
set MULLE_SITE=site2
call npx vite --port 8081 --open "/?dev=Dev"
