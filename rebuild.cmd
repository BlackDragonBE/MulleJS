@echo off
setlocal
cd /d "%~dp0source" || exit /b 1

if not exist node_modules\vite (
  echo Installing build tools...
  call npm i --no-save --no-audit --no-fund --ignore-scripts vite vitest || exit /b 1
)

echo Building ..\site\bundle.js
call npx vite build || exit /b 1
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\stamp_bundle.ps1" || exit /b 1
echo Done. Hard refresh the page (Ctrl+F5).
