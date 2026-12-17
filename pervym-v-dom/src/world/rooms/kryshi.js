import { aliveBird, aliveWet, blink } from '../alive.js';
import { dust, glow, label, later, solid, tween } from '../decor.js';
import { paintMood, shingleTexture } from '../paint.js';

const W = 1600;
const H = 1000;

const ROOF = {
  sky: 0x6f7f86,
  skyDark: 0x5a6a72,
  tile: 0x7a4a3a,
  tileDark: 0x5f3a2e,
  tileLight: 0x9a6248,
  ridge: 0x4a2f26,
  brick: 0x7a5a4a,
  brickDark: 0x5a4034,
  puddle: 0x8fa6a6,
};

function rain(scene) {
  const g = scene.add.graphics().setDepth(7600);
  for (let i = 0; i < 150; i += 1) {
    const x = 60 + Math.random() * 1480;
    const y = 150 + Math.random() * 800;
    g.lineStyle(1.2, 0xd8e2e0, 0.12 + Math.random() * 0.12);
    g.lineBetween(x, y, x - 4, y + 16 + Math.random() * 10);
  }
  const veil = scene.add.rectangle(W / 2, H / 2, W, H, 0x8fa6a6, 0.06).setDepth(7550);
  scene.tweens.add({ targets: veil, alpha: 0.1, duration: 1800, yoyo: true, repeat: -1 });
  return g;
}

function drawFrosyaWet(scene, x, y) {
  const girl = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x5a4a40, 1);
  g.fillEllipse(0, 20, 48, 58);
  g.fillStyle(0x6a5648, 1);
  g.fillEllipse(0, -2, 42, 30);
  g.fillStyle(0xc9a87a, 1);
  g.fillCircle(0, -18, 15);
  g.fillStyle(0x5a4a40, 1);
  g.fillTriangle(-20, -22, 20, -22, 0, -46);
  g.fillStyle(0x2a1d12, 0.9);
  g.fillCircle(-5, -18, 1.6);
  g.fillCircle(5, -18, 1.6);
  g.lineStyle(2, 0x8fa6a6, 0.6);
  g.lineBetween(-8, -8, -10, 6);
  g.lineBetween(10, 2, 12, 14);
  g.lineStyle(5, 0x4a3a30, 1);
  g.lineBetween(-9, 44, -9, 62);
  g.lineBetween(9, 44, 9, 62);
  body.add(g);
  girl.add(body);
  aliveWet(scene, body);
  blink(scene, body, [
    { x: -5, y: -18, w: 8, h: 6 },
    { x: 5, y: -18, w: 8, h: 6 },
  ], 0xc9a87a, { min: 2000, max: 5000 });

  const shard = scene.add.container(x + 24, y - 6).setDepth(y + 2);
  const s = scene.add.graphics();
  s.fillStyle(0x8a4a3a, 1);
  s.fillTriangle(-10, 8, 12, 4, -2, -14);
  s.lineStyle(1.5, 0x4a2a20, 0.8);
  s.strokeTriangle(-10, 8, 12, 4, -2, -14);
  shard.add(s);

  label(scene, x, y + 78, 'Фрося', { color: '#f0e2cc', alpha: 0.5, depth: y + 1 });
  return { girl, shard };
}

function drawDove(scene, x, y) {
  const dove = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x9aa4aa, 1);
  g.fillEllipse(0, 0, 26, 16);
  g.fillCircle(10, -8, 7);
  g.fillStyle(0x6f7a80, 1);
  g.fillTriangle(-8, -4, -18, -10, -8, 2);
  g.fillStyle(0x2a2d30, 1);
  g.fillCircle(13, -9, 1.2);
  g.fillStyle(0xc08048, 1);
  g.fillTriangle(16, -8, 20, -6, 16, -4);
  body.add(g);
  dove.add(body);
  aliveBird(scene, body, {
    eyes: [{ x: 13, y: -9, w: 5, h: 4 }],
    feather: 0x9aa4aa,
  });
  return dove;
}

/** Крыши под дождём: полоса солнца, бельё, голуби и промокшая Фрося с черепком. */
export const kryshi = {
  id: 'kryshi',
  title: 'Крыши',
  width: W,
  height: H,
  bounds: { x: 70, y: 150, width: 1460, height: 760 },
  spawn: { x: 300, y: 800 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    scene.add.rectangle(W / 2, H / 2, W, H, ROOF.skyDark).setDepth(-700);

    // небо с тяжёлыми тучами
    const sky = scene.add.graphics().setDepth(-650);
    sky.fillStyle(ROOF.sky, 1);
    sky.fillRect(40, 120, 1520, 440);
    for (let i = 0; i < 14; i += 1) {
      const x = 80 + Math.random() * 1440;
      const y = 150 + Math.random() * 260;
      const w = 200 + Math.random() * 300;
      sky.fillStyle(i % 2 === 0 ? 0x7f8f96 : 0x66767e, 0.22);
      sky.fillEllipse(x, y, w, 46 + Math.random() * 40);
      sky.fillStyle(0x9aa8ae, 0.14);
      sky.fillEllipse(x - w * 0.16, y - 12, w * 0.5, 22);
    }
    // дальние крыши
    sky.fillStyle(0x5a4034, 0.9);
    for (let x = 60; x < 1540; x += 190) {
      sky.fillTriangle(x, 420, x + 190, 420, x + 95, 330);
      sky.fillRect(x + 20, 420, 150, 60);
    }
    shingleTexture(scene);
    const farMask = scene.make.graphics({ x: 0, y: 0, add: false });
    farMask.fillStyle(0xffffff, 1);
    for (let x = 60; x < 1540; x += 190) farMask.fillTriangle(x, 420, x + 190, 420, x + 95, 330);
    const farMaskRef = farMask.createGeometryMask();
    scene.add
      .tileSprite(800, 380, 1520, 96, 'pvd-shingles')
      .setTileScale(0.4)
      .setTint(0x8f857a)
      .setDepth(-645)
      .setMask(farMaskRef);
    scene.events.once('shutdown', () => farMask.destroy());

    // скат крыши, на которой стоим
    const roof = scene.add.graphics().setDepth(-500);
    roof.fillStyle(ROOF.tile, 1);
    roof.fillTriangle(40, 980, 1560, 980, 1560, 300);
    // мягкие полосы тени вдоль ската
    for (let k = 1; k <= 6; k += 1) {
      roof.fillStyle(0x1a120c, 0.035);
      roof.fillTriangle(1560, 300 + k * 96, 1560, 396 + k * 96, 40 + k * 40, 980);
    }
    roof.fillStyle(ROOF.tileLight, 0.16);
    roof.fillTriangle(1000, 340, 1560, 300, 1560, 430);
    shingleTexture(scene);
    const roofMask = scene.make.graphics({ x: 0, y: 0, add: false });
    roofMask.fillStyle(0xffffff, 1).fillTriangle(40, 980, 1560, 980, 1560, 300);
    const roofMaskRef = roofMask.createGeometryMask();
    scene.add
      .tileSprite(1220, 700, 2400, 1600, 'pvd-shingles')
      .setTileScale(0.8)
      .setAngle(-24)
      .setTint(0xb8a08a)
      .setDepth(-499)
      .setMask(roofMaskRef);
    scene.events.once('shutdown', () => roofMask.destroy());
    // конёк и мокрый блеск
    const ridge = scene.add.graphics().setDepth(-497);
    ridge.lineStyle(9, 0x4a3421, 0.9);
    ridge.lineBetween(40, 980, 1560, 300);
    ridge.lineStyle(3, 0xd8bc94, 0.25);
    ridge.lineBetween(44, 972, 1560, 294);
    scene.add
      .rectangle(1180, 520, 520, 140, 0xffe9b8, 0.04)
      .setAngle(-24)
      .setBlendMode('ADD')
      .setDepth(-498);
    label(scene, 1320, 900, 'крыши', { color: '#e0d0a0', alpha: 0.38, depth: 890 });

    // трубы
    const pipes = scene.add.graphics().setDepth(520);
    for (const [x, y, s] of [[430, 620, 1], [1180, 500, 0.8]]) {
      pipes.fillStyle(ROOF.brick, 1);
      pipes.fillRect(x - 26 * s, y - 120 * s, 52 * s, 130 * s);
      pipes.fillStyle(ROOF.brickDark, 1);
      pipes.fillRect(x - 32 * s, y - 132 * s, 64 * s, 18 * s);
      for (let i = 0; i < 4; i += 1) {
        pipes.lineStyle(1.5, ROOF.brickDark, 0.6);
        pipes.lineBetween(x - 24 * s, y - 96 * s + i * 24 * s, x + 24 * s, y - 96 * s + i * 24 * s);
      }
      pipes.fillStyle(0x3a3a38, 0.5);
      pipes.fillEllipse(x, y - 124 * s, 22 * s, 8 * s);
    }

    // полоса солнца: мягкие слои
    scene.add.ellipse(900, 528, 520, 210, 0xffe9a8, 0.045).setDepth(-452);
    scene.add.ellipse(900, 524, 410, 176, 0xffe9a8, 0.06).setDepth(-451);
    refs.sunPatch = scene.add.ellipse(900, 520, 320, 150, 0xffe9a8, 0.12).setDepth(-450);
    refs.sunCore = scene.add.ellipse(900, 512, 180, 82, 0xfff4cc, 0.16).setDepth(-449);
    glow(scene, 900, 520, 240, 0xfff0b8, 0.07).setDepth(-448);

    // лужи
    const puddles = scene.add.graphics().setDepth(-440);
    for (const [x, y, w] of [[520, 760, 140], [980, 820, 180], [1240, 700, 110], [380, 880, 160]]) {
      puddles.fillStyle(ROOF.puddle, 0.28);
      puddles.fillEllipse(x, y, w, w * 0.28);
      puddles.fillStyle(0xd8e2e0, 0.12);
      puddles.fillEllipse(x - w * 0.12, y - 4, w * 0.5, w * 0.1);
    }

    // бельё на верёвке
    const line = scene.add.graphics().setDepth(600);
    line.lineStyle(2, 0xc9b28a, 0.7);
    line.lineBetween(360, 560, 720, 620);
    refs.laundry = [];
    for (const [lx, ly, color, w, h] of [[430, 578, 0xd8c9a8, 34, 44], [520, 590, 0x9ab0c0, 30, 38], [610, 604, 0xc9a8a0, 36, 42]]) {
      const cloth = scene.add.container(lx, ly).setDepth(590);
      const g = scene.add.graphics();
      g.fillStyle(color, 1);
      g.fillRoundedRect(-w / 2, 0, w, h, 4);
      g.lineStyle(1.5, 0x8a7a62, 0.5);
      g.lineBetween(-w / 2, h - 4, w / 2, h - 4);
      cloth.add(g);
      refs.laundry.push(cloth);
    }
    label(scene, 540, 660, 'бельё', { color: '#3a2a1c', alpha: 0.45, depth: 601 });

    // голуби
    refs.doves = [drawDove(scene, 1120, 560), drawDove(scene, 1170, 590), drawDove(scene, 1220, 545)];
    label(scene, 1170, 620, 'голуби', { color: '#e0d0a0', alpha: 0.42, depth: 615 });

    // Фрося с черепком
    const frosya = drawFrosyaWet(scene, 720, 700);
    refs.frosya = frosya.girl;
    refs.shard = frosya.shard;

    // водосточная труба
    const gutter = scene.add.graphics().setDepth(480);
    gutter.fillStyle(0x6f7a80, 1);
    gutter.fillRect(1470, 380, 16, 500);
    gutter.fillStyle(0x8fa6a6, 0.4);
    gutter.fillRect(1466, 790, 24, 120);
    label(scene, 1470, 360, 'труба', { color: '#e0d0a0', alpha: 0.35, depth: 481 });

    rain(scene);
    dust(scene, { x: 100, y: 300, width: 1400, height: 600 }, 14, 0xd8e2e0);
    paintMood(scene, {
      x: 40, y: 120, width: 1520, height: 860,
      roomWidth: W, roomHeight: H,
      warm: 0xffd8b0, warmAlpha: 0.08,
      grain: 0.14, vignette: 0.44, ao: 0.22,
      dustCount: 0,
    });

    // физика
    solid(scene, solids, 430, 560, 60, 140);
    solid(scene, solids, 1180, 440, 70, 130);
    solid(scene, solids, 760, 840, 260, 120);
    solid(scene, solids, 1470, 660, 32, 480);

    return { solids, refs };
  },

  points: {
    sun: { x: 900, y: 520, radius: 86, label: 'полоса солнца', hint: 'F — поймать солнце' },
    laundry: { x: 540, y: 620, radius: 86, label: 'бельё', hint: 'F — тронуть бельё' },
    doves: { x: 1170, y: 560, radius: 86, label: 'голуби', hint: 'F — подкрасться к голубям' },
    frosya: { x: 720, y: 700, radius: 80, label: 'промокшая Фрося', hint: 'F — подойти к Фросе' },
    choice_comfort: { x: 620, y: 650, radius: 62, label: 'тереться о неё', hint: 'F — тереться о Фросю' },
    choice_secret: { x: 820, y: 650, radius: 62, label: 'утянуть черепок', hint: 'F — утянуть черепок' },
    choice_report: { x: 720, y: 600, radius: 62, label: 'уснуть рядом', hint: 'F — уснуть рядом с Фросей' },
  },

  cinematics: {
    async sun_chase(scene, ctx) {
      ctx.cat.setLocked(true);
      await tween(scene, { targets: ctx.refs.sunPatch, x: 1080, y: 480, alpha: 0.1, duration: 520, ease: 'Sine.easeInOut' });
      ctx.hop(980, 560);
      ctx.sparkle(980, 540);
      await tween(scene, { targets: ctx.refs.sunPatch, x: 1220, y: 520, alpha: 0.2, duration: 420, ease: 'Sine.easeInOut' });
      scene.tweens.add({ targets: ctx.refs.sunCore, x: 1220, y: 512, duration: 420, ease: 'Sine.easeInOut' });
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async laundry_fall(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(540, 660);
      const shirt = ctx.refs.laundry?.[2];
      if (shirt) {
        await tween(scene, { targets: shirt, y: 790, angle: 18, alpha: 0.7, duration: 620, ease: 'Quad.easeIn' });
        scene.tweens.add({ targets: ctx.refs.laundry?.[0], angle: -6, duration: 260, yoyo: true, repeat: 1 });
      }
      ctx.puff(0xd8c9a8, 6);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async doves_flap(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1120, 640);
      for (const [i, dove] of (ctx.refs.doves ?? []).entries()) {
        scene.tweens.add({
          targets: dove,
          y: '-=90',
          x: `+=${-40 + i * 44}`,
          alpha: 0.2,
          duration: 520,
          delay: i * 70,
          ease: 'Quad.easeOut',
        });
      }
      ctx.puff(0x9aa4aa, 8);
      await later(scene, 720);
      ctx.cat.setLocked(false);
    },

    async frosya_wet(scene, ctx) {
      ctx.hop(720, 740);
      scene.tweens.add({ targets: ctx.refs.shard, angle: 10, duration: 200, yoyo: true, repeat: 2 });
      ctx.sparkle(744, 694);
      await later(scene, 520);
    },

    async comfort(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(660, 730);
      await tween(scene, { targets: ctx.cat.sprite, x: 692, duration: 320, ease: 'Sine.easeInOut' });
      scene.tweens.add({ targets: ctx.cat.sprite, angle: -8, duration: 180, yoyo: true, repeat: 2 });
      scene.tweens.add({ targets: ctx.refs.frosya, y: '-=4', duration: 220, yoyo: true, repeat: 1 });
      ctx.puff(0xc9a87a, 5);
      await later(scene, 520);
      ctx.cat.setLocked(false);
    },

    async secret(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(800, 730);
      await tween(scene, { targets: ctx.refs.shard, x: 820, y: 800, angle: 40, alpha: 0, duration: 520, ease: 'Quad.easeIn' });
      ctx.sparkle(820, 780);
      scene.tweens.add({ targets: ctx.refs.frosya, angle: 3, duration: 220, yoyo: true, repeat: 1 });
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async report(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(700, 730);
      scene.tweens.add({ targets: ctx.cat.sprite, angle: 82, y: '+=8', duration: 420, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: ctx.refs.frosya, y: '-=3', duration: 320, yoyo: true, repeat: 1 });
      ctx.puff(0x8fa6a6, 5);
      await later(scene, 760);
      ctx.cat.setLocked(false);
    },
  },
};
