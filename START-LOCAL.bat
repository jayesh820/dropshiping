@echo off
cd /d "%~dp0"
echo Open http://localhost:3001 when the server is ready. Keep this window open.
call npm.cmd run local
if errorlevel 1 pause
