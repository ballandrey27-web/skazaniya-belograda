# -*- coding: utf-8 -*-
"""Замораживает принятую версию игры в отдельной папке: «версияN» со своим запуском, портом и архивом.

    python -X utf8 tools/freeze_version.py "что нового в этой версии" [--game game] [--name my-game] [--port 5173]

Делает: версияN/game (копия), версияN/serve.mjs, «Играть (версия N).bat» и «.command»
(порт = порт рабочей копии + N, чтобы старые версии запускались рядом с рабочей), архив для itch.io и «Что это.txt».
Замороженные папки потом не трогают: по ним видно, как игра росла, и к любой можно вернуться.
"""
import argparse
import datetime
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from make_launcher import write_launchers  # noqa: E402


def main():
    ap = argparse.ArgumentParser(description='Заморозка версии игры')
    ap.add_argument('what', help='коротко: что нового в этой версии')
    ap.add_argument('--game', default='game')
    ap.add_argument('--name', default=None)
    ap.add_argument('--port', type=int, default=5173, help='порт рабочей копии; версия N получит порт + N')
    a = ap.parse_args()
    game = os.path.join(ROOT, a.game)
    if not os.path.exists(os.path.join(game, 'index.html')):
        raise SystemExit(f'В {game} нет index.html')
    nums = [int(m.group(1)) for d in os.listdir(ROOT) for m in [re.fullmatch(r'версия(\d+)', d)] if m]
    n = max(nums, default=0) + 1
    port = a.port + n
    dst = os.path.join(ROOT, f'версия{n}')
    os.makedirs(dst)
    shutil.copytree(game, os.path.join(dst, 'game'), ignore=shutil.ignore_patterns('_tmp', '.*'))
    shutil.copy2(os.path.join(HERE, 'serve.mjs'), os.path.join(dst, 'serve.mjs'))
    today = datetime.date.today().strftime('%d.%m.%Y')
    write_launchers(dst, f'Играть (версия {n})', port, 'game', 'serve.mjs',
                    f'Версия {n} от {today}. Это окно не закрывай, пока играешь.')
    name = (a.name or re.sub(r'[^A-Za-z0-9_-]+', '-', os.path.basename(ROOT)).strip('-').lower() or 'game') + f'-v{n}'
    r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(HERE, 'build_zip.py'), '--game', os.path.join(f'версия{n}', 'game'),
                        '--name', name, '--out', f'версия{n}'], cwd=ROOT)
    with open(os.path.join(dst, 'Что это.txt'), 'w', encoding='utf-8-sig') as f:
        f.write(f'Версия {n} игры, какой она была {today}.\n{a.what}\n\n'
                f'Запуск: двойной клик по «Играть (версия {n}).bat» (на Mac — файл .command).\n'
                'Папка сохранена, чтобы видеть, как игра менялась, и чтобы к ней можно было вернуться. Ничего в ней не меняется.\n'
                + (f'{name}-itch.zip — та же версия, упакованная для itch.io.\n' if r.returncode == 0 else
                   'Архив для itch.io не собрался: проверка нашла ошибки (запусти tools/build_zip.py и посмотри).\n'))
    print(f'Заморожено: версия{n}, порт {port}' + ('' if r.returncode == 0 else ' (архив не собран, см. ошибки выше)'))


if __name__ == '__main__':
    main()
