@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 goto offline
node -e "const [m,n]=process.versions.node.split('.').map(Number);process.exit(m>20 || (m===20 && n>=19) ? 0 : 1)"
if errorlevel 1 goto offline
node build.mjs
if errorlevel 1 goto failed
echo Open the address printed below in your browser. Press Ctrl+C to stop.
node preview.mjs
if errorlevel 1 goto failed
exit /b 0
:offline
echo Opening the offline sender. Export a recipient HTML file to share your card.
start "" "%~dp0outputs\Little-Postroom.html"
exit /b 0
:failed
echo The server could not start. See README.md or open outputs\Little-Postroom.html.
pause
exit /b 1
