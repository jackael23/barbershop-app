@echo off
cd /d "%~dp0"
call npm install
start "" http://localhost:3010
call npm run try
pause
