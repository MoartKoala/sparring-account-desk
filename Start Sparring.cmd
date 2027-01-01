@echo off
setlocal
cd /d "%~dp0"
if exist "app\server.mjs" cd /d "app"
node -e "process.exit(Number(process.versions.node.split('.')[0])===24?0:1)" >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 with npm, then open this file again.
  goto issue
)
if not exist "node_modules\@modelcontextprotocol\sdk\package.json" (
  call npm.cmd ci --ignore-scripts --no-fund --no-audit
  if errorlevel 1 goto issue
)
set "PORT=4185"
set "SPARRING_LOCAL_AI="
echo When ready, open http://127.0.0.1:4185/ in your browser. Keep this window open.
if /I "%~1"=="--local-client" (
  node bin/local-owner.mjs "../local-ai"
) else (
  node server.mjs
)
if not errorlevel 1 exit /b 0
:issue
echo Check the setup in docs/conversation.md and make sure port 4185 is free.
pause
exit /b 1
