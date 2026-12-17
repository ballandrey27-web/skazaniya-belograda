// Живой мир (для объёмного рендера): пятна света у приметных объектов, бабочки и пыльца вокруг камеры, пыль из-под ног.
// Мелочи, которые ничего не меняют в игре, но без них мир выглядит мёртвым.
import { fx, makeGlow, view } from './gfx3d.js';

const rand = (a, b) => a + Math.random() * (b - a);
// что делает объект мира: цвет и радиус пятна света, цвет искр над ним, высота (доля роста) и частота искр
const FX = {
  'world/campfire': { glow: 0xff8c33, r: 7, rise: [1, 0.6, 0.2], top: 0.5, rate: 20 },
  'world/crystal': { glow: 0x66c7ff, r: 4, rise: [0.6, 0.85, 1], top: 0.8, rate: 3 },
};
const glows = [];
let t = 0, stepT = 0;

export function init(statics = []) {
  for (const s of statics) {
    const f = FX[s.key];
    if (f) glows.push({ m: makeGlow(s.x, s.z, f.r, f.glow), f, s, ph: Math.random() * 6.28 });
  }
}

export function update(dt, G) {
  t += dt;
  const cx = view.tx, cz = view.tz;
  for (const g of glows) {
    const near = Math.abs(g.s.x - cx) < 34 && Math.abs(g.s.z - cz) < 34;      // всё, что далеко от камеры, не считаем
    g.m.visible = near;
    if (!near) continue;
    g.m.material.opacity = 0.34 + 0.1 * Math.sin(t * 9 + g.ph);              // свет дрожит
    if (Math.random() < dt * g.f.rate) fx.glow.add({ x: g.s.x + rand(-0.3, 0.3), y: (g.s.h || 2) * g.f.top, z: g.s.z + rand(-0.3, 0.3), vx: rand(-0.3, 0.3), vy: rand(0.8, 2), vz: rand(-0.3, 0.3), life: rand(0.5, 1.2), size: rand(0.2, 0.5), color: g.f.rise, wob: 4, fadeIn: 0.15 });
  }
  // бабочки и пыльца в солнечном свете
  const px = () => cx + rand(-22, 22), pz = () => cz + rand(-16, 13);
  if (Math.random() < dt * 2.4) {
    const c = [[1, 0.95, 0.4], [1, 1, 1], [1, 0.6, 0.8], [0.6, 0.85, 1]][Math.floor(Math.random() * 4)];
    fx.dust.add({ x: px(), y: rand(0.5, 2.2), z: pz(), vx: rand(-0.9, 0.9), vy: rand(-0.1, 0.25), vz: rand(-0.9, 0.9), life: rand(5, 9), size: rand(0.2, 0.3), color: c, a: 0.95, wob: 6, fadeIn: 0.6 });
  }
  if (Math.random() < dt * 6) fx.glow.add({ x: px(), y: rand(0.5, 5), z: pz(), vx: rand(0.1, 0.5), vy: rand(-0.15, 0.15), vz: rand(-0.2, 0.2), life: rand(3, 6), size: rand(0.08, 0.16), color: [1, 0.95, 0.7], a: 0.5, wob: 1.2, fadeIn: 1 });
  // пыль из-под ног героя
  const h = G.hero;
  if (h && h.alive && h.moving && G.mode === 'play') {
    stepT -= dt;
    if (stepT <= 0) { stepT = 0.3; fx.dust.burst(3, h.x, 0.15, h.z, { color: [0.62, 0.55, 0.36], speed: 1.3, size: 0.3, size2: 0.9, life: 0.55, up: 0.6, a: 0.4, grav: 0, drag: 2 }); }
  }
}
