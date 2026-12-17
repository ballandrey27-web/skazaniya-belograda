// Проверка завершаемости квестов: предметы, координаты, гиверы и требования.
// Запуск: node _tools/check_quests.mjs
// Скрипт читает game/src/data.js как ES-модуль и не зависит от браузера.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dataPath = resolve(here, '../game/src/data.js');
const src = await readFile(dataPath, 'utf8');
const dataUrl = 'data:text/javascript;base64,' + Buffer.from(src, 'utf8').toString('base64');
const { ZONES, MORAL, NPCS, QUESTS } = await import(dataUrl);

const errors = [];
const warnings = [];
const checks = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);
const pass = (msg) => checks.push(msg);

const questIds = new Set([...Object.keys(QUESTS), ...Object.keys(MORAL)]);
const specialGivers = new Set(['nest', 'leshy']); // гнездо-событие и босс, а не NPC
const items = [];
for (const z of ZONES) {
  for (const it of (z.questItems || [])) items.push({ ...it, zoneId: z.id, zone: z });
}

const segDist = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 0.0001;
  let t = ((px - ax) * dx + (pz - az) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
};

const riverDist = (x, z, river) => {
  const pts = river.pts || [];
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    best = Math.min(best, segDist(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  }
  return best;
};

function deepWater(zone, x, z) {
  for (const lake of (zone.lakes || [])) {
    if (Math.hypot(x - lake.x, z - lake.z) < (lake.r || 0)) return 'озеро';
  }
  for (const pond of (zone.ponds || [])) {
    if (Math.hypot(x - pond.x, z - pond.z) < (pond.r || 0)) return 'пруд';
  }
  for (const river of (zone.rivers || [])) {
    if (riverDist(x, z, river) < (river.w || 3) / 2) return 'река';
  }
  return null;
}

function nearCrossing(zone, x, z) {
  for (const b of (zone.bridges || [])) {
    if (Math.hypot(x - b.x, z - b.z) < (b.w || 2.6) / 2 + 1.2) return true;
  }
  for (const f of (zone.fords || [])) {
    if (Math.hypot(x - f.x, z - f.z) < (f.r || 2.4)) return true;
  }
  return false;
}

// 1. Уникальность и корректность предметов
const seenIds = new Set();
for (const it of items) {
  if (!it.id || !it.kind || !it.label) fail(`предмет без id/kind/label: ${JSON.stringify(it)}`);
  if (seenIds.has(it.id)) fail(`повторяющийся id квестового предмета: ${it.id}`);
  seenIds.add(it.id);
  if (!Number.isFinite(it.x) || !Number.isFinite(it.z)) fail(`${it.id}: нет координат x/z`);
  if (it.quest && !questIds.has(it.quest)) fail(`${it.id}: неизвестный квест «${it.quest}»`);
  if (it.quest && it.quest.startsWith('mq_') && !['active', 'ready', 'notDone'].includes(it.when)) {
    fail(`${it.id}: для морального квеста нужен when = active/ready/notDone`);
  }
}
pass(`предметов в zones[].questItems: ${items.length}`);

// 2. Координаты: внутри зоны, не в глубокой воде и не за краем
for (const it of items) {
  const z = it.zone;
  const margin = 2;
  if (Math.abs(it.x) > z.halfW - margin || Math.abs(it.z) > z.halfH - margin) {
    fail(`${it.id}: координаты (${it.x}, ${it.z}) слишком близко к краю зоны ${z.id}`);
  }
  const water = deepWater(z, it.x, it.z);
  if (water && !nearCrossing(z, it.x, it.z)) {
    fail(`${it.id}: лежит в воде (${water}) без моста/брода — (${it.x}, ${it.z})`);
  }
}
pass('координаты предметов проверены: край карты и глубокая вода');

// 3. Гиверы моральных квестов
for (const q of Object.values(MORAL)) {
  const npc = NPCS[q.who];
  if (!npc && !specialGivers.has(q.who)) {
    fail(`${q.id}: гивер «${q.who}» не найден в NPCS`);
    continue;
  }
  if (npc && npc.zone !== q.zone) {
    fail(`${q.id}: гивер ${q.who} в зоне ${npc.zone}, а квест — в зоне ${q.zone}`);
  }
}
pass('гиверы моральных квестов существуют и стоят в своих зонах');

// 4. Требования квестов к предметам
for (const q of [...Object.values(QUESTS), ...Object.values(MORAL)]) {
  const req = q.requires || {};
  for (const [kind, need] of Object.entries(req)) {
    const found = items.filter(i => i.kind === kind);
    if (found.length < need) {
      fail(`${q.id}: требует ${kind} ×${need}, а в мире найдено ${found.length}`);
    } else {
      pass(`${q.id}: ${kind} ×${need} — есть (${found.length})`);
    }
    const linked = found.filter(i => i.quest === q.id);
    const linkedToAny = found.some(i => i.quest && questIds.has(i.quest));
    if (linked.length === 0 && !linkedToAny) warn(`${q.id}: ни один предмет ${kind} не помечен quest: '${q.id}'`);
  }
}

// 5. Предметы, привязанные к квестам, должны быть кому-то нужны
for (const it of items) {
  if (!it.quest) continue;
  const owner = QUESTS[it.quest] || MORAL[it.quest];
  const needsIt = owner && (owner.requires || {})[it.kind];
  if (!needsIt && it.quest.startsWith('mq_')) {
    warn(`${it.id}: привязан к ${it.quest}, но в requires этого квеста нет ${it.kind}`);
  }
}

console.log('Проверка квестов');
console.log('================');
for (const line of checks) console.log('  OK   ' + line);
for (const line of warnings) console.log('  WARN ' + line);
for (const line of errors) console.log('  FAIL ' + line);
console.log('----------------');
console.log(`Итог: ${errors.length ? 'ОШИБКИ' : 'OK'} (${checks.length} проверок, ${warnings.length} предупреждений, ${errors.length} ошибок)`);

if (errors.length) process.exitCode = 1;
