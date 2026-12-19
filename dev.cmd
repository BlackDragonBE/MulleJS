@echo off
setlocal
cd /d "%~dp0source" || exit /b 1

if not exist node_modules\vite (
  echo Installing build tools...
  call npm i --no-save --no-audit --no-fund --ignore-scripts vite vitest || exit /b 1
)

rem Live reload: the page refreshes when a file in source\src changes.
rem Opens with ?dev=Dev, which skips the intro and name screen and starts in the garage.
rem Use ?dev=Name^&scene=junk to start in another scene.
call npx vite --port 8080 --open "/?dev=Dev"
