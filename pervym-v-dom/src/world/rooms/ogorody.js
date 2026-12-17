import { aliveBeast } from '../alive.js';
import { PALETTE, dust, glow, label, later, solid, tween } from '../decor.js';
import { grassTexture, paintMood } from '../paint.js';

const W = 1400;
const H = 960;

const GREEN = {
  leaf: 0x5f7d3f,
  leafDark: 0x47612f,
  leafLight: 0x7f9b52,
  soil: 0x7b5f3c,
  soilDark: 0x664c2f,
  fence: 0x9a7a4a,
  fenceDark: 0x6f5530,
};

function tufts(scene, count = 70) {
  const g = scene.add.graphics().setDepth(-280);
  for (let i = 0; i < count; i += 1) {
    const x = 80 + Math.random() * 1240;
    const y = 180 + Math.random() * 700;
    const h = 8 + Math.random() * 12;
    g.lineStyle(2, Math.random() > 0.5 ? GREEN.leaf : GREEN.leafDark, 0.5);
    g.lineBetween(x, y, x - 4, y - h);
    g.lineBetween(x, y, x + 3, y - h * 0.8);
  }
}

function mintBush(scene, x, y, scale = 1) {
  const bush = scene.add.container(x, y);
  const g = scene.add.graphics();
  // мягкая тень
  g.fillStyle(0x26341b, 0.35);
  g.fillEllipse(2 * scale, 12 * scale, 84 * scale, 24 * scale);
  // стебли
  g.lineStyle(3 * scale, 0x3f5a2c, 1);
  for (const [dx, dy] of [[-22, -30], [-2, -38], [20, -30], [-10, -22], [12, -20]]) {
    g.beginPath();
    g.moveTo(0, 8 * scale);
    g.lineTo(dx * scale * 0.4, 0);
    g.lineTo(dx * scale, dy * scale);
    g.strokePath();
  }
  // листья парами вдоль стеблей
  for (const [dx, dy] of [[-26, -6], [24, -4], [-16, -18], [16, -16], [-8, -30], [10, -28], [-4, -44], [6, -40]]) {
    const leafW = (16 + Math.random() * 8) * scale;
    const leafH = leafW * 0.56;
    g.fillStyle(dx < 0 ? GREEN.leaf : GREEN.leafLight, 0.95);
    g.fillEllipse(dx * scale, dy * scale, leafW, leafH);
    g.fillStyle(0x3f5a2c, 0.35);
    g.fillEllipse(dx * scale + leafW * 0.18, dy * scale + leafH * 0.22, leafW * 0.7, leafH * 0.4);
    g.fillStyle(0xc9e08a, 0.16);
    g.fillEllipse(dx * scale - leafW * 0.2, dy * scale - leafH * 0.22, leafW * 0.42, leafH * 0.3);
  }
  // мелкие цветки мяты
  g.fillStyle(0xd8e6b0, 0.8);
  for (let i = 0; i < 7; i += 1) {
    g.fillCircle((Math.random() - 0.5) * 54 * scale, (-8 - Math.random() * 40) * scale, 1.8 * scale);
  }
  bush.add(g);
  return bush;
}

/** Огороды: три похожих запаха, коза Марфа, куст мяты за изгородью. */
export const ogorody = {
  id: 'ogorody',
  title: 'Огороды',
  width: W,
  height: H,
  bounds: { x: 70, y: 150, width: 1260, height: 740 },
  spawn: { x: 300, y: 760 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    // трава и земля
    scene.add.rectangle(W / 2, H / 2, W, H, 0x2c3a20).setDepth(-600);
    grassTexture(scene);
    scene.add.tileSprite(700, 520, 1280, 740, 'pvd-grass').setDepth(-500);
    const field = scene.add.graphics().setDepth(-499);
    field.fillStyle(0x4c6633, 0.4);
    for (let i = 0; i < 26; i += 1) {
      field.fillEllipse(120 + Math.random() * 1160, 200 + Math.random() * 650, 120 + Math.random() * 160, 60 + Math.random() * 70);
    }
    field.fillStyle(GREEN.soil, 0.5);
    field.fillEllipse(420, 700, 420, 180);
    field.fillEllipse(860, 330, 360, 150);
    field.lineStyle(3, 0x3a4f26, 0.55);
    field.strokeRect(60, 150, 1280, 740);
    tufts(scene, 90);

    // дальние деревья: слоистые кроны с листвой
    const trees = scene.add.graphics().setDepth(-320);
    for (const [x, r, color] of [[140, 90, 0x3c5227], [340, 70, 0x455e2c], [1240, 86, 0x3a5026], [1120, 64, 0x445c2b]]) {
      const baseY = 156;
      trees.fillStyle(0x233018, 0.32);
      trees.fillEllipse(x + 12, 220, r * 1.5, 24);
      // ствол и ветки
      trees.fillStyle(0x4a3420, 0.95);
      trees.fillRect(x - 7, baseY + 4, 14, 62);
      trees.fillStyle(0x2f2012, 0.55);
      trees.fillRect(x + 3, baseY + 4, 5, 62);
      trees.lineStyle(4, 0x4a3420, 0.9);
      trees.lineBetween(x - 2, baseY + 24, x - r * 0.3, baseY - r * 0.1);
      trees.lineBetween(x + 2, baseY + 18, x + r * 0.28, baseY - r * 0.24);
      // силуэт кроны
      trees.fillStyle(0x2a3a1e, 1);
      trees.fillEllipse(x, baseY - r * 0.42, r * 2.05, r * 1.62);
      // основные объёмы
      for (const [dx, dy, s] of [[-0.46, 0.02, 0.62], [0.44, 0.08, 0.56], [-0.08, -0.36, 0.7], [0.1, 0.24, 0.62]]) {
        trees.fillStyle(color, 0.95);
        trees.fillCircle(x + dx * r, baseY - r * 0.42 + dy * r, r * s);
      }
      // листва по краям: мелкие, в тон кроны
      for (let i = 0; i < 26; i += 1) {
        const a = (Math.PI * 2 * i) / 26 + 0.2;
        const rad = r * (0.52 + Math.random() * 0.42);
        trees.fillStyle(i % 3 === 0 ? 0x4e6a34 : color, 0.45);
        trees.fillCircle(
          x + Math.cos(a) * rad,
          baseY - r * 0.42 + Math.sin(a) * rad * 0.74,
          3.5 + Math.random() * 5.5,
        );
      }
      // свет сверху слева и тень снизу
      trees.fillStyle(0x9ab86a, 0.09);
      trees.fillCircle(x - r * 0.36, baseY - r * 0.84, r * 0.36);
      trees.fillStyle(0x1c2814, 0.2);
      trees.fillEllipse(x + r * 0.05, baseY + r * 0.26, r * 1.1, r * 0.34);
    }

    // улей и пчёлы
    refs.hive = scene.add.container(250, 330);
    const hiveG = scene.add.graphics();
    hiveG.fillStyle(0x8a6537, 1);
    hiveG.fillRoundedRect(-40, -70, 80, 140, 12);
    hiveG.fillStyle(0xa9814a, 1);
    for (let y = -56; y < 70; y += 18) {
      hiveG.fillRect(-36, y, 72, 12);
    }
    hiveG.fillStyle(0x4a3320, 1);
    hiveG.fillRoundedRect(-40, -84, 80, 18, 8);
    hiveG.fillStyle(0x2a1b10, 1);
    hiveG.fillEllipse(0, 60, 20, 8);
    refs.hive.add(hiveG);
    label(scene, 250, 410, 'улей', { color: '#e0d0a0', alpha: 0.5, depth: 320 });
    for (let i = 0; i < 5; i += 1) {
      const bee = scene.add.circle(250, 330, 3, 0xd8b45a, 0.9).setDepth(325);
      scene.tweens.add({
        targets: bee,
        x: 250 + (Math.random() * 160 - 80),
        y: 300 + Math.random() * 130,
        duration: 1600 + Math.random() * 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // мелисса
    refs.melissa = mintBush(scene, 230, 640, 1.15);
    label(scene, 230, 700, 'мелисса', { color: '#dfe8c8', alpha: 0.5, depth: 330 });

    // кувшин кваса и перечная мята
    refs.pepper = mintBush(scene, 430, 690, 0.9);
    const kvass = scene.add.graphics().setDepth(660);
    kvass.fillStyle(0x7a5a34, 1);
    kvass.fillEllipse(490, 660, 56, 76);
    kvass.fillStyle(0x3a2a18, 1);
    kvass.fillEllipse(490, 626, 34, 12);
    kvass.fillStyle(0x9a7a4a, 1);
    kvass.fillEllipse(486, 654, 18, 34);
    label(scene, 470, 710, 'квас', { color: '#e0d0a0', alpha: 0.45, depth: 670 });

    // котовник
    refs.catnip = mintBush(scene, 640, 640, 1.05);
    label(scene, 640, 700, 'котовник', { color: '#dfe8c8', alpha: 0.55, depth: 330 });

    // изгородь
    this.buildFence(scene, refs, solids);

    // коза Марфа
    this.buildGoat(scene, refs);

    // куст мяты за изгородью
    refs.mint = mintBush(scene, 1090, 360, 1.5);
    refs.mintTop = mintBush(scene, 1050, 320, 0.9);
    label(scene, 1090, 420, 'мята', { color: '#dfe8c8', alpha: 0.6, depth: 330, size: 13 });

    // старый кот у забора
    refs.oldcat = scene.add.container(1010, 470).setScale(0.62);
    const oldCatBody = scene.add.container(0, 0);
    const oldG = scene.add.graphics();
    oldG.fillStyle(0x8a8578, 1);
    oldG.fillEllipse(0, 0, 74, 38);
    oldG.fillEllipse(30, -22, 30, 26);
    oldG.fillStyle(0x6f6a5f, 1);
    oldG.fillTriangle(20, -36, 28, -50, 36, -34);
    oldG.fillTriangle(36, -34, 44, -48, 50, -32);
    oldG.fillStyle(0x2a251f, 0.9);
    oldG.fillEllipse(38, -24, 4, 3);
    oldG.fillEllipse(24, -24, 4, 3);
    oldG.lineStyle(3, 0x8a8578, 1);
    oldG.lineBetween(-34, 4, -52, 16);
    oldCatBody.add(oldG);
    refs.oldcat.add(oldCatBody);
    aliveBeast(scene, oldCatBody, {
      eyes: [{ x: 38, y: -24, w: 6, h: 4 }, { x: 24, y: -24, w: 6, h: 4 }],
      fur: 0x8a8578,
      amp: 0.02,
      swayAmount: 1.2,
    });
    label(scene, 1010, 512, 'старый кот', { color: '#e0d0a0', alpha: 0.45, depth: 481 });

    // корзинка у забора
    refs.basket = scene.add.container(900, 500);
    const bask = scene.add.graphics();
    bask.fillStyle(0xa9814a, 1);
    bask.fillEllipse(0, 0, 84, 54);
    bask.fillStyle(0x8a6537, 1);
    bask.fillEllipse(0, -10, 74, 36);
    bask.lineStyle(2, 0x6d4c26, 0.6);
    for (let i = -2; i <= 2; i += 1) bask.lineBetween(i * 15, -14, i * 12, 20);
    refs.basket.add(bask);

    // лопух
    const burdock = scene.add.graphics().setDepth(640);
    for (const [dx, dy, r] of [[0, 0, 54], [-46, 18, 40], [46, 22, 44], [-20, -34, 34]]) {
      burdock.fillStyle(0x4f6f33, 1);
      burdock.fillEllipse(820 + dx, 690 + dy, r * 1.5, r);
      burdock.lineStyle(2, 0x3a5226, 0.7);
      burdock.strokeEllipse(820 + dx, 690 + dy, r * 1.5, r);
    }

    // солнечные пятна
    glow(scene, 1120, 220, 200, 0xfff0b8, 0.05).setDepth(-310);

    dust(scene, { x: 80, y: 170, width: 1240, height: 700 }, 18, 0xfff6cf);
    paintMood(scene, {
      x: 60, y: 150, width: 1280, height: 740,
      roomWidth: W, roomHeight: H,
      warm: 0xffd08a, warmAlpha: 0.14,
      grain: 0.16, vignette: 0.34, ao: 0.28,
      dustCount: 0,
    });
    return { solids, refs };
  },

  buildFence(scene, refs, solids) {
    const g = scene.add.graphics().setDepth(520);
    const posts = [];
    for (let x = 80; x <= 1330; x += 46) posts.push(x);
    for (const x of posts) {
      if (x > 640 && x < 770) continue;
      g.fillStyle(GREEN.fence, 1);
      g.fillRoundedRect(x - 6, 500, 12, 92, 4);
      g.fillStyle(GREEN.fenceDark, 0.8);
      g.fillTriangle(x - 6, 500, x, 482, x + 6, 500);
    }
    g.lineStyle(8, GREEN.fenceDark, 0.9);
    g.lineBetween(74, 530, 640, 530);
    g.lineBetween(770, 530, 1336, 530);
    g.lineStyle(4, 0x8a6a3c, 0.8);
    g.lineBetween(74, 566, 640, 566);
    g.lineBetween(770, 566, 1336, 566);

    // створка калитки
    refs.gate = scene.add.container(704, 540);
    const gate = scene.add.graphics();
    gate.fillStyle(0xa8843f, 1);
    gate.fillRoundedRect(-32, -46, 64, 88, 6);
    gate.lineStyle(3, 0x6f5530, 0.9);
    for (let x = -24; x <= 24; x += 16) gate.lineBetween(x, -42, x, 38);
    gate.lineStyle(2, 0x5a4426, 0.8);
    gate.strokeRoundedRect(-32, -46, 64, 88, 6);
    refs.gate.add(gate);

    // забор — сплошная преграда, кроме калитки
    solid(scene, solids, 360, 546, 560, 22);
    solid(scene, solids, 1050, 546, 580, 22);
    solid(scene, solids, 100, 546, 60, 22);
    solid(scene, solids, 1310, 546, 60, 22);
    refs.gateSolid = solid(scene, solids, 704, 546, 100, 22);
  },

  buildGoat(scene, refs) {
    refs.goat = scene.add.container(700, 575).setScale(0.72);
    const body = scene.add.container(0, 0);
    const g = scene.add.graphics();
    g.fillStyle(0xd8d2c2, 1);
    g.fillEllipse(0, 0, 132, 74);
    g.fillStyle(0xc4bda9, 1);
    g.fillEllipse(-58, -26, 52, 44);
    g.fillStyle(0xe4dfd0, 1);
    g.fillEllipse(-78, -40, 34, 26);
    g.fillStyle(0x2f2a22, 1);
    g.fillCircle(-88, -44, 3);
    // рога
    g.lineStyle(5, 0x8a7a5f, 1);
    g.beginPath();
    g.arc(-72, -62, 16, Math.PI * 0.9, Math.PI * 1.7, false);
    g.strokePath();
    g.beginPath();
    g.arc(-60, -60, 12, Math.PI * 1.1, Math.PI * 1.9, false);
    g.strokePath();
    // бородка
    g.fillStyle(0xbfb7a2, 1);
    g.fillTriangle(-84, -22, -76, -22, -80, -2);
    // ноги
    g.lineStyle(7, 0xbfb7a2, 1);
    g.lineBetween(-36, 26, -36, 64);
    g.lineBetween(30, 26, 30, 64);
    body.add(g);
    refs.goat.add(body);
    aliveBeast(scene, body, {
      eyes: [{ x: -88, y: -44, w: 8, h: 5 }],
      fur: 0xe4dfd0,
      amp: 0.016,
      swayAmount: 1,
    });
  },

  points: {
    melissa: { x: 230, y: 660, radius: 82, label: 'мелисса', hint: 'F — понюхать мелиссу' },
    pepper: { x: 440, y: 700, radius: 82, label: 'мята перечная', hint: 'F — понюхать перечную' },
    catnip: { x: 640, y: 660, radius: 82, label: 'котовник', hint: 'F — понюхать котовник' },
    gate: { x: 700, y: 700, radius: 84, label: 'коза Марфа', hint: 'F — подойти к Марфе' },
    mint_bush: { x: 1060, y: 400, radius: 92, label: 'куст мяты', hint: 'F — покататься в мяте' },
    choice_bow: { x: 565, y: 760, radius: 62, label: 'дать бантик', hint: 'F — дать бантик' },
    choice_burdock: { x: 810, y: 745, radius: 62, label: 'заманить к лопуху', hint: 'F — заманить к лопуху' },
    choice_ride: { x: 940, y: 640, radius: 62, label: 'проехать на спине', hint: 'F — проехать на спине' },
    choice_oldcat: { x: 1010, y: 400, radius: 64, label: 'отдать старому коту', hint: 'F — отдать старому коту' },
    choice_basket: { x: 900, y: 430, radius: 64, label: 'сберечь соцветие', hint: 'F — сберечь соцветие' },
    choice_bush: { x: 1140, y: 440, radius: 64, label: 'покататься в кусте', hint: 'F — покататься в кусте' },
  },

  cinematics: {
    async fence_open(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.refs.gateSolid?.destroy();
      await tween(scene, { targets: ctx.refs.goat, x: 560, y: 430, duration: 700, ease: 'Sine.easeInOut' });
      await tween(scene, { targets: ctx.refs.gate, angle: -68, x: 660, duration: 480, ease: 'Quad.easeOut' });
      ctx.sparkle(700, 540);
      await later(scene, 360);
      ctx.cat.setLocked(false);
    },

    async goat_ride(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(690, 500);
      await later(scene, 240);
      scene.tweens.add({ targets: ctx.cat.sprite, scaleX: 0.86, scaleY: 0.92, duration: 200, yoyo: true });
      await tween(scene, {
        targets: [ctx.refs.goat, ctx.cat.sprite],
        x: '+=0',
        y: '-=140',
        duration: 900,
        ease: 'Sine.easeInOut',
      });
      await tween(scene, { targets: ctx.refs.goat, x: 1020, y: 300, duration: 900, ease: 'Sine.easeInOut' });
      ctx.hop(1000, 430);
      await later(scene, 200);
      ctx.cat.setLocked(false);
    },

    async mint_roll(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1060, 420);
      await later(scene, 200);
      for (let i = 0; i < 4; i += 1) {
        const angle = i % 2 === 0 ? -18 : 18;
        scene.tweens.add({
          targets: ctx.cat.sprite,
          angle,
          duration: 180,
          yoyo: true,
          ease: 'Sine.easeInOut',
        });
        ctx.puff(0x7f9b52, 6);
        await later(scene, 300);
      }
      ctx.sparkle(1060, 380);
      ctx.sparkle(1100, 400);
      await later(scene, 300);
      ctx.cat.setLocked(false);
    },

    async shadow_toad(scene, ctx) {
      const cat = ctx.cat.sprite;
      const shadow = scene.add
        .ellipse(cat.x + 6, cat.y + 20, 44, 16, 0x14200f, 0.55)
        .setDepth(cat.depth - 12);
      await tween(scene, { targets: shadow, scaleX: 2.4, scaleY: 3.6, duration: 700, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: shadow, y: shadow.y - 26, duration: 320, yoyo: true, ease: 'Quad.easeOut' });
      await later(scene, 660);
      ctx.sparkle(cat.x, cat.y + 12);
      await tween(scene, { targets: shadow, scaleX: 0.3, scaleY: 0.3, alpha: 0, duration: 420, ease: 'Quad.easeIn' });
      shadow.destroy();
      await later(scene, 260);
    },
  },
};
