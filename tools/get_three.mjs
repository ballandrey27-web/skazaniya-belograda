// Скачивает three.js (один файл) и нужные дополнения в папку lib игры. Нужен только для 3D.
//   node tools/get_three.mjs [папка lib] [--bloom] [--force] [--base <адрес>]
// По умолчанию кладёт в game/lib. --bloom добавляет файлы свечения (EffectComposer, UnrealBloomPass).
// Версия закреплена: на ней проверен каркас игры. Без нужды не меняй.
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const VER = '0.170.0';
const HERE = fileURLToPath(new URL('.', import.meta.url));
const args = process.argv.slice(2);
const flag = n => args.includes(n);
const baseAt = args.indexOf('--base');
const custom = baseAt >= 0 ? args[baseAt + 1] : null;
const dirArg = args.find((a, i) => !a.startsWith('--') && i !== baseAt + 1);
const OUT = resolve(dirArg || join(HERE, '..', 'game', 'lib'));
const BASES = custom ? [custom.endsWith('/') ? custom : custom + '/']
  : [`https://cdn.jsdelivr.net/npm/three@${VER}/`, `https://unpkg.com/three@${VER}/`];

const FILES = {
  'build/three.module.min.js': 'three.module.min.js',
  'examples/jsm/loaders/GLTFLoader.js': 'jsm/loaders/GLTFLoader.js',
  'examples/jsm/utils/BufferGeometryUtils.js': 'jsm/utils/BufferGeometryUtils.js',
  'examples/jsm/utils/SkeletonUtils.js': 'jsm/utils/SkeletonUtils.js',
};
if (flag('--bloom')) {
  for (const f of ['postprocessing/EffectComposer.js', 'postprocessing/RenderPass.js', 'postprocessing/ShaderPass.js',
    'postprocessing/MaskPass.js', 'postprocessing/Pass.js', 'postprocessing/UnrealBloomPass.js', 'postprocessing/OutputPass.js',
    'shaders/CopyShader.js', 'shaders/LuminosityHighPassShader.js', 'shaders/OutputShader.js']) {
    FILES['examples/jsm/' + f] = 'jsm/' + f;
  }
}

async function get(path) {
  let last;
  for (const base of BASES) {
    try {
      const r = await fetch(base + path);
      if (!r.ok) throw new Error('ответ ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { last = e; }
  }
  throw last;
}

let fail = 0;
for (const [src, dst] of Object.entries(FILES)) {
  const to = join(OUT, dst);
  if (existsSync(to) && !flag('--force')) { console.log('уже есть  ' + dst); continue; }
  try {
    const data = await get(src);
    if (data.length < 500) throw new Error('файл подозрительно мал');
    await mkdir(dirname(to), { recursive: true });
    await writeFile(to, data);
    console.log('скачан    ' + dst + '  ' + Math.round(data.length / 1024) + ' КБ');
  } catch (e) {
    fail++;
    console.log('НЕ ВЫШЛО  ' + dst + ': ' + e.message);
  }
}
if (fail) {
  console.log('Не скачалось файлов: ' + fail + '. Проверь интернет и запусти ещё раз. Вручную: three@' + VER + ' с npm, файлы из списка в начале скрипта.');
  process.exit(1);
}
console.log('three.js ' + VER + ' лежит в ' + OUT);
