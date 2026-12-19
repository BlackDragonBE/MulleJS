@echo off
setlocal
cd /d "%~dp0source" || exit /b 1

if not exist node_modules\webpack (
  echo Installing build tools...
  call npm i --no-save --no-audit --no-fund --ignore-scripts @babel/core @babel/preset-env babel-loader webpack webpack-cli webpack-merge terser-webpack-plugin || exit /b 1
)

echo Building ..\site\bundle.js
call npx webpack-cli -c webpack.prod.js --output-path ..\site || exit /b 1
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\stamp_bundle.ps1" || exit /b 1
echo Done. Hard refresh the page (Ctrl+F5).
