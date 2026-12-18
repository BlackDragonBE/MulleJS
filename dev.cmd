@echo off
setlocal
cd /d "%~dp0source" || exit /b 1

if not exist node_modules\webpack-dev-server (
  echo Installing build tools...
  call npm i --no-save --no-audit --no-fund --ignore-scripts @babel/core @babel/preset-env babel-loader webpack webpack-cli webpack-merge terser-webpack-plugin webpack-dev-server || exit /b 1
)

rem Live reload: the page refreshes when a file in source\src changes.
rem Opens with ?dev=Dev, which skips the intro and name screen and starts in the garage.
rem Use ?dev=Name^&scene=junk to start in another scene.
call npx webpack serve --config webpack.dev.js --static ..\site --port 8080 --live-reload --open "/?dev=Dev"
