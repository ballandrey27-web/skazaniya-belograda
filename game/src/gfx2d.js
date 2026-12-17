// Плоский рендер на обычном холсте (Canvas 2D), без three.js. Тот же набор функций, что у gfx3d.js,
// поэтому логика игры не меняется при переходе с плоской графики на объёмную и обратно.
// Персонажи и объекты — картинки из tools/prep_assets.py; пока картинок нет, рисуются цветные заглушки.
import { VIEW, PROPS } from './data.js';

const LOW = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 560;
const PIN = new URLSearchParams(location.search).has('hq');
export const Q = { low: LOW, pr: 2, lvl: 0 };
export const view = { w: 1280, h: 720, tx: 0, tz: 0, zoom: 1, shake: 0, s: 30 };
const TILT = 0.72;                    // вид сверху под углом: вглубь экрана мир сжат
const META = {}, IMG = {};
const STATICS = [], PARTS = [], RINGS = [];
let cv, ctx, time = 0, pr = 1, ready = false;
const css = c => `rgb(${c[0] * 255 | 0},${c[1] * 255 | 0},${c[2] * 255 | 0})`;
const hsh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

export function init(canvas) {
  cv = canvas; ctx = cv.getContext('2d');
  resize();
  addEventListener('resize', resize);
}
export function resize() {
  if (innerWidth > 0) view.w = innerWidth;            // окно свёрнуто (размер ноль) — оставляем прежний размер
  if (innerHeight > 0) view.h = innerHeight;
  pr = Math.min(devicePixelRatio || 1, LOW ? 1.5 : 2, Q.pr);
  cv.width = Math.round(view.w * pr); cv.height = Math.round(view.h * pr);
}
let perfN = 0, perfT = 0;
export function perfTick(dt) {        // кадры идут медленно — рисуем в меньшем разрешении
  if (PIN || document.hidden || dt > 0.3 || Q.lvl >= 2) return;
  perfT += dt; perfN++;
  if (perfN < 90) return;
  const avg = perfT / perfN;
  perfN = 0; perfT = 0;
  if (avg < 0.0275) return;
  Q.lvl++; Q.pr = Q.lvl === 1 ? 1.25 : 1;
  resize();
}
export const zoomBy = k => { view.zoom = Math.min(1.35, Math.max(0.62, view.zoom * k)); };
export const shake = v => { view.shake = Math.min(1.6, Math.max(view.shake, v)); };

export async function loadAssets(onProgress) {
  try { const r = await fetch('assets/meta.json'); if (r.ok) Object.assign(META, await r.json()); } catch (e) { /* картинок ещё нет */ }
  const list = Object.keys(META.chars || {}).map(n => 'chars/' + n);
  for (const key in PROPS) { const [sheet, name] = key.split('/'); if (META[sheet] && META[sheet][name]) list.push(key); }
  if (VIEW.groundTile) list.push(VIEW.groundTile);
  let done = 0;
  await Promise.all(list.map(key => new Promise(res => {
    const im = new Image();
    im.onload = im.onerror = () => { onProgress(++done / list.length); res(); };
    im.src = key.includes('.') ? key : 'assets/' + key + '.webp';
    IMG[key] = im;
  })));
  if (!list.length) onProgress(1);
  ready = true;
}

// мир -> экран и обратно
const sx = x => view.w / 2 + (x - view.tx) * view.s;
const sy = z => view.h / 2 + (z - view.tz) * view.s * TILT;
export function groundAt(px, py) {
  if (!(view.s > 0)) return null;
  return { x: view.tx + (px - view.w / 2) / view.s, z: view.tz + (py - view.h / 2) / (view.s * TILT) };
}

export function addStatic(key, x, z, o = {}) {
  const h = (o.h || PROPS[key] || 2) * (o.vary ? 0.9 + hsh(x, z) * 0.24 : 1);
  STATICS.push({ key, x, z, h });
}
export function clearStatics() { STATICS.length = 0; }
export function setPalette() {}
export function finishStatics() { STATICS.sort((a, b) => a.z - b.z); }

function shadow(x, z, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(sx(x), sy(z), r * view.s, r * view.s * 0.45, 0, 0, 6.283); ctx.fill();
}
function drawStatic(s) {
  const X = sx(s.x), Y = sy(s.z), H = s.h * view.s;
  if (X < -H || X > view.w + H || Y < -20 || Y > view.h + H * 1.2) return;          // за кадром не рисуем
  const [sheet, name] = s.key.split('/'), m = META[sheet] && META[sheet][name], im = IMG[s.key];
  shadow(s.x, s.z, s.h * 0.3);
  if (m && im && im.naturalWidth) { const W = H * m.w / m.h; ctx.drawImage(im, X - W / 2, Y - H, W, H); return; }
  if (s.h < 2.2) { ctx.fillStyle = '#9a9488'; ctx.beginPath(); ctx.ellipse(X, Y - H * 0.4, H * 0.6, H * 0.45, 0, 0, 6.283); ctx.fill(); return; }
  ctx.fillStyle = '#3f8a3a';
  ctx.beginPath(); ctx.moveTo(X, Y - H); ctx.lineTo(X + H * 0.26, Y); ctx.lineTo(X - H * 0.26, Y); ctx.fill();
}
function drawUnit(u, dt) {
  const X = sx(u.x), Y = sy(u.z), H = u.h * u.scale * view.s;
  const m = META.chars && META.chars[u.name], im = IMG['chars/' + u.name];
  const v = u._v || (u._v = { walk: 0, flip: 1, fall: 0 });            // мелкое состояние вида хранится прямо на персонаже
  const fx = Math.sin(u.fa || 0);
  if (Math.abs(fx) > 0.15) v.flip = fx < 0 ? -1 : 1;
  if (u.alive) shadow(u.x, u.z, u.r * 1.1);
  ctx.save();
  ctx.translate(X, Y);
  if (!u.alive) ctx.globalAlpha = Math.max(0, 1 - (u.deadT - 1) / 0.8);
  if (m && im && im.naturalWidth) {                                     // лист поз: стоит, шаг A, шаг B, замах, удар, повержен
    const cols = m.cols || 3;
    let f = 0;
    if (!u.alive) f = 5; else if (u.state === 'strike') f = 4; else if (u.state === 'windup') f = 3;
    else if (u.moving) { v.walk += dt * 2.1; const ph = Math.floor(v.walk * 4) % 4; f = ph === 0 ? 1 : ph === 2 ? 2 : 0; }
    const k = H / m.idle;
    ctx.scale(v.flip, 1);
    ctx.drawImage(im, (f % cols) * m.cw, Math.floor(f / cols) * m.ch, m.cw, m.ch, -m.cw * k / 2, -(m.ch - m.pad) * k, m.cw * k, m.ch * k);
  } else {                                                              // заглушка: капля с «носом»
    v.walk += dt * (u.moving ? 11 : 2.2);
    v.fall = u.alive ? 0 : Math.min(1, v.fall + dt * 3.5);
    const lean = u.state === 'windup' ? -0.3 : u.state === 'strike' ? 0.5 : 0;
    ctx.rotate(v.fall * Math.PI / 2 * v.flip + lean * v.flip * 0.5);
    const bob = u.moving ? Math.abs(Math.sin(v.walk)) * H * 0.07 : 0;
    ctx.fillStyle = u.flash > 0.3 ? '#fff' : u.kind === 'hero' ? '#4a90e2' : '#d0583a';
    ctx.beginPath(); ctx.ellipse(0, -H * 0.5 - bob, H * 0.3, H * 0.5, 0, 0, 6.283); ctx.fill();
    ctx.fillRect(v.flip * H * 0.2, -H * 0.78 - bob, v.flip * H * 0.22, H * 0.12);
  }
  ctx.restore();
  if (u.alive && u.kind !== 'hero' && u.hp < u.maxHp) {                 // полоска здоровья
    const w = 1.3 * view.s;
    ctx.fillStyle = '#1a1410'; ctx.fillRect(X - w / 2, Y - H - 14, w, 7);
    ctx.fillStyle = '#e23b2e'; ctx.fillRect(X - w / 2 + 1, Y - H - 13, (w - 2) * u.hp / u.maxHp, 5);
  }
}

export function render(G, dt) {
  time += dt;
  const h = G.hero, k = 1 - Math.exp(-dt * 6);
  view.tx += ((h ? h.x : 0) - view.tx) * (ready ? k : 1);
  view.tz += ((h ? h.z : 0) - view.tz) * (ready ? k : 1);
  if (!Number.isFinite(view.tx) || !Number.isFinite(view.tz)) { view.tx = 0; view.tz = 0; }      // страховка от «не числа»
  view.s = view.h / (VIEW.viewH * view.zoom * TILT) * 0.8;                                     // пикселей в одной единице мира
  ctx.setTransform(pr, 0, 0, pr, 0, 0);
  if (view.shake > 0.001) { ctx.translate((Math.random() - 0.5) * view.shake * 12, (Math.random() - 0.5) * view.shake * 12); view.shake *= Math.exp(-dt * 9); }
  // земля
  const tile = VIEW.groundTile && IMG[VIEW.groundTile];
  if (tile && tile.naturalWidth) {                                      // нарисованная плитка 8x8 единиц мира, уложенная как обои
    const T = 8, hw = view.w / 2 / view.s, hh = view.h / 2 / (view.s * TILT);
    for (let gz = Math.floor((view.tz - hh) / T) - 1; gz * T < view.tz + hh; gz++) for (let gx = Math.floor((view.tx - hw) / T) - 1; gx * T < view.tx + hw; gx++) {
      ctx.drawImage(tile, sx(gx * T), sy(gz * T), T * view.s + 1, T * view.s * TILT + 1);
    }
  } else {
    ctx.fillStyle = css(VIEW.ground);
    ctx.fillRect(-20, -20, view.w + 40, view.h + 40);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';                           // редкие светлые пятна, чтобы было видно движение
    const C = 4;
    for (let gz = Math.floor((view.tz - 20) / C); gz < (view.tz + 20) / C; gz++) for (let gx = Math.floor((view.tx - 30) / C); gx < (view.tx + 30) / C; gx++) {
      if (hsh(gx, gz) > 0.5) { ctx.beginPath(); ctx.ellipse(sx(gx * C + hsh(gz, gx) * C), sy(gz * C), view.s * 1.2, view.s * 0.5, 0, 0, 6.283); ctx.fill(); }
    }
  }
  for (const r of RINGS) { ctx.strokeStyle = `rgba(255,224,138,${1 - r.t})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(sx(r.x), sy(r.z), r.r * r.t * view.s, r.r * r.t * view.s * TILT, 0, 0, 6.283); ctx.stroke(); }
  // всё, что стоит на земле, рисуется от дальнего к ближнему
  const list = [];
  for (const s of STATICS) list.push({ z: s.z, s });
  for (const u of G.units) list.push({ z: u.z, u });
  for (const p of G.picks) list.push({ z: p.z, p });
  list.sort((a, b) => a.z - b.z);
  for (const o of list) {
    if (o.s) drawStatic(o.s);
    else if (o.u) drawUnit(o.u, dt);
    else {
      const X = sx(o.p.x), Y = sy(o.p.z) - view.s * (0.8 + Math.sin(time * 3 + o.p.x) * 0.12), R = view.s * 0.42;
      shadow(o.p.x, o.p.z, 0.35);
      ctx.fillStyle = '#ffd23c';
      ctx.beginPath(); ctx.moveTo(X, Y - R); ctx.lineTo(X + R * Math.abs(Math.cos(time * 2)), Y); ctx.lineTo(X, Y + R); ctx.lineTo(X - R * Math.abs(Math.cos(time * 2)), Y); ctx.fill();
    }
  }
  // события из логики: искры, кольца, тряска
  for (const e of G.fx) {
    const n = e.type === 'hit' ? 8 : e.type === 'pick' ? 14 : e.type === 'die' ? 12 : 0;
    const col = e.type === 'pick' ? '255,214,80' : e.type === 'die' ? '190,190,180' : '255,235,160';
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, sp = 1 + Math.random() * 3; PARTS.push({ x: e.x, z: e.z, y: (e.h || 1) * 0.6, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 1 + Math.random() * 3, t: 0, life: 0.3 + Math.random() * 0.4, col }); }
    if (e.type === 'hit') shake(0.12);
    if (e.type === 'ring') { RINGS.push({ x: e.x, z: e.z, r: e.r, t: 0 }); shake(0.35); }
  }
  G.fx.length = 0;
  for (let i = RINGS.length - 1; i >= 0; i--) { RINGS[i].t += dt / 0.35; if (RINGS[i].t >= 1) RINGS.splice(i, 1); }
  for (let i = PARTS.length - 1; i >= 0; i--) {
    const p = PARTS[i];
    p.t += dt;
    if (p.t >= p.life) { PARTS.splice(i, 1); continue; }
    p.vy -= 9 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y = Math.max(0, p.y + p.vy * dt);
    ctx.fillStyle = `rgba(${p.col},${1 - p.t / p.life})`;
    ctx.beginPath(); ctx.arc(sx(p.x), sy(p.z) - p.y * view.s, view.s * 0.12, 0, 6.283); ctx.fill();
  }
}
