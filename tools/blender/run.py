# -*- coding: utf-8 -*-
"""Запуск Blender без окна, с пониженным приоритетом и ограничением потоков (чтобы компьютер не тормозил).

    python -X utf8 tools/blender/run.py <скрипт.py> [аргументы скрипта...]
    python -X utf8 tools/blender/run.py --find                       показать, какой Blender найден и сколько потоков
    python -X utf8 tools/blender/run.py --save "<путь к blender>" [потоки]   запомнить путь (и число потоков)

Где ищется Blender: переменная BLENDER -> tools/blender/blender.json -> команда blender -> обычные места установки.
Потоки: переменная BLENDER_THREADS -> blender.json -> 60% ядер процессора (на слабом компьютере поставь меньше).
Запускай по одному процессу за раз. Печатает только строки скрипта, начинающиеся с «## », и текст ошибок.
"""
import glob
import json
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CFG_PATH = os.path.join(HERE, 'blender.json')


def load_cfg():
    return json.load(open(CFG_PATH, encoding='utf-8')) if os.path.exists(CFG_PATH) else {}


def find_blender(cfg):
    cands = [os.environ.get('BLENDER'), cfg.get('path'), shutil.which('blender')]
    if sys.platform == 'win32':
        for base in {os.environ.get('ProgramFiles'), os.environ.get('ProgramW6432'), os.environ.get('LOCALAPPDATA')}:
            if base:
                cands += sorted(glob.glob(os.path.join(base, 'Blender Foundation', 'Blender*', 'blender.exe')), reverse=True)
                cands += sorted(glob.glob(os.path.join(base, 'Programs', 'Blender Foundation', 'Blender*', 'blender.exe')), reverse=True)
    elif sys.platform == 'darwin':
        cands += ['/Applications/Blender.app/Contents/MacOS/Blender',
                  os.path.expanduser('~/Applications/Blender.app/Contents/MacOS/Blender')]
    else:
        cands += ['/usr/bin/blender', '/snap/bin/blender', '/var/lib/flatpak/exports/bin/org.blender.Blender']
        cands += sorted(glob.glob(os.path.expanduser('~/blender*/blender')), reverse=True)
    for c in cands:
        if c and os.path.isfile(c):
            return c
    return None


def threads_of(cfg):
    n = os.environ.get('BLENDER_THREADS') or cfg.get('threads') or max(1, int((os.cpu_count() or 4) * 0.6))
    return str(int(n))


def main():
    cfg = load_cfg()
    args = sys.argv[1:]
    if not args:
        raise SystemExit(__doc__)
    if args[0] == '--save':
        if len(args) < 2 or not os.path.isfile(args[1]):
            raise SystemExit('Укажи существующий файл blender (blender.exe на Windows)')
        cfg['path'] = args[1]
        if len(args) > 2:
            cfg['threads'] = int(args[2])
        json.dump(cfg, open(CFG_PATH, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print('Запомнил:', cfg)
        return
    blender = find_blender(cfg)
    if args[0] == '--find':
        if not blender:
            print('Blender не найден')
            sys.exit(1)
        ver = subprocess.run([blender, '--version'], capture_output=True, text=True, encoding='utf-8', errors='replace').stdout.splitlines()
        print('Blender:', blender)
        print('Версия:', ver[0] if ver else '?', '| потоков:', threads_of(cfg), 'из', os.cpu_count())
        return
    if not blender:
        raise SystemExit('Blender не найден. Поставь его (Windows: winget install BlenderFoundation.Blender, macOS: brew install --cask blender) '
                         'или укажи путь:  python tools/blender/run.py --save "<путь к blender>"')
    script, rest = args[0], args[1:]
    cmd = [blender, '-b', '-t', threads_of(cfg), '--python-exit-code', '1', '--python', script, '--'] + rest
    kw = {}
    if sys.platform == 'win32':
        kw['creationflags'] = subprocess.BELOW_NORMAL_PRIORITY_CLASS
    else:
        kw['preexec_fn'] = lambda: os.nice(10)
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='replace', **kw)
    dump = 0
    for line in p.stdout:
        if line.startswith('## '):
            print(line[3:], end='', flush=True)
        elif 'Traceback' in line or 'Error' in line or dump > 0:
            if 'Traceback' in line or 'Error' in line:
                dump = max(dump, 14)
            print(line, end='', flush=True)
            dump -= 1
    sys.exit(p.wait())


if __name__ == '__main__':
    main()
