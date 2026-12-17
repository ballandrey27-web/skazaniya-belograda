# -*- coding: utf-8 -*-
"""Собирает архив игры для itch.io (index.html лежит в корне архива) и заранее ловит типовые поломки.

    python -X utf8 tools/build_zip.py [--game game] [--name my-game] [--out dist] [--skip bot.js ...] [--check]

--name   имя архива: dist/<имя>-itch.zip (по умолчанию — имя папки проекта латиницей или game)
--skip   имена файлов или пути от корня игры, которые в архив не идут (по умолчанию bot.js);
         плоские картинки персонажей и объектов, у которых уже есть объёмная модель, пропускаются сами
--check  только проверка, архив не создаётся

Что проверяется (на своём компьютере всё работает, а на сайте ломается именно это):
  - РЕГИСТР БУКВ: в коде написано assets/Hero.png, а файл называется hero.png. Windows это прощает, сайт нет;
  - путь начинается с «/» — на сайте игра лежит не в корне, такой путь уведёт мимо;
  - адреса http(s):// в коде — игра не должна ничего тянуть со стороны;
  - имена файлов не латиницей или с пробелами; пределы itch.io по числу и размеру файлов.
"""
import argparse
import json
import os
import re
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEXT = ('.html', '.js', '.mjs', '.css')
REF = re.compile(r"""(['"`(])((?:\.{0,2}/)?[\w\-./ %]+?\.(?:png|webp|jpe?g|gif|svg|mp3|ogg|wav|glb|gltf|bin|json|js|mjs|css|woff2?|ttf|mp4|webm))\1?(?=['"`)?#])""", re.I)
LIMIT_FILES, LIMIT_ONE, LIMIT_ALL = 1000, 200e6, 500e6      # пределы itch.io для игр в браузере (перепроверь на их странице)


def latin_name(s):
    s = re.sub(r'[^A-Za-z0-9_-]+', '-', s).strip('-').lower()
    return s or 'game'


def check(game, files):
    """Возвращает (ошибки, предупреждения)."""
    errors, warns = [], []
    real = set(files)
    lower = {}
    for f in files:
        lower.setdefault(f.lower(), f)
    if 'index.html' not in real:
        errors.append('в папке игры нет index.html (на itch.io он должен лежать в корне архива)')
    for rel in files:
        if not re.fullmatch(r'[A-Za-z0-9_\-./]+', rel):
            warns.append(f'имя файла не латиницей или с пробелом: {rel}')
        if not rel.lower().endswith(TEXT):
            continue
        try:
            src = open(os.path.join(game, rel), encoding='utf-8').read()
        except UnicodeDecodeError:
            continue
        if '/lib/' in '/' + rel:          # чужие библиотеки не разбираем
            continue
        here = os.path.dirname(rel)
        if rel.lower().endswith(('.js', '.mjs')):
            src = re.sub(r'(^|\s)//[^\n]*', r'\1', src)        # комментарии не проверяем
        tops = {f.split('/')[0] for f in files if '/' in f}
        for m in re.finditer(r"""(?:src|href)\s*=\s*['"](/[^/'"][^'"]*)['"]|(?:fetch|import|from|url)\s*\(?\s*['"`](/[^/'"`][^'"`]*)['"`]""", src):
            errors.append(f'{rel}: путь от корня сайта «{m.group(1) or m.group(2)}» — убери первую косую черту')
        for m in re.finditer(r"""['"`(](https?://[^'"`)\s]+)""", src):
            url = m.group(1)
            if 'w3.org' in url or 'localhost' in url:
                continue
            warns.append(f'{rel}: внешний адрес {url[:70]} — без интернета или при блокировке игра это не получит')
        for m in REF.finditer(src):
            ref = m.group(2).split('?')[0]
            if '${' in ref or ref.startswith('http') or '%' in ref:
                continue
            if not ref.startswith('.') and ref.split('/')[0] not in tops and '/' in ref:
                continue                                        # имя из importmap (three/addons/...), а не путь к файлу
            # модули и стили ищутся от своего файла, остальное (fetch, картинки из кода) — от index.html
            bases = [here, ''] if rel.lower().endswith(('.js', '.mjs', '.css')) else [here]
            hit = None
            for b in bases:
                cand = os.path.normpath(os.path.join(b, ref)).replace(os.sep, '/')
                if cand in real:
                    hit = cand
                    break
                if cand.lower() in lower:
                    hit = ('case', cand, lower[cand.lower()])
            if isinstance(hit, tuple):
                errors.append(f'{rel}: регистр букв не совпадает — в коде «{hit[1]}», файл называется «{hit[2]}»')
            elif hit is None and '/' in ref and not ref.startswith('..'):
                warns.append(f'{rel}: упомянут файл «{ref}», которого нет (если путь собирается по частям — это нормально)')
    return errors, sorted(set(warns))


def main():
    ap = argparse.ArgumentParser(description='Архив игры для itch.io')
    ap.add_argument('--game', default='game')
    ap.add_argument('--name', default=None)
    ap.add_argument('--out', default='dist')
    ap.add_argument('--skip', nargs='*', default=['bot.js'])
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    game = os.path.join(ROOT, a.game)
    if not os.path.isdir(game):
        raise SystemExit(f'Нет папки игры: {game}')
    skip_names = {s for s in a.skip if '/' not in s}
    skip_paths = {s for s in a.skip if '/' in s}
    man_path = os.path.join(game, 'assets', 'models', 'manifest.json')
    if os.path.exists(man_path):
        man = json.load(open(man_path, encoding='utf-8'))
        skip_paths |= {f'assets/chars/{n}.webp' for n in man.get('chars', {})}
        skip_paths |= {f'assets/{k}.webp' for k in man.get('props', {})}
    files = []
    for dp, dn, fns in os.walk(game):
        dn[:] = [d for d in dn if not d.startswith(('.', '_'))]
        for f in fns:
            rel = os.path.relpath(os.path.join(dp, f), game).replace(os.sep, '/')
            if f in skip_names or rel in skip_paths or f.startswith('.') or f in ('Thumbs.db', '_sums.json'):
                continue
            files.append(rel)
    files.sort()
    errors, warns = check(game, files)
    sizes = {f: os.path.getsize(os.path.join(game, f)) for f in files}
    total = sum(sizes.values())
    if len(files) > LIMIT_FILES:
        errors.append(f'файлов {len(files)}, itch.io принимает до {LIMIT_FILES}')
    for f, s in sizes.items():
        if s > LIMIT_ONE:
            errors.append(f'{f}: {s / 1e6:.0f} МБ, один файл должен быть до {LIMIT_ONE / 1e6:.0f} МБ')
    if total > LIMIT_ALL:
        errors.append(f'всё вместе {total / 1e6:.0f} МБ, предел {LIMIT_ALL / 1e6:.0f} МБ')
    for w in warns:
        print('  внимание:', w)
    for e in errors:
        print('  ОШИБКА:', e)
    big = sorted(sizes.items(), key=lambda t: -t[1])[:5]
    print(f'{len(files)} файлов, {total / 1e6:.1f} МБ без сжатия. Самые тяжёлые: ' + ', '.join(f'{f} {s / 1e6:.1f} МБ' for f, s in big))
    if errors:
        print('Архив не собран: сначала исправь ошибки.')
        sys.exit(1)
    if a.check:
        print('Проверка пройдена.')
        return
    name = latin_name(a.name or os.path.basename(ROOT))
    out_dir = a.out if os.path.isabs(a.out) else os.path.join(ROOT, a.out)
    os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, name + '-itch.zip')
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for rel in files:
            z.write(os.path.join(game, rel), rel)
    print(f'Готово: {out}  ({os.path.getsize(out) / 1e6:.1f} МБ)')


if __name__ == '__main__':
    main()
