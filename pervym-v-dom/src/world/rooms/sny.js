import { aliveBeast, breathe } from '../alive.js';
import { glow, label, later, solid, tween } from '../decor.js';
import { paintMood, tableTexture } from '../paint.js';

const W = 1800;
const H = 1000;

const DREAM = {
  void: 0x171b28,
  voidLight: 0x222a3c,
  bubble: 0x2c3850,
  bubbleEdge: 0x8fa6c4,
  warm: 0x8a6a4a,
  warmLight: 0xc9a87a,
  paper: 0xf0e2cc,
  ink: 0x3a2a1c,
  barin: 0x8a6a4a,
  agafya: 0x6d5a48,
  moon: 0xe8e2d0,
};

function dreamBubble(scene, x, y, tint, w = 300, h = 250) {
  const bubble = scene.add.container(x, y).setDepth(y - 40);
  const g = scene.add.graphics();
  g.fillStyle(tint, 0.28);
  g.fillEllipse(0, 0, w, h);
  g.lineStyle(2, DREAM.bubbleEdge, 0.28);
  g.strokeEllipse(0, 0, w, h);
  bubble.add(g);
  for (let i = 0; i < 7; i += 1) {
    const a = (Math.PI * 2 * i) / 7;
    const dot = scene.add.circle(Math.cos(a) * (w / 2 - 18), Math.sin(a) * (h / 2 - 16), 2.4, DREAM.bubbleEdge, 0.4).setDepth(y - 39);
    scene.tweens.add({
      targets: dot,
      alpha: { from: 0.1, to: 0.5 },
      scale: { from: 0.7, to: 1.3 },
      duration: 1400 + i * 160,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
  return bubble;
}

function drawShoe(scene, x, y) {
  const shoe = scene.add.container(x, y).setDepth(y);
  const g = scene.add.graphics();
  g.fillStyle(0x2f4a6b, 1);
  g.fillRoundedRect(-26, -8, 52, 22, 7);
  g.fillEllipse(20, 2, 22, 18);
  g.fillStyle(0x4a6b8f, 1);
  g.fillEllipse(-4, -10, 34, 14);
  g.fillStyle(0x1f334a, 1);
  g.fillRoundedRect(-28, 10, 54, 6, 3);
  g.lineStyle(2, 0x8fa6c4, 0.6);
  g.lineBetween(-16, -6, 10, -6);
  shoe.add(g);
  label(scene, x, y + 32, 'башмак', { color: '#c9d8e8', alpha: 0.55, depth: y + 1 });
  return shoe;
}

function drawLetter(scene, x, y) {
  const letter = scene.add.container(x, y).setDepth(y);
  const g = scene.add.graphics();
  g.fillStyle(0xd8c9a8, 1);
  g.fillRoundedRect(-40, -24, 80, 48, 3);
  g.lineStyle(2, 0xa8956f, 0.9);
  g.lineBetween(-34, -12, 34, -12);
  g.lineBetween(-34, 0, 22, 0);
  g.lineBetween(-34, 12, 28, 12);
  g.fillStyle(0x8a4a3a, 0.8);
  g.fillCircle(0, 0, 6);
  letter.add(g);
  label(scene, x, y + 38, 'письмо', { color: '#c9d8e8', alpha: 0.55, depth: y + 1 });
  return letter;
}

/** Сны: приказчик, Барин и Агафья; башмак мальчика и первое слово человеку. */
export const sny = {
  id: 'sny',
  title: 'Сны',
  width: W,
  height: H,
  bounds: { x: 70, y: 150, width: 1660, height: 800 },
  spawn: { x: 900, y: 900 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    scene.add.rectangle(W / 2, H / 2, W, H, DREAM.void).setDepth(-900);

    // звёздная пустота
    const voidG = scene.add.graphics().setDepth(-850);
    for (let i = 0; i < 90; i += 1) {
      const x = 40 + Math.random() * 1720;
      const y = 100 + Math.random() * 840;
      voidG.fillStyle(i % 5 === 0 ? 0xc9d8e8 : 0x8fa6c4, 0.1 + Math.random() * 0.35);
      voidG.fillCircle(x, y, 1 + Math.random() * 1.8);
    }
    // луна
    voidG.fillStyle(DREAM.moon, 0.85);
    voidG.fillCircle(1500, 240, 66);
    voidG.fillStyle(DREAM.void, 0.9);
    voidG.fillCircle(1530, 220, 60);
    label(scene, 1500, 340, 'луна', { color: '#c9d8e8', alpha: 0.35, depth: -840 });

    // три сна
    refs.clerkDream = dreamBubble(scene, 360, 560, DREAM.bubble, 330, 270);
    refs.barinDream = dreamBubble(scene, 900, 560, 0x3a4a44, 340, 280);
    refs.agafyaDream = dreamBubble(scene, 1440, 560, DREAM.warm, 350, 290);
    label(scene, 360, 412, 'сон приказчика', { color: '#c9d8e8', alpha: 0.45, depth: 300 });
    label(scene, 900, 404, 'сон Барина', { color: '#c9d8e8', alpha: 0.45, depth: 300 });
    label(scene, 1440, 396, 'сон Агафьи', { color: '#e0d0a0', alpha: 0.5, depth: 300 });

    // сон приказчика: стол, бумаги, штаны на верёвке
    tableTexture(scene);
    // прилавок
    const counter = scene.add.graphics().setDepth(519);
    counter.fillStyle(0x4a4438, 0.9);
    counter.fillRoundedRect(280, 588, 160, 30, 4);
    counter.fillStyle(0x2f2a22, 0.7);
    counter.fillRect(288, 618, 12, 34);
    counter.fillRect(420, 618, 12, 34);
    scene.add
      .image(360, 596, 'pvd-table')
      .setDisplaySize(200, 100)
      .setTint(0x9aa8bc)
      .setAlpha(0.9)
      .setDepth(520);
    const papers = scene.add.graphics().setDepth(521);
    for (let i = 0; i < 5; i += 1) {
      papers.fillStyle(DREAM.paper, 0.9);
      papers.fillRect(292 + i * 8, 552 + (i % 2) * 4, 30, 20);
    }
    // счёты
    papers.fillStyle(0x5a3f28, 1);
    papers.fillRoundedRect(400, 548, 52, 24, 3);
    papers.fillStyle(0xc9b28a, 1);
    for (let i = 0; i < 4; i += 1) papers.fillCircle(408 + i * 12, 556, 3);
    for (let i = 0; i < 3; i += 1) papers.fillCircle(414 + i * 12, 566, 3);
    const pantsLine = scene.add.graphics().setDepth(515);
    pantsLine.lineStyle(2, 0xc9b28a, 0.7);
    pantsLine.beginPath();
    pantsLine.moveTo(260, 440);
    pantsLine.lineTo(360, 448);
    pantsLine.lineTo(470, 452);
    pantsLine.strokePath();
    pantsLine.fillStyle(0x3a322a, 1);
    pantsLine.fillRect(340, 452, 13, 44);
    pantsLine.fillRect(365, 454, 13, 44);
    pantsLine.fillStyle(0x2a2420, 0.7);
    pantsLine.fillRect(340, 488, 38, 8);
    label(scene, 360, 614, 'штаны', { color: '#c9d8e8', alpha: 0.4, depth: 522 });

    // сон Барина: двор, кость, палка
    const yard = scene.add.graphics().setDepth(520);
    // трава
    yard.fillStyle(0x44543a, 0.5);
    yard.fillEllipse(900, 624, 290, 118);
    yard.fillStyle(0x55663f, 0.4);
    yard.fillEllipse(900, 614, 220, 80);
    // забор
    yard.fillStyle(0x5a4030, 0.75);
    for (let x = 786; x <= 1014; x += 32) yard.fillRect(x, 512, 8, 70);
    yard.fillRect(786, 528, 236, 6);
    yard.fillRect(786, 552, 236, 5);
    // солнце в углу сна
    yard.fillStyle(0xf0e0a8, 0.12);
    yard.fillCircle(1000, 468, 44);
    yard.fillStyle(0xf4ecc8, 0.16);
    yard.fillCircle(1000, 468, 28);
    // кость
    yard.fillStyle(0x2a2418, 0.3);
    yard.fillEllipse(898, 622, 66, 14);
    yard.fillStyle(0xe0d2b4, 1);
    yard.fillRoundedRect(870, 608, 54, 12, 6);
    yard.fillCircle(872, 614, 7);
    yard.fillCircle(922, 614, 7);
    label(scene, 900, 648, 'кость', { color: '#e8f0e0', alpha: 0.45, depth: 521 });
    refs.barinDreamDog = scene.add.container(960, 570).setDepth(570);
    const dogBody = scene.add.container(0, 0);
    const dog = scene.add.graphics();
    dog.fillStyle(DREAM.barin, 0.9);
    dog.fillEllipse(0, 0, 60, 32);
    dog.fillCircle(-26, -16, 14);
    dog.fillStyle(0x6d5238, 1);
    dog.fillTriangle(-34, -26, -30, -40, -24, -26);
    dog.fillTriangle(-20, -26, -14, -38, -12, -24);
    dog.fillStyle(0x2a1d12, 0.85);
    dog.fillCircle(-30, -18, 1.8);
    dog.fillStyle(0x8a6a4a, 1);
    dog.fillRect(-18, 12, 8, 20);
    dog.fillRect(12, 12, 8, 20);
    dogBody.add(dog);
    refs.barinDreamDog.add(dogBody);
    aliveBeast(scene, dogBody, {
      eyes: [{ x: -30, y: -18, w: 6, h: 4 }],
      fur: DREAM.barin,
      amp: 0.016,
      swayAmount: 1,
    });

    // сон Агафьи: тёплая изба, стол, кровать
    const izba = scene.add.graphics().setDepth(510);
    // брёвна стен
    izba.fillStyle(0x7a5433, 0.55);
    izba.fillRoundedRect(1288, 478, 312, 196, 24);
    for (let y = 490; y < 668; y += 18) {
      izba.fillStyle(0x5f4026, 0.3);
      izba.fillRect(1296, y, 296, 2);
    }
    // тёплый свет
    izba.fillStyle(0xffe3a8, 0.06);
    izba.fillEllipse(1440, 560, 260, 190);
    // пол
    izba.fillStyle(0x3f2a18, 0.55);
    izba.fillRoundedRect(1294, 618, 300, 50, 14);
    izba.fillStyle(0x5a3a22, 0.4);
    for (let x = 1300; x < 1590; x += 34) izba.fillRect(x, 620, 2, 46);
    // окно с луной
    izba.fillStyle(0x1f2a3c, 1);
    izba.fillRect(1486, 498, 84, 68);
    izba.fillStyle(0xe8e2d0, 0.85);
    izba.fillCircle(1536, 518, 15);
    izba.fillStyle(0x1f2a3c, 1);
    izba.fillCircle(1544, 512, 12);
    izba.lineStyle(4, 0x6d4c2f, 1);
    izba.strokeRect(1486, 498, 84, 68);
    izba.lineBetween(1528, 498, 1528, 566);
    izba.lineBetween(1486, 532, 1570, 532);
    // кровать
    izba.fillStyle(0x241708, 0.3);
    izba.fillEllipse(1368, 648, 154, 16);
    izba.fillStyle(0x5a3a22, 1);
    izba.fillRoundedRect(1304, 598, 130, 42, 6);
    izba.fillStyle(0xc9b28a, 1);
    izba.fillRoundedRect(1308, 588, 122, 24, 8);
    izba.fillStyle(0xd8c9a8, 1);
    izba.fillEllipse(1326, 592, 32, 18);
    izba.fillStyle(0x9a4a3a, 0.85);
    izba.fillRoundedRect(1352, 590, 68, 22, 8);
    izba.fillStyle(0xb86a52, 0.5);
    izba.fillRoundedRect(1352, 590, 68, 8, 5);
    // кот клубком у Агафьи
    izba.fillStyle(0x8a8f92, 1);
    izba.fillEllipse(1408, 596, 30, 18);
    izba.fillStyle(0xa8adb0, 1);
    izba.fillCircle(1418, 590, 7);
    izba.fillStyle(0x8a8f92, 1);
    izba.fillTriangle(1413, 584, 1414, 579, 1417, 584);
    izba.fillTriangle(1419, 584, 1422, 579, 1423, 584);
    // стол с самоваром
    scene.add.image(1516, 630, 'pvd-table').setDisplaySize(132, 66).setTint(0xe6cdaa).setDepth(511);
    const samovar = scene.add.graphics().setDepth(512);
    samovar.fillStyle(0x8a6a34, 0.5);
    samovar.fillEllipse(1516, 620, 66, 14);
    samovar.fillStyle(0xb87a42, 1);
    samovar.fillEllipse(1516, 588, 32, 40);
    samovar.fillStyle(0xd8a05a, 1);
    samovar.fillEllipse(1512, 582, 18, 26);
    samovar.fillStyle(0x6d4527, 1);
    samovar.fillRect(1513, 566, 6, 12);
    samovar.fillStyle(0x4a3018, 0.5);
    samovar.fillEllipse(1516, 612, 46, 10);
    // чашка
    samovar.fillStyle(0xd8c9a8, 1);
    samovar.fillRoundedRect(1476, 600, 16, 14, 3);
    samovar.fillStyle(0xf0e2cc, 0.8);
    samovar.fillEllipse(1484, 600, 12, 5);
    // половик
    izba.fillStyle(0x9a4a3a, 0.4);
    izba.fillEllipse(1436, 654, 120, 22);
    label(scene, 1440, 684, 'изба', { color: '#f0e2cc', alpha: 0.35, depth: 511 });

    // порог-портал
    refs.threshold = scene.add.container(900, 880).setDepth(870);
    const portal = scene.add.graphics();
    for (let i = 0; i < 4; i += 1) {
      portal.lineStyle(3 - i * 0.5, DREAM.bubbleEdge, 0.18 + i * 0.08);
      portal.strokeEllipse(0, 0, 150 + i * 34, 62 + i * 16);
    }
    portal.fillStyle(0xc9d8e8, 0.08);
    portal.fillEllipse(0, 0, 130, 54);
    refs.threshold.add(portal);
    label(scene, 900, 928, 'порог', { color: '#c9d8e8', alpha: 0.45, depth: 871 });

    // башмак и письмо
    refs.shoe = drawShoe(scene, 1120, 760).setVisible(false);
    refs.letter = drawLetter(scene, 1540, 760).setVisible(false);

    // Агафья во сне
    refs.agafya = scene.add.container(1440, 820).setDepth(810).setVisible(false);
    const agBody = scene.add.container(0, 0);
    const ag = scene.add.graphics();
    ag.fillStyle(DREAM.agafya, 1);
    ag.fillEllipse(0, 6, 58, 72);
    ag.fillStyle(0xc9a87a, 1);
    ag.fillCircle(0, -28, 14);
    ag.fillStyle(0xd8c9a8, 1);
    ag.fillEllipse(0, -22, 42, 18);
    ag.fillStyle(0xb8a98a, 1);
    ag.fillTriangle(-24, -22, 24, -22, 0, -50);
    ag.fillStyle(0x2a1d12, 0.8);
    ag.fillCircle(-5, -28, 1.6);
    ag.fillCircle(5, -28, 1.6);
    agBody.add(ag);
    refs.agafya.add(agBody);
    // спящая Агафья: только глубокое дыхание, без моргания
    breathe(scene, agBody, { amp: 0.008, dur: 3400 });
    label(scene, 1440, 880, 'Агафья', { color: '#f0e2cc', alpha: 0.5, depth: 811 });

    glow(scene, 1440, 560, 190, 0xffd79a, 0.07).setDepth(300);
    glow(scene, 360, 560, 170, 0x8fa6c4, 0.05).setDepth(300);
    glow(scene, 900, 880, 110, 0x8fa6c4, 0.06).setDepth(869);
    paintMood(scene, {
      x: 30, y: 100, width: 1740, height: 860,
      roomWidth: W, roomHeight: H,
      warm: 0xffc890, warmAlpha: 0.04,
      grain: 0.2, vignette: 0.55, ao: 0.24,
      dustCount: 0,
    });

    return { solids, refs };
  },

  points: {
    dream_clerk: { x: 360, y: 560, radius: 86, label: 'сон приказчика', hint: 'F — войти в сон приказчика' },
    dream_barin: { x: 900, y: 560, radius: 86, label: 'сон Барина', hint: 'F — войти в сон Барина' },
    dream_agafya: { x: 1440, y: 560, radius: 86, label: 'сон Агафьи', hint: 'F — войти в сон Агафьи' },
    threshold: { x: 900, y: 880, radius: 76, label: 'порог', hint: 'F — переступить порог' },
    breath: { x: 660, y: 860, radius: 76, label: 'дыхание', hint: 'F — подстроить дыхание' },
    shoe: { x: 1120, y: 760, radius: 76, label: 'башмак мальчика', hint: 'F — тронуть башмак' },
    letter: { x: 1540, y: 760, radius: 76, label: 'письмо', hint: 'F — развернуть письмо' },
    choice_clerk: { x: 320, y: 920, radius: 62, label: 'сон приказчика', hint: 'F — смотреть сон приказчика' },
    choice_barin: { x: 880, y: 920, radius: 62, label: 'сон Барина', hint: 'F — смотреть сон Барина' },
    choice_agafya: { x: 1440, y: 920, radius: 62, label: 'сон Агафьи', hint: 'F — смотреть сон Агафьи' },
    choice_read_letter: { x: 1360, y: 840, radius: 62, label: 'прочти письмо', hint: 'F — прочесть письмо' },
    choice_name: { x: 1520, y: 880, radius: 62, label: 'как его звали', hint: 'F — спросить имя' },
    choice_dont_wake: { x: 1680, y: 900, radius: 62, label: 'не будить', hint: 'F — не будить Агафью' },
    choice_speak: { x: 700, y: 930, radius: 62, label: 'сказать вслух', hint: 'F — сказать вслух' },
    choice_silent: { x: 1000, y: 930, radius: 62, label: 'промолчать', hint: 'F — промолчать' },
  },

  cinematics: {
    async dream_clerk(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(360, 600);
      scene.tweens.add({ targets: ctx.refs.clerkDream, scale: 1.06, duration: 320, yoyo: true, repeat: 1 });
      scene.tweens.add({ targets: ctx.refs.clerkDream, angle: { from: -1, to: 1 }, duration: 420, yoyo: true, repeat: 2 });
      ctx.puff(0x8fa6c4, 6);
      await later(scene, 820);
      ctx.cat.setLocked(false);
    },

    async dream_barin(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(900, 600);
      scene.tweens.add({ targets: ctx.refs.barinDream, scale: 1.06, duration: 320, yoyo: true, repeat: 1 });
      scene.tweens.add({ targets: ctx.refs.barinDreamDog, y: '-=14', duration: 260, yoyo: true, repeat: 2 });
      ctx.puff(0x8a6a4a, 6);
      await later(scene, 820);
      ctx.cat.setLocked(false);
    },

    async dream_agafya(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1440, 600);
      scene.tweens.add({ targets: ctx.refs.agafyaDream, scale: 1.06, duration: 320, yoyo: true, repeat: 1 });
      glow(scene, 1440, 560, 170, 0xffd79a, 0.15).setDepth(560);
      ctx.puff(0xffd79a, 6);
      await later(scene, 820);
      ctx.cat.setLocked(false);
    },

    async threshold_enter(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(900, 860);
      scene.cameras.main.flash(300, 200, 216, 236, false);
      scene.tweens.add({ targets: ctx.refs.threshold, scale: 1.4, alpha: 0.4, duration: 520, ease: 'Quad.easeOut' });
      await tween(scene, { targets: ctx.cat.sprite, y: 840, duration: 320, ease: 'Sine.easeInOut' });
      ctx.sparkle(900, 860);
      await later(scene, 420);
      ctx.cat.setLocked(false);
    },

    async breath_sync(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(760, 880);
      for (const bubble of [ctx.refs.clerkDream, ctx.refs.barinDream, ctx.refs.agafyaDream]) {
        scene.tweens.add({ targets: bubble, scaleX: 1.05, scaleY: 1.05, duration: 700, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
      }
      scene.tweens.add({ targets: ctx.cat.sprite, scaleY: 1.06, duration: 700, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
      await later(scene, 1600);
      ctx.cat.setLocked(false);
    },

    async shoe_find(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1120, 800);
      ctx.refs.shoe.setVisible(true).setAlpha(0).setScale(0.6);
      await tween(scene, { targets: ctx.refs.shoe, alpha: 1, scale: 1, duration: 420, ease: 'Back.easeOut' });
      ctx.sparkle(1120, 760);
      scene.tweens.add({ targets: ctx.refs.shoe, angle: { from: -4, to: 4 }, duration: 240, yoyo: true, repeat: 1 });
      await later(scene, 320);
      ctx.cat.setLocked(false);
    },

    async letter_find(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1540, 800);
      ctx.refs.letter.setVisible(true).setAlpha(0).setScale(0.6);
      await tween(scene, { targets: ctx.refs.letter, alpha: 1, scale: 1, duration: 420, ease: 'Back.easeOut' });
      glow(scene, 1540, 760, 70, 0xffd79a, 0.14).setDepth(765);
      await later(scene, 320);
      ctx.cat.setLocked(false);
    },

    async read_letter(scene, ctx) {
      ctx.refs.agafya.setVisible(true).setAlpha(0);
      await tween(scene, { targets: ctx.refs.agafya, alpha: 1, duration: 420 });
      scene.tweens.add({ targets: ctx.refs.letter, angle: { from: -2, to: 2 }, duration: 220, yoyo: true, repeat: 2 });
      for (let i = 0; i < 5; i += 1) {
        ctx.sparkle(1500 + i * 20, 780 - (i % 2) * 16);
        await later(scene, 110);
      }
      await later(scene, 260);
    },

    async ask_name(scene, ctx) {
      ctx.refs.agafya.setVisible(true).setAlpha(0);
      await tween(scene, { targets: ctx.refs.agafya, alpha: 1, duration: 420 });
      scene.tweens.add({ targets: ctx.refs.agafya, angle: { from: -3, to: 3 }, duration: 240, yoyo: true, repeat: 2 });
      scene.tweens.add({ targets: ctx.refs.agafyaDream, scale: 1.04, duration: 260, yoyo: true, repeat: 1 });
      ctx.puff(0xc9d8e8, 5);
      await later(scene, 620);
    },

    async dont_wake(scene, ctx) {
      ctx.refs.agafya.setVisible(true).setAlpha(0.35);
      scene.tweens.add({ targets: ctx.refs.agafya, x: '+=20', alpha: 0.15, duration: 520, ease: 'Quad.easeIn' });
      scene.tweens.add({ targets: ctx.refs.agafyaDream, alpha: 0.6, duration: 520 });
      ctx.puff(0x222a3c, 6);
      await later(scene, 560);
    },

    async speak(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1100, 880);
      scene.cameras.main.flash(160, 220, 232, 236, false);
      for (const bubble of [ctx.refs.clerkDream, ctx.refs.barinDream, ctx.refs.agafyaDream]) {
        scene.tweens.add({ targets: bubble, scale: 1.08, duration: 320, yoyo: true, repeat: 1 });
      }
      ctx.sparkle(1100, 860);
      await later(scene, 620);
      ctx.cat.setLocked(false);
    },

    async silent(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1100, 880);
      scene.tweens.add({ targets: ctx.cat.sprite, angle: 82, duration: 420, ease: 'Sine.easeOut' });
      for (const bubble of [ctx.refs.clerkDream, ctx.refs.barinDream, ctx.refs.agafyaDream]) {
        scene.tweens.add({ targets: bubble, alpha: 0.55, duration: 620 });
      }
      ctx.puff(0x222a3c, 5);
      await later(scene, 720);
      ctx.cat.setLocked(false);
    },
  },
};
