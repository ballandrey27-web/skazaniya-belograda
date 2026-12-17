# -*- coding: utf-8 -*-
"""Создаёт файлы запуска игры двойным кликом: «Играть.bat» (Windows) и «Играть.command» (Mac, Linux).

    python -X utf8 tools/make_launcher.py [--port 5173] [--game game] [--dir .] [--serve tools/serve.mjs] [--label "..."] [--title "Играть"]

Зачем скрипт, а не файл руками: bat-файл с русским текстом работает, только если в нём переводы строк Windows (CRLF)
и первой идёт команда chcp 65001. Записанный обычным способом, он печатает кракозябры или ломается.
"""
import argparse
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def write_launchers(folder, title='Играть', port=5173, game='game', serve='tools/serve.mjs', label=None):
    """Пишет <title>.bat и <title>.command в папку folder. Пути game и serve — относительно этой папки."""
    label = label or 'Игра открывается в браузере. Это окно не закрывай, пока играешь.'
    win_serve = serve.replace('/', '\\')
    bat = '\r\n'.join([
        '@echo off',
        'chcp 65001 >nul',
        'cd /d "%~dp0"',
        'where node >nul 2>nul || (echo Не найдена программа Node.js. Поставь её с nodejs.org или попроси Claude. & pause & exit /b 1)',
        'echo ' + label,
        f'start "" http://localhost:{port}',
        f'node "{win_serve}" "{game}" {port}',
        'pause',
        '',
    ])
    bat_path = os.path.join(folder, title + '.bat')
    with open(bat_path, 'w', encoding='utf-8', newline='') as f:
        f.write(bat)
    sh = '\n'.join([
        '#!/bin/sh',
        'cd "$(dirname "$0")"',
        'command -v node >/dev/null 2>&1 || { echo "Не найдена программа Node.js: поставь её с nodejs.org"; exit 1; }',
        'echo "' + label + '"',
        f'(sleep 1; open "http://localhost:{port}" 2>/dev/null || xdg-open "http://localhost:{port}" 2>/dev/null) &',
        f'node "{serve}" "{game}" {port}',
        '',
    ])
    sh_path = os.path.join(folder, title + '.command')
    with open(sh_path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(sh)
    try:
        os.chmod(sh_path, 0o755)
    except OSError:
        pass
    return bat_path, sh_path


def main():
    ap = argparse.ArgumentParser(description='Файлы запуска игры двойным кликом')
    ap.add_argument('--port', type=int, default=5173)
    ap.add_argument('--game', default='game')
    ap.add_argument('--dir', default=ROOT)
    ap.add_argument('--serve', default='tools/serve.mjs')
    ap.add_argument('--label', default=None)
    ap.add_argument('--title', default='Играть')
    a = ap.parse_args()
    for p in write_launchers(a.dir, a.title, a.port, a.game, a.serve, a.label):
        print('создан', p)


if __name__ == '__main__':
    main()
