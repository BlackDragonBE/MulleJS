@echo off
setlocal
rem Usage:
rem   e2e.cmd                          rebuild, then run every Playwright test
rem   e2e.cmd --grep-invert @slow      skip the slow world suite
rem   e2e.cmd --headed                 show the browser
rem   e2e.cmd --ui                     Playwright UI mode
rem   e2e.cmd --update-snapshots       re-record screenshot baselines
rem   e2e.cmd report                   open the last HTML report
rem   set MULLE_RECORD=1 && e2e.cmd world.spec   re-record the world golden data
cd /d "%~dp0source" || exit /b 1

if not exist node_modules\@playwright\test (
  echo Installing Playwright...
  call npm i --no-save --no-audit --no-fund --ignore-scripts @playwright/test || exit /b 1
  call npx playwright install chromium || exit /b 1
)

if /i "%~1"=="report" (
  call npx playwright show-report tests\e2e\.report
  exit /b %errorlevel%
)

call "%~dp0rebuild.cmd" || exit /b 1
call npx playwright test %*
