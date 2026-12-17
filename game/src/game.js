// Логика игры: Белоград, сюжетная завязка, NPC и заказы, вытянутые зоны с дорогой, рывок и прокачка.
import { HEROES, FOES, UPGRADES, NPCS, ZONES, LINES, CHARS, NAMES, BARK, LORE, CHARMS, MORAL, PROPS, HOME_STORY } from './data.js';
import { sfx, playVoice } from './audio.js';

const SAVE_KEY = 'belograd_save_v2';

// Плоские спрайты построек «стоят» и уходят вглубь на h·sin(46°):
// эти коэффициенты задают коллайдер по всей нарисованной площади.
const FLAT_DEPTH = Math.sin(46 * Math.PI / 180);
const FLAT_WIDE = { mill: 0.85, barn: 1.19, cart: 1.4, well: 0.84, smithy: 1.0, elderhouse: 1.19, campfire: 1.15, house: 1.14, big_house: 1.18 };

function defaultQuests() {
  return { elder: 'new', herbalist: 'new', merchantTalked: false, guideTalked: false, thyme: 0, amulet: false, leshy: false };
}

function defaultMq() {
  const m = {};
  for (const id of Object.keys(MORAL)) m[id] = { state: 'new', choice: null };
  return m;
}

function defaultStory() {
  return { idx: 0, started: false, done: false, choices: {}, steps: {} };
}

function loadSave() {
  const base = { gems: 0, bestZone: 0, wins: 0, introSeen: false, dashTipSeen: false, upg: { dmg: 0, hp: 0, mag: 0 }, heroId: 'cat_bayun', quests: defaultQuests(), lore: { belograd: true }, charms: {}, bestiary: {}, mq: defaultMq(), fates: {}, flags: {}, story: defaultStory() };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const p = JSON.parse(raw);
    const mq = defaultMq();
    for (const id of Object.keys(mq)) if (p.mq && p.mq[id]) mq[id] = { state: p.mq[id].state || 'new', choice: p.mq[id].choice || null };
    return {
      gems: Number(p.gems) || 0,
      bestZone: Number(p.bestZone) || 0,
      wins: Number(p.wins) || 0,
      introSeen: !!p.introSeen,
      dashTipSeen: !!p.dashTipSeen,
      heroId: HEROES[p.heroId]?.unlocked ? p.heroId : 'cat_bayun',
      upg: { dmg: Number(p.upg?.dmg) || 0, hp: Number(p.upg?.hp) || 0, mag: Number(p.upg?.mag) || 0 },
      quests: { ...defaultQuests(), ...(p.quests || {}) },
      lore: { belograd: true, ...(p.lore || {}) },
      charms: { ...(p.charms || {}) },
      bestiary: { ...(p.bestiary || {}) },
      mq,
      fates: { ...(p.fates || {}) },
      flags: { ...(p.flags || {}) },
      story: (() => {
        const idx = Math.max(0, Math.min(HOME_STORY.scenes.length, Number(p.story?.idx) || 0));
        return {
          idx,
          started: !!p.story?.started || idx > 0,
          done: !!p.story?.done || idx >= HOME_STORY.scenes.length,
          choices: { ...(p.story?.choices || {}) },
          steps: { ...(p.story?.steps || {}) },
        };
      })(),
    };
  } catch (e) { return base; }
}

function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch (e) { /* закрытое хранилище */ }
}

// Полный сброс: новая игра с самого начала (кнопка на титуле)
export function resetGame() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* закрытое хранилище */ }
  location.reload();
}

export const G = {
  mode: 'title',            // title -> play -> won | over
  save: loadSave(),
  zoneIdx: 0,
  zoneCleared: true,
  worldRev: 0,
  introOpen: false,
  shopOpen: false,
  journalOpen: false,
  hudOpen: true,            // нижняя панель (жизнь/добыча) — всегда под рукой, P скрывает
  journalTab: 'story',      // story | quests | fates | bestiary | lore | help
  explored: {},             // туман миникарты: что уже пройдено в каждой зоне
  dialog: null,             // { npcId, speaker, role, text, choices: [{ label, action }] }
  units: [], foes: [], npcs: [], critters: [], picks: [], projectiles: [], statics: [], colliders: [],
  fx: [],
  hero: null, run: 0, runGems: 0, abilityCd: 0, dashCd: 0, jumpCd: 0, bubble: null, lowSaid: false,
  waystoneCd: 0, waystoneNear: false,
  zoneSplash: null,         // { title, sub, t } — крупная надпись при входе в зону
  toast: null,              // { text, t } — короткая подсказка внизу экрана
  danger: null,             // { t, ready } — сейчас бьёт босс, пора уклоняться
  barkDwell: 0, barkNpc: null, barkCd: 0, gateWarnCd: 0,
  waterSaid: false, waterHintT: 0, fordSaid: false,
  input: { held: false, px: 0, py: 0, pid: -1, downT: 0, up: 0, down: 0, left: 0, right: 0, keys: false },
};

const rand = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const zone = () => ZONES[G.zoneIdx] || ZONES[0];

// Зоны открываются по мере прохождения: без победы над Лешим в Бережки не попасть.
export function zoneUnlocked(idx) {
  if (idx <= 1) return true;
  const f = G.save.flags || {};
  if (idx === 2) return !!f.clearedBirch || G.save.wins > 0;
  if (idx === 3) return !!f.clearedAmber || G.save.wins > 0;
  if (idx === 4) return G.save.wins > 0 || !!G.save.story?.started;
  return false;
}

export function zoneLockReason(idx) {
  if (idx === 2) return 'Сначала очисти Берёзовую околицу от проказников';
  if (idx === 3) return 'Сначала очисти Янтарную дубраву';
  if (idx === 4) return 'Бережки откроются после победы над Лешим в Древнем капище';
  return 'Дорога ещё закрыта';
}

export function upgradeCost(key) {
  const u = UPGRADES[key], lvl = G.save.upg[key] || 0;
  const disc = G.save.flags?.smithDiscount ? 2 : 0;
  return Math.max(1, u.baseCost + lvl * u.stepCost - disc);
}

export function buyUpgrade(key) {
  const u = UPGRADES[key], lvl = G.save.upg[key] || 0;
  if (!u || lvl >= u.maxLvl) return false;
  const cost = upgradeCost(key);
  if (G.save.gems < cost) return false;
  G.save.gems -= cost;
  G.save.upg[key] = lvl + 1;
  if (G.save.flags?.smithDiscount) G.save.flags.smithDiscount = false;
  writeSave();
  applyHeroStats();
  if (G.hero && key === 'hp') G.hero.hp = Math.min(G.hero.maxHp, G.hero.hp + u.perLvl);
  sfx('coin');
  return true;
}

export function selectHero(id) {
  if (!HEROES[id]?.unlocked) return false;
  G.save.heroId = id;
  writeSave();
  sfx('ui');
  return true;
}

export function closeIntro() {
  G.introOpen = false;
  G.save.introSeen = true;
  writeSave();
  sfx('ui');
  say('hub');
}

export function setShop(open) {
  if (open && !zone().safe) return;
  G.shopOpen = !!open;
  if (open) G.dialog = null;
  sfx('ui');
}

export function closeDialog() {
  G.dialog = null;
  sfx('ui');
}

// ---------- Летопись, подсказки и журнал заданий ----------
export function openJournal(tab = G.journalTab || 'story') {
  if (G.mode !== 'play') return;
  G.journalOpen = true;
  G.journalTab = tab;
  G.dialog = null;
  G.shopOpen = false;
  G.hero.moveTo = null; G.hero.target = null;
  sfx('ui');
}

export function closeJournal() {
  G.journalOpen = false;
  sfx('ui');
}

// Нижняя панель со здоровьем и добычей: по умолчанию спрятана, P открывает.
export function toggleHud() {
  if (G.mode !== 'play' || G.dialog || G.shopOpen || G.introOpen || G.journalOpen) return;
  G.hudOpen = !G.hudOpen;
  sfx('ui');
}

export function setJournalTab(tab) {
  G.journalTab = tab;
  sfx('ui');
}

export function toast(text, dur = 3.2) {
  G.toast = { text, t: dur };
}

// ---------- Моральные заказы: состояния, выборы и награды ----------
const mqOf = (id) => G.save.mq[id] || (G.save.mq[id] = { state: 'new', choice: null });

function setMqState(id, state, choice) {
  const m = mqOf(id);
  m.state = state;
  if (choice !== undefined) m.choice = choice;
  if (choice) G.save.fates[id] = choice;
  G.save.mq[id] = m;
  writeSave();
}

function giveCharm(id) {
  if (!CHARMS[id]) return false;
  if (G.save.charms[id]) { toast('Этот оберег уже есть у тебя', 2.6); return false; }
  G.save.charms[id] = true;
  writeSave();
  applyHeroStats();
  if (G.hero) G.hero.hp = Math.min(G.hero.maxHp, G.hero.hp + 10);
  sfx('ui');
  toast('Оберег: «' + CHARMS[id].name + '» — ' + CHARMS[id].desc, 4.5);
  return true;
}

function addGems(n) {
  if (!n) return;
  G.save.gems += n;
  if (n > 0) G.runGems += n;
  writeSave();
  sfx('coin');
}

function spendGems(n) {
  if (G.save.gems < n) { toast('Не хватает самоцветов: нужно ' + n + ' ◆', 2.8); return false; }
  G.save.gems -= n;
  writeSave();
  return true;
}

function ensureQuestItem(id) {
  const qi = (zone().questItems || []).find(q => q.id === id);
  if (qi && !G.picks.some(p => p.id === id)) G.picks.push({ ...qi });
}

// Виден ли квестовый предмет в текущем состоянии мира.
// Проверка общая для спавна и для инструмента _tools/check_quests.mjs.
function questItemVisible(qi) {
  if (!qi.quest) return true;
  if (qi.quest.startsWith('mq_')) {
    const s = mqOf(qi.quest).state;
    if (qi.when === 'active') return s === 'active';
    if (qi.when === 'ready') return s === 'ready';
    return s !== 'done';
  }
  const q = G.save.quests;
  if (qi.quest === 'q_elder') return !(q.amulet || q.elder === 'done');
  if (qi.quest === 'q_herbs') return q.herbalist !== 'done' && (q.thyme || 0) < 3;
  return true;
}

function finishFate(id, choiceLabel) {
  say('fatesTip');
  toast('Судьба записана: ' + choiceLabel, 3.6);
}

// ---------- Глава 2 «Первым в дом»: сцены, выборы и продвижение ----------
function storyState() {
  if (!G.save.story || typeof G.save.story !== 'object') G.save.story = defaultStory();
  if (typeof G.save.story.idx !== 'number') G.save.story.idx = 0;
  if (!G.save.story.choices || typeof G.save.story.choices !== 'object') G.save.story.choices = {};
  if (!G.save.story.steps || typeof G.save.story.steps !== 'object') G.save.story.steps = {};
  return G.save.story;
}

// Дело текущей сцены выполнено? Только после него гивер показывает моральный выбор.
export function storyStepDone(scene) {
  const s = storyState();
  return !scene || !!s.steps[scene.id];
}

// Точка действия текущей сцены: один золотой знак в мире. Выполненные и чужие точки убираем.
function ensureStoryStep() {
  if (G.zoneIdx !== 4) return;
  const sc = storyScene();
  const s = storyState();
  for (let i = G.picks.length - 1; i >= 0; i--) {
    const p = G.picks[i];
    if (p.kind !== 'story') continue;
    if (!sc || p.storyStep !== sc.id || s.steps[sc.id]) G.picks.splice(i, 1);
  }
  if (!sc || !sc.step || s.steps[sc.id]) return;
  if (G.picks.some(p => p.kind === 'story' && p.storyStep === sc.id)) return;
  G.picks.push({
    kind: 'story', storyStep: sc.id, label: sc.step.label,
    x: sc.step.x, z: sc.step.z, done: sc.step.done,
  });
}

function completeStoryStep(p) {
  const sc = HOME_STORY.scenes.find(s => s.id === p.storyStep);
  if (!sc || !G.hero) return;
  const s = storyState();
  s.started = true;
  s.steps[sc.id] = true;
  writeSave();
  toast(p.done || `Дело сделано: ${sc.step.label}. Вернись к ${sc.whoName}.`, 4.6);
  sfx('ui');
}

export function storyScene() {
  const s = storyState();
  if (s.done) return null;
  return HOME_STORY.scenes[s.idx] || null;
}

export function storyProgress() {
  const s = storyState();
  return { done: Math.min(s.idx, HOME_STORY.scenes.length), total: HOME_STORY.scenes.length, finished: !!s.done, started: !!s.started };
}

// Все сцены главы и их состояние — для журнала «Первым в дом» и списка заказов
export function storyLog() {
  const s = storyState();
  return HOME_STORY.scenes.map((sc, index) => {
    const choiceId = s.choices[sc.id] || null;
    const opt = sc.choices.find(o => o.id === choiceId) || null;
    const passed = s.done || index < s.idx;
    const state = passed ? 'Выполнено' : index === s.idx ? (s.started ? 'В работе' : 'Новый заказ') : 'Впереди';
    return {
      ...sc, index, state,
      choice: choiceId, choiceLabel: opt ? opt.label : '', choiceDesc: opt ? opt.desc : '',
      stepDone: !!s.steps[sc.id],
      open: passed || index === s.idx,
    };
  });
}

const STORY_NPC = new Set(HOME_STORY.scenes.map(s => s.who));

function openStoryDialog(npcId, scene) {
  const npc = NPCS[npcId] || {};
  const s = storyState();
  s.started = true;
  writeSave();
  unlockLore('berezhki');
  ensureStoryStep();
  const stepDone = storyStepDone(scene);
  const lead = scene.text.join('\n\n');
  if (!stepDone && scene.step) {
    // Сначала настоящее дело в мире: гивер объясняет, что искать, и не даёт моральный выбор.
    G.dialog = {
      npcId, speaker: npc.name || scene.whoName, role: `${scene.place} • ${npc.role || 'Бережки'}`,
      text: `${lead}\n\n— Сначала дело: ${scene.step.goal}. Ищи золотой знак на земле — он укажет место.`,
      choices: [{ label: 'Понял, иду', fn: () => { G.dialog = null; toast(scene.step.goal, 4.2); } }],
    };
    sfx('ui');
    return;
  }
  const doneLine = stepDone && scene.step ? `\n\n— Дело сделано: ${scene.step.done}` : '';
  G.dialog = {
    npcId, speaker: npc.name || scene.whoName, role: `${scene.place} • ${npc.role || 'Бережки'}`,
    text: lead + doneLine + `\n\n${scene.summary}`,
    choices: scene.choices.map(opt => ({
      label: opt.label,
      fn: () => storyChoice(scene, opt, npcId),
    })),
  };
  sfx('ui');
}

function storyChoice(scene, opt, npcId) {
  const s = storyState();
  s.started = true;
  // Моральный выбор открывается только после дела в мире.
  if (scene.step && !s.steps[scene.id]) {
    openStoryDialog(npcId, scene);
    return;
  }
  s.steps[scene.id] = true;
  s.choices[scene.id] = opt.id;
  G.save.fates['story_' + scene.id] = opt.id;
  if (opt.gems) addGems(opt.gems);
  if (opt.charm && CHARMS[opt.charm]) giveCharm(opt.charm);
  if (G.hero && opt.hp) G.hero.hp = Math.min(G.hero.maxHp, G.hero.hp + opt.hp);
  s.idx = Math.min(HOME_STORY.scenes.length, s.idx + 1);
  if (s.idx >= HOME_STORY.scenes.length) {
    s.done = true;
    addGems(10);
    unlockLore('home');
    unlockLore('fourthstove');
  }
  writeSave();
  ensureStoryStep();
  const next = s.done ? null : HOME_STORY.scenes[s.idx];
  const nextGoal = next ? (next.step?.goal || next.task) : '';
  const tail = next
    ? `\n\n— Дальше: «${next.title}». ${nextGoal}`
    : `\n\n${HOME_STORY.endText}`;
  if (s.done) say('storyDone');
  const npc = NPCS[npcId] || {};
  const gain = [];
  if (opt.gems) gain.push('+' + opt.gems + ' ◆');
  if (opt.charm && CHARMS[opt.charm]) gain.push('оберег «' + CHARMS[opt.charm].name + '»');
  if (opt.hp) gain.push('+' + opt.hp + ' HP');
  if (s.done) gain.push('глава пройдена');
  G.dialog = {
    npcId, speaker: npc.name || scene.whoName,
    role: next ? 'Выбор записан' : 'Глава пройдена',
    text: opt.reply + tail,
    choices: [{ label: next ? 'Дальше: ' + next.whoName + ' →' : 'Закончить главу', fn: () => { G.dialog = null; if (next) toast(nextGoal, 4.4); } }],
  };
  toast('Выбор записан' + (gain.length ? ': ' + gain.join(' • ') : '') + (next ? ' • Дальше: ' + next.whoName : ''), 4.2);
  sfx('ui');
}

function storyAside(npcId) {
  const npc = NPCS[npcId] || {};
  const s = storyState();
  const scene = storyScene();
  let text;
  if (s.done) text = 'Глава «Первым в дом» уже пройдена. Бережки помнят кота, который чинил печь и слушал половицы.';
  else if (!s.started) text = 'Сначала найди Агафью у её избы на юге Бережков. Она расскажет, с чего начать.';
  else if (scene) {
    const done = storyStepDone(scene);
    text = done
      ? `Сейчас не до меня. ${scene.whoName} ждёт тебя: дело сделано, пора решать. Ищи зелёный «?».`
      : `Сейчас не до меня. Сначала дело: ${scene.step?.goal || scene.task} Потом вернись к ${scene.whoName}.`;
  }
  else text = 'Иди по деревне. Кто-нибудь да позовёт.';
  G.dialog = {
    npcId, speaker: npc.name || 'Бережки', role: npc.role || 'Житель Бережков',
    text,
    choices: [{ label: 'Хорошо', fn: () => { G.dialog = null; } }],
  };
  sfx('ui');
}

// Вода: реки и озёра замедляют героя, но мосты позволяют пройти сухими лапами
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 0.0001;
  let t = ((px - ax) * dx + (pz - az) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

function riverDist(x, z, river) {
  const pts = river.pts || [];
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = segDist(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

// Мост — проходимый настил над водой (прямоугольник с учётом поворота)
function onBridge(x, z) {
  for (const b of (zone().bridges || [])) {
    const dx = x - b.x, dz = z - b.z;
    const c = Math.cos(b.yaw || 0), s = Math.sin(b.yaw || 0);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) < (b.w || 2.6) * 0.5 + 0.5 && Math.abs(lz) < (b.halfLen || 2.75)) return true;
  }
  return false;
}

// Скрытый брод: мелкое место, которого нет на карте
function onFord(x, z) {
  for (const f of (zone().fords || [])) {
    if (Math.hypot(x - f.x, z - f.z) < (f.r || 2.4)) return true;
  }
  return false;
}

// Глубокая вода: озёра, пруды и реки
function isDeep(x, z) {
  const zn = zone();
  for (const l of (zn.lakes || [])) if (Math.hypot(x - l.x, z - l.z) < l.r - 0.4) return true;
  for (const p of (zn.ponds || [])) if (Math.hypot(x - p.x, z - p.z) < p.r - 0.35) return true;
  for (const r of (zn.rivers || [])) if (riverDist(x, z, r) < r.w * 0.5 - 0.2) return true;
  return false;
}

// Куда нельзя ступить: глубокая вода без моста или брода
function inWater(x, z) {
  if (onBridge(x, z) || onFord(x, z)) return false;
  return isDeep(x, z);
}

// Ближайший сухой берег — аварийный выход, если Кот всё-таки оказался в глубокой воде
function nearestShore(x, z) {
  const zn = zone();
  for (let r = 0.5; r <= 12; r += 0.5) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.283;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (Math.abs(px) > zn.halfW - 0.6 || Math.abs(pz) > zn.halfH - 0.6) continue;
      if (!isDeep(px, pz) && !(zn.bridges || []).some(b => Math.hypot(px - b.x, pz - b.z) < 2.2)) return { x: px, z: pz };
    }
  }
  return { x: zn.spawn.x, z: zn.spawn.z };
}

// Рядом ли шумит глубокая вода — для первой подсказки у реки
function nearDeepWater(x, z) {
  for (let a = 0; a < 8; a++) {
    if (isDeep(x + Math.cos(a * 0.785) * 3, z + Math.sin(a * 0.785) * 3)) return true;
  }
  return false;
}

function crossingPoints() {
  const zn = zone(), out = [];
  for (const b of (zn.bridges || [])) out.push({ x: b.x, z: b.z });
  for (const f of (zn.fords || [])) out.push({ x: f.x, z: f.z });
  return out;
}

function crossesWater(x0, z0, x1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.ceil(d / 0.6));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (inWater(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return true;
  }
  return false;
}

function nearCrossing(x, z) {
  return crossingPoints().some(c => Math.hypot(c.x - x, c.z - z) < 2.2);
}

function bestCrossing(x0, z0, x1, z1) {
  let best = null, bs = Infinity;
  for (const c of crossingPoints()) {
    const s = Math.hypot(c.x - x0, c.z - z0) + Math.hypot(x1 - c.x, z1 - c.z)
      + (crossesWater(x0, z0, c.x, c.z) ? 12 : 0);
    if (s < bs) { bs = s; best = c; }
  }
  return best && bs < 140 ? best : null;
}

// Герой сам обходит воду: сначала к ближайшему мосту или броду
function viaTarget(u, tx, tz) {
  if (u.kind !== 'hero') return { x: tx, z: tz };
  if (nearCrossing(u.x, u.z) || !crossesWater(u.x, u.z, tx, tz)) { u.via = null; return { x: tx, z: tz }; }
  if (!u.via || Math.hypot(u.via.x - u.x, u.via.z - u.z) < 0.9) {
    u.via = bestCrossing(u.x, u.z, tx, tz);
    if (!u.via) waterHint();
  }
  return u.via || { x: tx, z: tz };
}

function waterHint() {
  if (G.waterHintT > 0) return;
  G.waterHintT = 6;
  toast('Глубокая вода не пускает: ищите мост или брод', 3);
}

function winGame() {
  G.save.wins++;
  G.save.quests.leshy = true;
  G.save.bestZone = Math.max(G.save.bestZone, G.zoneIdx);
  G.save.flags.clearedShrine = true;
  G.save.flags.homeOpen = true;
  writeSave();
  G.mode = 'won';
  sfx('win');
  say('win');
}

// Гнездо шишиги: встреча-выбор в овраге Берёзовой околицы
function openNestDialog() {
  G.dialog = {
    npcId: 'nest', speaker: 'Шишига-мать', role: 'Хранительница гнезда',
    text: 'Не подходи!.. А, это ты, кот. Видишь — детёныши голодны. Я таскала вещи не из злобы, а чтобы накормить их. Прогонишь нас — они не выживут.',
    choices: [
      { label: 'Оставить еду и уйти (−5 ◆)', fn: () => {
        if (!spendGems(5)) return;
        setMqState('mq_nest', 'done', 'feed');
        giveCharm('charm_root');
        finishFate('mq_nest', 'детёнышей накормили');
        G.dialog = { npcId: 'nest', speaker: 'Шишига-мать', role: 'Хранительница гнезда', text: 'Доброе у тебя сердце, кот. Возьми корень-хранитель — пусть и тебя греет. Лес тебя не забудет.', choices: [{ label: 'Растите здоровыми.', fn: () => { G.dialog = null; } }] };
      } },
      { label: 'Прогнать шишигу силой (+5 ◆)', fn: () => {
        setMqState('mq_nest', 'done', 'drive');
        addGems(5);
        G.save.flags.forestGrief = (G.save.flags.forestGrief || 0) + 1;
        writeSave();
        finishFate('mq_nest', 'шишигу прогнали силой');
        G.dialog = { npcId: 'nest', speaker: 'Шишига-мать', role: 'Хранительница гнезда', text: 'Холодно тебе будет в этом лесу… Детёныши, бежим!', choices: [{ label: 'Пусть уходят.', fn: () => { G.dialog = null; } }] };
      } },
    ],
  };
  sfx('ui');
}

// Список моральных заказов и сделанных выборов — для вкладки «Судьбы»
export function fatesLog() {
  const old = Object.values(MORAL).map(q => {
    const m = mqOf(q.id);
    const opt = q.options.find(o => o.id === m.choice) || null;
    return { ...q, state: m.state, choice: m.choice, choiceLabel: opt ? opt.label : '', choiceDesc: opt ? opt.desc : '' };
  });
  const home = storyLog().map(sc => ({
    id: 'story_' + sc.id, giver: sc.whoName, title: `${sc.index + 1}. ${sc.title}`,
    zone: 4, summary: sc.summary, state: sc.choice ? 'done' : sc.state === 'В работе' ? 'ready' : 'new',
    choice: sc.choice, choiceLabel: sc.choiceLabel, choiceDesc: sc.choiceDesc,
  }));
  return [...old, ...home];
}

// Бестиарий: запись открывается, только когда Кот действительно встретил нечисть
// (зверь заметил героя или был побеждён), а не при входе в зону.
export function markBestiary(kind, killed) {
  if (!FOES[kind]) return false;
  if (!G.save.bestiary) G.save.bestiary = {};
  const b = G.save.bestiary[kind] || (G.save.bestiary[kind] = { seen: 0, kills: 0 });
  let fresh = false;
  if (killed) { b.kills = (b.kills || 0) + 1; if (!b.seen) fresh = true; b.seen = 1; }
  else if (!b.seen) { b.seen = 1; fresh = true; }
  return fresh;
}

export function bestiaryLog() {
  const b = G.save.bestiary || {};
  return Object.entries(FOES).map(([id, f]) => ({
    id, name: f.name, desc: f.desc || '', tip: f.tip || '', where: f.where || '',
    seen: b[id]?.seen || 0, kills: b[id]?.kills || 0,
    hp: f.hp, dmg: f.dmg, speed: f.speed, gems: f.gems, boss: !!f.boss,
    kind: f.boss ? 'Босс' : f.ranged ? 'Дальний бой' : 'Ближний бой',
  }));
}

export function unlockLore(id) {
  if (!LORE[id] || G.save.lore[id]) return false;
  G.save.lore[id] = true;
  G.save.gems += 1;
  writeSave();
  toast('Летопись пополнилась: «' + LORE[id].title + '» (+1 ◆)', 4);
  return true;
}

// Все заказы Главы 1 и их состояние — для журнала
export function questLog() {
  const q = G.save.quests;
  const state = (s) => s === 'done' ? 'Выполнено' : s === 'found' ? 'Готово к сдаче' : s === 'active' ? 'В работе' : 'Новый заказ';
  return [
    ...storyLog().map(sc => ({
      id: sc.id, who: `${sc.whoName} • ${sc.place}`, title: `${sc.index + 1} / 14. ${sc.title}`,
      state: sc.state, reward: sc.rewardLabel || 'Оберег главы',
      desc: sc.choiceLabel ? `${sc.choiceLabel}. ${sc.choiceDesc}` : sc.summary,
    })),
    {
      id: 'q_elder', who: 'Староста Мирослав', title: 'Ведьмачий заказ: Амулет Мельника',
      state: state(q.elder), reward: '8 ◆ или 6 ◆ у Мельника',
      desc: q.elder === 'new'
        ? 'Поговорите со Старостой на площади Белограда (жёлтый «!»).'
        : q.elder === 'active'
          ? 'Амулет лежит на Берёзовой околице, справа от тропы.'
          : q.elder === 'found'
            ? 'Решите, кому отдать Амулет: Старосте за награду или Мельнику как память.'
            : 'Смута улеглась — обоз снова в пути.',
    },
    {
      id: 'q_herbs', who: 'Травница Злата', title: 'Лунный Тимьян для Златы',
      state: state(q.herbalist), reward: '+10 ◆',
      desc: q.herbalist === 'new'
        ? 'Поговорите с Травницей Златой у Алтаря на площади.'
        : q.herbalist === 'active'
          ? `Соберите светящийся Тимьян в Янтарной дубраве: ${Math.min(3, q.thyme || 0)} / 3.`
          : q.herbalist === 'found'
            ? 'Отнесите три пучка Тимьяна Злате в Белоград.'
            : 'Отвар сварен — Злата благодарна.',
    },
    {
      id: 'q_leshy', who: 'Лесовичок Аука', title: 'Смута в Древнем капище',
      state: q.leshy ? 'Выполнено' : (G.zoneIdx === 3 ? 'В работе' : 'Впереди'), reward: '+15 ◆',
      desc: q.leshy
        ? 'Буйный Леший усмирён, Лунный Жёлудь вернулся в рощу.'
        : 'Пробейтесь к Древнему капищу и усмирите Буйного Лешего. Красный круг = удар: уходите рывком (Shift / ⚡).',
    },
    ...Object.values(MORAL).filter(t => t.id !== 'mq_amulet' && mqOf(t.id).state !== 'new').map(t => {
      const m = mqOf(t.id);
      const opt = t.options.find(o => o.id === m.choice);
      return {
        id: t.id, who: t.giver, title: t.title,
        state: m.state === 'done' ? 'Выполнено' : m.state === 'ready' ? 'Готово к решению' : 'В работе',
        reward: opt ? 'Выбор сделан' : 'Выбор впереди',
        desc: m.state === 'done' && opt ? opt.label + '. ' + opt.desc : t.summary,
      };
    }),
  ];
}

export function npcBadge(npcId) {
  const scene = storyScene();
  if (scene && scene.who === npcId) return storyStepDone(scene) ? '?' : '!';
  if (!G.save.story?.started && npcId === 'agafya') return '!';
  if (STORY_NPC.has(npcId)) return '';
  const q = G.save.quests;
  if (npcId === 'elder') return q.elder === 'found' ? '?' : (q.elder === 'new' ? '!' : '');
  if (npcId === 'herbalist') return q.herbalist === 'found' ? '?' : (q.herbalist === 'new' ? '!' : '');
  if (npcId === 'merchant') return !q.merchantTalked ? '!' : '';
  if (npcId === 'guide') return !q.guideTalked ? '!' : '';
  if (npcId === 'mermaid') return G.save.flags.mermaid ? '' : '!';
  const byWho = {
    girl: 'mq_grain', widow: 'mq_refugees', smith: 'mq_smith', miller: 'mq_miller', hunter: 'mq_poacher', beekeeper: 'mq_bees',
    storyteller: 'mq_gusli', bellringer: 'mq_bell', fisher: 'mq_blesna',
  };
  const qid = byWho[npcId];
  if (qid) {
    const m = mqOf(qid);
    return m.state === 'new' ? '!' : m.state === 'ready' ? '?' : '';
  }
  return '';
}

export function talkTo(npcId) {
  const npc = NPCS[npcId];
  if (!npc) return;
  const q = G.save.quests;
  G.shopOpen = false;
  G.hero.moveTo = null; G.hero.target = null;

  // Глава 2: жители Бережков ведут свою линию, не смешиваясь с заказами Белограда
  if (STORY_NPC.has(npcId)) {
    const scene = storyScene();
    if (scene && scene.who === npcId) openStoryDialog(npcId, scene);
    else storyAside(npcId);
    return;
  }

  if (npcId === 'elder') {
    if (q.elder === 'new') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Здравствуй, Кот-Баюн! Смута в лесу не даёт покоя обозам: шишиги стащили Амулет Мельника и унесли его на Берёзовую околицу. Возьмёшься за заказ?',
        choices: [
          { label: 'Берусь! Найду Амулет (Награда: +8 ◆)', fn: () => { q.elder = 'active'; writeSave(); G.dialog = null; } },
          { label: 'Расскажи про Лешего', fn: () => {
            G.dialog.text = 'Леший никогда не был злым — он хранитель Солнечной Яви. Но кто-то унёс его Лунный Жёлудь, и от тревоги дух бросается на каждого. Усмири его по-доброму!';
            G.dialog.choices = [{ label: 'Ясно, иду к камню!', fn: () => { q.elder = 'active'; writeSave(); G.dialog = null; } }];
          }},
        ],
      };
    } else if (q.elder === 'found') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Амулет Мельника!.. Погоди, Баюн. Мельник Добрыня сам просил вернуть его — это память о жене. Но городу нужен оберег против Смуты. Решай: отдать мне или отнести ему?',
        choices: [
          { label: 'Отдать Старосте (+8 ◆)', fn: () => {
            q.elder = 'done'; G.save.fates.q_amulet = 'elder'; addGems(8); setMqState('mq_amulet', 'done', 'elder'); writeSave();
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Мудро. Белоград не забудет. Вот восемь самоцветов — и пусть оберег хранит город.', choices: [{ label: 'Быть добру!', fn: () => { G.dialog = null; } }] };
          } },
          { label: 'Вернуть Мельнику', fn: () => {
            q.elder = 'done'; G.save.fates.q_amulet = 'miller'; G.save.flags.amuletToMiller = true; setMqState('mq_amulet', 'done', 'miller'); writeSave();
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Понимаю… Сердце старого мельника дороже каменной площади. Отнеси ему амулет — а я придумаю другой оберег для города.', choices: [{ label: 'Так и сделаю.', fn: () => { G.dialog = null; } }] };
          } },
        ],
      };
    } else if (q.elder === 'active') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Подойди к древнему обелиску на севере лагеря — он укажет тропу на Берёзовую околицу. Амулет Мельника лежит на поляне.',
        choices: [{ label: 'Иду!', fn: () => { G.dialog = null; } }],
      };
    } else {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Белоград в безопасности благодаря тебе, Баюн. Новые тропы уже зовут!',
        choices: [{ label: 'Быть добру!', fn: () => { G.dialog = null; } }],
      };
    }
  } else if (npcId === 'herbalist') {
    if (q.herbalist === 'new') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Приветствую, котик! Алтарь рядом усиливает тебя за самоцветы. А если принесёшь из Янтарной дубравы 3 пучка Лунного Тимьяна — одарю тебя ещё десятком самоцветов!',
        choices: [
          { label: 'Соберу Тимьян! (Награда: +10 ◆)', fn: () => { q.herbalist = 'active'; writeSave(); G.dialog = null; } },
          { label: 'Открыть Алтарь улучшений', fn: () => { q.herbalist = 'active'; writeSave(); G.dialog = null; setShop(true); } },
        ],
      };
    } else if (q.herbalist === 'found') {
      q.herbalist = 'done';
      G.save.gems += 10; G.runGems += 10;
      writeSave();
      sfx('coin');
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Свежий Лунный Тимьян — чудесно пахнет! Вот твои 10 самоцветов, смело вкладывай их в Алтарь перед походом к Лешему!',
        choices: [
          { label: 'Открыть Алтарь', fn: () => { G.dialog = null; setShop(true); } },
          { label: 'До встречи!', fn: () => { G.dialog = null; } },
        ],
      };
    } else {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: `Собрано Тимьяна: ${q.thyme} из 3. Ищи светящиеся сине-зелёные кустики в Янтарной дубраве (Зона 2). Заглянешь к Алтарю?`,
        choices: [
          { label: 'Открыть Алтарь', fn: () => { G.dialog = null; setShop(true); } },
          { label: 'Позже', fn: () => { G.dialog = null; } },
        ],
      };
    }
  } else if (npcId === 'merchant') {
    const first = !q.merchantTalked;
    if (first) { q.merchantTalked = true; G.save.gems += 2; G.runGems += 2; writeSave(); sfx('coin'); }
    G.dialog = {
      npcId, speaker: npc.name, role: npc.role,
      text: (first ? 'Слава лесным богам, кто-то пришёл! Держи 2 самоцвета на удачу. ' : '') +
        'Шишиги опрокинули мою телегу и потащили Амулет Мельника в чащу справа от тропы. Расчисти дорогу до северного обелиска — и тропа в Янтарную дубраву откроется!',
      choices: [{ label: 'Осмотрю поляну справа!', fn: () => { G.dialog = null; } }],
    };
  } else if (npcId === 'guide') {
    const first = !q.guideTalked;
    if (first) { q.guideTalked = true; G.save.gems += 2; G.runGems += 2; writeSave(); sfx('coin'); }
    G.dialog = {
      npcId, speaker: npc.name, role: npc.role,
      text: (first ? 'Тише, котик… Возьми 2 самоцвета от доброго духа. ' : '') +
        'Дальше — Древнее капище. Леший замахивается сильно: когда под ногами вспыхнет КРАСНЫЙ КРУГ, сразу жми рывок (Shift или ⚡), чтобы отскочить!',
      choices: [{ label: 'Запомню! Спасибо, Аука.', fn: () => { G.dialog = null; } }],
    };
  } else if (npcId === 'girl') {
    const m = mqOf('mq_grain');
    if (m.state === 'new') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Кот-Баюн! У нас сгорела пекарня, и мама плачет. На Берёзовой околице потерялся мешок муки — я видела, как его утащили к старой телеге. Найдёшь?',
        choices: [
          { label: 'Найду мешок муки', fn: () => { setMqState('mq_grain', 'active'); G.dialog = null; toast('Ясна ждёт: мешок муки на Берёзовой околице', 3.4); } },
          { label: 'Сначала спрошу Старосту', fn: () => { G.dialog = null; } },
        ],
      };
    } else if (m.state === 'active') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Мешок лежит у старой телеги на Берёзовой околице, справа от тропы. Только… купец Еремей уже обещал за него двенадцать самоцветов. Ты ведь не отдашь ему?',
        choices: [{ label: 'Я найду мешок', fn: () => { G.dialog = null; } }],
      };
    } else if (m.state === 'ready') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Ты нашёл!.. Мама сможет испечь хлеб. А купец даёт двенадцать самоцветов. Решай, Баюн: семья или деньги?',
        choices: [
          { label: 'Отдать муку семье', fn: () => {
            setMqState('mq_grain', 'done', 'family'); giveCharm('charm_shawl'); finishFate('mq_grain', 'муку отдали семье');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Спасибо! Мама велела отдать тебе свой платок-оберег. Пусть он греет тебя в дороге.', choices: [{ label: 'Тёплого хлеба вам!', fn: () => { G.dialog = null; } }] };
          } },
          { label: 'Продать муку купцу (+12 ◆)', fn: () => {
            setMqState('mq_grain', 'done', 'sell'); addGems(12); finishFate('mq_grain', 'муку продали купцу');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Ах… ну ладно. Двенадцать самоцветов — это много. Мы справимся. Наверное.', choices: [{ label: 'Прости, Ясна.', fn: () => { G.dialog = null; } }] };
          } },
        ],
      };
    } else {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: G.save.fates.mq_grain === 'family'
          ? 'Спасибо, Баюн! Хлеб получился на славу. Возьми краюху в дорогу — и помни, что мы тебя ждём.'
          : 'Мы справляемся потихоньку. Мама говорит, добрые дела возвращаются. Только не сразу.',
        choices: [{ label: 'Будь здорова, Ясна.', fn: () => { G.dialog = null; } }],
      };
    }
  } else if (npcId === 'miller') {
    const m = mqOf('mq_miller');
    if (G.save.flags.amuletToMiller && !G.save.flags.millerPaid) {
      G.save.flags.millerPaid = true; addGems(6); writeSave();
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Амулет… Спасибо, Баюн. Это память о моей жене, а не городская побрякушка. Возьми шесть самоцветов — и знай: мельница тебя не забудет.',
        choices: [{ label: 'Носи с честью, Добрыня.', fn: () => { G.dialog = null; } }],
      };
    } else if (m.state === 'new') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Жернова встали: нужно крепкое бревно, иначе муки не будет. Рядом стоит старая священная берёза — да только рука не поднимается. А можно поискать сухое дерево в чаще.',
        choices: [
          { label: 'Срубить священную берёзу (+8 ◆)', fn: () => {
            addGems(8); G.save.flags.forestGrief = (G.save.flags.forestGrief || 0) + 1; writeSave();
            setMqState('mq_miller', 'done', 'sacred'); finishFate('mq_miller', 'священную берёзу срубили');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Спасибо!.. Только ветер в роще теперь злой. Надеюсь, лес простит нас обоих.', choices: [{ label: 'Дорога зовёт.', fn: () => { G.dialog = null; } }] };
          } },
          { label: 'Искать сухое бревно (честный путь)', fn: () => {
            setMqState('mq_miller', 'active'); ensureQuestItem('log'); G.dialog = null;
            toast('Добрыня ждёт: сухое бревно в дальнем углу околицы', 3.6);
          } },
        ],
      };
    } else if (m.state === 'active') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Сухое бревно лежит в дальнем углу околицы — там, где лес смыкается с оврагом. Берёзу не трогай, ладно?',
        choices: [{ label: 'Найду.', fn: () => { G.dialog = null; } }],
      };
    } else if (m.state === 'ready') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Вот это бревно! Крепкое, сухое — жернова запоют. Держи пять самоцветов и мой старый уголёк-оберег: пусть греет.',
        choices: [{ label: 'Пусть мельница крутится.', fn: () => { giveCharm('charm_hearth'); addGems(5); setMqState('mq_miller', 'done', 'dry'); finishFate('mq_miller', 'нашли сухое бревно — роща цела'); G.dialog = null; } }],
      };
    } else {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: G.save.fates.mq_miller === 'sacred'
          ? 'Мельница мелет, да только в роще тихо стало. Иногда я слышу, как берёза плачет во сне.'
          : 'Мельница мелет, берёза шумит, мука белая. Спасибо тебе, Баюн.',
        choices: [{ label: 'Доброй муки!', fn: () => { G.dialog = null; } }],
      };
    }
  } else if (npcId === 'widow') {
    const m = mqOf('mq_refugees');
    if (m.state === 'new') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Слышал? Из дальней деревни пришли погорельцы, спят в сенях. Совет даст им угол, если кто-то заплатит десять самоцветов. Мне нечем, Баюн.',
        choices: [
          { label: 'Отдать 10 ◆ на кров', fn: () => {
            if (!spendGems(10)) { G.dialog = null; return; }
            setMqState('mq_refugees', 'done', 'help'); giveCharm('charm_hearth'); finishFate('mq_refugees', 'погорельцам дали кров');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Вот это сердце! Погорельцы будут спать в тепле. Возьми мой оберег — он хранит дом.', choices: [{ label: 'Тепла вашему дому.', fn: () => { G.dialog = null; } }] };
          } },
          { label: 'Пусть решает совет (+5 ◆)', fn: () => {
            setMqState('mq_refugees', 'done', 'refuse'); addGems(5); finishFate('mq_refugees', 'помощь оставили совету');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Совет даст пять самоцветов за хлопоты. Погорельцы подождут… Надеюсь, недолго.', choices: [{ label: 'Мне пора.', fn: () => { G.dialog = null; } }] };
          } },
        ],
      };
    } else {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: G.save.fates.mq_refugees === 'help'
          ? 'Погорельцы уже помогают по двору. Добро, оно всегда возвращается хлебом.'
          : 'Погорельцы греются у чужого очага. Совет тянет. Ну да что теперь.',
        choices: [{ label: 'Береги их, Лада.', fn: () => { G.dialog = null; } }],
      };
    }
  } else if (npcId === 'smith') {
    const m = mqOf('mq_smith');
    if (m.state === 'new') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Горн погас — уголь кончился. Купец просит шесть самоцветов. Или… в священной роще ещё тлеют старые угли. Лес, конечно, обидится.',
        choices: [
          { label: 'Купить уголь у купца (−6 ◆)', fn: () => {
            if (!spendGems(6)) { G.dialog = null; return; }
            G.save.flags.smithDiscount = true; writeSave();
            setMqState('mq_smith', 'done', 'buy'); finishFate('mq_smith', 'уголь купили честно');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Вот это по-доброму! За это скину два самоцвета с ближайшего улучшения у Алтаря.', choices: [{ label: 'Ковать на славу!', fn: () => { G.dialog = null; } }] };
          } },
          { label: 'Взять жар из священной рощи', fn: () => {
            addGems(6); G.save.flags.forestGrief = (G.save.flags.forestGrief || 0) + 1; writeSave();
            setMqState('mq_smith', 'done', 'grove'); finishFate('mq_smith', 'взяли жар из священной рощи');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Горн горит!.. Только дым горчит. На вот шесть самоцветов — и не серчай, если лес начнёт ворчать.', choices: [{ label: 'Куй, пока горячо.', fn: () => { G.dialog = null; } }] };
          } },
        ],
      };
    } else {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: G.save.fates.mq_smith === 'buy'
          ? 'Уголь есть, горн поёт, скидка твоя в силе. Заходи перед походом.'
          : 'Горн горячий, да дым горький. Лес такие вещи помнит дольше людей.',
        choices: [{ label: 'До встречи.', fn: () => { G.dialog = null; } }],
      };
    }
  } else if (npcId === 'hunter') {
    const m = mqOf('mq_poacher');
    if (m.state === 'new') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Тише!.. Я ставил силки в заповедной роще. Дети голодные, сам понимаешь. Аука узнает — выгонит. Покроешь меня? Или расскажешь? Или выкупишь силки за восемь самоцветов?',
        choices: [
          { label: 'Покрыть ловчего (+4 ◆)', fn: () => {
            addGems(4); setMqState('mq_poacher', 'done', 'cover'); giveCharm('charm_arrow'); finishFate('mq_poacher', 'ловчего покрыли');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Спасибо, друг! Возьми мой меткий наконечник. Только… если Аука спросит, ты меня не видел.', choices: [{ label: 'Не видел.', fn: () => { G.dialog = null; } }] };
          } },
          { label: 'Рассказать Ауке', fn: () => {
            setMqState('mq_poacher', 'done', 'tell'); addGems(6); finishFate('mq_poacher', 'правду рассказали Ауке');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Ну вот… Я знал. Аука уже прислал шесть самоцветов за правду. Дети как-нибудь перебьются. Иди, не трави душу.', choices: [{ label: 'Так будет честнее.', fn: () => { G.dialog = null; } }] };
          } },
          { label: 'Выкупить силки (−8 ◆)', fn: () => {
            if (!spendGems(8)) { G.dialog = null; return; }
            setMqState('mq_poacher', 'done', 'pay'); giveCharm('charm_arrow'); finishFate('mq_poacher', 'силки выкупили — лес цел, дети сыты');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Вот это по-человечески! Силки сниму, дети будут сыты, а лес — цел. Возьми наконечник, он меткий.', choices: [{ label: 'Больше не ставь в роще.', fn: () => { G.dialog = null; } }] };
          } },
        ],
      };
    } else {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: G.save.fates.mq_poacher === 'tell'
          ? 'Аука выгнал меня из дубравы. Дети плачут, но, может, он и прав. Лес — не наш сарай.'
          : 'Силки сняты. Дети сыты. Спасибо, что не прошёл мимо.',
        choices: [{ label: 'Береги детей.', fn: () => { G.dialog = null; } }],
      };
    }
  } else if (npcId === 'beekeeper') {
    const m = mqOf('mq_bees');
    if (m.state === 'new') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Беда, Баюн: пчёлы болеют, улей гаснет. Травы для лечения стоят восемь самоцветов. Или… сжечь улей, пока мор не пошёл по дубраве.',
        choices: [
          { label: 'Заплатить за травы (−8 ◆)', fn: () => {
            if (!spendGems(8)) { G.dialog = null; return; }
            setMqState('mq_bees', 'done', 'heal'); giveCharm('charm_honey'); finishFate('mq_bees', 'улей вылечили');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Слышишь? Пчёлы загудели! Дубрава будет медовой ещё сто лет. Возьми медовый оберег — он греет сердце.', choices: [{ label: 'Пусть гудит!', fn: () => { G.dialog = null; } }] };
          } },
          { label: 'Сжечь больной улей (+10 ◆)', fn: () => {
            setMqState('mq_bees', 'done', 'burn'); addGems(10); G.save.flags.forestGrief = (G.save.flags.forestGrief || 0) + 1; writeSave(); finishFate('mq_bees', 'улей сожгли');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Мор остановлен… Но как тихо стало. Вот десять самоцветов. Мёда в этом году не будет.', choices: [{ label: 'Тишина пройдёт.', fn: () => { G.dialog = null; } }] };
          } },
        ],
      };
    } else {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: G.save.fates.mq_bees === 'heal'
          ? 'Пчёлы носят мёд, дубрава цветёт. Заходи за ложкой мёда, Баюн.'
          : 'Улей сгорел. Пчёлы не вернулись. Но мор не пошёл дальше — и на том спасибо.',
        choices: [{ label: 'До встречи, Тихон.', fn: () => { G.dialog = null; } }],
      };
    }
  } else if (npcId === 'mermaid') {
    const mood = G.save.flags.mermaid;
    if (!mood) {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Подойди ближе, кот-обережник… Я Весняна, хозяйка лесного озера. Вода помнит все песни, что пели над ней. Споёшь со мной — или попросишь жемчужину со дна?',
        choices: [
          { label: 'Спеть вместе с ней', fn: () => {
            G.save.flags.mermaid = 'song'; writeSave();
            if (G.hero) G.hero.hp = G.hero.maxHp;
            unlockLore('rusalka');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Хорошо поёшь, кот… Пусть раны затянутся, а вода запомнит твой голос. Брод ищи у камыша — там, где вода шепчет.', choices: [{ label: 'Спасибо, Весняна.', fn: () => { G.dialog = null; } }] };
          } },
          { label: 'Попросить жемчужину', fn: () => {
            G.save.flags.mermaid = 'pearl';
            giveCharm('charm_pearl');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Возьми… Только песня моя теперь тише. Ступай, кот, и не оглядывайся на воду.', choices: [{ label: 'Прости, Весняна.', fn: () => { G.dialog = null; } }] };
          } },
        ],
      };
    } else {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: mood === 'song'
          ? 'Приходи петь, когда станет грустно. Озеро любит добрых гостей.'
          : 'Жемчужина твоя, а песня осталась на дне. Вода помнит всё, кот.',
        choices: [{ label: 'До встречи, Весняна.', fn: () => { G.dialog = null; } }],
      };
    }
  } else if (npcId === 'storyteller') {
    const m = mqOf('mq_gusli');
    if (m.state === 'new') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'А, Кот-Баюн! Слышал, ты умеешь слушать лес. Беда у меня: гусли унесло на Берёзовую околицу, а без струн былина о Белограде осталась недопетой. Вернёшь их — допою её для тебя.',
        choices: [
          { label: 'Найду твои гусли', fn: () => { setMqState('mq_gusli', 'active'); ensureQuestItem('gusli'); G.dialog = null; toast('Велемир ждёт: гусли на Берёзовой околице', 3.4); } },
          { label: 'Сначала спрошу Старосту', fn: () => { G.dialog = null; } },
        ],
      };
    } else if (m.state === 'active') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Гусли лежат на околице, у старого дуба на востоке. Струны береги: они помнят голоса всех, кто пел до тебя.',
        choices: [{ label: 'Найду.', fn: () => { G.dialog = null; } }],
      };
    } else if (m.state === 'ready') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Вот они, родимые!.. Слышишь, как струны отзываются? Спасибо, Баюн. Возьми мою гусельную струну — пусть и тебя хранит песня.',
        choices: [
          { label: 'Вернуть гусли сказителю', fn: () => {
            setMqState('mq_gusli', 'done', 'return'); addGems(6); giveCharm('charm_song'); finishFate('mq_gusli', 'гусли вернули сказителю');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Теперь былина допета. Пусть твоя дорога будет звонкой, как струна.', choices: [{ label: 'Доброй песни!', fn: () => { G.dialog = null; } }] };
          } },
          { label: 'Оставить гусли себе (+10 ◆)', fn: () => {
            setMqState('mq_gusli', 'done', 'keep'); addGems(10); finishFate('mq_gusli', 'гусли оставили себе');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Ах… Что ж. Десять самоцветов — тоже песня, только немая. Иди, Баюн. Я допою без струн.', choices: [{ label: 'Прости, Велемир.', fn: () => { G.dialog = null; } }] };
          } },
        ],
      };
    } else {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: G.save.fates.mq_gusli === 'return'
          ? 'Былина о Белограде снова звучит. Приходи слушать, когда устанешь от дорог.'
          : 'Я допою былину и без струн. Только голос у неё теперь другой — тише.',
        choices: [{ label: 'Береги песню.', fn: () => { G.dialog = null; } }],
      };
    }
  } else if (npcId === 'bellringer') {
    const m = mqOf('mq_bell');
    if (m.state === 'new') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Колокол замолчал, Баюн: шишиги утащили бронзовый язык в дальний угол околицы. Без звона околица будто спит. Вернёшь его — я отблагодарю.',
        choices: [
          { label: 'Верну колоколу голос', fn: () => { setMqState('mq_bell', 'active'); ensureQuestItem('bell'); G.dialog = null; toast('Нестор ждёт: бронзовый язык колокола на околице', 3.4); } },
          { label: 'Сначала осмотрюсь', fn: () => { G.dialog = null; } },
        ],
      };
    } else if (m.state === 'active') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Язык колокола лежит у дальнего дуба, на юге околицы. Бронза тяжёлая, да ты сильный. Только шишиги рядом, будь осторожен.',
        choices: [{ label: 'Найду.', fn: () => { G.dialog = null; } }],
      };
    } else if (m.state === 'ready') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Вот он! Слышишь, как бронза поёт под лапой? Сейчас подвесим — и околица снова оживёт. Решай: вернуть звон или сдать бронзу купцу?',
        choices: [
          { label: 'Вернуть колоколу голос', fn: () => {
            setMqState('mq_bell', 'done', 'restore'); addGems(4); giveCharm('charm_bell'); finishFate('mq_bell', 'колокол снова зазвонил');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Динь-дон! Слышишь? Околица проснулась. Возьми колокольчик-оберег — пусть и твой путь будет звонким.', choices: [{ label: 'Пусть звенит!', fn: () => { G.dialog = null; } }] };
          } },
          { label: 'Сдать бронзу купцу (+9 ◆)', fn: () => {
            setMqState('mq_bell', 'done', 'sell'); addGems(9); finishFate('mq_bell', 'бронзу сдали купцу');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Бронза — купцу, самоцветы — тебе. Только часовня опять онемела. Не знаю, кто из нас мудрее, Баюн.', choices: [{ label: 'Прости, Нестор.', fn: () => { G.dialog = null; } }] };
          } },
        ],
      };
    } else {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: G.save.fates.mq_bell === 'restore'
          ? 'Колокол поёт на закате. Околица снова слышит сама себя.'
          : 'Тихо у часовни. Бронза ушла в город, а звон — нет.',
        choices: [{ label: 'До встречи, Нестор.', fn: () => { G.dialog = null; } }],
      };
    }
  } else if (npcId === 'fisher') {
    const m = mqOf('mq_blesna');
    if (m.state === 'new') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Кот, выручай: блесну отцовскую обронил в пруд у камыша. Серебро, а память дороже. Без неё рыба смеётся, а дети ждут улова.',
        choices: [
          { label: 'Найду твою блесну', fn: () => { setMqState('mq_blesna', 'active'); ensureQuestItem('blesna'); G.dialog = null; toast('Савва ждёт: серебряная блесна в Янтарной дубраве', 3.4); } },
          { label: 'Сначала осмотрюсь', fn: () => { G.dialog = null; } },
        ],
      };
    } else if (m.state === 'active') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Блесну ищи у восточного пруда, там камыш шумит. Серебро на дне блестит, да вода холодна. Будь осторожен.',
        choices: [{ label: 'Найду.', fn: () => { G.dialog = null; } }],
      };
    } else if (m.state === 'ready') {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: 'Вот она… Отцовская. Спасибо, Баюн! Возьми мою сеть-оберег — она крепкая, как добрая память. Или оставь блесну себе, если серебро дороже.',
        choices: [
          { label: 'Вернуть блесну Савве', fn: () => {
            setMqState('mq_blesna', 'done', 'return'); addGems(5); giveCharm('charm_net'); finishFate('mq_blesna', 'блесну вернули рыбаку');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Теперь улов будет! Заходи на уху, Баюн. Доброе дело — оно всегда с уловом.', choices: [{ label: 'Хорошего улова!', fn: () => { G.dialog = null; } }] };
          } },
          { label: 'Оставить блесну себе (+8 ◆)', fn: () => {
            setMqState('mq_blesna', 'done', 'keep'); addGems(8); finishFate('mq_blesna', 'блесну оставили себе');
            G.dialog = { npcId, speaker: npc.name, role: npc.role, text: 'Серебро блестит, да только руки у меня теперь пусты. Что ж… Рыба и без блесны клюнет. Наверное.', choices: [{ label: 'Прости, Савва.', fn: () => { G.dialog = null; } }] };
          } },
        ],
      };
    } else {
      G.dialog = {
        npcId, speaker: npc.name, role: npc.role,
        text: G.save.fates.mq_blesna === 'return'
          ? 'Блесна на месте, улов идёт. Заходи, когда проголодаешься.'
          : 'Рыбачу на старую ложку. Блестит она не так, да клюёт помалу.',
        choices: [{ label: 'До встречи, Савва.', fn: () => { G.dialog = null; } }],
      };
    }
  }
  sfx('ui');
}

export function chooseDialog(idx) {
  if (!G.dialog || !G.dialog.choices[idx]) return;
  G.dialog.choices[idx].fn();
}

// Костёр: пожарить сырое мясо и подлечиться
function openCampfire() {
  const h = G.hero;
  if (!h || !h.alive) return;
  h.moveTo = null; h.target = null;
  G.shopOpen = false;
  const meat = Number(G.save.flags.meat) || 0;
  if (meat <= 0) {
    toast('У костра можно пожарить мясо. Сначала добудьте его в лесу', 3.2);
    return;
  }
  if (h.hp >= h.maxHp - 1) {
    G.dialog = {
      npcId: 'campfire', speaker: 'Костёр', role: 'Тёплый очаг',
      text: 'Огонь греет, а раны твои уже затянулись. Побереги мясо до трудной дороги.',
      choices: [{ label: 'Пусть горит.', fn: () => { G.dialog = null; } }],
    };
    sfx('ui');
    return;
  }
  G.dialog = {
    npcId: 'campfire', speaker: 'Костёр', role: 'Тёплый очаг',
    text: `Огонь дышит жаром. Сырого мяса с собой: ${meat}. Пожарить один кусок?`,
    choices: [
      { label: 'Пожарить и поесть (+45 здоровья)', fn: () => {
        if ((Number(G.save.flags.meat) || 0) <= 0) { G.dialog = null; return; }
        G.save.flags.meat = (Number(G.save.flags.meat) || 0) - 1;
        writeSave();
        h.hp = Math.min(h.maxHp, h.hp + 45);
        G.lowSaid = false;
        G.fx.push({ type: 'pick', x: h.x, z: h.z });
        toast('Жаркое готово: +45 здоровья', 2.8);
        sfx('coin');
        G.dialog = null;
      } },
      { label: 'Оставить на потом', fn: () => { G.dialog = null; } },
    ],
  };
  sfx('ui');
}

// Камень-указатель: выбрать — продолжить путешествие или вернуться в лагерь
export function waystoneChoices() {
  const z = zone(), h = G.hero;
  if (!z.waystone || !h) return;
  G.hero.moveTo = null; G.hero.target = null;
  G.shopOpen = false;
  G.waystoneCd = 3;

  const stay = () => { G.dialog = null; G.waystoneCd = 3; };
  const camp = () => { G.dialog = null; enterZone(0, false); };

  // Бережки: обелиск — обратная дорога в Белоград, а не в боевые зоны
  if (z.id === 'berezhki') {
    const scene = storyScene();
    G.dialog = {
      npcId: 'waystone', speaker: 'Древний обелиск', role: 'Бережковская руна',
      text: scene
        ? `Руны помнят дорогу в Белоград. А Бережки ещё ждут: ${scene.task}`
        : 'Тропа главы пройдена. Обелиск помнит дорогу в Белоград и обратно.',
      choices: [
        { label: 'Вернуться в Белоград', fn: camp },
        { label: 'Остаться в Бережках', fn: stay },
      ],
    };
    sfx('ui');
    return;
  }

  if (!G.zoneCleared) {
    // Путь вперёд ещё закрыт, но домой обелиск помнит дорогу всегда.
    G.gateWarnCd = 8;
    G.dialog = {
      npcId: 'waystone', speaker: 'Древний обелиск', role: 'Спящие руны',
      text: 'Руны ещё не зажглись — тропа не очищена от проказников. Но камень помнит дорогу домой: можно вернуться в Белоград или остаться здесь.',
      choices: [
        { label: 'Вернуться в лагерь', fn: camp },
        { label: 'Остаться здесь', fn: stay },
      ],
    };
    sfx('ui');
    return;
  }

  if (z.safe) {
    const homeOpen = zoneUnlocked(4);
    const homeChoice = homeOpen
      ? { label: 'В Бережки — глава «Первым в дом» →', fn: () => { G.dialog = null; enterZone(4, false); } }
      : { label: 'Бережки закрыты: победи Лешего', fn: () => { G.dialog = null; toast(zoneLockReason(4), 4.2); } };
    G.dialog = {
      npcId: 'waystone', speaker: 'Древний обелиск', role: 'Старая руна',
      text: 'Рунный свет тёплый, как печная заслонка. Дорога в Солнечную Явь открыта. Пойдёшь дальше — или останешься у костра?',
      choices: [
        { label: 'Продолжить путешествие →', fn: () => { G.dialog = null; enterZone(1, false); } },
        homeChoice,
        { label: 'Остаться в лагере', fn: stay },
      ],
    };
  } else if (z.id === 'shrine') {
    G.dialog = {
      npcId: 'waystone', speaker: 'Древний обелиск', role: 'Старая руна',
      text: 'Дальше — только небо и старые камни. Тропа пройдена. Возвращайся в лагерь, Баюн, тебя заждались.',
      choices: [
        { label: 'Вернуться в лагерь', fn: () => { G.dialog = null; enterZone(0, false); } },
        { label: 'Остаться здесь', fn: stay },
      ],
    };
  } else {
    const next = ZONES[G.zoneIdx + 1];
    G.dialog = {
      npcId: 'waystone', speaker: 'Древний обелиск', role: 'Старая руна',
      text: `Руны светятся: впереди — ${next.title.split(': ').pop()}. Можно продолжить путь или вернуться в лагерь.`,
      choices: [
        { label: 'Продолжить путешествие →', fn: () => { G.dialog = null; enterZone(G.zoneIdx + 1, true); } },
        { label: 'Вернуться в лагерь', fn: () => { G.dialog = null; enterZone(0, false); } },
        { label: 'Остаться здесь', fn: stay },
      ],
    };
  }
  sfx('ui');
}

export function currentQuestInfo() {
  const q = G.save.quests, m = G.save.mq || {};
  const st = id => m[id]?.state || 'new';
  const sp = G.save.story;
  if (G.zoneIdx === 4 || (sp?.started && !sp?.done)) {
    const sc = storyScene();
    if (sc) {
      const sdone = storyStepDone(sc);
      return {
        title: `Первым в дом • ${sp.idx + 1} / ${HOME_STORY.scenes.length}: ${sc.title}`,
        step: G.zoneIdx === 4
          ? (sdone
            ? `Дело сделано. Вернись к ${sc.whoName} за решением (зелёный «?»).`
            : (sc.step ? `${sc.step.goal}. Ищи золотой знак на земле.` : sc.task))
          : 'Вернись в Бережки: древний обелиск в Белограде помнит дорогу (или кнопка «ПЕРВЫМ В ДОМ» на титуле).',
      };
    }
    if (sp?.done) return { title: 'Первым в дом — глава пройдена', step: 'Четвёртая печь молчит, но уже не холодно. Бережки приняли кота.' };
  }
  if (q.elder === 'new') return { title: 'Начало пути', step: 'Поговорите со Старостой Мирославом (жёлтый «!»)' };
  if (q.elder === 'active') return { title: 'Заказ Старосты', step: G.zoneIdx === 0 ? 'Подойдите к древнему обелиску на севере лагеря' : 'Найдите Амулет Мельника на Берёзовой околице' };
  if (q.elder === 'found' && G.zoneIdx === 0) return { title: 'Заказ Старосты', step: 'Решите, кому отдать Амулет: Старосте или Мельнику («?»)' };
  if (G.save.flags?.amuletToMiller && !G.save.flags?.millerPaid) return { title: 'Амулет Мельника', step: 'Отнесите амулет Мельнику Добрыне на околицу' };
  if (st('mq_grain') === 'ready' && G.zoneIdx === 0) return { title: 'Мешок муки', step: 'Решите судьбу муки: семья Ясны или купец (+12 ◆)' };
  if (st('mq_grain') === 'active') return { title: 'Мешок муки', step: 'На Берёзовой околице найдите мешок муки у старой телеги' };
  if (st('mq_miller') === 'ready' && G.zoneIdx === 1) return { title: 'Жернова', step: 'Отнесите сухое бревно Мельнику Добрыне' };
  if (st('mq_miller') === 'active') return { title: 'Жернова', step: 'Найдите сухое бревно в дальнем углу околицы' };
  if (st('mq_gusli') === 'ready' && G.zoneIdx === 0) return { title: 'Недопетая былина', step: 'Верните гусли Сказителю Велемиру («?»)' };
  if (st('mq_gusli') === 'active') return { title: 'Недопетая былина', step: 'Гусли лежат на Берёзовой околице, у восточного дуба' };
  if (st('mq_bell') === 'ready' && G.zoneIdx === 1) return { title: 'Колокол для часовни', step: 'Отнесите бронзовый язык Звонарю Нестору («?»)' };
  if (st('mq_bell') === 'active') return { title: 'Колокол для часовни', step: 'Найдите бронзовый язык колокола на юге околицы' };
  if (st('mq_blesna') === 'ready' && G.zoneIdx === 2) return { title: 'Серебряная блесна', step: 'Верните блесну Рыбаку Савве у лесного озера («?»)' };
  if (st('mq_blesna') === 'active') return { title: 'Серебряная блесна', step: 'Найдите блесну у восточного пруда в Янтарной дубраве' };
  if (st('mq_nest') === 'new' && G.zoneIdx === 1) return { title: 'Голодные детёныши', step: 'Загляните в овраг: там гнездо шишиги (метка на миникарте)' };
  if (st('mq_poacher') === 'new' && G.zoneIdx === 2) return { title: 'Силки в роще', step: 'Поговорите с Ловчим Гораздом у пасеки' };
  if (st('mq_bees') === 'new' && G.zoneIdx === 2) return { title: 'Медовый мор', step: 'Поговорите с пасечником Тихоном' };
  if (q.herbalist === 'active' && G.zoneIdx <= 2) return { title: 'Травы для Златы', step: `Лунный Тимьян в Зоне 2: ${q.thyme} / 3` };
  if (q.herbalist === 'found' && G.zoneIdx === 0) return { title: 'Травы для Златы', step: 'Отдайте Тимьян Травнице Злате («?»)' };
  if (!q.leshy) return { title: 'Смута Солнечной Яви', step: G.zoneIdx === 3 ? 'Усмирите Буйного Лешего (уклоняйтесь рывком!)' : 'Идите по древним обелискам к Древнему капищу' };
  return { title: 'Глава 1 пройдена!', step: 'Собирайте самоцветы и ждите новых миров' };
}

// Цель для золотой стрелки-компаса возле героя
export function getObjective() {
  const z = zone(), q = G.save.quests;
  // Стрелка ведёт к живому селянину, а не к точке, где он стоял при входе в зону
  const at = (id, fallback) => G.npcs.find(k => k.npcId === id) || fallback;
  // Глава 2: стрелка ведёт к тому, кто ждёт решения
  if (z.id === 'berezhki') {
    const sc = storyScene();
    if (sc) {
      // Стрелка ведёт к делу сцены, а после него — к тому, кто ждёт решения.
      if (sc.step && !storyStepDone(sc)) return { x: sc.step.x, z: sc.step.z, color: 0xffe08a };
      const n = at(sc.who, NPCS[sc.who]);
      if (n) return { x: n.x, z: n.z, color: 0xffd35a };
    }
    return { x: z.waystone.x, z: z.waystone.z, color: 0x9fe86a };
  }
  if (z.safe) {
    if (G.save.story?.started && !G.save.story.done) return { x: z.waystone.x, z: z.waystone.z, color: 0xffd35a };
    if (q.elder === 'found' || q.elder === 'new') { const n = at('elder', NPCS.elder); return { x: n.x, z: n.z, color: 0xffd35a }; }
    if (mqOf('mq_grain').state === 'ready') { const n = at('girl', NPCS.girl); return { x: n.x, z: n.z, color: 0xffd35a }; }
    if (mqOf('mq_gusli').state === 'ready') { const n = at('storyteller', NPCS.storyteller); return { x: n.x, z: n.z, color: 0xffd35a }; }
    if (q.herbalist === 'found') { const n = at('herbalist', NPCS.herbalist); return { x: n.x, z: n.z, color: 0xffd35a }; }
    return { x: z.waystone.x, z: z.waystone.z, color: 0x9fe86a };
  }
  const qItem = G.picks.find(p => p.kind && p.kind.startsWith('quest_'));
  const nest = (z.events || []).find(e => e.id === 'mq_nest' && mqOf('mq_nest').state === 'new');
  const readyMq = Object.values(MORAL).find(t => t.zone === G.zoneIdx && NPCS[t.who] && mqOf(t.id).state === 'ready');
  const readyNpc = readyMq ? at(readyMq.who, NPCS[readyMq.who]) : null;
  if (G.zoneCleared) {
    if (nest) return { x: nest.x, z: nest.z, color: 0xd9a6ff };
    if (readyNpc) return { x: readyNpc.x, z: readyNpc.z, color: 0xffd35a };
    if (qItem) return { x: qItem.x, z: qItem.z, color: 0xffd35a };
    return { x: z.waystone.x, z: z.waystone.z, color: 0x9fe86a };
  }
  const nearFoe = G.foes.filter(f => f.alive).sort((a, b) => dist(a, G.hero) - dist(b, G.hero))[0];
  if (nearFoe) return { x: nearFoe.x, z: nearFoe.z, color: 0xff8c52 };
  if (qItem) return { x: qItem.x, z: qItem.z, color: 0xffd35a };
  if (readyNpc) return { x: readyNpc.x, z: readyNpc.z, color: 0xffd35a };
  if (nest) return { x: nest.x, z: nest.z, color: 0xd9a6ff };
  return { x: z.waystone.x, z: z.waystone.z, color: 0x9fe86a };
}

function heroStats() {
  const def = HEROES[G.save.heroId] || HEROES.cat_bayun;
  const u = G.save.upg, c = G.save.charms || {};
  let hp = def.hp + (u.hp || 0) * UPGRADES.hp.perLvl;
  let dmg = def.dmg + (u.dmg || 0) * UPGRADES.dmg.perLvl;
  let abilityDmg = def.ability.dmg + (u.mag || 0) * UPGRADES.mag.perLvl;
  let abilityR = def.ability.r + (u.mag || 0) * 0.4;
  let speed = def.speed;
  const herbBonus = c.charm_herb ? 15 : 0;
  if (c.charm_heart) hp += 15;
  if (c.charm_claw) dmg += 2;
  if (c.charm_boots) speed += 0.5;
  if (c.charm_moon) { abilityDmg += 6; abilityR += 0.3; }
  if (c.charm_shawl) hp += 10;
  if (c.charm_feather) speed += 0.4;
  if (c.charm_arrow) dmg += 3;
  if (c.charm_honey) hp += 15;
  if (c.charm_hearth) hp += 12;
  if (c.charm_root) hp += 8;
  if (c.charm_pearl) speed += 0.35;
  if (c.charm_song) hp += 10;
  if (c.charm_bell) abilityR += 0.25;
  if (c.charm_net) dmg += 2;
  // Обереги главы «Первым в дом»
  if (c.charm_bow) hp += 6;
  if (c.charm_grain) hp += 8;
  if (c.charm_mint) speed += 0.2;
  if (c.charm_yarn) hp += 6;
  if (c.charm_fish) dmg += 1;
  if (c.charm_shard) hp += 8;
  if (c.charm_button) dmg += 2;
  if (c.charm_knot) hp += 10;
  if (c.charm_whistle) abilityR += 0.25;
  if (c.charm_stove) hp += 12;
  if (c.charm_ledger) dmg += 1;
  if (c.charm_horseshoe) speed += 0.3;
  if (c.charm_letter) hp += 10;
  if (c.charm_fourth_stove) { hp += 20; dmg += 2; }
  return { ...def, hp, dmg, speed, herbBonus, abilityDmg, abilityR };
}

function applyHeroStats() {
  if (!G.hero) return;
  const st = heroStats();
  G.hero.maxHp = st.hp;
  G.hero.dmg = st.dmg;
  G.hero.speed = st.speed;
  G.hero.herbBonus = st.herbBonus;
  G.hero.hp = Math.min(G.hero.hp, st.hp);
}

function makeUnit(kind, name, def, x, z) {
  return {
    kind, name, x, z, r: def.r, h: CHARS[name] || def.h || 1.6, scale: 1,
    hp: def.hp || 100, maxHp: def.hp || 100, dmg: def.dmg || 0, speed: def.speed || 0, reach: def.reach || 1,
    cdMax: def.cd || 1, windup: def.windup || 0.2, sight: def.sight || 0,
    ranged: !!def.ranged, projSpeed: def.projSpeed || 0, boss: !!def.boss, slamR: def.slamR || 0,
    gems: def.gems || 0, meat: def.meat || 0, color: def.color || 0xd0583a, npcId: def.id || null, label: def.name || '',
    herbBonus: def.herbBonus || 0,
    alive: true, state: 'idle', st: 0, st0: 1, cd: 0, moving: false, fa: 0, flash: 0, deadT: 0,
    slowT: 0, slowMul: 1, invulnT: 0, dashT: 0, dashVx: 0, dashVz: 0,
    jumpT: 0, jumpDur: 0, jumpVx: 0, jumpVz: 0, jumpLift: 0.9, castT: 0,
    target: null, moveTo: null, wanderT: 0,
  };
}

export function say(key) {
  const line = LINES[key];
  if (!line) return;
  const dur = playVoice(key);
  G.bubble = { who: NAMES[line[0]] || line[0], text: line[1], t: Math.max(3.2, dur + 0.6) };
}

function seededRand(seed0) {
  let seed = seed0;
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

export function buildWorld(zIdx = G.zoneIdx) {
  const z = ZONES[zIdx] || ZONES[0];
  const rnd = seededRand(31 + zIdx * 101);
  G.statics.length = 0;
  G.colliders.length = 0;

  const addProp = (key, x, zPos, yaw = 0, solidR = 0, vary = true, label = '') => {
    G.statics.push({ key, x, z: zPos, yaw, vary, label });
    if (solidR <= 0) return;
    // Плоские спрайты построек нарисованы «стоя» и уходят вглубь на h·sin(46°):
    // коллайдер-прямоугольник накрывает всю нарисованную площадь, а не только точку в ногах.
    const fam = /^world\/(mill|barn|cart|well|smithy|elderhouse|campfire|big_house_[ab]|house_[a-z0-9_]+)_(intact|aged|damaged|ruined)$/.exec(key);
    if (fam) {
      const h = PROPS[key] || solidR * 2;
      const kind = fam[1].startsWith('big_house') ? 'big_house' : fam[1].startsWith('house_') ? 'house' : fam[1];
      const wide = h * (FLAT_WIDE[kind] || 1), deep = h * FLAT_DEPTH;
      G.colliders.push({ x, z: zPos - deep * 0.45, hw: Math.max(0.7, wide * 0.42), hd: Math.max(0.7, deep * 0.58) });
    } else if (/^world\/fence_/.test(key)) {
      // Спрайт забора нарисован в перспективе: основание уходит от ближнего столба
      // вправо-вглубь. Коллайдер накрывает весь нарисованный участок, а не точку в ногах.
      const h = PROPS[key] || 1.5;
      G.colliders.push({ x, z: zPos - h * 0.28, hw: h * 0.48, hd: h * 0.3 });
    } else {
      G.colliders.push({ x, z: zPos, r: solidR });
    }
  };

  // Куски забора рисуются изометрически (ближний столб слева, дальний — справа-вглубь),
  // поэтому ставим их цепочкой вдоль этого же направления: иначе панели «разъезжаются».
  const FENCE_DX = 1.455, FENCE_DZ = -0.951;
  const addFenceRun = (key, x, zPos, n = 3) => {
    // Шаг цепочки пропорционален высоте спрайта: у сломанного забора h = 1.0.
    const k = (PROPS[key] || 1.7) / 1.7;
    for (let i = 0; i < n; i++) addProp(key, x + FENCE_DX * k * i, zPos + FENCE_DZ * k * i, 0, 1.0, false);
  };

  const addRuinCluster = (cx, cz, n) => {
    // Развалины старой кладки из спрайтов художника: завалившиеся дольмены,
    // низкие плиты-столы и кучи обломков.
    const RUIN_KEYS = ['world/dolmen_3', 'world/boulder_3', 'world/dolmen_2', 'world/dolmen_3'];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + 0.3, r = 2.2 + (i % 2) * 1.1;
      addProp(RUIN_KEYS[i % RUIN_KEYS.length], cx + Math.cos(a) * r, cz + Math.sin(a) * r, a, 0.5, true);
    }
    addProp('world/boulder_3', cx, cz, 0.4, 0.9, true);
  };

  // Живность: не декорация, а маленькие обитатели со своими полянами.
  // Живут в G.critters, ходят вокруг дома и не участвуют в бою.
  const spawnCritter = (name, x, zPos, radius = 3, speed = 0.6) => {
    const u = makeUnit('critter', name, { r: 0.22, h: CHARS[name] || 0.8, speed }, x, zPos);
    u.home = { x, z: zPos }; u.homeR = radius;
    u.wanderT = 0.5 + rnd() * 2.2; u.pauseT = 0; u.tx = x; u.tz = zPos;
    u.fa = rnd() * 6.283; u.moving = false;
    G.units.push(u); G.critters.push(u);
    keepClear.push({ x, z: zPos });
  };

  // Тропы: по ним нельзя ставить деревья и камни, иначе герой упрётся в стену.
  // Ширина тропы тоже учитывается: лес не должен стоять посреди дороги.
  const trailLines = (z.trails || []).map(t => ({ pts: t.pts || t, w: t.w || 6 })).filter(t => t.pts && t.pts.length > 1);
  const distSeg = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    let t = ((px - ax) * dx + (pz - az) * dz) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
  };
  const nearTrail = (px, pz, pad) => trailLines.some(t => {
    const clear = Math.max(pad, t.w * 0.5 + 0.9);
    for (let i = 1; i < t.pts.length; i++) {
      if (distSeg(px, pz, t.pts[i - 1][0], t.pts[i - 1][1], t.pts[i][0], t.pts[i][1]) < clear) return true;
    }
    return false;
  });
  const nearPond = (px, pz, pad = 0.6) => (z.ponds || []).some(p => Math.hypot(px - p.x, pz - p.z) < p.r + pad);
  const nearWater = (px, pz, pad = 0.6) => {
    if ((z.lakes || []).some(l => Math.hypot(px - l.x, pz - l.z) < l.r + pad)) return true;
    for (const rv of (z.rivers || [])) {
      const pts = rv.pts || [];
      for (let i = 1; i < pts.length; i++) {
        if (distSeg(px, pz, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) < rv.w * 0.5 + pad) return true;
      }
    }
    return false;
  };
  // Жителям — просторная поляна: крона не должна закрывать ни лицо, ни тропинку.
  // Рыбаку у озера запас больше, иначе он теряется в камышах и деревьях.
  const npcSpots = Object.values(NPCS).filter(n => n.zone === zIdx)
    .map(n => ({ x: n.x, z: n.z, r: n.id === 'fisher' ? 7.2 : 5.4 }));
  // Врагам тоже нужна своя поляна: боссы не должны застревать в чаще.
  const foeSpots = (z.foes || []).map(f => ({ x: f.x, z: f.z, r: FOES[f.kind] && FOES[f.kind].boss ? 9 : 4 }));
  const keepClear = [
    z.spawn, z.waystone, z.altar,
    ...npcSpots, ...foeSpots,
    ...(z.chests || []), ...(z.herbs || []), ...(z.gemCaches || []),
    ...(z.charms || []), ...(z.questItems || []), ...(z.loreStones || []),
    ...(z.bridges || []), ...(z.events || []),
    // Точки дел главы «Первым в дом» — святое место, деревьям там не расти
    ...(zIdx === 4 ? HOME_STORY.scenes.map(s => s.step).filter(Boolean).map(p => ({ x: p.x, z: p.z, r: 4.0 })) : []),
  ].filter(Boolean).map(p => ({ x: p.x, z: p.z, r: p.r }));
  const free = (px, pz, pad = 2.8) => {
    // Деревья и декор не растут сквозь постройки, лавки, колодец и заборы.
    // Для крупных объектов (pad >= 3) держим запас побольше: крона не должна
    // нависать над стеной избы или амбара.
    const solidPad = Math.min(pad >= 3 ? 2.9 : 1.7, Math.max(1.3, pad * 0.9));
    const hitsSolid = G.colliders.some(c => c.hw !== undefined
      ? Math.abs(px - c.x) < c.hw + solidPad && Math.abs(pz - c.z) < c.hd + solidPad
      : Math.hypot(px - c.x, pz - c.z) < (c.r || 0) + solidPad);
    const keepR = pad >= 3 ? Math.max(3.6, pad * 1.2) : Math.max(1.2, pad * 0.72);
    return !hitsSolid && !nearTrail(px, pz, pad) && !nearPond(px, pz, 1.2) && !nearWater(px, pz, 1.6) &&
      !keepClear.some(p => Math.hypot(p.x - px, p.z - pz) < (p.r || keepR));
  };

  const CONIFER = ['world/conifer_0', 'world/conifer_1', 'world/conifer_2', 'world/conifer_3', 'world/conifer_4', 'world/conifer_5', 'world/conifer_6', 'world/conifer_7', 'world/conifer_8'];
  const LEAF = ['world/deciduous_0', 'world/deciduous_1', 'world/deciduous_2', 'world/deciduous_3', 'world/deciduous_4', 'world/deciduous_5', 'world/deciduous_6', 'world/deciduous_7', 'world/deciduous_8'];
  const BUSH = ['world/bush_0', 'world/bush_1', 'world/bush_2', 'world/bush_3', 'world/bush_4', 'world/bush_5', 'world/bush_6', 'world/bush_7', 'world/bush_8'];
  const REED = ['world/reeds_0', 'world/reeds_1', 'world/reeds_2', 'world/reeds_3', 'world/reeds_4', 'world/reeds_5', 'world/reeds_6', 'world/reeds_7', 'world/reeds_8'];
  const pickVariant = (arr, r) => arr[Math.max(0, Math.min(arr.length - 1, Math.floor(r * arr.length)))];
  const species = (r) => {
    // Породы и состояние деревьев — из листа художника, по духу зоны.
    if (z.id === 'berezhki') return r < 0.72 ? pickVariant(LEAF, r / 0.72) : pickVariant(CONIFER, (r - 0.72) / 0.28);
    if (z.id === 'birch') return r < 0.6 ? pickVariant(LEAF, r / 0.6) : pickVariant(CONIFER, (r - 0.6) / 0.4);
    if (z.id === 'amber') return r < 0.55 ? pickVariant(LEAF, r / 0.55) : pickVariant(CONIFER, (r - 0.55) / 0.45);
    return r < 0.55 ? pickVariant(CONIFER, r / 0.55) : pickVariant(LEAF, (r - 0.55) / 0.45);
  };
  const bushKey = () => {
    const r = rnd();
    if (z.id === 'berezhki') return pickVariant([BUSH[0], BUSH[1], BUSH[5]], r);
    if (z.safe) return pickVariant([BUSH[0], BUSH[1], BUSH[5]], r);
    if (z.id === 'shrine') return pickVariant([BUSH[7], BUSH[8], BUSH[3]], r);
    if (z.id === 'amber') return pickVariant([BUSH[1], BUSH[4], BUSH[5]], r);
    return pickVariant([BUSH[0], BUSH[2], BUSH[4]], r);
  };
  const reedKey = () => {
    const r = rnd();
    if (z.id === 'shrine') return pickVariant([REED[6], REED[5], REED[7]], r);
    if (z.id === 'amber') return pickVariant([REED[4], REED[0], REED[3]], r);
    return pickVariant([REED[0], REED[1], REED[3]], r);
  };
  // Валуны и каменные россыпи с листа художника (ряд «Boulders & Rock Formations»):
  // большой замшелый валун, группа камней, плиты, осыпь, камни с кустиком, округлый валун.
  // В капище чаще кладка и обломки, в лесах — замшелые валуны и группы.
  const rockKey = () => {
    const r = rnd();
    if (z.id === 'shrine') {
      return r < 0.28 ? 'world/boulder_2' : r < 0.56 ? 'world/boulder_3'
        : r < 0.78 ? 'world/boulder_1' : 'world/boulder_5';
    }
    if (z.id === 'belograd' || z.id === 'berezhki') {
      return r < 0.3 ? 'world/boulder_5' : r < 0.55 ? 'world/boulder_1'
        : r < 0.75 ? 'world/boulder_2' : r < 0.9 ? 'world/boulder_0' : 'world/boulder_3';
    }
    return r < 0.24 ? 'world/boulder_0' : r < 0.44 ? 'world/boulder_1'
      : r < 0.60 ? 'world/boulder_2' : r < 0.78 ? 'world/boulder_3'
      : r < 0.90 ? 'world/boulder_4' : 'world/boulder_5';
  };

  if (z.safe) {
    // Белоград: просторная площадь с домами, садом, камнем-указателем, Алтарём и кострами
    addProp('world/waystone', z.waystone.x, z.waystone.z, 0, 1.1, false);
    addProp('world/altar', z.altar.x, z.altar.z, 0, 1.2, false);
    addProp('world/well_intact', -2.5, 1.5, 0, 1.0, false);
    // У каждой избы свой облик из листа художника — деревня не выглядит копией
    const houses = [
      [-13, -7, 'world/house_white_thatch_intact'],
      [14, -9, 'world/house_log_intact'],
      [-14, 7, 'world/house_log_porch_intact'],
      [13, 8, 'world/house_farm_intact'],
      [-19, -2, 'world/house_porch_intact'],
      [19, 2, 'world/house_stone_intact'],
      [-19, 15, 'world/house_sod_intact'],
      [19, 15, 'world/house_big_thatch_intact'],
    ];
    for (const [hx, hz, key] of houses) addProp(key, hx, hz, Math.atan2(-hx, -hz), 2.3, true);
    addProp('world/big_house_a_intact', -6.5, -15, 0.25, 2.6, false, 'ДОМ СТАРОСТЫ');
    addProp('world/smithy_intact', 17, -5.5, -2.6, 2.0, false, 'КУЗНИЦА');
    addProp('world/barn_intact', -20, -16, 0.62, 2.3, false, 'АМБАР');
    addProp('world/gate', 0, 17.5, 0, 0, false);
    addProp('world/bench_intact', 3.2, 3.0, 1.1, 0.85, false);
    addProp('world/bench_intact', -12, 13.2, -0.6, 0.85, false);
    addProp('world/lantern', 5.5, 6.5, 0, 0.2, false);
    addProp('world/lantern', -5.5, 6.5, 0, 0.2, false);
    addProp('world/lantern', 12, -2.5, 0, 0.2, false);
    addFenceRun('world/fence_intact', -10, 11.6, 3);
    addFenceRun('world/fence_intact', 9.5, 11.8, 3);
    addProp('world/campfire_intact', -6.0, -4.5, 0, 0.8, false, 'КОСТЁР');
    addProp('world/campfire_intact', 7.5, 1.5, 0, 0.8, false);
    addProp('world/cart_intact', 9.5, -12, 0.8, 1.2, false, 'ТЕЛЕГА');
    addProp('world/conifer_intact', -21, 13, 0.4, 1.1, false);
    addProp('world/conifer_intact', 21, 13, 2.1, 1.1, false);
    addProp('world/deciduous_intact', -20, -11, 0.8, 1.2, false);
    addProp('world/deciduous_intact', 20, -13, 2.4, 1.2, false);
    // Приметы жилого города: скворечники, рунные обелиски, ульи, садовая снедь и живность
    addProp('world/birdhouse_intact', 16.4, 12.4, 0, 0, false);
    addProp('world/birdhouse_intact', -17.6, -4.6, 0, 0, false);
    addProp('world/obelisk_intact', 4.8, 14.9, 0, 0.6, false);
    addProp('world/beehive_intact', -12.0, -13.4, 0, 0.45, false);
    addProp('world/idol_intact', -3.4, -11.2, 0.25, 0.75, false, 'ИДОЛ-ХРАНИТЕЛЬ');
    addProp('world/flowers_pink_intact', -8.6, 5.2, 0, 0, true);
    addProp('world/flowers_pink_intact', 10.4, 4.6, 0, 0, true);
    addProp('world/flowers_white_intact', -2.8, 11.3, 0, 0, true);
    addProp('world/flowers_white_intact', 7.2, 10.4, 0, 0, true);
    addProp('world/flowers_white_intact', -15.2, 9.0, 0, 0, true);
    addProp('world/apples_crate_intact', -17.0, 10.6, 0, 0, false);
    addProp('world/plums_box_intact', 16.0, 7.4, 0, 0, false);
    spawnCritter('rooster', 13.8, 12.1, 3.2, 0.55);
    spawnCritter('hen_brown', 15.1, 12.9, 2.8, 0.6);
    spawnCritter('hen_white', 16.3, 11.9, 2.6, 0.58);
    spawnCritter('hedgehog', -10.4, 14.7, 2.2, 0.38);
    spawnCritter('hare_grey', 20.6, 16.6, 3.4, 0.85);
    spawnCritter('goat_spotted', -15.4, -10.4, 3.0, 0.55);
    spawnCritter('hen_white', 15.4, 9.6, 2.4, 0.58);
    addRuinCluster(17, -16, 5);
    // Сад и клумбы вдоль площади
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * 6.283, r = 6.5 + (i % 3) * 1.6;
      const px = Math.cos(a) * r, pz = Math.sin(a) * r * 0.8;
      if (Math.abs(px) < 2.2 && pz < 4) continue;
      if (i % 3 === 0) { addProp('world/flowerstem', px, pz, 0, 0, true); addProp('world/flower_' + ['y', 'w', 'p', 'b', 'o'][i % 5], px, pz, 0, 0, true); }
      else if (i % 3 === 1) addProp('world/grass', px, pz, rnd() * 6.283, 0, true);
      else addProp('world/bush_intact', px, pz, rnd() * 6.283, 0, true);
    }
  } else {
    // Боевые зоны: камень-указатель, ориентиры, пруды и рощи — дорога и предметы всегда свободны
    addProp('world/waystone', z.waystone.x, z.waystone.z, 0, 1.1, false);
    if (z.id === 'birch') {
      addProp('world/cart_intact', -6.5, 38, 0.5, 1.2, false, 'ТЕЛЕГА ЕРЕМЕЯ');
      addProp('world/mill_aged', -30, 31, 0.5, 2.5, false, 'СТАРАЯ МЕЛЬНИЦА');
      addProp('world/barn_aged', 18, 32, -0.5, 2.2, false, 'АМБАР');
      addProp('world/haystack', -24, 34, 0, 0.9, false);
      addProp('world/haystack', -21.5, 34.5, 0.8, 0.9, false);
      addFenceRun('world/fence_aged', -19, 30, 3);
      addFenceRun('world/fence_aged', 24.5, 28.5, 3);
      addProp('world/bench_aged', 8, 30, 0.4, 0.85, false);
      addProp('world/lantern', 12, 28, 0, 0.2, false);
      addProp('world/obelisk_aged', 2.5, 36, 0, 0.6, false);
      addProp('world/nest', 10, -28, 0, 0, false);
      addProp('world/campfire_intact', -4.0, 40.0, 0, 0.7, false);
      addProp('world/deciduous_intact', 26, -2, 0.4, 1.5, false, 'СТАРЫЙ ДУБ');
      addProp('world/well_aged', 14, 30, 0, 1.0, false);
      addProp('world/idol_aged', -30, -6, 1.1, 1.0, false, 'ЗАБЫТЫЙ ИДОЛ');
      addProp('world/deciduous_intact', -28, -32, 0.6, 1.0, false);
      addProp('world/deciduous_intact', 22, -20, 1.4, 1.0, false);
      addProp('world/deciduous_intact', -34, 14, 0.9, 1.0, false);
      addProp('world/deciduous_intact', 32, 4, 0.3, 0.9, false);
      // Ожившая околица: живность, снедь, цветы и лесные дары
      addProp('world/birdhouse_aged', 9.4, 32.6, 0, 0, false);
      addProp('world/flowers_pink_aged', -14.2, 34.2, 0, 0, true);
      addProp('world/flowers_white_aged', 6.4, 32.4, 0, 0, true);
      addProp('world/flowers_white_aged', 28.2, 24.4, 0, 0, true);
      addProp('world/apples_crate_aged', -4.9, 36.8, 0, 0, false);
      addProp('world/plums_box_aged', 20.4, 30.2, 0, 0, false);
      addProp('world/berries_aged', 14.0, 28.2, 0, 0, false);
      addProp('world/berries_aged', 29.0, 26.0, 0, 0, false);
      addProp('world/strawberries_aged', 10.6, 26.4, 0, 0, true);
      addProp('world/chanterelles_aged', 14.2, -20.0, 0, 0, true);
      addProp('world/porcini_aged', -16.2, -18.2, 0, 0, true);
      addProp('world/flyagaric_aged', 8.2, -30.2, 0, 0, true);
      spawnCritter('cow_brown', 24.0, 32.4, 3.8, 0.45);
      spawnCritter('cow_red', 27.0, 34.6, 3.6, 0.45);
      spawnCritter('goat_spotted', -18.0, 32.4, 3.0, 0.55);
      spawnCritter('goat_white', -21.2, 29.6, 3.0, 0.55);
      spawnCritter('rooster', -5.6, 36.4, 2.8, 0.55);
      spawnCritter('hen_brown', -3.6, 34.8, 2.6, 0.6);
      spawnCritter('hen_white', 24.0, 36.8, 2.6, 0.58);
      spawnCritter('hare_grey', 12.2, 10.2, 3.6, 0.85);
      spawnCritter('hare_grey', -24.2, 10.8, 3.4, 0.85);
      spawnCritter('hedgehog', -14.2, 6.4, 2.4, 0.38);
      addProp('world/conifer_intact', -34.4, 24.2, 0, 1.0, false);
      addProp('world/deciduous_intact', 33.2, 24.0, 0, 1.0, false);
      addProp('world/bush_intact', -22.2, 21.0, 0, 0.5, true);
      addProp('world/bush_aged', 18.6, 23.2, 0, 0.5, true);
      addProp('world/reeds_aged', 31.0, 15.2, 0, 0, true);
      addProp('world/reeds_aged', -30.8, -7.8, 0, 0, true);
      addRuinCluster(-26, -30, 7);
    } else if (z.id === 'amber') {
      addProp('world/well_damaged', 24, 16, 0, 1.0, false);
      addProp('world/big_house_b_aged', -26, -16, 1.2, 2.2, false, 'ПАСЕКА');
      addProp('world/beehive_intact', -26, -20, 0, 0.45, false);
      addProp('world/beehive_aged', -21, -19, 0.5, 0.45, false);
      addProp('world/beehive_damaged', -29, -13, 0.9, 0.45, false);
      addProp('world/barn_damaged', 22, 40, 0.6, 2.2, false);
      addProp('world/haystack', 18, 42, 0, 0.9, false);
      addProp('world/cart_damaged', 16, 36, -0.6, 1.2, false);
      addProp('world/campfire_intact', -18, 5, 0, 0.8, false);
      addProp('world/bench_aged', -19.5, 7.5, 0.9, 0.85, false);
      addProp('world/woodpile', -24, 7, 0.3, 0.8, false);
      addProp('world/obelisk_aged', -15, 4, 0, 0.6, false);
      addProp('world/deciduous_intact', -30, 4, 0.2, 1.5, false, 'ВЕКОВОЙ ДУБ');
      addProp('world/deciduous_intact', -40, 38, 0.5, 1.0, false);
      addProp('world/mill_intact', 40, 22, 0.4, 2.5, false);
      addProp('world/deciduous_intact', -31, 40, 1.2, 1.0, false);
      addProp('world/deciduous_intact', 30, 8, 0.6, 1.0, false);
      addProp('world/deciduous_intact', 34, -30, 0.7, 1.0, false);
      addProp('world/campfire_aged', 0, 40, 0, 0.8, false);
      // Пасека и дубрава: ульи, птицы, лесные дары и пасущийся скот
      addProp('world/birdhouse_intact', -24.2, -12.4, 0, 0, false);
      addProp('world/birdhouse_aged', 18.4, 38.2, 0, 0, false);
      addProp('world/flowers_pink_intact', -24.0, -12.2, 0, 0, true);
      addProp('world/flowers_pink_aged', -28.6, -18.2, 0, 0, true);
      addProp('world/flowers_white_intact', 26.4, 18.2, 0, 0, true);
      addProp('world/flowers_white_aged', 6.2, 34.6, 0, 0, true);
      addProp('world/apples_crate_intact', -22.2, -13.6, 0, 0, false);
      addProp('world/plums_box_intact', 20.2, 14.2, 0, 0, false);
      addProp('world/apples_crate_aged', 14.2, 42.2, 0, 0, false);
      addProp('world/berries_intact', 30.4, 18.2, 0, 0, false);
      addProp('world/berries_aged', -32.4, 0.4, 0, 0, false);
      addProp('world/strawberries_intact', 26.2, -2.2, 0, 0, true);
      addProp('world/strawberries_aged', 10.2, 32.2, 0, 0, true);
      addProp('world/chanterelles_intact', 12.2, -24.2, 0, 0, true);
      addProp('world/porcini_intact', -32.2, 0.2, 0, 0, true);
      addProp('world/porcini_aged', -14.2, -20.2, 0, 0, true);
      addProp('world/flyagaric_intact', 34.2, -18.2, 0, 0, true);
      addProp('world/flyagaric_damaged', -22.2, 24.2, 0, 0, true);
      spawnCritter('cow_brown', 10.2, 42.2, 3.8, 0.45);
      spawnCritter('cow_pale', 14.2, 44.0, 3.6, 0.45);
      spawnCritter('goat_shaggy', 26.2, 37.2, 3.0, 0.55);
      spawnCritter('rooster', 18.4, 28.4, 2.8, 0.55);
      spawnCritter('hen_brown', 19.6, 30.0, 2.6, 0.6);
      spawnCritter('hen_white', 20.8, 28.6, 2.6, 0.58);
      spawnCritter('hare_grey', -8.2, 40.2, 3.6, 0.85);
      spawnCritter('hare_grey', 34.2, 30.2, 3.4, 0.85);
      spawnCritter('hedgehog', -14.2, 12.2, 2.4, 0.38);
      addProp('world/hedgehog_sleep', 30.2, -34.2, 0, 0, false);
      addProp('world/deciduous_intact', -40.2, 20.2, 0, 1.0, false);
      addProp('world/conifer_intact', 38.2, 16.2, 0, 1.0, false);
      addProp('world/bush_intact', 26.2, 6.2, 0, 0.5, true);
      addProp('world/bush_aged', -34.2, 26.2, 0, 0.5, true);
      addProp('world/reeds_intact', 34.0, -20.2, 0, 0, true);
      addProp('world/reeds_aged', -36.2, 4.2, 0, 0, true);
      addProp('world/boulder_0', -22.4, -32.2, 0, 0.9, true);
      addRuinCluster(28, -40, 6);
      addProp('world/idol_damaged', -30, 34, 1.1, 1.1, false, 'ЗАБЫТЫЙ ИДОЛ');
    } else if (z.id === 'shrine') {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 6.283 + 0.4;
        const ringKey = i % 3 === 0 ? (i % 2 ? 'world/boulder_3' : 'world/boulder_2') : 'world/bush_ruined';
        addProp(ringKey, Math.cos(a) * 18, -4 + Math.sin(a) * 15, a, 0.7, false);
      }
      addProp('world/deciduous_intact', -16, -24, 0.4, 0.9, false);
      addProp('world/deciduous_intact', 18, -20, 1.3, 0.9, false);
      addProp('world/deciduous_intact', 25, 10, 0.8, 0.9, false);
      addProp('world/deciduous_intact', 12, 20, 0.5, 1.0, false);
      addProp('world/deciduous_intact', -14, 20, 1.1, 1.0, false);
      addProp('world/obelisk_damaged', 4, 30, 0.2, 0.6, false);
      addProp('world/bench_ruined', -4, 29, 0.6, 0.75, false);
      addRuinCluster(-20, 8, 6);
      addRuinCluster(20, 8, 6);
      addProp('world/campfire_intact', -12, 18, 0, 0.8, false);
      addProp('world/campfire_ruined', 12, 18, 0, 0.8, false);
      // Запустение капища: сломанные вещи, кости, сухие травы и грибы
      addFenceRun('world/fence_ruined', -6.5, 27.0, 2);
      addFenceRun('world/fence_ruined', 16.0, 24.0, 2);
      addProp('world/birdhouse_ruined', 14.2, 22.2, 0, 0, false);
      addProp('world/beehive_ruined', -24.2, -16.2, 0, 0, false);
      addProp('world/flowers_pink_ruined', -8.2, 14.2, 0, 0, true);
      addProp('world/flowers_white_ruined', 8.2, 14.2, 0, 0, true);
      addProp('world/flowers_pink_damaged', -18.2, 8.2, 0, 0, true);
      addProp('world/apples_crate_ruined', 18.2, 8.2, 0, 0, false);
      addProp('world/plums_box_ruined', -18.2, 12.2, 0, 0, false);
      addProp('world/berries_ruined', -12.2, 2.2, 0, 0, false);
      addProp('world/strawberries_ruined', 12.2, 2.2, 0, 0, true);
      addProp('world/chanterelles_ruined', -8.2, -18.2, 0, 0, true);
      addProp('world/porcini_ruined', 8.2, -18.2, 0, 0, true);
      addProp('world/flyagaric_damaged', 12.2, -24.2, 0, 0, true);
      addProp('world/cow_skeleton', 20.2, -2.2, 0, 0, false);
      addProp('world/goat_skeleton', -22.2, -4.2, 0, 0, false);
      addProp('world/hare_rest', 14.2, -30.2, 0, 0, false);
      addProp('world/hedgehog_burrow', 6.2, -12.2, 0, 0, false);
      addProp('world/chicken_nest', 22.2, -16.2, 0, 0, false);
      addProp('world/deciduous_intact', -32.2, -6.2, 0, 1.0, false);
      addProp('world/conifer_intact', 32.2, 4.2, 0, 1.0, false);
      addProp('world/bush_ruined', -14.2, 0.2, 0, 0.5, true);
      addProp('world/bush_ruined', 14.2, 0.2, 0, 0.5, true);
      addProp('world/reeds_ruined', 30.0, -7.2, 0, 0, true);
      addProp('world/reeds_damaged', -27.8, 4.2, 0, 0, true);
      addProp('world/boulder_1', 0, 18.2, 0, 0.8, true);
      addProp('world/idol_ruined', -13, 20, 0.6, 0.8, false, 'РУИНЫ ИДОЛА');
      // Руины старого капища: мельница, амбар, телега и колодец, отжившие свой век
      addProp('world/mill_ruined', -30, 14, 0.5, 2.4, false);
      addProp('world/barn_ruined', 26, -12, -0.4, 2.0, false);
      addProp('world/cart_ruined', -22, 14, 0.9, 1.1, false);
      addProp('world/well_ruined', 22, 14, 0, 0.9, false);
    } else if (z.id === 'berezhki') {
      // Бережки: площадь с колодцем, избы вокруг, амбар, ярмарка, лавка, погреб и старый мост
      addProp('world/house_log_porch_intact', -12, 14, 0.25, 2.2, false, 'ИЗБА АГАФЬИ');
      addProp('world/house_white_thatch_intact', 5, 16, -0.2, 2.2, false, 'ДОМ ФРОСИ');
      addProp('world/barn_intact', 14, 19, -0.5, 2.4, false, 'АМБАР');
      addProp('world/house_farm_intact', 19, 8, 0.6, 2.2, false, 'ДВОР ПРИКАЗЧИКА');
      addProp('world/smithy_intact', 25, 3, -2.5, 2.0, false, 'КУЗНЯ ГОРДЕЯ');
      addProp('world/house_sod_intact', -19, 4, 0.8, 2.0, false, 'ПОГРЕБ И БАНЯ');
      addProp('world/house_stone_intact', 8, -9, -0.4, 2.2, false, 'МЕНЯЛЬНАЯ ЛАВКА');
      addProp('world/house_big_thatch_intact', -24, 15, 0.5, 2.4, false, 'ДВОР ТРАВНИЦЫ');
      // Площадь: колодец посередине, лавки и фонари по краю, дороги расходятся от неё
      addProp('world/well_intact', -1, 4, 0, 1.0, false, 'КОЛОДЕЦ');
      addProp('world/bench_intact', -5.0, 7.2, 0.1, 0.85, false);
      addProp('world/bench_intact', 3.2, 8.6, -0.8, 0.85, false);
      addProp('world/lantern', -5.2, 4.4, 0, 0.2, false);
      addProp('world/lantern', 3.4, 3.4, 0, 0.2, false);
      addProp('world/gate', 0, 22, 0, 0, false);
      addProp('world/cart_intact', 15, -4, 0.8, 1.2, false, 'ЯРМАРКА');
      addProp('world/haystack', 22, -7, 0, 0.9, false);
      addProp('world/haystack', 25, -6, 0.7, 0.9, false);
      addProp('world/campfire_intact', 10, 2, 0, 0.8, false, 'КОСТЁР');
      // Лавка во дворе приказчика: под ней клубок из четвёртой сцены
      addProp('world/bench_intact', 15.4, 6.9, 0.35, 0.85, false);
      // Заборы — по краям дворов, а не поперёк дорог
      addFenceRun('world/fence_intact', -17.5, 11.0, 3);
      addFenceRun('world/fence_intact', 7.0, 20.5, 2);
      addProp('world/obelisk_intact', 3, 14, 0, 0.6, false);
      addProp('world/birdhouse_intact', 10.2, 18.4, 0, 0, false);
      addProp('world/beehive_intact', -18, 8, 0, 0.45, false);
      addProp('world/flowers_pink_intact', -9.4, 11.6, 0, 0, true);
      addProp('world/flowers_white_intact', 8.2, 12.4, 0, 0, true);
      addProp('world/flowers_white_intact', -17.8, 16.8, 0, 0, true);
      addProp('world/apples_crate_intact', -21.0, 14.0, 0, 0, false);
      addProp('world/plums_box_intact', 18.4, 10.2, 0, 0, false);
      addProp('world/berries_intact', 26.2, 8.2, 0, 0, false);
      addProp('world/strawberries_intact', -25.5, 8.5, 0, 0, true);
      addProp('world/chanterelles_intact', -26.2, 2.2, 0, 0, true);
      addProp('world/deciduous_intact', -28, -4, 0.4, 1.0, false);
      addProp('world/conifer_intact', 30, 12, 0.6, 1.0, false);
      addProp('world/deciduous_intact', 30, -10, 1.2, 1.0, false);
      addProp('world/deciduous_intact', -26, 21, 1.1, 1.0, false);
      addProp('world/deciduous_intact', 21, 16, 0.5, 1.0, false);
      addProp('world/bush_intact', -26.2, 6.2, 0, 0.5, true);
      addProp('world/reeds_intact', -24.0, -13.8, 0, 0, true);
      addProp('world/reeds_intact', 24.0, -16.2, 0, 0, true);
      // Вещи дел главы «Первым в дом»: постоянные предметы в мире, а не только золотые метки.
      for (const sc of HOME_STORY.scenes) {
        const st = sc.step;
        if (st && st.prop) addProp('world/story_' + st.prop, st.x, st.z, st.yaw || 0, 0, false);
      }
      spawnCritter('rooster', 9.4, 12.2, 2.8, 0.55);
      spawnCritter('hen_brown', 10.6, 13.0, 2.6, 0.6);
      spawnCritter('hen_white', 11.8, 12.0, 2.6, 0.58);
      spawnCritter('goat_spotted', -22.0, 7.0, 3.0, 0.55);
      spawnCritter('hare_grey', 27.0, 18.0, 3.4, 0.85);
      spawnCritter('hedgehog', -6.0, 10.0, 2.2, 0.38);
      spawnCritter('cow_brown', -27.0, 20.0, 3.6, 0.45);
    }

    // Пруды: камыш по кромке и кувшинки в воде
    for (const p of (z.ponds || [])) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.283 + rnd() * 0.3, r = p.r + 0.35 + rnd() * 0.8;
        addProp(reedKey(), p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, rnd() * 6.283, 0, true);
      }
      for (let i = 0; i < 5; i++) {
        const a = rnd() * 6.283, r = p.r * (0.25 + rnd() * 0.55);
        addProp('world/lilypad', p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, rnd() * 6.283, 0, false);
      }
    }

    // Озёра и реки: камыш по кромке, кувшинки на тихой воде
    for (const l of (z.lakes || [])) {
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * 6.283 + rnd() * 0.25, r = l.r + 0.3 + rnd() * 0.7;
        addProp(reedKey(), l.x + Math.cos(a) * r, l.z + Math.sin(a) * r, rnd() * 6.283, 0, true);
      }
      for (let i = 0; i < 7; i++) {
        const a = rnd() * 6.283, r = l.r * (0.2 + rnd() * 0.55);
        addProp('world/lilypad', l.x + Math.cos(a) * r, l.z + Math.sin(a) * r, rnd() * 6.283, 0, false);
      }
    }
    for (const rv of (z.rivers || [])) {
      const pts = rv.pts || [];
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
        const len = Math.hypot(bx - ax, bz - az), steps = Math.max(1, Math.round(len / 2.4));
        const nx = -(bz - az) / (len || 1), nz = (bx - ax) / (len || 1);
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) / steps, px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
          for (const side of [-1, 1]) {
            if (rnd() < 0.5) continue;
            const off = rv.w * 0.5 + 0.35 + rnd() * 0.5;
            addProp(reedKey(), px + nx * off * side, pz + nz * off * side, rnd() * 6.283, 0, true);
          }
        }
      }
    }
    // Мосты через реки: по ним проходим, не заходя в воду
    for (const b of (z.bridges || [])) addProp('world/bridge', b.x, b.z, b.yaw || 0, 0, false);
    // Брод: редкие камни-ступени, которых нет на карте
    for (const f of (z.fords || [])) {
      for (let i = -1; i <= 1; i++) addProp('world/stepping', f.x, f.z + i * 0.8, 0, 0, false);
    }

    const areaK = Math.min(3.2, (z.halfW * z.halfH) / (26 * 36));

    // Рощи: несколько центров, вокруг каждого — деревья разных пород
    for (let g = 0; g < Math.round(11 * areaK); g++) {
      let cx = 0, cz = 0, ok = false;
      for (let t = 0; t < 26 && !ok; t++) {
        cx = (rnd() * 2 - 1) * (z.halfW - 8);
        cz = (rnd() * 2 - 1) * (z.halfH - 8);
        ok = free(cx, cz, 4.6);
      }
      if (!ok) continue;
      const n = 3 + ((rnd() * 4) | 0);
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.283, rr = 1.2 + rnd() * 5.5;
        const px = cx + Math.cos(a) * rr, pz = cz + Math.sin(a) * rr;
        if (!free(px, pz, 3.1)) continue;
        addProp(species(rnd()), px, pz, rnd() * 6.283, 0.8, true);
        keepClear.push({ x: px, z: pz });
      }
    }

    // Одиночные деревья и валуны по всей зоне
    for (let i = 0; i < Math.round(22 * areaK); i++) {
      const px = (rnd() * 2 - 1) * (z.halfW - 4);
      const pz = (rnd() * 2 - 1) * (z.halfH - 4);
      if (!free(px, pz, 3.2)) continue;
      if (rnd() < 0.72) addProp(species(rnd()), px, pz, rnd() * 6.283, 0.8, true);
      else addProp(rockKey(), px, pz, rnd() * 6.283, 0.7, true);
      keepClear.push({ x: px, z: pz });
    }

    // Густая тёплая опушка: трава, цветы, папоротники, кусты с ягодами, грибы, брёвна и пни
    const decorN = Math.round(150 * areaK);
    for (let i = 0; i < decorN; i++) {
      const px = (rnd() * 2 - 1) * (z.halfW - 2);
      const pz = (rnd() * 2 - 1) * (z.halfH - 2);
      if (!free(px, pz, 1.55) || nearPond(px, pz, 0.4)) continue;
      const r = rnd();
      if (r < 0.30) addProp('world/grass', px, pz, rnd() * 6.283, 0, true);
      else if (r < 0.47) {
        addProp('world/flowerstem', px, pz, 0, 0, true);
        addProp('world/flower_' + ['y', 'w', 'p', 'b', 'o'][(rnd() * 5) | 0], px + rnd() * 0.18, pz + rnd() * 0.18, 0, 0, true);
      } else if (r < 0.57) addProp('world/fern', px, pz, rnd() * 6.283, 0, true);
      else if (r < 0.66) addProp(bushKey(), px, pz, rnd() * 6.283, 0, true);
      else if (r < 0.73) addProp(z.id === 'shrine' ? 'world/berries_ruined' : z.id === 'amber' ? 'world/berries_aged' : 'world/berries_intact', px, pz, rnd() * 6.283, 0, true);
      else if (r < 0.80) addProp(z.id === 'shrine' ? 'world/flyagaric_damaged' : rnd() < 0.5 ? 'world/porcini_intact' : 'world/chanterelles_intact', px, pz, rnd() * 6.283, 0, true);
      else if (r < 0.87) addProp(rockKey(), px, pz, rnd() * 6.283, 0, true);
      else if (r < 0.93) addProp('world/log', px, pz, rnd() * 6.283, 0, true);
      else addProp('world/stump', px, pz, rnd() * 6.283, 0, true);
      keepClear.push({ x: px, z: pz });
    }

    // Цветочные поляны: маленькие солнечные пятна среди травы
    for (let g = 0; g < Math.round(10 * areaK); g++) {
      const cx = (rnd() * 2 - 1) * (z.halfW - 5), cz = (rnd() * 2 - 1) * (z.halfH - 5);
      if (!free(cx, cz, 2.2)) continue;
      const n = 5 + ((rnd() * 7) | 0);
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.283, rr = rnd() * 3.2;
        const px = cx + Math.cos(a) * rr, pz = cz + Math.sin(a) * rr;
        if (!free(px, pz, 1.1)) continue;
        addProp('world/flowerstem', px, pz, 0, 0, true);
        addProp('world/flower_' + ['y', 'w', 'p', 'b', 'o'][(rnd() * 5) | 0], px, pz, 0, 0, true);
        keepClear.push({ x: px, z: pz });
      }
    }

    // Травяная кайма вдоль троп — тропинки читаются мягко, без резких краёв
    for (const trail of trailLines) {
      const pts = trail.pts;
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
        const segLen = Math.hypot(bx - ax, bz - az), steps = Math.max(1, Math.round(segLen / 3.4));
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) / steps, px0 = ax + (bx - ax) * t, pz0 = az + (bz - az) * t;
          const nx = -(bz - az) / (segLen || 1), nz = (bx - ax) / (segLen || 1);
          for (const side of [-1, 1]) {
            if (rnd() < 0.35) continue;
            const off = 3.2 + rnd() * 2.4;
            const px = px0 + nx * off * side, pz = pz0 + nz * off * side;
            if (Math.abs(px) > z.halfW - 2 || Math.abs(pz) > z.halfH - 2) continue;
            if (nearPond(px, pz, 0.5)) continue;
            addProp(rnd() < 0.55 ? 'world/grass' : (rnd() < 0.6 ? 'world/fern' : bushKey()), px, pz, rnd() * 6.283, 0, true);
          }
        }
      }
    }
  }

  // Плотная кайма леса и камней по краю прямоугольной карты
  const edgeN = Math.round(170 * Math.min(2.4, (z.halfW + z.halfH) / 58 * 1.4));
  for (let i = 0; i < edgeN; i++) {
    const edge = i % 4;
    let px, pz;
    if (edge === 0) { px = rand(-z.halfW - 14, z.halfW + 14); pz = -z.halfH - rand(2.5, 14); }
    else if (edge === 1) { px = rand(-z.halfW - 14, z.halfW + 14); pz = z.halfH + rand(2.5, 14); }
    else if (edge === 2) { px = -z.halfW - rand(2.5, 14); pz = rand(-z.halfH - 8, z.halfH + 8); }
    else { px = z.halfW + rand(2.5, 14); pz = rand(-z.halfH - 8, z.halfH + 8); }
    const r = rnd();
    addProp(r < 0.72 ? species(rnd()) : (r < 0.88 ? rockKey() : 'world/grass'), px, pz, rnd() * 6.283, 0, true);
  }
  G.worldRev++;
}

// Камень-указатель каждый раз стоит в новом месте: выбираем точку на главной тропе,
// подальше от воды, развилок и тайников, чтобы дорога к нему оставалась понятной.
function placeWaystone(z) {
  if (!z || z.safe || z.id === 'berezhki' || !z.waystone || !z.trails || !z.trails.length) return;
  const main = (z.trails[0] && z.trails[0].pts) || [];
  if (!main.length) return;
  const blocked = [
    ...(z.foes || []), ...(z.chests || []), ...(z.herbs || []), ...(z.gemCaches || []),
    ...(z.charms || []), ...(z.questItems || []), ...(z.loreStones || []), ...(z.events || []),
    ...(z.bridges || []), ...(z.fords || []),
  ];
  // Постоянные постройки и декорации, которые нельзя перекрывать камнем
  const fixed = ({
    birch: [[-6.5, 38], [-30, 31], [18, 32], [-24, 34], [-21.5, 34.5], [8, 30], [12, 28], [2.5, 36], [-4, 40], [26, -2], [14, 30], [-30, -6], [-28, -32], [22, -20], [-34, 14], [32, 4]],
    amber: [[24, 16], [-26, -16], [-26, -20], [-21, -19], [-29, -13], [22, 40], [18, 42], [16, 36], [-18, 5], [-19.5, 7.5], [-24, 7], [-15, 4], [-30, 4], [-40, 38], [-31, 40], [30, 8], [34, -30], [0, 40]],
    shrine: [[-16, -24], [18, -20], [25, 10], [12, 20], [-14, 20], [4, 30], [-4, 29], [-12, 18], [12, 18]],
  })[z.id] || [];
  if (z.id === 'shrine') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.283 + 0.4;
      fixed.push([Math.cos(a) * 18, -4 + Math.sin(a) * 15]);
    }
  }
  const ok = (x, zz) => {
    if (Math.abs(x) > z.halfW - 4 || Math.abs(zz) > z.halfH - 4) return false;
    if (Math.hypot(x - z.spawn.x, zz - z.spawn.z) < 10) return false;
    if ((z.ponds || []).some(p => Math.hypot(x - p.x, zz - p.z) < p.r + 3)) return false;
    if ((z.lakes || []).some(l => Math.hypot(x - l.x, zz - l.z) < l.r + 3)) return false;
    for (const r of (z.rivers || [])) if (riverDist(x, zz, r) < r.w * 0.5 + 3) return false;
    if ((z.bridges || []).some(b => Math.hypot(x - b.x, zz - b.z) < 5)) return false;
    if ((z.fords || []).some(f => Math.hypot(x - f.x, zz - f.z) < 5)) return false;
    if (blocked.some(b => Math.hypot(x - b.x, zz - b.z) < 4)) return false;
    if (fixed.some(f => Math.hypot(x - f[0], zz - f[1]) < 4.5)) return false;
    return true;
  };
  const cands = [];
  for (let i = 1; i < main.length; i++) {
    const ax = main[i - 1][0], az = main[i - 1][1], bx = main[i][0], bz = main[i][1];
    const seg = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(seg / 2));
    for (let k = 0; k < n; k++) {
      const t = k / n, x = ax + (bx - ax) * t, zz = az + (bz - az) * t;
      if (ok(x, zz)) cands.push([x, zz]);
    }
  }
  if (!cands.length) return;
  const p = cands[Math.floor(Math.random() * cands.length)];
  z.waystone.x = p[0];
  z.waystone.z = p[1];
}

// Туман миникарты: карта открывается по мере того, как Кот проходит участок
export const MAP_FOG = 4;
function mapGrid(zn) {
  const cols = Math.max(1, Math.ceil(zn.halfW * 2 / MAP_FOG));
  const rows = Math.max(1, Math.ceil(zn.halfH * 2 / MAP_FOG));
  let e = G.explored[zn.id];
  if (!e || e.cols !== cols || e.rows !== rows) {
    e = { cols, rows, data: new Uint8Array(cols * rows) };
    G.explored[zn.id] = e;
  }
  return e;
}
export function isMapExplored(x, z, zn = zone()) {
  const e = G.explored[zn.id];
  if (!e) return false;
  const cx = Math.floor((x + zn.halfW) / MAP_FOG), cz = Math.floor((z + zn.halfH) / MAP_FOG);
  if (cx < 0 || cz < 0 || cx >= e.cols || cz >= e.rows) return false;
  return !!e.data[cz * e.cols + cx];
}
export function revealMap(x, z, r = 10) {
  const zn = zone(), e = mapGrid(zn);
  const x0 = Math.max(0, Math.floor((x - r + zn.halfW) / MAP_FOG));
  const x1 = Math.min(e.cols - 1, Math.floor((x + r + zn.halfW) / MAP_FOG));
  const z0 = Math.max(0, Math.floor((z - r + zn.halfH) / MAP_FOG));
  const z1 = Math.min(e.rows - 1, Math.floor((z + r + zn.halfH) / MAP_FOG));
  const r2 = r * r;
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
    const wx = -zn.halfW + (cx + 0.5) * MAP_FOG;
    const wz = -zn.halfH + (cz + 0.5) * MAP_FOG;
    if ((wx - x) * (wx - x) + (wz - z) * (wz - z) <= r2) e.data[cz * e.cols + cx] = 1;
  }
}

export function enterZone(zIdx, keepHeroHp = true) {
  G.zoneIdx = zIdx;
  const z = zone();
  placeWaystone(z);
  const prevHp = G.hero ? G.hero.hp : heroStats().hp;
  G.units.length = G.foes.length = G.npcs.length = G.critters.length = G.picks.length = G.projectiles.length = G.fx.length = 0;
  G.shopOpen = false;
  G.dialog = null;
  G.waystoneCd = 1.2;
  G.waystoneNear = false;
  G.jumpCd = 0;
  G.journalOpen = false;
  G.danger = null;
  G.toast = null;
  G.barkDwell = 0; G.barkNpc = null; G.barkCd = 0;
  G.waterSaid = false; G.fordSaid = false; G.waterHintT = 0;
  G.zoneSplash = { title: z.title, sub: z.lore || '', t: 3.8 };

  const st = heroStats();
  G.hero = makeUnit('hero', st.id, st, z.spawn.x, z.spawn.z);
  if (keepHeroHp && !z.safe) G.hero.hp = Math.min(st.hp, Math.max(1, prevHp));
  G.units.push(G.hero);
  revealMap(z.spawn.x, z.spawn.z);

  // NPC в этой зоне: живут своей жизнью и неспешно гуляют вокруг своего места
  for (const n of Object.values(NPCS)) {
    if (n.zone !== zIdx) continue;
    const u = makeUnit('npc', 'npc_' + n.id, n, n.x, n.z);
    u.home = { x: n.x, z: n.z };
    u.homeR = n.patrol || 2.6;
    u.walkSpeed = n.walk || 0.55;
    u.spdNow = 0;
    u.tx = n.x; u.tz = n.z;
    u.pauseT = 0.6 + Math.random() * 2.0;
    u.fa = Math.atan2(-n.x, 4 - n.z);
    G.units.push(u);
    G.npcs.push(u);
  }

  // Враги
  for (const fDef of z.foes) {
    const def = FOES[fDef.kind];
    const u = makeUnit('foe', fDef.kind, def, fDef.x, fDef.z);
    G.units.push(u);
    G.foes.push(u);
  }
  writeSave();

  // Сундуки, россыпи самоцветов, лечебные травы, обереги и квестовые предметы
  for (const c of (z.chests || [])) G.picks.push({ kind: 'chest', x: c.x, z: c.z, gems: c.gems, tier: c.tier || 'wood' });
  const marks = z.id === 'shrine'
    ? ['obelisk_ruined', 'obelisk_damaged']
    : ['obelisk_intact', 'obelisk_aged'];
  (z.gemCaches || []).forEach((g, i) => G.picks.push({ kind: 'gems', x: g.x, z: g.z, gems: g.gems, mark: marks[i % marks.length] }));
  for (const ch of (z.charms || [])) if (!G.save.charms[ch.id]) G.picks.push({ kind: 'charm', charmId: ch.id, x: ch.x, z: ch.z });
  for (const h of (z.herbs || [])) G.picks.push({ kind: 'herb', x: h.x, z: h.z, heal: h.heal });
  for (const m of (z.meats || [])) G.picks.push({ kind: 'meat', x: m.x, z: m.z });
  for (const qi of (z.questItems || [])) {
    if (!questItemVisible(qi)) continue;
    G.picks.push({ kind: qi.kind, id: qi.id, label: qi.label, x: qi.x, z: qi.z });
  }
  for (const ls of (z.loreStones || [])) {
    if (G.save.lore[ls.loreId]) continue;
    G.picks.push({ kind: 'lore', loreId: ls.loreId, label: LORE[ls.loreId]?.title || 'Запись', x: ls.x, z: ls.z });
  }
  ensureStoryStep();

  G.zoneCleared = z.safe || G.foes.length === 0;
  buildWorld(zIdx);

  if (!G.introOpen) {
    if (zIdx === 0) say('hub');
    else if (zIdx === 1) say('enter1');
    else if (zIdx === 2) say('enter2');
    else if (zIdx === 3) say('enter3');
    else if (zIdx === 4) { say('enterHome'); unlockLore('berezhki'); }
  }
}

export function startRun(startZone = 0) {
  const wanted = startZone;
  const blocked = startZone > 0 && !zoneUnlocked(startZone);
  if (blocked) startZone = 0;
  G.run = 0; G.runGems = 0; G.abilityCd = 0; G.dashCd = 0; G.jumpCd = 0; G.bubble = null; G.lowSaid = false;
  G.explored = {};
  G.waterSaid = false;
  G.fordSaid = false;
  G.waterHintT = 0;
  G.journalOpen = false; G.toast = null; G.danger = null;
  G.introOpen = (startZone === 0 && !G.save.introSeen);
  G.mode = 'play';
  enterZone(startZone, false);
  if (blocked) toast(zoneLockReason(wanted) + '. Пока — глава 1: Солнечная Явь', 4.8);
}

export function click(p) {
  const h = G.hero;
  if (G.mode !== 'play' || !h.alive || G.shopOpen || G.dialog || G.introOpen || G.journalOpen) return;
  const z = zone();

  // Клик по NPC — подойти и поговорить
  for (const n of G.npcs) {
    if (Math.hypot(p.x - n.x, p.z - n.z) < 2.1) {
      h.moveTo = { x: n.x, z: n.z, talkNpc: n.npcId };
      h.target = null;
      return;
    }
  }
  // Клик по Алтарю в Белограде
  if (z.safe && z.altar && Math.hypot(p.x - z.altar.x, p.z - z.altar.z) < 2.4) {
    h.moveTo = { x: z.altar.x, z: z.altar.z, openShop: true };
    h.target = null;
    return;
  }
  // Клик по костру — подойти и пожарить мясо
  const fire = G.statics.find(s => /^world\/campfire_(intact|aged|damaged)$/.test(s.key) && Math.hypot(p.x - s.x, p.z - s.z) < 2.3);
  if (fire) {
    h.target = null;
    if (Math.hypot(h.x - fire.x, h.z - fire.z) < 3.0) openCampfire();
    else h.moveTo = { x: fire.x, z: fire.z, campfire: true };
    return;
  }
  // Клик по врагу
  let foe = null, best = 1.7;
  for (const f of G.foes) if (f.alive) {
    const d = Math.hypot(f.x - p.x, f.z - p.z) - f.r;
    if (d < best) { best = d; foe = f; }
  }
  if (foe) { h.target = foe; h.moveTo = null; }
  else { h.moveTo = { x: p.x, z: p.z }; h.target = null; }
}

// Способность Q: Мурлыканье-Сон
export function cast() {
  const h = G.hero;
  if (G.mode !== 'play' || !h.alive || G.abilityCd > 0 || G.shopOpen || G.dialog || G.introOpen || G.journalOpen) return false;
  const st = heroStats();
  G.abilityCd = st.ability.cd;
  h.castT = 0.6;
  G.fx.push({ type: 'ring', x: h.x, z: h.z, r: st.abilityR });
  sfx('cast');
  for (const f of G.foes) if (f.alive && dist(f, h) < st.abilityR + f.r) {
    f.slowT = st.ability.slowDur;
    f.slowMul = st.ability.slowMul;
    hurt(f, st.abilityDmg);
  }
  return true;
}

// Рывок / Отскок (Shift / E / кнопка ⚡): быстрый прыжок с короткой неуязвимостью
export function dash() {
  const h = G.hero;
  if (G.mode !== 'play' || !h.alive || G.dashCd > 0 || G.shopOpen || G.dialog || G.introOpen || G.journalOpen) return false;
  const dDef = HEROES[G.save.heroId]?.dash || { cd: 2.2, dist: 5.2, invuln: 0.4 };
  G.dashCd = dDef.cd;
  h.invulnT = dDef.invuln;
  h.state = 'idle';
  h.target = null;
  h.moveTo = null;
  let dx = Math.sin(h.fa || 0), dz = Math.cos(h.fa || 0);
  const kx = G.input.right - G.input.left, kz = G.input.down - G.input.up;
  if (kx || kz) { const l = Math.hypot(kx, kz); dx = kx / l; dz = kz / l; h.fa = Math.atan2(dx, dz); }
  const dur = 0.18;
  h.dashT = dur;
  h.dashVx = (dx * dDef.dist) / dur;
  h.dashVz = (dz * dDef.dist) / dur;
  G.fx.push({ type: 'ring', x: h.x, z: h.z, r: 1.6 });
  sfx('swing');
  return true;
}

// Прыжок (Пробел / ⤒): короткий хмельной скачок с неуязвимостью.
// Через глубокую воду не переносит — реку по-прежнему переходят только по мосту или броду.
export function jump() {
  const h = G.hero;
  if (G.mode !== 'play' || !h.alive || G.jumpCd > 0 || h.jumpT > 0 || G.shopOpen || G.dialog || G.introOpen || G.journalOpen) return false;
  G.jumpCd = 1.35;
  h.state = 'idle';
  h.target = null;
  h.moveTo = null;
  h.invulnT = Math.max(h.invulnT, 0.28);
  let dx = Math.sin(h.fa || 0), dz = Math.cos(h.fa || 0);
  const kx = G.input.right - G.input.left, kz = G.input.down - G.input.up;
  if (kx || kz) { const l = Math.hypot(kx, kz); dx = kx / l; dz = kz / l; h.fa = Math.atan2(dx, dz); }
  const dur = 0.42, dist = 2.6;
  h.jumpT = dur; h.jumpDur = dur;
  h.jumpVx = (dx * dist) / dur;
  h.jumpVz = (dz * dist) / dur;
  G.fx.push({ type: 'ring', x: h.x, z: h.z, r: 0.9 });
  sfx('swing');
  return true;
}

export function strikeNearest() {
  const h = G.hero;
  if (G.mode !== 'play' || !h.alive || G.shopOpen || G.dialog || G.introOpen || G.journalOpen) return false;
  let best = null, bd = 6.5;
  for (const f of G.foes) if (f.alive) { const d = dist(f, h); if (d < bd) { bd = d; best = f; } }
  if (best) { h.target = best; h.moveTo = null; return true; }
  return false;
}

function hurt(u, dmg) {
  if (!u.alive || (u.kind === 'hero' && u.invulnT > 0)) return;
  u.hp -= dmg; u.flash = 1;
  G.fx.push({ type: 'hit', x: u.x, z: u.z, h: u.h });
  sfx(u.kind === 'hero' ? 'hurt' : 'hit');
  if (u.hp <= 0) {
    u.hp = 0; u.alive = false; u.state = 'idle'; u.moving = false;
    G.fx.push({ type: 'die', x: u.x, z: u.z });
    if (u.kind === 'hero') {
      G.mode = 'over';
      sfx('lose');
      say('retreat');
    } else {
      markBestiary(u.name, true);
      writeSave();
      if (u.gems > 0) G.picks.push({ kind: 'gem', x: u.x, z: u.z, gems: u.gems });
      if (u.meat && Math.random() < u.meat) {
        G.picks.push({ kind: 'meat', x: u.x + rand(-0.5, 0.5), z: u.z + rand(-0.5, 0.5), meat: 1 });
      }
    }
  } else if (u.kind === 'hero' && u.hp < u.maxHp * 0.34 && !G.lowSaid) {
    G.lowSaid = true;
    say('low');
  }
}

function clampAndCollide(u) {
  const z = zone();
  u.x = Math.max(-z.halfW, Math.min(z.halfW, u.x));
  u.z = Math.max(-z.halfH, Math.min(z.halfH, u.z));
  for (const c of G.colliders) {
    if (c.hw || c.hd) {
      // Прямоугольный коллайдер (плоские постройки): выталкиваем по минимальной оси
      const hw = (c.hw || 0.7) + u.r, hd = (c.hd || 0.7) + u.r;
      const dx = u.x - c.x, dz = u.z - c.z;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
        const px = hw - Math.abs(dx), pz = hd - Math.abs(dz);
        if (px < pz) u.x = c.x + (dx < 0 ? -hw : hw);
        else u.z = c.z + (dz < 0 ? -hd : hd);
      }
      continue;
    }
    const dx = u.x - c.x, dz = u.z - c.z, d = Math.hypot(dx, dz) || 0.01, need = u.r + c.r;
    if (d < need) { u.x += dx / d * (need - d); u.z += dz / d * (need - d); }
  }
}

function moveToward(u, x, z, dt) {
  const wading = u.kind === 'hero' && onFord(u.x, u.z) && isDeep(u.x, u.z);
  const spd = u.speed * (u.slowT > 0 ? u.slowMul : 1) * (wading ? 0.82 : 1);
  const dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz) || 1, step = Math.min(d, spd * dt);
  let nx = u.x + dx / d * step, nz = u.z + dz / d * step;
  if (u.kind === 'hero' && inWater(nx, nz)) {
    // Не входим в глубокую воду: скользим вдоль берега, а если нельзя — стоим
    if (!inWater(nx, u.z)) nz = u.z;
    else if (!inWater(u.x, nz)) nx = u.x;
    else { u.fa = Math.atan2(dx, dz); waterHint(); return; }
  }
  u.x = nx; u.z = nz;
  u.fa = Math.atan2(dx, dz);
  u.moving = true;
  clampAndCollide(u);
}

// Плавно довернуть селянина к точке (без мгновенных разворотов)
function turnNpc(u, tx, tz, dt, rate = 5) {
  const want = Math.atan2(tx - u.x, tz - u.z);
  const d = Math.atan2(Math.sin(want - (u.fa || 0)), Math.cos(want - (u.fa || 0)));
  u.fa = (u.fa || 0) + d * Math.min(1, dt * rate);
}

// Мирные селяне: неспешно гуляют вокруг своего дома, а завидев Кота — оборачиваются к нему.
function stepNpc(u, dt) {
  u.moving = false;
  const h = G.hero;
  if (h && h.alive && Math.hypot(h.x - u.x, h.z - u.z) < 2.4) {
    u.pauseT = Math.max(u.pauseT, 0.4);
    turnNpc(u, h.x, h.z, dt, 4);
    return;
  }
  if (u.pauseT > 0) { u.pauseT -= dt; return; }
  const home = u.home, d = Math.hypot(u.tx - u.x, u.tz - u.z);
  if (d < 0.22) {
    u.pauseT = 0.6 + Math.random() * 1.7;
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * u.homeR;
    u.tx = home.x + Math.cos(a) * r;
    u.tz = home.z + Math.sin(a) * r;
    if (inWater(u.tx, u.tz)) { u.tx = home.x; u.tz = home.z; }
    return;
  }
  // Плавный разгон/замедление шага
  u.spdNow = (u.spdNow || 0) + ((u.walkSpeed || 0.55) - (u.spdNow || 0)) * Math.min(1, dt * 2.2);
  const step = Math.min(d, Math.max(0.05, u.spdNow) * dt);
  const nx = u.x + (u.tx - u.x) / d * step;
  const nz = u.z + (u.tz - u.z) / d * step;
  if (inWater(nx, nz) || Math.hypot(nx - home.x, nz - home.z) > u.homeR + 0.5) {
    u.tx = home.x; u.tz = home.z;
    u.pauseT = 0.5;
    return;
  }
  const px = u.x, pz = u.z;
  u.x = nx; u.z = nz;
  clampAndCollide(u);
  // Упёрся в стену или забор — вернуться к своему месту и выбрать другую точку
  if (Math.hypot(u.x - px, u.z - pz) < step * 0.3) { u.tx = home.x; u.tz = home.z; }
  turnNpc(u, u.tx, u.tz, dt, 4);
  u.moving = true;
}

function stepUnit(u, dt) {
  u.flash = Math.max(0, u.flash - dt * 5);
  u.slowT = Math.max(0, u.slowT - dt);
  u.invulnT = Math.max(0, u.invulnT - dt);
  u.moving = false;
  if (!u.alive) { u.deadT += dt; return; }
  if (u.kind === 'npc') { stepNpc(u, dt); return; }
  u.cd = Math.max(0, u.cd - dt);
  u.castT = Math.max(0, (u.castT || 0) - dt);

  if (u.jumpT > 0) {
    u.jumpT = Math.max(0, u.jumpT - dt);
    let vx = u.jumpVx, vz = u.jumpVz;
    if (u.kind === 'hero' && inWater(u.x + vx * dt, u.z + vz * dt)) {
      if (!inWater(u.x + vx * dt, u.z)) vz = 0;
      else if (!inWater(u.x, u.z + vz * dt)) vx = 0;
      else { vx = vz = 0; u.jumpT = 0; }
    }
    u.x += vx * dt; u.z += vz * dt;
    u.moving = true;
    clampAndCollide(u);
    return;
  }

  if (u.dashT > 0) {
    u.dashT -= dt;
    const nx = u.x + u.dashVx * dt, nz = u.z + u.dashVz * dt;
    if (u.kind === 'hero' && inWater(nx, nz)) { u.dashT = 0; waterHint(); }
    else { u.x = nx; u.z = nz; }
    u.moving = true;
    clampAndCollide(u);
    return;
  }

  if (u.state !== 'idle') {
    u.st -= dt * (u.slowT > 0 ? 0.6 : 1);
    if (u.state === 'windup' && u.st <= 0) {
      u.state = 'strike'; u.st = 0.22;
      const t = u.target;
      if (u.ranged && t && t.alive) {
        const dx = t.x - u.x, dz = t.z - u.z, d = Math.hypot(dx, dz) || 1;
        G.projectiles.push({ x: u.x, z: u.z, vx: dx / d * u.projSpeed, vz: dz / d * u.projSpeed, dmg: u.dmg, r: 0.35, life: 2.3 });
      } else if (u.boss) {
        if (u.bossMode === 'ice' && t && t.alive) {
          const dx = t.x - u.x, dz = t.z - u.z, d = Math.hypot(dx, dz) || 1;
          G.projectiles.push({ x: u.x, z: u.z, vx: dx / d * u.projSpeed, vz: dz / d * u.projSpeed, dmg: u.dmg, r: 0.4, life: 2.6 });
          G.fx.push({ type: 'cast', x: u.x, z: u.z });
        } else {
          G.fx.push({ type: 'ring', x: u.x, z: u.z, r: u.slamR });
          if (t && t.alive && dist(u, t) <= u.slamR + t.r) hurt(t, u.dmg);
        }
      } else if (t && t.alive && dist(u, t) <= u.reach + t.r + 0.7) {
        hurt(t, u.dmg);
      }
    } else if (u.state === 'strike' && u.st <= 0) u.state = 'idle';
    return;
  }

  if (u.target && !u.target.alive) u.target = null;
  const t = u.target;
  if (t) {
    // Босс с ледяным дыханием бьёт и на подходе: стоять в 4–8 шагах от него небезопасно.
    const atkR = u.boss
      ? (u.projSpeed > 0 ? Math.max(u.reach + 6, u.slamR) : Math.max(u.reach, u.slamR))
      : u.reach;
    if (dist(u, t) <= atkR + t.r) {
      u.fa = Math.atan2(t.x - u.x, t.z - u.z);
      if (u.cd <= 0) {
        u.state = 'windup'; u.st = u.st0 = u.windup; u.cd = u.cdMax;
        // Дальний замах — иней в Кота, ближний — морозный круг по земле.
        u.bossMode = u.boss && u.projSpeed > 0 && dist(u, t) > u.slamR + t.r ? 'ice' : 'slam';
        if (u.kind === 'hero') sfx('swing');
        if (u.boss && u.bossMode !== 'ice') {
          G.fx.push({ type: 'warn', x: u.x, z: u.z, r: u.slamR, dur: u.windup });
        }
        if (u.boss && !u.warned) { u.warned = true; say('bossWarn'); }
      }
    } else {
      const via = viaTarget(u, t.x, t.z);
      moveToward(u, via.x, via.z, dt);
    }
  } else if (u.moveTo) {
    // Идём к NPC — держим цель на живом селянине, а не на точке, где он стоял при клике
    if (u.moveTo.talkNpc) {
      const n = G.npcs.find(k => k.npcId === u.moveTo.talkNpc);
      if (n) { u.moveTo.x = n.x; u.moveTo.z = n.z; }
    }
    const stopR = u.moveTo.talkNpc || u.moveTo.openShop || u.moveTo.campfire ? 2.1 : 0.35;
    if (Math.hypot(u.moveTo.x - u.x, u.moveTo.z - u.z) < stopR) {
      const { openShop, talkNpc, campfire } = u.moveTo;
      u.moveTo = null;
      if (talkNpc) talkTo(talkNpc);
      else if (openShop && zone().safe) setShop(true);
      else if (campfire) openCampfire();
    } else {
      const via = viaTarget(u, u.moveTo.x, u.moveTo.z);
      moveToward(u, via.x, via.z, dt);
    }
  }
}

function foeBrain(f, dt) {
  const h = G.hero;
  if (h.alive && dist(f, h) < f.sight) {
    // Зверь заметил Кота — только теперь он попадает в бестиарий.
    if (markBestiary(f.name, false)) {
      writeSave();
      toast('Бестиарий пополнился: «' + FOES[f.name].name + '»', 2.8);
    }
    f.target = h; f.moveTo = null; return;
  }
  f.target = null;
  f.wanderT -= dt;
  if (f.wanderT <= 0) {
    f.wanderT = rand(2, 5);
    f.moveTo = { x: f.x + rand(-4.5, 4.5), z: f.z + rand(-4.5, 4.5) };
  }
}

// Мирная живность: гуляет по маленькой поляне вокруг своего дома.
function stepCritter(c, dt) {
  c.moving = false;
  if (c.pauseT > 0) { c.pauseT -= dt; return; }
  if (Math.hypot(c.tx - c.x, c.tz - c.z) < 0.22) {
    c.pauseT = 0.9 + Math.random() * 2.4;
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * c.homeR;
    c.tx = c.home.x + Math.cos(a) * r;
    c.tz = c.home.z + Math.sin(a) * r;
    if (inWater(c.tx, c.tz)) { c.tx = c.home.x; c.tz = c.home.z; }
    return;
  }
  const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz) || 1;
  const nx = c.x + dx / d * c.speed * dt, nz = c.z + dz / d * c.speed * dt;
  if (Math.hypot(nx - c.home.x, nz - c.home.z) > c.homeR || inWater(nx, nz)) {
    c.tx = c.home.x; c.tz = c.home.z;
    c.pauseT = 0.7;
    return;
  }
  c.x = nx; c.z = nz;
  c.fa = Math.atan2(dx, dz);
  c.moving = true;
  clampAndCollide(c);
}

export function update(dt) {
  if (G.bubble) { G.bubble.t -= dt; if (G.bubble.t <= 0) G.bubble = null; }
  if (G.zoneSplash) { G.zoneSplash.t -= dt; if (G.zoneSplash.t <= 0) G.zoneSplash = null; }
  if (G.toast) { G.toast.t -= dt; if (G.toast.t <= 0) G.toast = null; }
  G.barkCd = Math.max(0, G.barkCd - dt);
  G.danger = null;
  if (G.mode !== 'play' || G.shopOpen || G.dialog || G.introOpen || G.journalOpen) return;

  G.run += dt;
  if (G.fx.length > 80) G.fx.length = 0;
  G.abilityCd = Math.max(0, G.abilityCd - dt);
  G.dashCd = Math.max(0, G.dashCd - dt);
  G.jumpCd = Math.max(0, G.jumpCd - dt);
  G.waystoneCd = Math.max(0, G.waystoneCd - dt);
  G.waterHintT = Math.max(0, G.waterHintT - dt);

  const h = G.hero, z = zone();
  if (h.alive && !h.target && !h.moveTo && !z.safe) {
    let best = null, bd = 3.5;
    for (const f of G.foes) if (f.alive) { const d = dist(f, h); if (d < bd) { bd = d; best = f; } }
    h.target = best;
  }
  stepUnit(h, dt);
  // Аварийный выход: если Кот оказался в глубокой воде (например, после старого сохранения) — на берег
  if (h.alive && inWater(h.x, h.z)) {
    const shore = nearestShore(h.x, h.z);
    h.x = shore.x; h.z = shore.z;
    h.jumpT = 0; h.dashT = 0; h.moveTo = null; h.target = null;
    toast('Кот выбрался на берег', 2.4);
  }
  if (h.alive) revealMap(h.x, h.z);
  for (const f of G.foes) { if (f.alive) foeBrain(f, dt); stepUnit(f, dt); }
  for (const n of G.npcs) stepUnit(n, dt);
  for (const c of G.critters) stepCritter(c, dt);

  for (let i = 0; i < G.foes.length; i++) for (let j = i + 1; j < G.foes.length; j++) {
    const a = G.foes[i], b = G.foes[j];
    if (!a.alive || !b.alive) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, need = a.r + b.r - d;
    if (need > 0) { const k = need / d * 0.5; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
  }

  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const pr = G.projectiles[i];
    pr.life -= dt;
    pr.x += pr.vx * dt; pr.z += pr.vz * dt;
    if (h.alive && Math.hypot(pr.x - h.x, pr.z - h.z) < h.r + pr.r) {
      hurt(h, pr.dmg);
      G.projectiles.splice(i, 1);
    } else if (pr.life <= 0) G.projectiles.splice(i, 1);
  }

  for (let i = G.foes.length - 1; i >= 0; i--) {
    if (!G.foes[i].alive && G.foes[i].deadT > 2) {
      G.units.splice(G.units.indexOf(G.foes[i]), 1);
      G.foes.splice(i, 1);
    }
  }

  // Красный круг Лешего: крупная подсказка «рывок», пока удар не случился
  for (const f of G.foes) {
    if (f.alive && f.boss && f.state === 'windup' && dist(f, h) <= f.slamR + h.r + 0.4) {
      G.danger = { t: f.st, ready: G.dashCd <= 0 };
      if (!G.save.dashTipSeen) {
        G.save.dashTipSeen = true;
        writeSave();
        toast('Красный круг! Жми Shift или ⚡ — отскочи в сторону', 3.4);
      }
      break;
    }
  }

  // Живые реплики NPC, когда герой стоит рядом
  if (!G.dialog && !G.bubble) {
    let near = null, nd = 3.4;
    for (const n of G.npcs) { const d = dist(n, h); if (d < nd) { nd = d; near = n; } }
    if (near) {
      if (G.barkNpc === near.npcId) G.barkDwell += dt; else { G.barkNpc = near.npcId; G.barkDwell = 0; }
      if (G.barkDwell >= 1.6 && G.barkCd <= 0) {
        const lines = BARK[near.npcId] || [];
        if (lines.length) G.bubble = { who: near.label, text: lines[(Math.random() * lines.length) | 0], t: 4 };
        G.barkDwell = 0; G.barkCd = 13;
      }
    } else { G.barkNpc = null; G.barkDwell = 0; }
  }

  // Подсказка у ещё спящего камня-указателя
  if (h.alive && z.waystone && !G.zoneCleared) {
    G.gateWarnCd = Math.max(0, G.gateWarnCd - dt);
    if (G.gateWarnCd <= 0 && Math.hypot(h.x - z.waystone.x, h.z - z.waystone.z) < 4.2) {
      G.gateWarnCd = 7;
      toast('Обелиск спит: руны зажгутся, когда тропа будет чиста', 3);
    }
  }

  // Река: первая холодная вода, скрытый брод и гнездо шишиги
  if (h.alive && !G.dialog && !G.introOpen) {
    if (!G.waterSaid && nearDeepWater(h.x, h.z)) {
      G.waterSaid = true;
      say('riverFound');
    }
    if (!G.fordSaid) {
      const f = (z.fords || []).find(fo => Math.hypot(h.x - fo.x, h.z - fo.z) < 7);
      if (f) { G.fordSaid = true; toast('Мелководье: здесь реку можно перейти вброд', 3.6); }
    }
    const nest = (z.events || []).find(e => e.id === 'mq_nest');
    if (nest && mqOf('mq_nest').state === 'new' && Math.hypot(h.x - nest.x, h.z - nest.z) < nest.r) {
      openNestDialog();
    }
  }

  const aliveFoes = G.foes.filter(f => f.alive).length;
  if (!G.zoneCleared && aliveFoes === 0) {
    G.zoneCleared = true;
    if (z.id === 'shrine') {
      if (mqOf('mq_leshy').state !== 'done') {
        sfx('ui');
        G.dialog = {
          npcId: 'leshy', speaker: 'Буйный Леший', role: 'Хранитель Древнего капища',
          text: 'Ты силён, кот… Сила ушла из моих ветвей, и Лунный Жёлудь теперь у тебя. Верни его роще — и я снова стану хранителем. Или забери силу себе. Выбирай, пока лес слушает.',
          choices: [
            { label: 'Вернуть Лунный Жёлудь роще', fn: () => {
              setMqState('mq_leshy', 'done', 'spare');
              giveCharm('charm_moon');
              finishFate('mq_leshy', 'Лунный Жёлудь вернули роще');
              G.dialog = null;
              winGame();
            } },
            { label: 'Забрать силу Лешего (+25 ◆)', fn: () => {
              setMqState('mq_leshy', 'done', 'take');
              addGems(25);
              G.save.flags.forestGrief = (G.save.flags.forestGrief || 0) + 1;
              writeSave();
              finishFate('mq_leshy', 'силу Лешего забрали себе');
              G.dialog = null;
              winGame();
            } },
          ],
        };
        return;
      }
      winGame();
      return;
    } else {
      if (z.id === 'birch') G.save.flags.clearedBirch = true;
      if (z.id === 'amber') G.save.flags.clearedAmber = true;
      writeSave();
      G.fx.push({ type: 'waystone', x: z.waystone.x, z: z.waystone.z });
      sfx('coin');
      say('cleared');
    }
  }

  // Подбор самоцветов, сундуков, трав, оберегов и квестовых предметов
  for (let i = G.picks.length - 1; i >= 0; i--) {
    const p = G.picks[i];
    if (h.alive && Math.hypot(p.x - h.x, p.z - h.z) < h.r + 1.35) {
      G.picks.splice(i, 1);
      G.fx.push({ type: 'pick', x: p.x, z: p.z });
      sfx('coin');
      if (p.kind === 'story') { completeStoryStep(p); continue; }
      if (p.gems) {
        G.runGems += p.gems; G.save.gems += p.gems; writeSave();
        if (p.kind === 'chest') toast((p.tier === 'gold' ? 'Золотой сундук' : 'Сундук') + ': +' + p.gems + ' ◆', 2.6);
        else if (p.kind === 'gems') toast('Древний обелиск: +' + p.gems + ' ◆', 2.2);
      }
      if (p.heal) {
        const heal = p.heal + (h.herbBonus || 0);
        h.hp = Math.min(h.maxHp, h.hp + heal);
        G.lowSaid = false;
        toast('Лечебная трава: +' + heal + ' здоровья', 2.2);
      }
      if (p.kind === 'meat') {
        G.save.flags.meat = (Number(G.save.flags.meat) || 0) + 1;
        writeSave();
        toast('Сырое мясо: пожарьте его на костре', 3.2);
      }
      if (p.kind === 'quest_amulet') {
        G.save.quests.amulet = true;
        if (G.save.quests.elder !== 'done') G.save.quests.elder = 'found';
        writeSave();
        say('amuletFound');
      } else if (p.kind === 'quest_thyme') {
        G.save.quests.thyme = Math.min(3, (G.save.quests.thyme || 0) + 1);
        if (G.save.quests.thyme >= 3 && G.save.quests.herbalist !== 'done') {
          G.save.quests.herbalist = 'found';
          say('thymeDone');
        }
        writeSave();
      } else if (p.kind === 'quest_sack') {
        setMqState('mq_grain', 'ready');
        say('sackFound');
      } else if (p.kind === 'quest_log') {
        setMqState('mq_miller', 'ready');
        say('logFound');
      } else if (p.kind === 'quest_gusli') {
        setMqState('mq_gusli', 'ready');
        say('gusliFound');
      } else if (p.kind === 'quest_bell') {
        setMqState('mq_bell', 'ready');
        say('bellFound');
      } else if (p.kind === 'quest_blesna') {
        setMqState('mq_blesna', 'ready');
        say('blesnaFound');
      } else if (p.kind === 'lore') {
        unlockLore(p.loreId);
        say('loreFound');
      } else if (p.kind === 'charm') {
        const ch = CHARMS[p.charmId];
        G.save.charms[p.charmId] = true;
        writeSave();
        applyHeroStats();
        if (p.charmId === 'charm_heart') h.hp = Math.min(h.maxHp, h.hp + 15);
        if (ch) toast('Оберег найден: «' + ch.name + '» — ' + ch.desc, 4.8);
        sfx('ui');
      }
    }
  }

  // Камень-указатель: подходим — открывается выбор «продолжить путь / вернуться в лагерь»
  if (h.alive && z.waystone && !G.dialog && !G.introOpen) {
    const near = Math.hypot(h.x - z.waystone.x, h.z - z.waystone.z) < 2.9;
    if (near && !G.waystoneNear && G.waystoneCd <= 0) waystoneChoices();
    G.waystoneNear = near;
  } else {
    G.waystoneNear = false;
  }
  if (h.alive && G.zoneCleared && z.waystone && z.id !== 'berezhki' && Math.hypot(h.x - z.waystone.x, h.z - z.waystone.z) < 2.9) {
    G.save.bestZone = Math.max(G.save.bestZone, G.zoneIdx);
    writeSave();
  }
}
