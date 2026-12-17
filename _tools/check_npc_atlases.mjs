// Проверка NPC-атласов Белограда и Берёзовой околицы, а также походки
// однорядных NPC Янтарной дубравы (auka, hunter, beekeeper, mermaid).
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CHAR_DIR = path.join(ROOT, 'game', 'assets', 'chars');
const META = JSON.parse(fs.readFileSync(path.join(ROOT, 'game', 'assets', 'meta.json'), 'utf8'));

// ожидаемая высота первого кадра (idle) в пикселях
const CHARS = {
  elder: 154,
  herbalist: 157,
  girl: 158,
  widow: 147,
  smith: 145,
  storyteller: 159,
  miller: 162,
  bellringer: 158,
  merchant: 161,
  agafya: 143,
  frosya: 148,
  travnitsa: 145,
  clerk: 155,
  gordey: 153,
  susedko: 135,
  krupinka: 133,
  prokhor: 168,
  barin: 168,
  fisher: 154,
};

const errors = [];
const ok = (name, cond, detail) => {
  if (cond) {
    console.log(`  OK   ${name}${detail ? ' — ' + detail : ''}`);
  } else {
    errors.push(`${name}${detail ? ': ' + detail : ''}`);
    console.log(`  FAIL ${name}${detail ? ' — ' + detail : ''}`);
  }
};

function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 1, 4) !== 'PNG') return null;
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

console.log('Проверка NPC-атласов Белограда, околицы и Бережков');
console.log('='.repeat(38));

for (const [name, idle] of Object.entries(CHARS)) {
  const file = path.join(CHAR_DIR, name + '.png');
  const m = META.chars[name];
  ok(`${name}: файл`, fs.existsSync(file));
  if (!fs.existsSync(file) || !m) continue;

  const size = pngSize(file);
  ok(`${name}: лист 1092x728 (6x4 по 182)`, size && size.w === 1092 && size.h === 728,
    size ? `${size.w}x${size.h}` : 'не PNG');
  ok(`${name}: meta 6x4`, m.cols === 6 && m.rows === 4 && m.cell === 182,
    `cols=${m.cols} rows=${m.rows} cell=${m.cell}`);
  ok(`${name}: idle=${idle}`, m.idle === idle, `meta idle=${m.idle}`);

  const a = m.anims || {};
  ok(`${name}: walkDown/Up/Side по 6 кадров`,
    a.walkDown?.row === 0 && a.walkDown?.count === 6 &&
    a.walkUp?.row === 1 && a.walkUp?.count === 6 &&
    a.walkSide?.row === 3 && a.walkSide?.count === 6,
    `down=${a.walkDown?.row}, up=${a.walkUp?.row}, side=${a.walkSide?.row}`);
  ok(`${name}: есть run`, a.run?.row === 3 && a.run?.count === 6);
}

// Янтарная дубрава: пока однорядные полосы 11.12.2026 (5-6 поз в ряд).
// Ходьба и бег обязаны брать только кадры 0-1 (стойка + шаг), не все позы.
console.log('-'.repeat(34));
console.log('Янтарная дубрава (однорядные полосы, походка 0-1)');
const AMBER = { auka: 5, hunter: 6, beekeeper: 5, mermaid: 5 };
for (const [name, cols] of Object.entries(AMBER)) {
  const file = path.join(CHAR_DIR, name + '.png');
  const m = META.chars[name];
  ok(`amber ${name}: файл и meta`, fs.existsSync(file) && !!m);
  if (!fs.existsSync(file) || !m) continue;
  const size = pngSize(file);
  ok(`amber ${name}: полоса ${cols * 182}x182`, size && size.w === cols * 182 && size.h === 182,
    size ? `${size.w}x${size.h}` : 'не PNG');
  ok(`amber ${name}: meta ${cols}x1, idle=168`, m.cols === cols && m.rows === 1 && m.idle === 168,
    `cols=${m.cols} rows=${m.rows} idle=${m.idle}`);
  const a = m.anims || {};
  const walkOk = ['walkDown', 'walkUp', 'walkSide', 'run'].every(k =>
    a[k]?.row === 0 && a[k]?.count === 2);
  ok(`amber ${name}: ходьба/бег только кадры 0-1`, walkOk,
    `walkDown=${a.walkDown?.count}, walkUp=${a.walkUp?.count}, walkSide=${a.walkSide?.count}, run=${a.run?.count}`);
}

console.log('-'.repeat(34));
if (errors.length) {
  console.log(`Итог: ${errors.length} ошибок`);
  for (const e of errors) console.log('  -', e);
  process.exit(1);
}
console.log(`Итог: OK (${Object.keys(CHARS).length} атласов 6x4 + ${Object.keys(AMBER).length} полос дубравы, 0 ошибок)`);
