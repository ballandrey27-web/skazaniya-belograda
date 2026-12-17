import { aliveBird, alivePerson, wander } from '../alive.js';
import { dust, glow, label, later, solid, tween } from '../decor.js';
import {
  benchTexture,
  earthTexture,
  logWallTexture,
  paintMood,
  plankWallTexture,
  shingleTexture,
} from '../paint.js';

const W = 1400;
const H = 960;

const EARTH = {
  ground: 0x6d5638,
  groundDark: 0x5a462d,
  grass: 0x5f7d3f,
  grassDark: 0x47612f,
  wood: 0x9a6b43,
  woodDark: 0x6d4527,
  cloth: 0xc9b28a,
};

function grassPatches(scene) {
  const g = scene.add.graphics().setDepth(-480);
  for (let i = 0; i < 26; i += 1) {
    const x = 90 + Math.random() * 1220;
    const y = 220 + Math.random() * 640;
    const w = 60 + Math.random() * 110;
    const h = 24 + Math.random() * 30;
    const tint = Math.random() > 0.5 ? EARTH.grass : EARTH.grassDark;
    g.fillStyle(tint, 0.18);
    g.fillEllipse(x, y, w * 1.3, h * 1.3);
    g.fillStyle(tint, 0.24);
    g.fillEllipse(x + 4, y + 2, w, h);
    g.fillStyle(tint, 0.3);
    g.fillEllipse(x - 3, y - 2, w * 0.7, h * 0.7);
  }
  // отдельные травинки и клевер
  for (let i = 0; i < 150; i += 1) {
    const x = 90 + Math.random() * 1220;
    const y = 240 + Math.random() * 640;
    g.lineStyle(1.4, Math.random() > 0.5 ? 0x6f8a4a : 0x42582c, 0.55);
    g.lineBetween(x, y, x - 4, y - 8);
    g.lineBetween(x, y, x + 3, y - 6);
  }
  g.fillStyle(0xe8dcb0, 0.35);
  for (let i = 0; i < 22; i += 1) {
    g.fillCircle(100 + Math.random() * 1200, 260 + Math.random() * 620, 1.4);
  }
}

function drawFrosya(scene, x, y) {
  const girl = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x8a4a3a, 1);
  g.fillEllipse(0, 18, 46, 54);
  g.fillStyle(0xc9a87a, 1);
  g.fillCircle(0, -14, 16);
  g.fillStyle(0xe0d0a8, 1);
  g.fillEllipse(0, -26, 40, 20);
  g.fillStyle(0x6a3d30, 0.9);
  g.fillTriangle(-18, -28, 18, -28, 0, -44);
  g.fillStyle(0x2a1d12, 0.9);
  g.fillCircle(-5, -14, 1.6);
  g.fillCircle(5, -14, 1.6);
  g.lineStyle(5, 0x7a4a38, 1);
  g.lineBetween(-9, 40, -9, 62);
  g.lineBetween(9, 40, 9, 62);
  body.add(g);
  girl.add(body);
  alivePerson(scene, body, {
    eyes: [{ x: -5, y: -14, w: 8, h: 6 }, { x: 5, y: -14, w: 8, h: 6 }],
    skin: 0xc9a87a,
  });
  label(scene, x, y + 82, 'Фрося', { color: '#f0e2cc', alpha: 0.5, depth: y + 1 });
  return girl;
}

function drawClerk(scene, x, y) {
  const clerk = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const coat = scene.add.graphics();
  coat.fillStyle(0x4a4038, 1);
  coat.fillRoundedRect(-20, -54, 40, 82, 8);
  coat.fillStyle(0x5f5348, 1);
  coat.fillRoundedRect(-16, -50, 32, 30, 6);
  coat.fillStyle(0xc9a87a, 1);
  coat.fillCircle(0, -70, 14);
  coat.fillStyle(0x2f2a22, 1);
  coat.fillRect(-16, -84, 32, 8);
  coat.fillRect(-12, -92, 24, 9);
  body.add(coat);
  clerk.add(body);
  label(scene, x, y + 46, 'приказчик', { color: '#f0e2cc', alpha: 0.45, depth: y + 1 });

  const pants = scene.add.container(0, 70);
  const p = scene.add.graphics();
  p.fillStyle(0x3a322a, 1);
  p.fillRect(-16, -20, 13, 44);
  p.fillRect(3, -20, 13, 44);
  p.fillStyle(0x2a231d, 1);
  p.fillRect(-18, 10, 17, 9);
  p.fillRect(1, 10, 17, 9);
  pants.add(p);
  body.add(pants);
  alivePerson(scene, body, { shift: 1.1 });
  return { clerk, pants };
}

/** Двор и навес: три раунда с клубком и карта приказчика. */
export const dvor = {
  id: 'dvor',
  title: 'Двор',
  width: W,
  height: H,
  bounds: { x: 70, y: 150, width: 1260, height: 760 },
  spawn: { x: 280, y: 780 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    scene.add.rectangle(W / 2, H / 2, W, H, 0x2e2a1e).setDepth(-600);
    earthTexture(scene);
    scene.add.tileSprite(700, 525, 1280, 730, 'pvd-earth').setDepth(-500);
    const field = scene.add.graphics().setDepth(-499);
    field.fillStyle(EARTH.groundDark, 0.4);
    field.fillEllipse(700, 700, 900, 260);
    field.fillEllipse(300, 380, 380, 170);
    field.lineStyle(3, 0x3a2a18, 0.45);
    field.strokeRect(60, 160, 1280, 730);
    grassPatches(scene);

    // изба слева: бревенчатая стена и дверь
    logWallTexture(scene);
    scene.add.tileSprite(165, 345, 210, 390, 'pvd-logs').setDepth(-300);
    const izba = scene.add.graphics().setDepth(-299);
    izba.fillStyle(0x3a2718, 1);
    izba.fillRoundedRect(140, 360, 74, 150, 6);
    izba.fillStyle(0x6d4527, 1);
    izba.fillRoundedRect(146, 366, 62, 138, 4);
    izba.fillStyle(0x2f1f12, 1);
    izba.fillCircle(198, 438, 4);
    izba.lineStyle(2, 0x2a1b10, 0.7);
    izba.strokeRoundedRect(140, 360, 74, 150, 6);
    izba.fillStyle(0xffe3a8, 0.12);
    izba.fillRect(146, 366, 62, 6);
    label(scene, 165, 350, 'изба', { color: '#e0d0a0', alpha: 0.45, depth: 320 });

    // амбар справа
    plankWallTexture(scene, 'pvd-planks-dvor', '#4a3320');
    scene.add.tileSprite(1255, 360, 210, 420, 'pvd-planks-dvor').setDepth(-300);
    const barn = scene.add.graphics().setDepth(-299);
    barn.fillStyle(0x3a2718, 1);
    barn.fillRect(1180, 380, 130, 190);
    barn.fillStyle(0x4a3421, 1);
    for (let x = 1188; x < 1310; x += 20) barn.fillRect(x, 388, 12, 174);
    barn.fillStyle(0x2a1b10, 0.75);
    barn.fillRect(1180, 380, 130, 6);
    barn.fillRect(1180, 564, 130, 6);
    barn.lineStyle(4, 0x2a1b10, 0.85);
    barn.strokeRect(1180, 380, 130, 190);
    barn.lineStyle(2, 0x6d4c2f, 0.7);
    barn.lineBetween(1245, 388, 1245, 562);
    label(scene, 1245, 348, 'амбар', { color: '#e0d0a0', alpha: 0.45, depth: 320 });

    // двускатные крыши избы и амбара
    shingleTexture(scene);
    const gableMask = scene.make.graphics({ x: 0, y: 0, add: false });
    gableMask.fillStyle(0xffffff, 1);
    gableMask.fillTriangle(38, 156, 292, 156, 165, 72);
    gableMask.fillTriangle(1136, 156, 1374, 156, 1255, 84);
    const gableMaskRef = gableMask.createGeometryMask();
    scene.add
      .tileSprite(700, 120, 1400, 100, 'pvd-shingles')
      .setTileScale(0.55)
      .setTint(0xd8b48a)
      .setDepth(310)
      .setMask(gableMaskRef);
    scene.events.once('shutdown', () => gableMask.destroy());
    const gables = scene.add.graphics().setDepth(311);
    gables.lineStyle(6, 0x4a3018, 0.85);
    gables.lineBetween(36, 158, 165, 72);
    gables.lineBetween(165, 72, 294, 158);
    gables.lineBetween(1134, 158, 1255, 84);
    gables.lineBetween(1255, 84, 1376, 158);
    gables.fillStyle(0x2a1b10, 0.35);
    gables.fillRect(60, 540, 210, 14);
    gables.fillRect(1150, 570, 210, 14);

    // навес с наклонной крышей
    const canopy = scene.add.graphics().setDepth(430);
    canopy.fillStyle(0x8a6537, 1);
    canopy.fillTriangle(930, 400, 1320, 330, 1320, 400);
    canopy.fillStyle(0xa8843f, 1);
    canopy.fillTriangle(930, 400, 1320, 400, 1320, 424);
    canopy.lineStyle(3, 0x6d4c26, 0.8);
    canopy.lineBetween(930, 400, 1320, 330);
    for (let x = 980; x < 1320; x += 40) {
      canopy.lineStyle(2, 0x6d4c26, 0.5);
      canopy.lineBetween(x, 392 - (x - 930) * 0.18, x, 420);
    }
    shingleTexture(scene);
    const canopyShape = [
      { x: 930, y: 402 },
      { x: 1320, y: 332 },
      { x: 1320, y: 418 },
      { x: 930, y: 472 },
    ];
    const canopyMask = scene.make.graphics({ x: 0, y: 0, add: false });
    canopyMask.fillStyle(0xffffff, 1).fillPoints(canopyShape, true);
    const canopyMaskRef = canopyMask.createGeometryMask();
    scene.add
      .tileSprite(1125, 402, 400, 150, 'pvd-shingles')
      .setTint(0xe0b98a)
      .setDepth(431)
      .setMask(canopyMaskRef);
    scene.events.once('shutdown', () => canopyMask.destroy());
    const canopyEdge = scene.add.graphics().setDepth(432);
    canopyEdge.lineStyle(3, 0x2c1d10, 0.75);
    canopyEdge.strokePoints(canopyShape, true);
    canopyEdge.fillStyle(0x2a1b10, 0.45);
    canopyEdge.fillPoints([
      { x: 930, y: 464 },
      { x: 1320, y: 410 },
      { x: 1320, y: 418 },
      { x: 930, y: 472 },
    ], true);
    label(scene, 1120, 460, 'навес', { color: '#3a2a18', alpha: 0.55, depth: 432 });

    // столбы навеса
    const posts = scene.add.graphics().setDepth(440);
    posts.fillStyle(EARTH.woodDark, 1);
    posts.fillRect(970, 410, 18, 120);
    posts.fillRect(1270, 396, 18, 130);
    for (const wx of [970, 1270]) {
      posts.fillStyle(0x7a5a34, 1);
      posts.fillRect(wx - 4, 404, 26, 12);
    }

    // лавка: живописный ассет с мягкой тенью
    refs.bench = scene.add.container(520, 700).setDepth(690);
    scene.add.ellipse(520, 724, 190, 26, 0x170d05, 0.3).setDepth(688);
    benchTexture(scene);
    refs.bench.add(scene.add.image(0, -2, 'pvd-bench').setDisplaySize(190, 95));
    label(scene, 520, 752, 'лавка', { color: '#e0d0a0', alpha: 0.4, depth: 691 });

    // колодец
    refs.well = scene.add.container(270, 500).setDepth(500);
    const well = scene.add.graphics();
    well.fillStyle(0x7a7468, 1);
    well.fillEllipse(0, 0, 110, 54);
    well.fillStyle(0x4f4a42, 1);
    well.fillEllipse(0, -8, 86, 38);
    well.fillStyle(0x6d665a, 1);
    for (let i = 0; i < 12; i += 1) {
      const a = (Math.PI * 2 * i) / 12;
      well.fillCircle(Math.cos(a) * 46, Math.sin(a) * 20, 8);
    }
    well.fillStyle(0x5a3f28, 1);
    well.fillRect(-40, -80, 8, 72);
    well.fillRect(32, -80, 8, 72);
    well.fillStyle(0x6d4c2f, 1);
    well.fillTriangle(-48, -84, 48, -84, 0, -118);
    refs.well.add(well);
    label(scene, 270, 540, 'колодец', { color: '#e0d0a0', alpha: 0.45, depth: 501 });

    // поленница
    const wood = scene.add.graphics().setDepth(520);
    for (let row = 0; row < 4; row += 1) {
      for (let i = 0; i < 6; i += 1) {
        const x = 700 + i * 22 + (row % 2) * 10;
        const y = 500 - row * 20;
        wood.fillStyle(row % 2 === 0 ? 0x7a5a34 : 0x6d4c2f, 1);
        wood.fillCircle(x, y, 10);
        wood.lineStyle(1.5, 0x4a3018, 0.7);
        wood.strokeCircle(x, y, 10);
      }
    }
    label(scene, 770, 472, 'дрова', { color: '#e0d0a0', alpha: 0.4, depth: 521 });

    // пенёк с картой
    refs.stump = scene.add.container(980, 780).setDepth(770);
    const stump = scene.add.graphics();
    stump.fillStyle(0x6d4c2f, 1);
    stump.fillEllipse(0, 0, 72, 40);
    stump.fillStyle(0x8a6537, 1);
    stump.fillEllipse(0, -10, 64, 30);
    stump.lineStyle(2, 0x5a3f28, 0.6);
    stump.strokeEllipse(0, -10, 46, 20);
    refs.stump.add(stump);

    // клубок
    refs.yarn = scene.add.container(620, 700).setDepth(720);
    refs.yarnG = scene.add.graphics();
    refs.yarnG.fillStyle(0xb8a06a, 1);
    refs.yarnG.fillCircle(0, 0, 16);
    refs.yarnG.lineStyle(2, 0x8a7448, 0.9);
    for (let i = -2; i <= 2; i += 1) refs.yarnG.strokeEllipse(0, 0, 30, 10 + i * 3);
    refs.yarn.add(refs.yarnG);
    label(scene, 620, 730, 'клубок', { color: '#3a2a18', alpha: 0.45, depth: 721 });

    // карта
    refs.map = scene.add.container(984, 748).setDepth(790);
    const map = scene.add.graphics();
    map.fillStyle(0xf0e2cc, 0.96);
    map.fillRoundedRect(-26, -18, 52, 36, 3);
    map.lineStyle(1.5, 0x8a7448, 0.7);
    map.lineBetween(-20, -8, 18, -12);
    map.lineBetween(-20, 0, 20, 2);
    map.lineBetween(-20, 8, 10, 10);
    map.fillStyle(0x8a4a3a, 0.7);
    map.fillCircle(12, -8, 3);
    refs.map.add(map);

    // Фрося и приказчик
    refs.frosya = drawFrosya(scene, 400, 660);
    const clerk = drawClerk(scene, 1060, 690);
    refs.clerk = clerk.clerk;
    refs.clerkPants = clerk.pants;

    // куры: бродят по двору и клюют
    for (const [x, y] of [[860, 780], [900, 810], [820, 820]]) {
      const hen = scene.add.container(x, y).setDepth(y);
      const body = scene.add.container(0, 0);
      const g = scene.add.graphics();
      g.fillStyle(0xd8c9a8, 1);
      g.fillEllipse(0, 0, 30, 20);
      g.fillStyle(0xc4b18a, 1);
      g.fillCircle(14, -8, 8);
      g.fillStyle(0xa8483a, 1);
      g.fillTriangle(14, -16, 18, -22, 20, -14);
      g.fillStyle(0x2a1d12, 1);
      g.fillCircle(17, -9, 1.4);
      g.lineStyle(2, 0x8a7448, 1);
      g.lineBetween(-6, 8, -6, 14);
      g.lineBetween(6, 8, 6, 14);
      body.add(g);
      hen.add(body);
      aliveBird(scene, body, {
        eyes: [{ x: 17, y: -9, w: 5, h: 4 }],
        feather: 0xd8c9a8,
      });
      wander(scene, hen, { x, y, rx: 48, ry: 26, min: 1400, max: 4200 });
    }

    // тени и свет
    glow(scene, 1120, 300, 260, 0xfff0b8, 0.07).setDepth(-290);
    dust(scene, { x: 90, y: 180, width: 1200, height: 690 }, 16, 0xfff6cf);
    paintMood(scene, {
      x: 60, y: 160, width: 1280, height: 730,
      roomWidth: W, roomHeight: H,
      warm: 0xffc888, warmAlpha: 0.13,
      grain: 0.16, vignette: 0.36, ao: 0.3,
      dustCount: 0,
    });

    // физика
    solid(scene, solids, 520, 726, 184, 20);
    solid(scene, solids, 270, 508, 96, 40);
    solid(scene, solids, 770, 516, 150, 60);
    solid(scene, solids, 979, 520, 20, 46);
    solid(scene, solids, 1279, 512, 20, 46);
    solid(scene, solids, 980, 792, 68, 20);
    solid(scene, solids, 156, 530, 220, 20);

    return { solids, refs };
  },

  points: {
    yarn: { x: 620, y: 700, radius: 84, label: 'клубок', hint: 'F — тронуть клубок' },
    yard: { x: 860, y: 660, radius: 84, label: 'двор', hint: 'F — догнать клубок' },
    canopy: { x: 1110, y: 430, radius: 92, label: 'наклонный навес', hint: 'F — лезть на навес' },
    map: { x: 940, y: 730, radius: 82, label: 'карта', hint: 'F — взяться за карту' },
    choice_pull: { x: 760, y: 800, radius: 62, label: 'потянуть нитку', hint: 'F — потянуть нитку' },
    choice_release: { x: 1080, y: 800, radius: 62, label: 'отпустить', hint: 'F — отпустить нитку' },
  },

  cinematics: {
    async yarn_bench(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(560, 730);
      await later(scene, 180);
      await tween(scene, { targets: ctx.refs.yarn, x: 470, y: 748, duration: 520, ease: 'Quad.easeOut' });
      ctx.puff(0xc9b28a, 6);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async yarn_yard(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(700, 690);
      await tween(scene, { targets: ctx.refs.yarn, x: 860, y: 640, duration: 700, ease: 'Sine.easeInOut' });
      ctx.hop(860, 690);
      scene.tweens.add({ targets: ctx.refs.yarnG, scaleY: 1.25, duration: 180, yoyo: true, repeat: 1 });
      ctx.sparkle(860, 650);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async yarn_canopy(scene, ctx) {
      ctx.cat.setLocked(true);
      await tween(scene, { targets: ctx.refs.yarn, x: 1190, y: 380, duration: 700, ease: 'Quad.easeOut' });
      ctx.hop(1110, 430);
      scene.tweens.add({ targets: ctx.cat.sprite, angle: 12, duration: 220, yoyo: true, repeat: 1 });
      ctx.puff(0xc9b28a, 5);
      await later(scene, 380);
      ctx.cat.setLocked(false);
    },

    async map_pull(scene, ctx) {
      ctx.cat.setLocked(true);
      await tween(scene, { targets: ctx.refs.clerkPants, y: '+=28', angle: 14, duration: 260, ease: 'Quad.easeIn' });
      await tween(scene, { targets: ctx.refs.map, x: 430, y: 610, duration: 520, ease: 'Sine.easeInOut' });
      scene.tweens.add({ targets: ctx.refs.frosya, y: '-=8', duration: 160, yoyo: true, repeat: 1 });
      ctx.sparkle(430, 610);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async map_release(scene, ctx) {
      ctx.cat.setLocked(true);
      await tween(scene, {
        targets: ctx.refs.map,
        x: 1210,
        y: 190,
        angle: 26,
        alpha: 0.25,
        duration: 900,
        ease: 'Quad.easeOut',
      });
      ctx.sparkle(940, 730);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },
  },
};
