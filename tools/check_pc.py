# -*- coding: utf-8 -*-
"""Проверка компьютера одним запуском: какие программы уже стоят и какую графику потянет железо.

    python -X utf8 tools/check_pc.py          короткий отчёт простыми словами
    python -X utf8 tools/check_pc.py --json   то же в виде данных

Ничего не устанавливает и ничего не меняет, только читает. Итог делит компьютеры на три группы:
слабый (игра без картинок или на плоских картинках), обычный (плюс немного объёмных моделей),
сильный (любая графика, включая полное 3D с Blender).
"""
import importlib.util
import json
import os
import platform
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SYSTEM = platform.system()


def out_of(cmd, timeout=25):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, encoding='utf-8', errors='replace')
        return ((r.stdout or '') + (r.stderr or '')).strip()
    except Exception:
        return ''


def ram_gb():
    try:
        if SYSTEM == 'Windows':
            import ctypes

            class Mem(ctypes.Structure):
                _fields_ = [('dwLength', ctypes.c_ulong), ('dwMemoryLoad', ctypes.c_ulong),
                            ('ullTotalPhys', ctypes.c_ulonglong), ('ullAvailPhys', ctypes.c_ulonglong),
                            ('ullTotalPageFile', ctypes.c_ulonglong), ('ullAvailPageFile', ctypes.c_ulonglong),
                            ('ullTotalVirtual', ctypes.c_ulonglong), ('ullAvailVirtual', ctypes.c_ulonglong),
                            ('sullAvailExtendedVirtual', ctypes.c_ulonglong)]

            m = Mem()
            m.dwLength = ctypes.sizeof(Mem)
            ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
            return round(m.ullTotalPhys / 2 ** 30, 1)
        if SYSTEM == 'Darwin':
            return round(int(out_of(['sysctl', '-n', 'hw.memsize'])) / 2 ** 30, 1)
        for line in open('/proc/meminfo', encoding='utf-8'):
            if line.startswith('MemTotal'):
                return round(int(line.split()[1]) / 2 ** 20, 1)
    except Exception:
        pass
    return 0


def gpu_names():
    names = []
    if SYSTEM == 'Windows':
        txt = out_of(['powershell', '-NoProfile', '-Command', 'Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name }'])
        names = [x.strip() for x in txt.splitlines() if x.strip()]
    elif SYSTEM == 'Darwin':
        txt = out_of(['system_profiler', 'SPDisplaysDataType'])
        names = [x.split(':', 1)[1].strip() for x in txt.splitlines() if 'Chipset Model' in x]
        if not names and platform.machine() == 'arm64':
            names = ['Apple Silicon']
    else:
        txt = out_of(['lspci'])
        names = [x.split(':', 2)[-1].strip() for x in txt.splitlines() if re.search(r'VGA|3D controller|Display', x)]
    # виртуальные экраны удалённого доступа и заглушки не считаются
    return [n for n in names if not re.search(r'virtual|remote|basic render|basic display|displaylink|mirror|parsec|idd', n, re.I)]


def gpu_kind(names):
    text = ' / '.join(names)
    if re.search(r'nvidia|geforce|rtx|gtx|quadro|radeon\s*(rx|pro)|\barc\b|apple (m\d|silicon)', text, re.I):
        return 'отдельная'
    if text:
        return 'встроенная'
    return 'не определена'


def classify(ram, threads, kind):
    """Группа компьютера. Память считается с запасом: часть её система показывает занятой под видеокарту."""
    if (ram and ram < 7.5) or (threads and threads < 4) or (kind != 'отдельная' and ram and ram < 11.5):
        return 'слабый', 'лучше игра без картинок или на плоских картинках; объёмную графику и Blender не советовать'
    if ram >= 15 and kind == 'отдельная' and threads >= 8:
        return 'сильный', 'потянет любую графику, включая полное 3D с Blender'
    return 'обычный', 'плоские картинки уверенно; объёмные модели, если их немного; Blender поставить можно, но работать он будет небыстро'


def have(mod):
    return importlib.util.find_spec(mod) is not None


def first_line(text):
    return text.splitlines()[0].strip() if text else ''


def blender():
    run_py = os.path.join(HERE, 'blender', 'run.py')
    if not os.path.exists(run_py):
        return ''
    txt = out_of([sys.executable, '-X', 'utf8', run_py, '--find'])
    return '' if (not txt or 'не найден' in txt) else first_line(txt)


def main():
    node = first_line(out_of(['node', '-v'])) if shutil.which('node') else ''
    ffmpeg = first_line(out_of(['ffmpeg', '-version'])) if shutil.which('ffmpeg') else ''
    pics = [m for m, mod in (('pillow', 'PIL'), ('numpy', 'numpy'), ('scipy', 'scipy')) if not have(mod)]
    voice = ([] if have('edge_tts') else ['edge-tts']) + ([] if ffmpeg else ['ffmpeg'])
    bl = blender()
    ram = ram_gb()
    threads = os.cpu_count() or 0
    gpus = gpu_names()
    kind = gpu_kind(gpus)
    try:
        free = round(shutil.disk_usage(os.getcwd()).free / 2 ** 30)
    except Exception:
        free = 0

    level, advice = classify(ram, threads, kind)
    notes = []
    if free and free < 5:
        notes.append('на диске мало места (%d ГБ): Blender занимает около гигабайта, модели — по 30–40 МБ каждая' % free)
    if not bl:
        notes.append('Blender не найден в обычных местах. Он нужен только для полного 3D: спроси о нём на шаге графики (или сразу, если человек сам просит 3D) — возможно, он стоит в другой папке')
    if not gpus:
        notes.append('видеокарту определить не удалось: спроси человека, игровой у него компьютер или обычный ноутбук')

    data = {
        'programs': {'node': node, 'python': platform.python_version(), 'pictures_missing': pics, 'voice_missing': voice, 'blender': bl},
        'hardware': {'ram_gb': ram, 'cpu_threads': threads, 'gpu': gpus, 'gpu_kind': kind, 'disk_free_gb': free, 'system': SYSTEM},
        'level': level, 'advice': advice, 'notes': notes,
    }
    if '--json' in sys.argv:
        print(json.dumps(data, ensure_ascii=False, indent=1))
        return

    print('ПРОГРАММЫ')
    print('  Node.js (запуск игры):        ' + ('есть, ' + node if node else 'НЕТ — нужен сразу'))
    print('  Python (инструменты):         есть, ' + platform.python_version())
    print('  для нарезки картинок:         ' + ('есть' if not pics else 'нет: ' + ', '.join(pics) + ' — понадобится, когда появятся картинки'))
    print('  для озвучки реплик:           ' + ('есть' if not voice else 'нет: ' + ', '.join(voice) + ' — только если нужна озвучка'))
    print('  Blender (шагающие персонажи): ' + (bl if bl else 'не найден — только для полного 3D'))
    print('ЖЕЛЕЗО')
    print('  память: %s ГБ | процессор: %s потоков | видеокарта: %s (%s) | свободно на диске: %s ГБ'
          % (round(ram) or '?', threads or '?', ' / '.join(gpus) or '?', kind, free or '?'))
    print('ИТОГ: компьютер %s — %s.' % (level, advice))
    for n in notes:
        print('  заметка: ' + n)


if __name__ == '__main__':
    main()
