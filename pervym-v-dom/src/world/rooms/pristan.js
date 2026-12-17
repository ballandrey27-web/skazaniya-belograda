import { aliveBeast } from '../alive.js';
import { dust, glow, label, later, solid, tween } from '../decor.js';
import {
  barrelTexture,
  earthTexture,
  paintMood,
  planksHorizontalTexture,
  waterTexture,
} from '../paint.js';

const W = 1600;
const H = 1000;

const SEA = {
  sky: 0x8fa6a0,
  water: 0x4f7379,
  waterDark: 0x3c5a60,
  waterLight: 0x6d949a,
  plank: 0x8a6537,
  plankDark: 0x5f4526,
  rope: 0xb8a06a,
};

function drawKitten(scene, x, y, tint = 0x8a8578) {
  const cat = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(tint, 1);
  g.fillEllipse(0, 0, 34, 20);
  g.fillCircle(10, -12, 10);
  g.fillTriangle(4, -20, 7, -28, 12, -20);
  g.fillTriangle(12, -20, 16, -28, 20, -20);
  g.fillStyle(0x2a251f, 0.9);
  g.fillCircle(13, -13, 1.5);
  g.fillCircle(7, -13, 1.5);
  g.lineStyle(2, tint, 1);
  g.lineBetween(-14, 2, -22, 8);
  body.add(g);
  cat.add(body);
  aliveBeast(scene, body, {
    eyes: [{ x: 13, y: -13, w: 5, h: 4 }, { x: 7, y: -13, w: 5, h: 4 }],
    fur: tint,
    amp: 0.026,
    swayAmount: 1.4,
  });
  return cat;
}

function drawBarin(scene, x, y) {
  const dog = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x8a5a34, 1);
  g.fillEllipse(0, 0, 92, 40);
  g.fillStyle(0x9a6b43, 1);
  g.fillEllipse(-36, -20, 44, 34);
  g.fillStyle(0x7a4a2a, 1);
  g.fillTriangle(-44, -38, -50, -58, -36, -42);
  g.fillTriangle(-28, -40, -24, -58, -20, -38);
  g.fillStyle(0x2f2a22, 1);
  g.fillCircle(-48, -22, 2.4);
  g.fillEllipse(-54, -12, 8, 5);
  g.lineStyle(6, 0x8a5a34, 1);
  g.lineBetween(36, 6, 44, 22);
  g.lineStyle(3, 0x5f3d22, 1);
  g.lineBetween(40, 8, 56, 4);
  body.add(g);
  dog.add(body);
  aliveBeast(scene, body, {
    eyes: [{ x: -48, y: -22, w: 7, h: 5 }],
    fur: 0x9a6b43,
    amp: 0.014,
    swayAmount: 0.8,
  });
  label(scene, x, y + 44, 'Барин', { color: '#f0e2cc', alpha: 0.5, depth: y + 1 });
  return dog;
}

/** Пристань: корзина рыбы, перевёрнутая лодка, застрявший Барин и котята. */
export const pristan = {
  id: 'pristan',
  title: 'Пристань',
  width: W,
  height: H,
  bounds: { x: 70, y: 150, width: 1460, height: 780 },
  spawn: { x: 220, y: 800 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    scene.add.rectangle(W / 2, H / 2, W, H, 0x30413f).setDepth(-600);

    // небо и дальняя вода
    const sky = scene.add.graphics().setDepth(-550);
    sky.fillStyle(SEA.sky, 1);
    sky.fillRect(50, 140, 1500, 250);
    // облачные массы: несколько слоёв с мягким краем
    for (const [cx, cy, cw, ch] of [
      [250, 216, 330, 58],
      [560, 192, 250, 44],
      [860, 232, 380, 62],
      [1190, 204, 300, 50],
      [1450, 244, 220, 38],
    ]) {
      for (let k = 0; k < 5; k += 1) {
        sky.fillStyle(0xf0f2e6, 0.03);
        sky.fillEllipse(cx + (k - 2) * 12, cy + (k % 2 ? 6 : -5), cw * (1 - k * 0.1), ch * (1 - k * 0.08));
      }
      sky.fillStyle(0xf7f6e8, 0.09);
      sky.fillEllipse(cx, cy - 6, cw * 0.46, ch * 0.5);
    }
    // чайки
    sky.lineStyle(2, 0xf4f6ea, 0.5);
    for (const [bx, by, s] of [[430, 300, 1], [640, 272, 0.8], [1080, 258, 0.9], [1320, 300, 0.7]]) {
      sky.lineBetween(bx - 8 * s, by, bx, by - 5 * s);
      sky.lineBetween(bx, by - 5 * s, bx + 8 * s, by);
    }
    sky.fillStyle(SEA.water, 1);
    sky.fillRect(50, 380, 1500, 250);
    sky.fillStyle(SEA.waterDark, 0.7);
    sky.fillRect(50, 520, 1500, 110);
    // мягкий горизонт: дымка над водой
    for (let i = 0; i < 7; i += 1) {
      sky.fillStyle(0xcfe0d8, 0.028 * (7 - i));
      sky.fillRect(50, 378 + i * 5, 1500, 9);
    }
    sky.fillStyle(0x5a6a5e, 0.35);
    sky.fillRect(50, 378, 1500, 4);
    sky.lineStyle(1.5, 0xe4ece8, 0.12);
    sky.lineBetween(50, 382, 1550, 382);
    waterTexture(scene);
    const waterTile = scene.add
      .tileSprite(800, 505, 1500, 250, 'pvd-water')
      .setTint(0xb8d2d2)
      .setDepth(-549);
    scene.tweens.add({
      targets: waterTile,
      tilePositionX: 512,
      duration: 14000,
      repeat: -1,
      ease: 'Linear',
    });
    for (let i = 0; i < 12; i += 1) {
      const x = 70 + Math.random() * 1460;
      const y = 400 + Math.random() * 210;
      sky.lineStyle(1.5, Math.random() > 0.5 ? SEA.waterLight : 0xe4ece8, 0.08);
      sky.lineBetween(x, y, x + 40 + Math.random() * 90, y);
    }
    sky.fillStyle(0x3a2a18, 0.55);
    sky.fillRect(1430, 300, 12, 190);
    sky.lineStyle(2, 0x3a2a18, 0.45);
    sky.lineBetween(1436, 310, 1560, 380);

    // берег
    earthTexture(scene);
    scene.add.tileSprite(800, 675, 1500, 100, 'pvd-earth').setTint(0xd8c8a8).setDepth(-500);
    const shore = scene.add.graphics().setDepth(-499);
    shore.fillStyle(0x7a6748, 0.4);
    for (let i = 0; i < 24; i += 1) {
      shore.fillEllipse(80 + Math.random() * 1440, 640 + Math.random() * 90, 60 + Math.random() * 120, 20 + Math.random() * 28);
    }
    shore.fillStyle(0x2c2418, 0.3);
    shore.fillRect(50, 620, 1500, 6);

    // настил пристани: живые доски из canvas-текстуры
    planksHorizontalTexture(scene);
    scene.add
      .tileSprite(800, 840, 1500, 220, 'pvd-planks-h')
      .setTint(0xc9a884)
      .setDepth(-480);
    const pier = scene.add.graphics().setDepth(-479);
    pier.fillStyle(0x3a2414, 0.95);
    pier.fillRect(50, 728, 1500, 7);
    pier.fillStyle(0x1c1008, 0.7);
    pier.fillRect(50, 944, 1500, 10);
    pier.lineStyle(2, 0x4a3018, 0.6);
    for (let x = 90; x < 1550; x += 180) pier.lineBetween(x, 730, x, 950);
    pier.lineStyle(2, 0x8a6537, 0.35);
    for (let x = 92; x < 1550; x += 180) pier.lineBetween(x + 2, 730, x + 2, 950);
    label(scene, 760, 936, 'пристань', { color: '#e0d0a0', alpha: 0.4, depth: 921 });

    // бочки
    refs.barrels = [];
    barrelTexture(scene);
    for (const [x, y, s] of [[320, 760, 1], [400, 800, 0.8], [360, 700, 0.7]]) {
      scene.add.ellipse(x, y + 42 * s, 96 * s, 24 * s, 0x170d05, 0.34).setDepth(y - 2);
      const barrel = scene.add.container(x, y).setDepth(y).setScale(s);
      barrel.add(scene.add.image(0, -4, 'pvd-barrel').setDisplaySize(90, 108));
      refs.barrels.push(barrel);
    }
    label(scene, 360, 856, 'бочки', { color: '#e0d0a0', alpha: 0.4, depth: 850 });

    // корзина рыбы
    refs.basket = scene.add.container(700, 770).setDepth(780);
    const basket = scene.add.graphics();
    basket.fillStyle(0x8a6537, 1);
    basket.fillEllipse(0, 6, 120, 64);
    basket.fillStyle(0xa8843f, 1);
    basket.fillEllipse(0, -6, 108, 46);
    basket.fillStyle(0x6d4c2f, 1);
    basket.fillEllipse(0, -10, 92, 34);
    for (let i = 0; i < 7; i += 1) {
      basket.fillStyle(i % 2 === 0 ? 0xd8d2c2 : 0xb8b0a0, 1);
      basket.fillEllipse(-36 + i * 12, -12 + (i % 3) * 3, 34, 11);
      basket.fillStyle(0x2a251f, 0.9);
      basket.fillCircle(-28 + i * 12, -14 + (i % 3) * 3, 1.4);
    }
    refs.basket.add(basket);
    label(scene, 700, 812, 'рыба', { color: '#f0e2cc', alpha: 0.55, depth: 781 });

    // перевёрнутая лодка
    refs.boat = scene.add.container(1020, 700).setDepth(690);
    scene.add.ellipse(1020, 762, 286, 42, 0x170d05, 0.32).setDepth(688);
    const boat = scene.add.graphics();
    // выпуклый корпус с заострёнными концами
    const quadPoints = (x0, y0, cx, cy, x1, y1, steps = 6) => {
      const pts = [];
      for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        const mt = 1 - t;
        pts.push({
          x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
          y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
        });
      }
      return pts;
    };
    boat.fillStyle(0x7a4f2c, 1);
    boat.beginPath();
    const hull = [
      { x: -152, y: 8 },
      ...quadPoints(-152, 8, -152, -48, -96, -60),
      { x: 96, y: -60 },
      ...quadPoints(96, -60, 152, -48, 152, 8),
      ...quadPoints(152, 8, 90, 42, 0, 44),
      ...quadPoints(0, 44, -90, 42, -152, 8),
    ];
    boat.fillPoints(hull, true);
    boat.fillStyle(0x8a5a34, 1);
    boat.fillEllipse(0, -18, 230, 62);
    boat.fillStyle(0x9a6b43, 0.55);
    boat.fillEllipse(-26, -34, 160, 30);
    // доски вдоль корпуса
    boat.lineStyle(2.4, 0x4a3018, 0.65);
    for (const off of [-40, -24, -8, 8]) {
      boat.strokePoints(
        [{ x: -138, y: off }, ...quadPoints(-138, off, 0, off - 10, 138, off)],
        false,
        false,
      );
    }
    // киль
    boat.lineStyle(5, 0x3a2718, 0.9);
    boat.strokePoints(
      [{ x: -146, y: 12 }, ...quadPoints(-146, 12, 0, 54, 146, 12)],
      false,
      false,
    );
    boat.lineStyle(2, 0x8a5a34, 0.6);
    boat.strokePoints(
      [{ x: -140, y: 6 }, ...quadPoints(-140, 6, 0, 46, 140, 6)],
      false,
      false,
    );
    refs.boat.add(boat);
    label(scene, 1020, 604, 'лодка', { color: '#f0e2cc', alpha: 0.5, depth: 691 });

    // Барин под лодкой
    refs.barin = drawBarin(scene, 1020, 724);
    refs.barin.setScale(0.9);

    // котята под кормой
    refs.kittens = [
      drawKitten(scene, 1230, 800, 0x8a8578),
      drawKitten(scene, 1270, 820, 0x6f6a5f),
      drawKitten(scene, 1210, 834, 0x9a9488),
    ];
    label(scene, 1240, 862, 'котята', { color: '#e0d0a0', alpha: 0.45, depth: 861 });

    // мачта и верёвки
    const mast = scene.add.graphics().setDepth(560);
    mast.fillStyle(0x5a3f28, 1);
    mast.fillRect(1400, 390, 16, 300);
    mast.lineStyle(3, SEA.rope, 0.8);
    mast.lineBetween(1408, 410, 1120, 640);
    mast.lineBetween(1408, 440, 1560, 620);
    label(scene, 1408, 370, 'мачта', { color: '#e0d0a0', alpha: 0.4, depth: 561 });

    // чайки
    for (const [x, y] of [[820, 280], [960, 250], [1120, 300], [680, 320]]) {
      const gull = scene.add.graphics().setDepth(-300);
      gull.lineStyle(2.5, 0xf0f0e8, 0.8);
      gull.beginPath();
      gull.arc(x - 8, y, 9, Math.PI * 1.1, Math.PI * 1.9, false);
      gull.strokePath();
      gull.beginPath();
      gull.arc(x + 8, y, 9, Math.PI * 1.1, Math.PI * 1.9, false);
      gull.strokePath();
    }

    glow(scene, 760, 260, 300, 0xfff2c8, 0.05).setDepth(-290);
    dust(scene, { x: 80, y: 620, width: 1440, height: 300 }, 14, 0xf0ead8);
    paintMood(scene, {
      x: 50, y: 140, width: 1500, height: 810,
      roomWidth: W, roomHeight: H,
      warm: 0xffd2a0, warmAlpha: 0.1,
      grain: 0.16, vignette: 0.4, ao: 0.32,
      dustCount: 0,
    });

    // физика
    solid(scene, solids, 1020, 690, 240, 80);
    solid(scene, solids, 360, 770, 120, 80);
    solid(scene, solids, 1408, 540, 24, 300);
    solid(scene, solids, 150, 880, 20, 140);
    solid(scene, solids, 1500, 860, 40, 160);

    return { solids, refs };
  },

  points: {
    fish: { x: 620, y: 620, radius: 84, label: 'корзина рыбы', hint: 'F — понюхать рыбу' },
    basket: { x: 700, y: 760, radius: 84, label: 'рыба', hint: 'F — взяться за рыбу' },
    boat: { x: 1020, y: 620, radius: 92, label: 'перевёрнутая лодка', hint: 'F — заглянуть под лодку' },
    choice_free: { x: 1160, y: 800, radius: 64, label: 'освободить Барина', hint: 'F — приподнять лодку' },
    choice_bark: { x: 900, y: 820, radius: 64, label: 'поднять лай', hint: 'F — поднять лай' },
    choice_leave: { x: 1300, y: 700, radius: 64, label: 'пройти мимо', hint: 'F — пройти мимо' },
    choice_steal: { x: 540, y: 800, radius: 62, label: 'стащить рыбу', hint: 'F — стащить рыбу' },
    choice_share: { x: 640, y: 860, radius: 62, label: 'поделиться', hint: 'F — отдать рыбу котятам' },
  },

  cinematics: {
    async fish_smell(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(650, 700);
      await later(scene, 220);
      ctx.puff(0xd8d2c2, 6);
      ctx.sparkle(700, 760);
      await later(scene, 300);
      ctx.cat.setLocked(false);
    },

    async boat_rock(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1020, 650);
      scene.tweens.add({ targets: ctx.refs.boat, angle: { from: -2, to: 2 }, duration: 140, yoyo: true, repeat: 3 });
      await later(scene, 720);
      scene.tweens.add({ targets: ctx.refs.barin, y: '-=6', duration: 180, yoyo: true, repeat: 1 });
      await later(scene, 380);
      ctx.cat.setLocked(false);
    },

    async boat_lift(scene, ctx) {
      ctx.cat.setLocked(true);
      await tween(scene, {
        targets: ctx.refs.boat,
        x: 860,
        y: 620,
        angle: -24,
        duration: 620,
        ease: 'Quad.easeOut',
      });
      await tween(scene, { targets: ctx.refs.barin, x: 1170, y: 790, duration: 520, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: ctx.refs.barin, scaleX: 1.05, scaleY: 1.05, duration: 180, yoyo: true });
      ctx.sparkle(980, 700);
      await later(scene, 300);
      await tween(scene, {
        targets: ctx.refs.boat,
        x: 1020,
        y: 710,
        angle: 0,
        duration: 460,
        ease: 'Bounce.easeOut',
      });
      ctx.puff(0x8a6537, 5);
      await later(scene, 200);
      ctx.cat.setLocked(false);
    },

    async bark(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(960, 740);
      for (let i = 0; i < 3; i += 1) {
        const ring = scene.add.circle(960, 720, 12, 0xf0e2cc, 0).setStrokeStyle(3, 0xf0e2cc, 0.7).setDepth(9500);
        scene.tweens.add({
          targets: ring,
          scale: 5 + i * 1.2,
          alpha: 0,
          duration: 620,
          ease: 'Quad.easeOut',
          onComplete: () => ring.destroy(),
        });
        await later(scene, 200);
      }
      scene.cameras.main.shake(180, 0.004);
      await tween(scene, { targets: ctx.refs.barin, x: 1170, y: 790, duration: 460, ease: 'Sine.easeOut' });
      ctx.sparkle(1020, 700);
      await later(scene, 300);
      ctx.cat.setLocked(false);
    },

    async pass_by(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1140, 680);
      await later(scene, 320);
      ctx.puff(0x6d5a3f, 5);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async kittens_mew(scene, ctx) {
      for (const [i, kitten] of (ctx.refs.kittens ?? []).entries()) {
        scene.tweens.add({
          targets: kitten,
          y: '-=8',
          duration: 200,
          yoyo: true,
          delay: i * 90,
          repeat: 1,
        });
      }
      await later(scene, 700);
    },

    async fish_grab(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(700, 760);
      await later(scene, 220);
      scene.tweens.add({ targets: ctx.refs.basket, angle: -8, duration: 220, yoyo: true });
      ctx.puff(0xd8d2c2, 7);
      ctx.sparkle(700, 740);
      await later(scene, 460);
      ctx.cat.setLocked(false);
    },

    async fish_share(scene, ctx) {
      ctx.cat.setLocked(true);
      await tween(scene, { targets: ctx.refs.basket, x: 1180, y: 800, duration: 620, ease: 'Sine.easeInOut' });
      for (const [i, kitten] of (ctx.refs.kittens ?? []).entries()) {
        scene.tweens.add({ targets: kitten, y: '-=10', duration: 180, yoyo: true, delay: i * 80, repeat: 1 });
      }
      ctx.sparkle(1180, 800);
      await later(scene, 420);
      ctx.cat.setLocked(false);
    },
  },
};
