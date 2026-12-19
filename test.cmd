@echo off
setlocal
cd /d "%~dp0source" || exit /b 1

if not exist node_modules\vitest (
  echo Installing build tools...
  call npm i --no-save --no-audit --no-fund --ignore-scripts vite vitest || exit /b 1
)

call npx vitest run %*
