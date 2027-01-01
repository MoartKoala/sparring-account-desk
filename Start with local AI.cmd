@echo off
setlocal
call "%~dp0Start Sparring.cmd" --local-client
exit /b %errorlevel%
