// Бот-тестировщик: закрывает летопись, берёт квест, проходит 3 зоны, уклоняется рывком от босса и бьёт врагов.
import { G, zone, startRun, update, cast, dash, closeIntro, chooseDialog, talkTo } from './game.js';
import { ABILITY } from './data.js';

const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const cfg = { skill: 0.7, log: [], minHp: 1 };
const note = msg => cfg.log.push(Math.round(G.run) + 'с ' + msg);

export function botStep() {
  const h = G.hero;
  if (G.mode !== 'play' || !h || !h.alive) return;
  if (G.introOpen) { closeIntro(); return; }
  if (G.dialog) {
    const d = G.dialog;
    chooseDialog(0);
    if (G.dialog === d) {
      for (let i = 1; i < d.choices.length; i++) { chooseDialog(i); if (G.dialog !== d) break; }
    }
    return;
  }

  cfg.minHp = Math.min(cfg.minHp, h.hp / h.maxHp);
  const z = zone();

  // В Белограде — говорим со Старостой, потом идём к камню-указателю
  if (z.safe) {
    if (G.save.quests.elder === 'new' || G.save.quests.elder === 'found') {
      const elder = G.npcs.find(n => n.npcId === 'elder');
      if (elder && d2(elder, h) < 2.3) { talkTo('elder'); return; }
      if (elder) { h.target = null; h.moveTo = { x: elder.x, z: elder.z }; return; }
    }
    if (z.waystone) { h.target = null; h.moveTo = { x: z.waystone.x, z: z.waystone.z }; }
    return;
  }

  const foes = G.foes.filter(f => f.alive), near = foes.filter(f => d2(f, h) < 5.0);
  if (near.length >= 2 && G.abilityCd <= 0 && near.some(f => d2(f, h) < ABILITY.r)) {
    cast(); note('способность по ' + near.length);
  }

  // Осторожный бот уклоняется рывком от красного круга Лешего
  const dangerBoss = foes.find(f => f.boss && f.state === 'windup' && d2(f, h) < f.slamR + 1.0);
  if (dangerBoss && cfg.skill >= 0.5) {
    const d = d2(dangerBoss, h) || 1;
    h.fa = Math.atan2(h.x - dangerBoss.x, h.z - dangerBoss.z);
    if (G.dashCd <= 0) { dash(); note('рывок от Лешего'); return; }
    h.target = null; h.moveTo = { x: h.x + (h.x - dangerBoss.x) / d * 5, z: h.z + (h.z - dangerBoss.z) / d * 5 };
    return;
  }

  // Лечение травой при падении HP
  if (h.hp < h.maxHp * 0.55) {
    const herb = G.picks.filter(p => p.kind === 'herb').sort((a, b) => d2(a, h) - d2(b, h))[0];
    if (herb) { h.target = null; h.moveTo = { x: herb.x, z: herb.z }; return; }
  }

  if (foes.length) {
    h.target = foes.sort((a, b) => d2(a, h) - d2(b, h))[0];
    h.moveTo = null;
    return;
  }

  // Квестовые предметы и сундуки, затем камень-указатель дальше
  const loot = G.picks.filter(p => p.kind !== 'herb' || h.hp < h.maxHp * 0.9).sort((a, b) => d2(a, h) - d2(b, h))[0];
  if (loot) { h.target = null; h.moveTo = { x: loot.x, z: loot.z }; return; }
  if (G.zoneCleared && z.waystone) {
    h.target = null; h.moveTo = { x: z.waystone.x, z: z.waystone.z };
  }
}

export function simulate(seconds, dt = 1 / 30) {
  for (let i = 0, n = Math.round(seconds / dt); i < n; i++) {
    botStep();
    update(dt);
    if (G.mode !== 'play') break;
  }
  return { mode: G.mode, zone: G.zoneIdx, time: Math.round(G.run), gems: G.runGems, hp: Math.round(G.hero.hp), minHp: Math.round(cfg.minHp * 100) + '%', quests: { ...G.save.quests }, log: cfg.log.slice() };
}

export function batch(n = 5, skill = 0.7, limit = 1000) {
  const out = [];
  for (let i = 0; i < n; i++) {
    G.save.gems = 0;
    G.save.introSeen = false;
    G.save.quests = { elder: 'new', herbalist: 'new', merchantTalked: false, guideTalked: false, thyme: 0, amulet: false, leshy: false };
    startRun(0);
    cfg.skill = skill; cfg.log = []; cfg.minHp = 1;
    const s = simulate(limit);
    out.push({ mode: s.mode, zone: s.zone, time: s.time, gems: s.gems, minHp: s.minHp, amulet: s.quests.amulet, thyme: s.quests.thyme });
  }
  const wins = out.filter(r => r.mode === 'won');
  console.table(out);
  return { runs: out, wins: wins.length + ' из ' + n, avgTime: wins.length ? Math.round(wins.reduce((a, r) => a + r.time, 0) / wins.length) : null };
}
