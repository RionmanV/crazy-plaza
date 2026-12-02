@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\Release.ps1 %*
echo.
pause
