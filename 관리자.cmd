@echo off
rem Crazy Plaza admin program: members' gold, weapons, skills and gear (see tools\AdminTool.ps1).
rem Add -Local to use the test server on this PC.
cd /d "%~dp0"
start "" powershell -NoProfile -STA -ExecutionPolicy Bypass -WindowStyle Hidden -File tools\AdminTool.ps1 %*
