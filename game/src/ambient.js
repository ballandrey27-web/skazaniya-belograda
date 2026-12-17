// Живой мир (для объёмного рендера): свет у порталов/костров/алтаря, бабочки и пыль из-под ног.
import { fx, makeGlow, removeGlow, view } from './gfx3d.js';

const rand = (a, b) => a + Math.random() * (b - a);
const FX = {
  'world/campfire': { glow: 0xff8c33, r: 7, rise: [1, 0.6, 0.2], top: 0.5, rate: 20 },
  'world/crystal': { glow: 0x66c7ff, r: 4, rise: [0.6, 0.85, 1], top: 0.8, rate: 4 },
  'world/waystone': { glow: 0x9fe86a, r: 6, rise: [0.75, 1, 0.55], top: 0.8, rate: 6 },
  'world/altar': { glow: 0xffd564, r: 4.5, rise: [1, 0.85, 0.4], top: 0.85, rate: 6 },
  'world/lantern': { glow: 0xffcf6a, r: 3.6, rise: [1, 0.85, 0.45], top: 0.82, rate: 7 },
  'world/beehive': { glow: 0xffc94a, r: 2.6, rise: [1, 0.9, 0.5], top: 0.55, rate: 2 },
};
const glows = [];
let t = 0, stepT = 0;

export function clear() {
  for (const g of glows) removeGlow(g.m);
  glows.length = 0;
}

export function init(statics = []) {
  clear();
  for (const s of statics) {
    let f = FX[s.key];
    if (!f && /^world\/campfire_(intact|aged|damaged)$/.test(s.key)) f = FX['world/campfire'];
    if (!f && /^world\/beehive_(intact|aged)$/.test(s.key)) f = FX['world/beehive'];
    if (f) glows.push({ m: makeGlow(s.x, s.z, f.r, f.glow), f, s, ph: Math.random() * 6.28 });
  }
}

export function update(dt, G) {
  t += dt;
  const cx = view.tx, cz = view.tz;
  for (const g of glows) {
    const near = Math.abs(g.s.x - cx) < 36 && Math.abs(g.s.z - cz) < 36;
    g.m.visible = near;
    if (!near) continue;
    g.m.material.opacity = 0.34 + 0.1 * Math.sin(t * 9 + g.ph);
    if (Math.random() < dt * g.f.rate) {
      fx.glow.add({
        x: g.s.x + rand(-0.4, 0.4), y: (g.s.h || 2) * g.f.top, z: g.s.z + rand(-0.4, 0.4),
        vx: rand(-0.3, 0.3), vy: rand(0.8, 2), vz: rand(-0.3, 0.3),
        life: rand(0.5, 1.2), size: rand(0.2, 0.45), color: g.f.rise, wob: 4, fadeIn: 0.15,
      });
    }
  }
  const px = () => cx + rand(-22, 22), pz = () => cz + rand(-16, 13);
  if (Math.random() < dt * 2.4) {
    const c = [[1, 0.95, 0.4], [1, 1, 1], [1, 0.6, 0.8], [0.6, 0.85, 1]][Math.floor(Math.random() * 4)];
    fx.dust.add({ x: px(), y: rand(0.5, 2.2), z: pz(), vx: rand(-0.9, 0.9), vy: rand(-0.1, 0.25), vz: rand(-0.9, 0.9), life: rand(5, 9), size: rand(0.2, 0.3), color: c, a: 0.95, wob: 6, fadeIn: 0.6 });
  }
  if (Math.random() < dt * 6) fx.glow.add({ x: px(), y: rand(0.5, 5), z: pz(), vx: rand(0.1, 0.5), vy: rand(-0.15, 0.15), vz: rand(-0.2, 0.2), life: rand(3, 6), size: rand(0.08, 0.16), color: [1, 0.95, 0.7], a: 0.5, wob: 1.2, fadeIn: 1 });
  // Медленные осенние листья, кружащие над полянами
  if (Math.random() < dt * 1.6) {
    fx.dust.add({
      x: px(), y: rand(2.4, 6.5), z: pz(),
      vx: rand(-0.5, 0.5), vy: rand(-0.55, -0.12), vz: rand(-0.5, 0.5),
      life: rand(7, 12), size: rand(0.16, 0.3), color: [0.88, 0.66, 0.26], a: 0.85, wob: 2.6, grav: 0.04, fadeIn: 1.2,
    });
  }
  // Бабочки-непоседы над цветами
  if (Math.random() < dt * 0.9) {
    const c = [[1, 0.84, 0.36], [1, 1, 0.78], [1, 0.62, 0.82], [0.72, 0.9, 1]][Math.floor(Math.random() * 4)];
    fx.glow.add({
      x: px(), y: rand(0.6, 2.0), z: pz(),
      vx: rand(-0.45, 0.45), vy: rand(0, 0.18), vz: rand(-0.45, 0.45),
      life: rand(4.5, 7.5), size: rand(0.16, 0.24), color: c, a: 0.8, wob: 3.4, fadeIn: 0.7,
    });
  }
  const h = G.hero;
  if (h && h.alive && h.moving && G.mode === 'play') {
    stepT -= dt;
    if (stepT <= 0) { stepT = 0.3; fx.dust.burst(3, h.x, 0.15, h.z, { color: [0.62, 0.55, 0.36], speed: 1.3, size: 0.3, size2: 0.9, life: 0.55, up: 0.6, a: 0.4, grav: 0, drag: 2 }); }
  }
}
