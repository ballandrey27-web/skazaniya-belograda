# -*- coding: utf-8 -*-
"""Озвучивает реплики игры бесплатным синтезом речи (библиотека edge-tts) и делает персонажам разные голоса через ffmpeg.

    python -X utf8 tools/make_voice.py [ключ ...] [--force] [--data game/src/data.js] [--out game/assets/voice]

Без ключей озвучивает все новые и изменённые реплики, с ключами — только названные. --force — переозвучить всё.

Реплики берутся из блока LINES в data.js:      h_start: ['hero', 'Всё. Я увольняюсь.'],
(или из JSON-файла того же вида, если --data указывает на .json: {"h_start": ["hero", "Всё. Я увольняюсь."]})
Голоса персонажей — в tools/voices.json:        "hero": ["ru-RU-DmitryNeural", "-4%", "-12Hz", 0.90, "bass=g=5:f=130"]
  голос, скорость, высота в синтезе, сдвиг тона в ffmpeg (1 = без сдвига, меньше — ниже и «крупнее»), доп. фильтры ffmpeg.
  Запись "_default" — для всех, кого нет в списке. Список голосов: python -m edge_tts --list-voices

Результат: <out>/<ключ>.mp3 и <out>/index.json (список готовых реплик: по нему игра знает, что загружать).
Сервис иногда не отдаёт звук: скрипт сам повторяет до 6 раз. Что так и не вышло, печатает в конце — запусти эти ключи ещё раз.
Нужны: pip install edge-tts, программа ffmpeg и интернет.
"""
import argparse
import asyncio
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_VOICE = ['ru-RU-DmitryNeural', '+0%', '+0Hz', 1.0, '']
LINE_RE = re.compile(r"""([A-Za-z_]\w*)\s*:\s*\[\s*(['"])(\w+)\2\s*,\s*(['"])((?:\\.|(?!\4).)*)\4\s*\]""", re.S)


def read_lines(path):
    if path.lower().endswith('.json'):
        data = json.load(open(path, encoding='utf-8'))
        return {k: (v[0], v[1]) for k, v in data.items()}
    src = open(path, encoding='utf-8').read()
    at = src.find('export const LINES')
    if at < 0:
        raise SystemExit(f'В {path} нет блока «export const LINES = {{ ... }};»')
    block = src[at:]
    end = block.find('\n};')
    block = block[:end if end >= 0 else None]
    out = {}
    for m in LINE_RE.finditer(block):
        text = re.sub(r'\\(.)', r'\1', m.group(5))
        out[m.group(1)] = (m.group(3), text)
    return out


async def synth(key, who, text, voices, out, tmp):
    import edge_tts
    voice, rate, pitch, shift, extra = voices.get(who) or voices.get('_default') or DEFAULT_VOICE
    raw = os.path.join(tmp, key + '.mp3')
    await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(raw)
    if os.path.getsize(raw) < 600:
        raise RuntimeError('пустой звук')
    af = []
    if abs(shift - 1) > 0.01:
        af.append(f'asetrate=24000*{shift},aresample=24000,atempo={1 / shift:.4f}')
    if extra:
        af.append(extra)
    af += ['highpass=f=70', 'loudnorm=I=-15:TP=-1.5:LRA=9']
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af', ','.join(af), '-ac', '1', '-ar', '44100',
                    '-b:a', '80k', os.path.join(out, key + '.mp3')], check=True)


async def main():
    ap = argparse.ArgumentParser(description='Озвучка реплик')
    ap.add_argument('keys', nargs='*')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--data', default=os.path.join(ROOT, 'game', 'src', 'data.js'))
    ap.add_argument('--out', default=os.path.join(ROOT, 'game', 'assets', 'voice'))
    ap.add_argument('--voices', default=os.path.join(ROOT, 'tools', 'voices.json'))
    a = ap.parse_args()
    if not shutil.which('ffmpeg'):
        raise SystemExit('Не найдена программа ffmpeg. Windows: winget install Gyan.FFmpeg (потом открыть новый терминал). macOS: brew install ffmpeg')
    try:
        import edge_tts  # noqa: F401
    except ImportError:
        raise SystemExit('Не хватает библиотеки: pip install edge-tts')
    voices = json.load(open(a.voices, encoding='utf-8')) if os.path.exists(a.voices) else {}
    lines = read_lines(a.data)
    if not lines:
        raise SystemExit('Реплик не найдено. Формат строки:  ключ: [\'кто\', \'текст\'],')
    tmp = os.path.join(a.out, '_tmp')
    os.makedirs(tmp, exist_ok=True)
    sums_path = os.path.join(a.out, '_sums.json')
    sums = json.load(open(sums_path, encoding='utf-8')) if os.path.exists(sums_path) else {}

    def stamp(key):
        who, text = lines[key]
        return hashlib.md5(json.dumps([who, text, voices.get(who) or voices.get('_default') or DEFAULT_VOICE],
                                      ensure_ascii=False).encode('utf-8')).hexdigest()

    unknown = [k for k in a.keys if k not in lines]
    if unknown:
        raise SystemExit(f'Нет таких реплик: {unknown}')
    want = a.keys or list(lines)
    failed = []
    for key in want:
        ready = os.path.exists(os.path.join(a.out, key + '.mp3')) and sums.get(key) == stamp(key)
        if ready and not a.force and not a.keys:
            continue
        who, text = lines[key]
        for attempt in range(6):
            try:
                await synth(key, who, text, voices, a.out, tmp)
                sums[key] = stamp(key)
                print('ok ', key, '—', text)
                break
            except Exception as e:  # сеть или сервис: пробуем ещё раз
                print('повтор', key, e)
                await asyncio.sleep(2 + attempt * 2)
        else:
            failed.append(key)
            print('НЕ ВЫШЛО', key)
    # реплики, которых больше нет в data.js, убираем: в архив игры не должно попадать лишнее
    for f in os.listdir(a.out):
        if f.endswith('.mp3') and f[:-4] not in lines:
            os.remove(os.path.join(a.out, f))
            sums.pop(f[:-4], None)
    done = sorted(f[:-4] for f in os.listdir(a.out) if f.endswith('.mp3'))
    json.dump(done, open(os.path.join(a.out, 'index.json'), 'w', encoding='utf-8'))
    json.dump(sums, open(sums_path, 'w', encoding='utf-8'))
    shutil.rmtree(tmp, ignore_errors=True)
    size = sum(os.path.getsize(os.path.join(a.out, k + '.mp3')) for k in done)
    print(f'Готово: {len(done)} реплик из {len(lines)}, {size / 1e6:.1f} МБ')
    if failed:
        print('Не вышли, запусти отдельно:  python -X utf8 tools/make_voice.py ' + ' '.join(failed))
        sys.exit(1)


if __name__ == '__main__':
    asyncio.run(main())
