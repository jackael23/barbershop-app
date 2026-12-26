@echo off
cd /d "%~dp0"
call npm install
echo.
echo Buksan sa phone (parehong WiFi) ang link na nasa tabi ng "Network" sa ibaba.
echo Kapag nagtanong ang Windows Firewall, piliin ang Private network lang.
echo.
call npm run try:phone
pause
