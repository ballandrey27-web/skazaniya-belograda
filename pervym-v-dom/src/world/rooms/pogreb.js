import { alivePerson } from '../alive.js';
import { glow, label, later, solid, tween } from '../decor.js';
import {
  barrelTexture,
  clayTexture,
  paintMood,
  plankWallTexture,
  planksHorizontalTexture,
} from '../paint.js';

const W = 1600;
const H = 1000;

const CELLAR = {
  earth: 0x3a2c1e,
  earthDark: 0x2b2015,
  beam: 0x5a3f28,
  beamDark: 0x3a2718,
  shelf: 0x8a6537,
  shelfDark: 0x5f4426,
  sack: 0xc9b28a,
  sackDark: 0xa8956f,
  iron: 0x6f7376,
  ironDark: 0x4a4d50,
  clay: 0xb07a52,
  clayDark: 0x8a5a3a,
  bath: 0x6d5a44,
  steam: 0xe0e8e4,
};

function drawSusedko(scene, x, y) {
  const man = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  // шуба из соломы и тряпья
  g.fillStyle(0x8a7448, 1);
  g.fillEllipse(0, 8, 52, 62);
  g.fillStyle(0x9a8454, 1);
  for (let i = 0; i < 10; i += 1) {
    const a = (Math.PI * 2 * i) / 10;
    g.fillTriangle(Math.cos(a) * 22, 4 + Math.sin(a) * 26, Math.cos(a) * 34, Math.sin(a) * 34, Math.cos(a) * 18, 22);
  }
  g.fillStyle(0xc9a87a, 1);
  g.fillCircle(0, -26, 15);
  g.fillStyle(0xd8c9a8, 1);
  g.fillEllipse(0, -38, 34, 12);
  g.fillStyle(0x2a1d12, 0.9);
  g.fillCircle(-5, -26, 1.8);
  g.fillCircle(5, -26, 1.8);
  g.lineStyle(2, 0xd8c9a8, 0.7);
  g.lineBetween(-8, -18, 0, -14);
  g.lineBetween(8, -18, 0, -14);
  // борода
  g.fillStyle(0xd8c9a8, 0.85);
  g.fillTriangle(-12, -14, 12, -14, 0, 4);
  body.add(g);
  man.add(body);
  alivePerson(scene, body, {
    eyes: [{ x: -5, y: -26, w: 8, h: 5 }, { x: 5, y: -26, w: 8, h: 5 }],
    skin: 0xc9a87a,
    shift: 0.8,
  });
  label(scene, x, y + 52, 'Суседко', { color: '#f0e2cc', alpha: 0.5, depth: y + 1 });
  return man;
}

function drawDough(scene, x, y) {
  const bowl = scene.add.container(x, y).setDepth(y);
  const g = scene.add.graphics();
  g.fillStyle(0x8a5a3a, 1);
  g.fillEllipse(0, 10, 86, 34);
  g.fillStyle(0xb07a52, 1);
  g.fillEllipse(0, 0, 78, 30);
  g.fillStyle(0xe8dcc0, 1);
  g.fillEllipse(0, -8, 62, 34);
  g.fillStyle(0xf2ead8, 1);
  g.fillEllipse(-6, -12, 40, 20);
  bowl.add(g);
  const eye = scene.add.container(4, -14).setVisible(false);
  const e = scene.add.graphics();
  e.fillStyle(0x2a1d12, 1);
  e.fillEllipse(0, 0, 26, 13);
  e.fillStyle(0xf0e2cc, 1);
  e.fillEllipse(0, 0, 17, 9);
  e.fillStyle(0x3a2a1c, 1);
  e.fillCircle(0, 0, 4);
  e.fillStyle(0x0f0c08, 1);
  e.fillCircle(0, 0, 2);
  eye.add(e);
  bowl.add(eye);
  label(scene, x, y + 34, 'тесто', { color: '#f0e2cc', alpha: 0.45, depth: y + 1 });
  return { bowl, eye };
}

function drawWhistles(scene, x, y) {
  const group = scene.add.container(x, y).setDepth(y);
  const g = scene.add.graphics();
  for (let i = 0; i < 16; i += 1) {
    const wx = (i % 8) * 16 - 56;
    const wy = Math.floor(i / 8) * 18;
    g.fillStyle(i % 2 === 0 ? CELLAR.clay : CELLAR.clayDark, 1);
    g.fillEllipse(wx, wy, 14, 8);
    g.fillCircle(wx + 6, wy - 3, 4);
    g.fillStyle(0x3a2718, 1);
    g.fillCircle(wx + 8, wy - 4, 1.2);
  }
  group.add(g);
  label(scene, x, y + 34, 'сорок свистков', { color: '#f0e2cc', alpha: 0.45, depth: y + 1 });
  return group;
}

/** Погреб и баня: спуск по корзинам, едущая полка, Суседко, крупа и свистки. */
export const pogreb = {
  id: 'pogreb',
  title: 'Погреб',
  width: W,
  height: H,
  bounds: { x: 70, y: 150, width: 1460, height: 800 },
  spawn: { x: 1440, y: 860 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    scene.add.rectangle(W / 2, H / 2, W, H, CELLAR.earthDark).setDepth(-900);

    // земляные стены и балки
    clayTexture(scene, 'pvd-clay-cellar', '#5a4530');
    scene.add
      .tileSprite(790, 410, 1480, 540, 'pvd-clay-cellar')
      .setTint(0xcfae8c)
      .setDepth(-700);
    const walls = scene.add.graphics().setDepth(-699);
    walls.fillStyle(CELLAR.beam, 1);
    walls.fillRect(60, 140, 1480, 24);
    for (let x = 120; x < 1540; x += 220) {
      walls.fillStyle(CELLAR.beam, 1);
      walls.fillRect(x, 140, 26, 540);
      walls.fillStyle(CELLAR.beamDark, 0.6);
      walls.fillRect(x + 26, 160, 190, 14);
      walls.fillStyle(0x241a11, 0.25);
      walls.fillRect(x + 26, 174, 8, 506);
    }
    // корни
    const roots = scene.add.graphics().setDepth(-650);
    for (let i = 0; i < 12; i += 1) {
      const x = 120 + i * 118;
      roots.lineStyle(2, 0x6d5a3a, 0.45);
      roots.lineBetween(x, 164, x + 12, 220 + Math.random() * 120);
      roots.lineBetween(x + 12, 220, x + 4, 260 + Math.random() * 90);
    }

    planksHorizontalTexture(scene, 'pvd-planks-cellar', '#5a4530');
    scene.add
      .tileSprite(800, 815, 1480, 270, 'pvd-planks-cellar')
      .setTint(0xd0a878)
      .setDepth(-680);

    // баня слева: перегородка и печь с камнями
    plankWallTexture(scene, 'pvd-planks-bath', '#4a3a2a');
    scene.add
      .tileSprite(225, 420, 330, 540, 'pvd-planks-bath')
      .setTint(0xc9ae8c)
      .setDepth(-560);
    const bath = scene.add.graphics().setDepth(-559);
    bath.fillStyle(0x3a2c1e, 1);
    bath.fillRect(378, 150, 18, 540);
    bath.fillStyle(0x241a11, 0.35);
    bath.fillRect(390, 150, 10, 540);
    const bathStove = scene.add.graphics().setDepth(520);
    bathStove.fillStyle(0x140b05, 0.36);
    bathStove.fillEllipse(206, 792, 236, 30);
    // каменная печь-каменка: кладка на растворе
    bathStove.fillStyle(0x6f6658, 1);
    bathStove.fillRoundedRect(112, 536, 188, 252, 12);
    // штукатурный раствор между камнями
    bathStove.fillStyle(0x9a9082, 1);
    for (let row = 0; row < 8; row += 1) {
      const y = 548 + row * 31;
      bathStove.fillRect(118, y - 15, 176, 3);
      for (let x = 130; x < 296; x += 42) {
        bathStove.fillRect(x + (row % 2) * 21, y - 15, 3, 29);
      }
    }
    // отдельные камни
    for (let row = 0; row < 8; row += 1) {
      const y = 548 + row * 31;
      for (let col = 0; col < 5; col += 1) {
        const x = 132 + col * 42 + (row % 2) * 21;
        if (x > 292) continue;
        const tone = 0.82 + ((row * 5 + col) % 4) * 0.06;
        bathStove.fillStyle(
          Math.round(126 * tone) * 0x10000 + Math.round(118 * tone) * 0x100 + Math.round(104 * tone),
          1,
        );
        bathStove.fillRoundedRect(x - 18, y - 13, 36, 26, 5);
        bathStove.fillStyle(0xb8ac96, 0.32);
        bathStove.fillRoundedRect(x - 15, y - 11, 16, 9, 3);
        bathStove.lineStyle(1.2, 0x4a4238, 0.35);
        bathStove.strokeRoundedRect(x - 18, y - 13, 36, 26, 5);
      }
    }
    // устье с огнём
    bathStove.fillStyle(0x8a7a66, 1);
    bathStove.fillRoundedRect(160, 674, 90, 100, { tl: 40, tr: 40, bl: 8, br: 8 });
    bathStove.fillStyle(0x1c120b, 1);
    bathStove.fillRoundedRect(168, 682, 74, 92, { tl: 32, tr: 32, bl: 6, br: 6 });
    bathStove.fillStyle(0x5a2a12, 0.9);
    bathStove.fillEllipse(205, 752, 56, 26);
    bathStove.fillStyle(0xe08a3c, 0.8);
    bathStove.fillTriangle(184, 754, 196, 722, 208, 754);
    bathStove.fillTriangle(200, 754, 214, 716, 226, 754);
    bathStove.fillStyle(0xffd79a, 0.8);
    bathStove.fillEllipse(205, 756, 26, 10);
    // закопчённый верх и раскалённые камни
    bathStove.fillStyle(0x3a332a, 0.35);
    bathStove.fillRoundedRect(124, 528, 164, 14, 5);
    for (let i = 0; i < 7; i += 1) {
      const x = 136 + i * 22;
      const y = 526 - (i % 2) * 4;
      bathStove.fillStyle(0x3f382e, 1);
      bathStove.fillCircle(x, y + 4, 12);
      bathStove.fillStyle(0x8a7d6a, 1);
      bathStove.fillCircle(x, y, 11);
      bathStove.fillStyle(0xc0b098, 0.45);
      bathStove.fillCircle(x - 3, y - 4, 4.5);
    }
    // пар над камнями
    bathStove.fillStyle(0xe8f0ec, 0.08);
    bathStove.fillEllipse(205, 500, 96, 26);
    bathStove.fillStyle(0xe8f0ec, 0.06);
    bathStove.fillEllipse(212, 476, 70, 20);
    label(scene, 205, 830, 'баня', { color: '#e0d0a0', alpha: 0.42, depth: 521 });
    refs.steam = glow(scene, 206, 510, 130, CELLAR.steam, 0.1).setDepth(-540);
    glow(scene, 205, 738, 70, 0xff8a4a, 0.14).setDepth(522);

    // лестница и люк наверх
    const ladder = scene.add.graphics().setDepth(600);
    // тёплый свет из люка падает вниз
    ladder.fillStyle(0xffe9b8, 0.05);
    ladder.fillPoints([
      { x: 1404, y: 318 },
      { x: 1592, y: 318 },
      { x: 1610, y: 930 },
      { x: 1362, y: 930 },
    ], true);
    ladder.fillStyle(0xffe9b8, 0.04);
    ladder.fillPoints([
      { x: 1428, y: 322 },
      { x: 1568, y: 322 },
      { x: 1570, y: 930 },
      { x: 1400, y: 930 },
    ], true);
    // рама люка и тёмный проём
    ladder.fillStyle(0x2a1d12, 1);
    ladder.fillRect(1402, 294, 192, 26);
    ladder.fillStyle(0x0e0805, 1);
    ladder.fillRect(1414, 306, 168, 16);
    ladder.fillStyle(0xffe9b8, 0.12);
    ladder.fillRect(1414, 306, 168, 4);
    ladder.lineStyle(3, 0x4a3018, 0.7);
    ladder.lineBetween(1414, 320, 1582, 320);
    // тетивы и ступени
    ladder.lineStyle(7, CELLAR.shelf, 1);
    ladder.lineBetween(1420, 330, 1450, 930);
    ladder.lineBetween(1500, 330, 1528, 930);
    ladder.lineStyle(3, CELLAR.shelfDark, 0.7);
    ladder.lineBetween(1422, 330, 1428, 930);
    ladder.lineBetween(1500, 330, 1506, 930);
    for (let i = 0; i < 11; i += 1) {
      ladder.lineStyle(5, CELLAR.shelfDark, 1);
      ladder.lineBetween(1422 + i * 2.6, 350 + i * 52, 1502 + i * 2.4, 350 + i * 52);
      ladder.fillStyle(0x8a6537, 0.7);
      ladder.fillRect(1424 + i * 2.6, 350 + i * 52 - 2, 76, 4);
    }
    label(scene, 1470, 950, 'наверх', { color: '#ffe9b8', alpha: 0.5, depth: 601 });
    glow(scene, 1470, 330, 120, 0xffe9b8, 0.1).setDepth(599);

    // полки с утварью
    const shelf = scene.add.container(880, 470).setDepth(500);
    const shelfG = scene.add.graphics();
    shelfG.fillStyle(CELLAR.shelf, 1);
    shelfG.fillRect(-130, 0, 260, 14);
    shelfG.fillStyle(CELLAR.shelfDark, 1);
    shelfG.fillRect(-130, 14, 260, 6);
    for (const [x, w, h, color] of [[-104, 22, 30, 0xc9b28a], [-66, 18, 24, 0x9fb2a0], [-24, 26, 34, 0xb28a6a], [24, 18, 22, 0xcbb98f], [64, 24, 28, 0x8fa6a6], [100, 16, 20, 0xc9b28a]]) {
      shelfG.fillStyle(color, 1);
      shelfG.fillRoundedRect(x - w / 2, -h, w, h, 4);
      shelfG.fillStyle(0x5a4530, 0.9);
      shelfG.fillRect(x - w / 4, -h - 3, w / 2, 4);
    }
    shelf.add(shelfG);
    refs.shelf = shelf;
    label(scene, 880, 528, 'полка', { color: '#f0e2cc', alpha: 0.4, depth: 501 });

    // рельс, по которому едет полка
    const rail = scene.add.graphics().setDepth(480);
    rail.lineStyle(4, CELLAR.iron, 0.7);
    rail.lineBetween(700, 500, 1180, 500);
    label(scene, 1160, 528, 'рельс', { color: '#c9d8e8', alpha: 0.3, depth: 481 });

    // кадка
    barrelTexture(scene, 'pvd-barrel-kadka');
    const barrel = scene.add.container(520, 780).setDepth(760);
    scene.add.ellipse(520, 828, 118, 26, 0x140b05, 0.36).setDepth(758);
    barrel.add(scene.add.image(0, -4, 'pvd-barrel-kadka').setDisplaySize(120, 140));
    label(scene, 520, 890, 'кадка', { color: '#e0d0a0', alpha: 0.4, depth: 761 });

    // мешки с крупой и рассыпанная крупа
    const sacks = scene.add.container(1180, 780).setDepth(770);
    const sackG = scene.add.graphics();
    for (const [dx, dy, s, tone] of [[-46, 12, 0.95, 0xb29c7c], [38, 6, 0.88, 0xa89272], [0, -26, 1.02, 0xbaa484]]) {
      sackG.fillStyle(0x140b05, 0.3);
      sackG.fillEllipse(dx, dy + 48 * s, 84 * s, 18 * s);
      sackG.fillStyle(tone, 1);
      sackG.fillEllipse(dx, dy, 88 * s, 104 * s);
      sackG.fillStyle(0x8f7b5e, 0.35);
      sackG.fillEllipse(dx, dy + 22 * s, 74 * s, 46 * s);
      sackG.fillStyle(0xd8c9a8, 0.22);
      sackG.fillEllipse(dx - 16 * s, dy - 18 * s, 28 * s, 34 * s);
      sackG.lineStyle(1.6, 0x7a6850, 0.4);
      for (let k = -1; k <= 1; k += 1) {
        sackG.beginPath();
        sackG.moveTo(dx + k * 20 * s, dy - 30 * s);
        sackG.lineTo(dx + k * 16 * s, dy + 34 * s);
        sackG.strokePath();
      }
      // горловина с обвязкой
      sackG.fillStyle(0x8f7d60, 1);
      sackG.fillRoundedRect(dx - 17 * s, dy - 58 * s, 34 * s, 16 * s, 4);
      sackG.lineStyle(2.2, 0x5a4630, 0.9);
      sackG.strokeEllipse(dx, dy - 52 * s, 30 * s, 8 * s);
      sackG.lineStyle(2, 0x9a8768, 0.7);
      sackG.strokeEllipse(dx, dy, 88 * s, 104 * s);
    }
    sacks.add(sackG);
    refs.grain = scene.add.container(1180, 848).setDepth(790);
    const grainG = scene.add.graphics();
    for (let i = 0; i < 70; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 78;
      grainG.fillStyle(i % 4 === 0 ? 0xe8d49a : 0xc9a55e, 0.9);
      grainG.fillCircle(Math.cos(a) * r, Math.sin(a) * r * 0.36, 2 + Math.random() * 1.6);
    }
    refs.grain.add(grainG);
    label(scene, 1180, 898, 'крупа', { color: '#f0e2cc', alpha: 0.45, depth: 791 });

    // Суседко за кадкой
    refs.susedko = drawSusedko(scene, 700, 820);

    // тесто с глазом
    const dough = drawDough(scene, 1000, 860);
    refs.dough = dough.bowl;
    refs.doughEye = dough.eye;

    // свистки
    refs.whistles = drawWhistles(scene, 1260, 560).setVisible(false);

    // тёплый отсвет из бани
    glow(scene, 900, 560, 220, 0xffd79a, 0.05).setDepth(-520);

    paintMood(scene, {
      x: 60, y: 140, width: 1480, height: 810,
      roomWidth: W, roomHeight: H,
      warm: 0xffb878, warmAlpha: 0.1,
      grain: 0.2, vignette: 0.6, ao: 0.68,
      dustCount: 0,
    });

    // физика: полка, кадка, мешки, лестница
    solid(scene, solids, 880, 500, 260, 22);
    solid(scene, solids, 520, 780, 112, 110);
    solid(scene, solids, 1180, 790, 180, 120);
    solid(scene, solids, 1470, 700, 120, 460);

    return { solids, refs };
  },

  points: {
    stairs: { x: 1440, y: 820, radius: 84, label: 'лестница наверх', hint: 'F — спуститься по корзинам' },
    shelf: { x: 880, y: 560, radius: 84, label: 'едущая полка', hint: 'F — тронуть полку' },
    susedko: { x: 700, y: 820, radius: 82, label: 'Суседко', hint: 'F — заговорить с Суседко' },
    grain: { x: 1180, y: 760, radius: 82, label: 'рассыпанная крупа', hint: 'F — посчитать крупу' },
    dough: { x: 1000, y: 860, radius: 78, label: 'тесто с глазом', hint: 'F — заглянуть в тесто' },
    whistles: { x: 1260, y: 560, radius: 80, label: 'сорок свистков', hint: 'F — пересчитать свистки' },
    susedko_lie: { x: 620, y: 700, radius: 76, label: 'Суседко и его ложь', hint: 'F — проверить Суседко' },
    choice_button: { x: 520, y: 930, radius: 62, label: 'пуговица', hint: 'F — показать пуговицу' },
    choice_dough: { x: 980, y: 930, radius: 62, label: 'кусок теста', hint: 'F — показать тесто' },
    choice_take: { x: 1260, y: 930, radius: 62, label: 'взять свистки', hint: 'F — взять свистки' },
    choice_leave: { x: 1420, y: 930, radius: 62, label: 'оставить свистки', hint: 'F — оставить свистки' },
    choice_believe: { x: 560, y: 640, radius: 62, label: 'поверить', hint: 'F — поверить Суседко' },
    choice_check: { x: 820, y: 760, radius: 62, label: 'проверить', hint: 'F — проверить Суседко' },
  },

  cinematics: {
    async descent(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1400, 760);
      await tween(scene, { targets: ctx.cat.sprite, x: 1280, y: 820, duration: 420, ease: 'Quad.easeIn' });
      ctx.puff(0x8a7448, 6);
      await tween(scene, { targets: ctx.cat.sprite, x: 1180, y: 860, duration: 420, ease: 'Sine.easeInOut' });
      ctx.puff(0xc9a55e, 7);
      ctx.sparkle(1180, 840);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async shelf_ride(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(880, 600);
      await tween(scene, { targets: ctx.refs.shelf, x: 700, duration: 620, ease: 'Sine.easeInOut' });
      ctx.puff(0xc9b28a, 5);
      await tween(scene, { targets: ctx.refs.shelf, x: 1000, duration: 620, ease: 'Sine.easeInOut' });
      scene.tweens.add({ targets: ctx.cat.sprite, angle: { from: -6, to: 6 }, duration: 220, yoyo: true, repeat: 2 });
      await later(scene, 240);
      await tween(scene, { targets: ctx.refs.shelf, x: 880, duration: 320, ease: 'Sine.easeInOut' });
      ctx.cat.setLocked(false);
    },

    async susedko_appear(scene, ctx) {
      ctx.hop(720, 860);
      scene.tweens.add({ targets: ctx.refs.susedko, y: '-=10', scaleX: 1.04, scaleY: 0.96, duration: 260, yoyo: true, repeat: 1 });
      ctx.puff(0x8a7448, 6);
      scene.cameras.main.shake(160, 0.003);
      await later(scene, 620);
    },

    async grain_count(scene, ctx) {
      ctx.hop(1120, 820);
      scene.tweens.add({ targets: ctx.refs.grain, scaleX: 1.12, scaleY: 1.06, duration: 260, yoyo: true, repeat: 1 });
      for (let i = 0; i < 5; i += 1) {
        ctx.sparkle(1120 + i * 30, 840 - (i % 2) * 10);
        await later(scene, 110);
      }
      await later(scene, 220);
    },

    async dough_eye(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1000, 900);
      ctx.refs.doughEye.setVisible(true).setScale(0.3);
      await tween(scene, { targets: ctx.refs.doughEye, scale: 1, duration: 320, ease: 'Back.easeOut' });
      scene.tweens.add({ targets: ctx.refs.doughEye, angle: { from: -8, to: 8 }, duration: 180, yoyo: true, repeat: 2 });
      scene.cameras.main.shake(120, 0.002);
      ctx.sparkle(1004, 846);
      await later(scene, 320);
      ctx.cat.setLocked(false);
    },

    async whistles_count(scene, ctx) {
      ctx.refs.whistles.setVisible(true).setAlpha(0);
      await tween(scene, { targets: ctx.refs.whistles, alpha: 1, duration: 320 });
      scene.tweens.add({ targets: ctx.refs.whistles, scale: 1.06, duration: 200, yoyo: true, repeat: 3 });
      ctx.sparkle(1260, 560);
      await later(scene, 420);
    },

    async token_button(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(560, 880);
      ctx.sparkle(560, 840);
      scene.tweens.add({ targets: ctx.refs.susedko, angle: 4, duration: 200, yoyo: true, repeat: 2 });
      await later(scene, 520);
      ctx.cat.setLocked(false);
    },

    async token_dough(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(980, 880);
      ctx.refs.doughEye.setVisible(true);
      scene.tweens.add({ targets: ctx.refs.doughEye, scale: 1.2, duration: 200, yoyo: true, repeat: 1 });
      ctx.puff(0xf2ead8, 7);
      await later(scene, 520);
      ctx.cat.setLocked(false);
    },

    async whistles_take(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1260, 620);
      await tween(scene, { targets: ctx.refs.whistles, x: 1180, y: 760, alpha: 0.2, duration: 520, ease: 'Quad.easeIn' });
      ctx.sparkle(1220, 720);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async whistles_leave(scene, ctx) {
      ctx.hop(1260, 620);
      scene.tweens.add({ targets: ctx.refs.whistles, angle: -3, duration: 260, yoyo: true, repeat: 1 });
      ctx.puff(0xb07a52, 4);
      await later(scene, 520);
    },

    async believe(scene, ctx) {
      ctx.hop(620, 740);
      scene.tweens.add({ targets: ctx.refs.susedko, y: '-=8', angle: -3, duration: 260, yoyo: true, repeat: 1 });
      glow(scene, 700, 800, 90, 0xffd79a, 0.16).setDepth(830);
      ctx.sparkle(700, 800);
      await later(scene, 620);
    },

    async check(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(800, 760);
      scene.cameras.main.flash(160, 200, 220, 236, false);
      scene.tweens.add({ targets: ctx.refs.susedko, angle: { from: -10, to: 10 }, duration: 120, yoyo: true, repeat: 4 });
      scene.tweens.add({ targets: ctx.refs.doughEye, y: '-=50', alpha: 0, duration: 520, ease: 'Quad.easeIn' });
      ctx.puff(0x8fa6a6, 8);
      await later(scene, 520);
      ctx.cat.setLocked(false);
    },
  },
};
