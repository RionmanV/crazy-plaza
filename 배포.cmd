@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\DeployNow.ps1 %*
echo.
pause
