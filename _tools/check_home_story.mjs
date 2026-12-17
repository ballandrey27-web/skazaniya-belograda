// Проверка главы 2 «Первым в дом»: сцены, гиверы, выборы, награды и записи Летописи.
// Запуск из корня проекта: node _tools/check_home_story.mjs
import { HOME_STORY, NPCS, CHARMS, LORE, ZONES, PROPS } from '../game/src/data.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const gfxSrc = readFileSync(join(here, '../game/src/gfx3d.js'), 'utf8');
const propKeys = new Set();
const storyProps = new Set();

const errors = [];
const warns = [];
const ok = [];
const scenes = HOME_STORY.scenes;

ok.push(`сцен в главе: ${scenes.length}${scenes.length === 14 ? '' : ' (ожидалось 14)'}`);
if (scenes.length !== 14) errors.push(`в главе ${scenes.length} сцен, а должно быть 14`);

const ids = new Set();
const givers = new Set();
for (let i = 0; i < scenes.length; i++) {
  const sc = scenes[i];
  const tag = `${i + 1}. ${sc.id || '???'}`;
  if (!sc.id) errors.push(`${tag}: нет id`);
  else if (ids.has(sc.id)) errors.push(`${tag}: повторяется id сцены`);
  else ids.add(sc.id);
  if (!sc.title) errors.push(`${tag}: нет title`);
  if (!sc.place) errors.push(`${tag}: нет place`);
  if (!Array.isArray(sc.text) || !sc.text.length) errors.push(`${tag}: нет текста`);
  if (!sc.task) errors.push(`${tag}: нет task`);
  if (!sc.summary) errors.push(`${tag}: нет summary`);
  if (!sc.rewardLabel) warns.push(`${tag}: нет rewardLabel`);

  // Дело сцены: реальная точка в мире, а не только разговор с гивером.
  const st = sc.step;
  if (!st) errors.push(`${tag}: нет step — сцена осталась только диалогом`);
  else {
    if (!st.label) errors.push(`${tag}: у step нет label`);
    if (!st.goal) errors.push(`${tag}: у step нет goal`);
    if (!st.done) errors.push(`${tag}: у step нет done`);
    if (!st.prop) errors.push(`${tag}: у step нет prop — предмета в мире`);
    else {
      if (storyProps.has(st.prop)) errors.push(`${tag}: предмет «${st.prop}» повторяется у двух сцен`);
      storyProps.add(st.prop);
      const key = 'world/story_' + st.prop;
      propKeys.add(key);
      if (!gfxSrc.includes(`'${key}'`)) errors.push(`${tag}: в gfx3d.js нет модели ${key}`);
      if (PROPS[key] !== 1) errors.push(`${tag}: у ${key} должна быть высота 1 в PROPS`);
    }
    if (typeof st.x !== 'number' || typeof st.z !== 'number') errors.push(`${tag}: у step нет координат`);
    const zone = ZONES[4];
    if (Math.abs(st.x) > zone.halfW - 2 || Math.abs(st.z) > zone.halfH - 2) {
      errors.push(`${tag}: точка дела (${st.x}, ${st.z}) вне Бережков`);
    }
    const giver = NPCS[sc.who];
    if (giver && typeof st.x === 'number' && typeof st.z === 'number') {
      const d = Math.hypot(st.x - giver.x, st.z - giver.z);
      if (d < 1.2) errors.push(`${tag}: точка дела стоит вплотную к гиверу (${d.toFixed(1)} м)`);
      if (d > 16) warns.push(`${tag}: точка дела далеко от гивера (${d.toFixed(1)} м)`);
    }
  }

  const npc = NPCS[sc.who];
  if (!npc) errors.push(`${tag}: гивер «${sc.who}» не найден в NPCS`);
  else {
    if (npc.zone !== 4) errors.push(`${tag}: гивер «${sc.who}» стоит в зоне ${npc.zone}, а должен в Бережках (4)`);
    givers.add(sc.who);
  }
  if (!sc.whoName) errors.push(`${tag}: нет whoName`);

  if (!Array.isArray(sc.choices) || sc.choices.length < 2) errors.push(`${tag}: меньше двух выборов`);
  const optIds = new Set();
  for (const opt of sc.choices || []) {
    const ot = `${tag} → ${opt.id || '???'}`;
    if (!opt.id) errors.push(`${ot}: нет id выбора`);
    else if (optIds.has(opt.id)) errors.push(`${ot}: повторяется id выбора`);
    else optIds.add(opt.id);
    if (!opt.label) errors.push(`${ot}: нет label`);
    if (!opt.reply) errors.push(`${ot}: нет reply`);
    if (typeof opt.gems !== 'number' || opt.gems < 0) errors.push(`${ot}: некорректные gems`);
    if (!opt.charm) errors.push(`${ot}: нет оберега`);
    else if (!CHARMS[opt.charm]) errors.push(`${ot}: оберег «${opt.charm}» не найден в CHARMS`);
  }
}

const uniqueGivers = [...givers];
ok.push(`гиверов задействовано: ${uniqueGivers.length} (${uniqueGivers.join(', ')})`);
if (uniqueGivers.length !== 9) warns.push(`задействовано ${uniqueGivers.length} гиверов, ожидалось 9`);
ok.push(`дел-точек в мире: ${scenes.filter(s => s.step).length} из ${scenes.length}`);
ok.push(`уникальных предметов дел: ${storyProps.size} (${[...storyProps].join(', ')})`);

const charms = new Set(scenes.flatMap(sc => (sc.choices || []).map(o => o.charm)).filter(Boolean));
for (const id of charms) if (!CHARMS[id]) errors.push(`оберег «${id}» не найден в CHARMS`);
ok.push(`уникальных оберегов главы: ${charms.size}`);
if (charms.size !== 14) warns.push(`уникальных оберегов ${charms.size}, ожидалось 14`);

const sceneCharm = scenes.map(sc => (sc.choices || []).map(o => o.charm).filter(Boolean));
const mixed = sceneCharm.findIndex(list => new Set(list).size > 1);
if (mixed >= 0) errors.push(`сцена ${scenes[mixed].id}: разные выборы дают разные обереги`);

for (const id of ['berezhki', 'home', 'fourthstove']) if (!LORE[id]) errors.push(`в LORE нет записи «${id}»`);
if (LORE.berezhki && LORE.home && LORE.fourthstove) ok.push('записи Летописи berezhki / home / fourthstove существуют');
if (!HOME_STORY.intro || HOME_STORY.intro.length < 2) warns.push('короткое интро главы');
if (!HOME_STORY.endText) errors.push('нет финального текста главы');

console.log('Проверка главы «Первым в дом»');
console.log('================================');
for (const line of ok) console.log('  OK   ' + line);
for (const line of warns) console.log('  WARN ' + line);
for (const line of errors) console.log('  FAIL ' + line);
console.log('--------------------------------');
console.log(`Итог: ${errors.length ? 'FAIL' : 'OK'} (${errors.length} ошибок, ${warns.length} предупреждений)`);
process.exit(errors.length ? 1 : 0);
