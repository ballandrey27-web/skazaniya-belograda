#!/bin/sh
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Не найдена программа Node.js: поставь её с nodejs.org"; exit 1; }
echo "Игра открывается в браузере. Это окно не закрывай, пока играешь."
(sleep 1; open "http://localhost:5173" 2>/dev/null || xdg-open "http://localhost:5173" 2>/dev/null) &
node "tools/serve.mjs" "game" 5173
