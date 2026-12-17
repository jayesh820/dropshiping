@echo off
REM ============================================================
REM   Double-click this file to put the site online.
REM   It prints a link you can send to anyone.
REM   Close this window to take the site offline again.
REM ============================================================
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\share.ps1"
echo.
echo ============================================================
echo   The link is now offline.
echo ============================================================
pause
