@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Не найдена программа Node.js. Поставь её с nodejs.org или попроси Claude. & pause & exit /b 1)
echo Игра открывается в браузере. Это окно не закрывай, пока играешь.
start "" http://localhost:5173
node "tools\serve.mjs" "game" 5173
pause
