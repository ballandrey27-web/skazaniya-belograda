// Логика игры: герой, враги, удары, сбор, победа и поражение. О рисовании здесь ничего нет:
// рендер сам читает состояние G. Поэтому игру можно прогонять без картинки (бот, проверки из консоли).
import { HERO, FOES, RUN, ABILITY, LINES, CHARS, NAMES } from './data.js';
import { sfx, playVoice } from './audio.js';

export const G = {
  mode: 'title',            // title -> play -> won | over
  units: [], foes: [], picks: [], statics: [],
  fx: [],                   // события для рендера: {type: 'hit' | 'pick' | 'ring' | 'die', x, z, ...}
  hero: null, run: 0, score: 0, abilityCd: 0, foeT: 0, bubble: null,
  input: { held: false, px: 0, py: 0, pid: -1, downT: 0, up: 0, down: 0, left: 0, right: 0, keys: false },
};

const rand = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function makeUnit(kind, name, def, x, z) {
  return {
    kind, name, x, z, r: def.r, h: CHARS[name] || 1.6, scale: 1,
    hp: def.hp, maxHp: def.hp, dmg: def.dmg, speed: def.speed, reach: def.reach, cdMax: def.cd, windup: def.windup, sight: def.sight || 0,
    alive: true, state: 'idle', st: 0, st0: 1, cd: 0, moving: false, fa: 0, flash: 0, deadT: 0,
    target: null, moveTo: null, wanderT: 0,
  };
}

// Реплика: текст показывается всегда, звук — если файл озвучки есть и успел загрузиться
export function say(key) {
  const line = LINES[key];
  if (!line) return;
  const dur = playVoice(key);
  G.bubble = { who: NAMES[line[0]] || line[0], text: line[1], t: Math.max(2.4, dur + 0.4) };
}

function edgePoint() { const a = rand(0, 6.283); return { x: Math.cos(a) * (RUN.mapR - 1), z: Math.sin(a) * (RUN.mapR - 1) }; }
function spawnFoe() { const p = edgePoint(), u = makeUnit('foe', 'slime', FOES.slime, p.x, p.z); G.units.push(u); G.foes.push(u); }
function spawnStar() { const a = rand(0, 6.283), d = rand(4, RUN.mapR - 3); G.picks.push({ kind: 'star', x: Math.cos(a) * d, z: Math.sin(a) * d }); }

export function startRun() {
  G.units.length = G.foes.length = G.picks.length = G.fx.length = 0;
  G.run = 0; G.score = 0; G.abilityCd = 0; G.foeT = RUN.foeEvery; G.bubble = null; G.lowSaid = false;
  G.hero = makeUnit('hero', 'hero', HERO, 0, 0);
  G.units.push(G.hero);
  for (let i = 0; i < RUN.foesAtStart; i++) spawnFoe();
  for (let i = 0; i < RUN.starsOnMap; i++) spawnStar();
  G.mode = 'play';
  say('start');
}

// Клик или тап по земле: по врагу — бить его, по пустому месту — идти туда
export function click(p) {
  const h = G.hero;
  if (G.mode !== 'play' || !h.alive) return;
  let foe = null, best = 1.5;
  for (const f of G.foes) if (f.alive) { const d = Math.hypot(f.x - p.x, f.z - p.z) - f.r; if (d < best) { best = d; foe = f; } }
  if (foe) { h.target = foe; h.moveTo = null; } else { h.moveTo = { x: p.x, z: p.z }; h.target = null; }
}

// Способность: удар по кругу вокруг героя
export function cast() {
  const h = G.hero;
  if (G.mode !== 'play' || !h.alive || G.abilityCd > 0) return false;
  G.abilityCd = ABILITY.cd;
  G.fx.push({ type: 'ring', x: h.x, z: h.z, r: ABILITY.r });
  sfx('cast');
  for (const f of G.foes) if (f.alive && dist(f, h) < ABILITY.r + f.r) hurt(f, ABILITY.dmg);
  return true;
}

function hurt(u, dmg) {
  if (!u.alive) return;
  u.hp -= dmg; u.flash = 1;
  G.fx.push({ type: 'hit', x: u.x, z: u.z, h: u.h });
  sfx(u.kind === 'hero' ? 'hurt' : 'hit');
  if (u.hp <= 0) {
    u.hp = 0; u.alive = false; u.state = 'idle'; u.moving = false;
    G.fx.push({ type: 'die', x: u.x, z: u.z });
    if (u.kind === 'hero') { G.mode = 'over'; sfx('lose'); }
  } else if (u.kind === 'hero' && u.hp < u.maxHp * 0.3 && !G.lowSaid) { G.lowSaid = true; say('low'); }
}

function moveToward(u, x, z, dt) {
  const dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz) || 1, step = Math.min(d, u.speed * dt);
  u.x += dx / d * step; u.z += dz / d * step;
  u.fa = Math.atan2(dx, dz);              // куда смотрит: угол вокруг вертикали
  u.moving = true;
  const far = Math.hypot(u.x, u.z);       // край поля
  if (far > RUN.mapR) { u.x *= RUN.mapR / far; u.z *= RUN.mapR / far; }
}

function stepUnit(u, dt) {
  u.flash = Math.max(0, u.flash - dt * 5);
  u.moving = false;
  if (!u.alive) { u.deadT += dt; return; }
  u.cd = Math.max(0, u.cd - dt);
  if (u.state !== 'idle') {               // замах -> удар -> снова свободен
    u.st -= dt;
    if (u.state === 'windup' && u.st <= 0) {
      u.state = 'strike'; u.st = 0.22;
      const t = u.target;
      if (t && t.alive && dist(u, t) <= u.reach + t.r + 0.7) hurt(t, u.dmg);
    } else if (u.state === 'strike' && u.st <= 0) u.state = 'idle';
    return;
  }
  if (u.target && !u.target.alive) u.target = null;
  const t = u.target;
  if (t) {
    if (dist(u, t) <= u.reach + t.r) {
      u.fa = Math.atan2(t.x - u.x, t.z - u.z);
      if (u.cd <= 0) { u.state = 'windup'; u.st = u.st0 = u.windup; u.cd = u.cdMax; if (u.kind === 'hero') sfx('swing'); }
    } else moveToward(u, t.x, t.z, dt);
  } else if (u.moveTo) {
    if (Math.hypot(u.moveTo.x - u.x, u.moveTo.z - u.z) < 0.25) u.moveTo = null;
    else moveToward(u, u.moveTo.x, u.moveTo.z, dt);
  }
}

function foeBrain(f, dt) {
  const h = G.hero;
  if (h.alive && dist(f, h) < f.sight) { f.target = h; f.moveTo = null; return; }
  f.target = null;
  f.wanderT -= dt;
  if (f.wanderT <= 0) { f.wanderT = rand(2, 5); f.moveTo = { x: f.x + rand(-6, 6), z: f.z + rand(-6, 6) }; }
}

export function update(dt) {
  if (G.bubble) { G.bubble.t -= dt; if (G.bubble.t <= 0) G.bubble = null; }
  if (G.mode !== 'play') return;
  G.run += dt;
  if (G.fx.length > 80) G.fx.length = 0;                 // рендер не забирает события (игра идёт без картинки)
  G.abilityCd = Math.max(0, G.abilityCd - dt);
  const h = G.hero;
  // герой сам отвечает ближайшему врагу, если стоит без дела
  if (h.alive && !h.target && !h.moveTo) {
    let best = null, bd = 3.2;
    for (const f of G.foes) if (f.alive) { const d = dist(f, h); if (d < bd) { bd = d; best = f; } }
    h.target = best;
  }
  stepUnit(h, dt);
  for (const f of G.foes) { if (f.alive) foeBrain(f, dt); stepUnit(f, dt); }
  // враги не слипаются в одну точку
  for (let i = 0; i < G.foes.length; i++) for (let j = i + 1; j < G.foes.length; j++) {
    const a = G.foes[i], b = G.foes[j];
    if (!a.alive || !b.alive) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, need = a.r + b.r - d;
    if (need > 0) { const k = need / d * 0.5; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
  }
  // убитые через пару секунд исчезают
  for (let i = G.foes.length - 1; i >= 0; i--) if (!G.foes[i].alive && G.foes[i].deadT > 2) { G.units.splice(G.units.indexOf(G.foes[i]), 1); G.foes.splice(i, 1); }
  // новые враги приходят с края поля
  G.foeT -= dt;
  if (G.foeT <= 0) { G.foeT = RUN.foeEvery; if (G.foes.filter(f => f.alive).length < RUN.maxFoes) spawnFoe(); }
  // сбор звёзд
  for (let i = G.picks.length - 1; i >= 0; i--) {
    const p = G.picks[i];
    if (h.alive && Math.hypot(p.x - h.x, p.z - h.z) < h.r + 0.9) {
      G.picks.splice(i, 1); G.score++;
      G.fx.push({ type: 'pick', x: p.x, z: p.z });
      sfx('coin');
      if (G.score >= RUN.goal) { G.mode = 'won'; sfx('win'); say('win'); } else spawnStar();
    }
  }
}

// Мир вокруг поля: деревья и камни за краем, куда герой не заходит (столкновения с ними не нужны)
export function buildWorld() {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  G.statics.length = 0;
  for (let i = 0; i < 150; i++) {
    const a = rnd() * 6.283, d = RUN.mapR + 2.5 + rnd() * 20;
    G.statics.push({ key: rnd() < 0.78 ? 'world/tree' : 'world/rock', x: Math.cos(a) * d, z: Math.sin(a) * d, yaw: rnd() * 6.283 });
  }
}
