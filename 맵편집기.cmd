@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist node_modules\vite\bin\vite.js call npm.cmd install
node server\start-local.mjs editor %*
if errorlevel 1 pause
