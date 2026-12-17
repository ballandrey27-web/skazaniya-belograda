import { aliveBeast, aliveWalker } from '../alive.js';
import { dust, glow, label, later, solid, tween } from '../decor.js';
import {
  earthTexture,
  paintMood,
  planksHorizontalTexture,
  shingleTexture,
  waterTexture,
} from '../paint.js';

const W = 2200;
const H = 1000;

const RIVER = {
  sky: 0x7f8a94,
  skyDark: 0x66717c,
  farBank: 0x5f6b4a,
  farBankDark: 0x47543a,
  water: 0x4f767e,
  waterDark: 0x3a5a62,
  waterLight: 0x7fa6a6,
  wood: 0x9a6b43,
  woodDark: 0x6d4527,
  reed: 0x8a8a4a,
  duckweed: 0x6fa05a,
  horse: 0xd8c9a8,
  horseDark: 0xa8956f,
  bell: 0xb08a4a,
  spirit: 0x8fb2b8,
};

function drawHorse(scene, x, y, tint = RIVER.horse) {
  const horse = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(tint, 1);
  g.fillEllipse(0, 0, 84, 46);
  g.fillCircle(34, -26, 18);
  g.fillStyle(RIVER.horseDark, 1);
  g.fillTriangle(24, -40, 28, -54, 36, -38);
  g.fillTriangle(40, -40, 46, -52, 48, -36);
  g.fillStyle(0x2a1d12, 0.8);
  g.fillCircle(40, -28, 1.8);
  g.fillStyle(tint, 1);
  for (const dx of [-30, -10, 10, 30]) {
    g.fillRect(dx - 4, 20, 8, 40);
  }
  g.lineStyle(5, RIVER.horseDark, 1);
  g.lineBetween(-40, -6, -58, -22);
  body.add(g);
  horse.add(body);
  aliveBeast(scene, body, {
    eyes: [{ x: 40, y: -28, w: 6, h: 4 }],
    fur: tint,
    amp: 0.011,
    swayAmount: 0.7,
  });
  return horse;
}

function drawBarin(scene, x, y) {
  const dog = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x8a6a4a, 1);
  g.fillEllipse(0, 0, 70, 38);
  g.fillCircle(-32, -18, 16);
  g.fillStyle(0x6d5238, 1);
  g.fillTriangle(-40, -30, -36, -44, -28, -30);
  g.fillTriangle(-26, -30, -20, -42, -18, -28);
  g.fillStyle(0x2a1d12, 0.85);
  g.fillCircle(-36, -20, 1.8);
  g.fillStyle(0x8a6a4a, 1);
  g.fillRect(-24, 14, 8, 26);
  g.fillRect(12, 14, 8, 26);
  g.lineStyle(4, 0x6d5238, 1);
  g.lineBetween(32, 0, 46, -14);
  body.add(g);
  dog.add(body);
  aliveBeast(scene, body, {
    eyes: [{ x: -36, y: -20, w: 6, h: 4 }],
    fur: 0x8a6a4a,
    amp: 0.014,
    swayAmount: 0.9,
  });
  label(scene, x, y + 46, 'Барин', { color: '#f0e2cc', alpha: 0.5, depth: y + 1 });
  return dog;
}

function drawProkhor(scene, x, y) {
  const spirit = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(RIVER.spirit, 0.7);
  g.fillEllipse(0, 20, 64, 96);
  g.fillStyle(0xa8c8cc, 0.6);
  g.fillCircle(0, -30, 22);
  g.fillStyle(0x2a3a3c, 0.8);
  g.fillCircle(-7, -32, 2.2);
  g.fillCircle(7, -32, 2.2);
  g.lineStyle(3, 0xa8c8cc, 0.5);
  g.lineBetween(-8, -16, 0, -10);
  g.lineBetween(8, -16, 0, -10);
  for (let i = 0; i < 4; i += 1) {
    g.lineStyle(2, RIVER.waterLight, 0.4);
    g.lineBetween(-28 + i * 16, 50, -20 + i * 16, 74);
  }
  body.add(g);
  spirit.add(body);
  aliveBeast(scene, body, {
    eyes: [{ x: -7, y: -32, w: 6, h: 4 }, { x: 7, y: -32, w: 6, h: 4 }],
    fur: 0xa8c8cc,
    amp: 0.016,
    swayAmount: 1.6,
  });
  return spirit;
}

/** Река Сивка: ряска, мельничное колесо, Барин, мост из четырёх лошадей и колокольчик. */
export const most = {
  id: 'most',
  title: 'Мост на четырёх ногах',
  width: W,
  height: H,
  bounds: { x: 70, y: 150, width: 2060, height: 800 },
  spawn: { x: 180, y: 860 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    scene.add.rectangle(W / 2, H / 2, W, H, RIVER.skyDark).setDepth(-900);

    // небо
    const sky = scene.add.graphics().setDepth(-850);
    sky.fillStyle(RIVER.sky, 1);
    sky.fillRect(30, 110, 2140, 460);
    for (const [cx, cy, cw, ch] of [
      [320, 200, 380, 62],
      [820, 170, 300, 48],
      [1300, 230, 440, 70],
      [1780, 190, 320, 54],
    ]) {
      for (let k = 0; k < 5; k += 1) {
        sky.fillStyle(0x8f9aa2, 0.03);
        sky.fillEllipse(cx + (k - 2) * 14, cy + (k % 2 ? 7 : -6), cw * (1 - k * 0.1), ch * (1 - k * 0.08));
      }
      sky.fillStyle(0xb0b8ba, 0.08);
      sky.fillEllipse(cx, cy - 8, cw * 0.44, ch * 0.44);
    }
    sky.fillStyle(0xe8d8a8, 0.18);
    sky.fillCircle(1880, 250, 76);
    sky.fillStyle(0xf4ecc8, 0.1);
    sky.fillCircle(1880, 250, 44);

    // дальний берег и деревня
    const bank = scene.add.graphics().setDepth(-800);
    bank.fillStyle(RIVER.farBank, 1);
    bank.fillRect(30, 470, 2140, 120);
    bank.fillStyle(RIVER.farBankDark, 0.7);
    bank.fillEllipse(500, 530, 500, 90);
    bank.fillEllipse(1500, 550, 700, 110);
    for (let x = 120; x < 2100; x += 260) {
      bank.fillStyle(0x5a4034, 1);
      bank.fillTriangle(x, 470, x + 170, 470, x + 85, 390);
      bank.fillRect(x + 24, 470, 122, 46);
      bank.fillStyle(0x2a1d12, 0.6);
      bank.fillRect(x + 70, 444, 18, 26);
    }
    shingleTexture(scene);
    const roofMask = scene.make.graphics({ x: 0, y: 0, add: false });
    roofMask.fillStyle(0xffffff, 1);
    for (let x = 120; x < 2100; x += 260) roofMask.fillTriangle(x, 470, x + 170, 470, x + 85, 390);
    const roofMaskRef = roofMask.createGeometryMask();
    scene.add
      .tileSprite(1100, 430, 2040, 88, 'pvd-shingles')
      .setTint(0xa8a094)
      .setDepth(-799)
      .setMask(roofMaskRef);
    scene.events.once('shutdown', () => roofMask.destroy());
    label(scene, 1060, 432, 'Сивка', { color: '#f0e2cc', alpha: 0.35, depth: -780 });

    // вода
    waterTexture(scene);
    const waterTile = scene.add
      .tileSprite(1100, 770, 2140, 420, 'pvd-water')
      .setTint(0xc4e0e0)
      .setDepth(-700);
    scene.tweens.add({
      targets: waterTile,
      tilePositionX: 512,
      duration: 16000,
      repeat: -1,
      ease: 'Linear',
    });
    const water = scene.add.graphics().setDepth(-699);
    water.fillStyle(RIVER.waterDark, 0.5);
    water.fillEllipse(700, 900, 900, 240);
    water.fillEllipse(1700, 840, 700, 200);
    water.fillStyle(RIVER.waterLight, 0.09);
    for (let i = 0; i < 22; i += 1) {
      const x = 60 + Math.random() * 2080;
      const y = 590 + Math.random() * 360;
      water.fillEllipse(x, y, 40 + Math.random() * 110, 4 + Math.random() * 7);
    }
    for (let i = 0; i < 8; i += 1) {
      water.lineStyle(1.4, RIVER.waterLight, 0.07);
      const y = 600 + i * 44;
      water.lineBetween(60, y, 2140, y + 4);
    }

    // ближний берег
    earthTexture(scene);
    scene.add.tileSprite(1100, 960, 2140, 60, 'pvd-earth').setTint(0xb8a888).setDepth(-650);
    const near = scene.add.graphics().setDepth(-649);
    near.fillStyle(0x6f6248, 0.4);
    near.fillEllipse(1040, 938, 900, 40);
    near.fillStyle(0x2c2418, 0.35);
    near.fillRect(30, 930, 2140, 6);
    label(scene, 200, 958, 'берег', { color: '#f0e2cc', alpha: 0.35, depth: -648 });

    // ряска
    refs.duckweed = scene.add.container(280, 820).setDepth(810);
    const weed = scene.add.graphics();
    for (let i = 0; i < 18; i += 1) {
      const x = (Math.random() - 0.5) * 150;
      const y = (Math.random() - 0.5) * 54;
      weed.fillStyle(RIVER.duckweed, 0.9);
      weed.fillEllipse(x, y, 18 + Math.random() * 14, 8 + Math.random() * 6);
      weed.fillStyle(0x8fbf6a, 0.7);
      weed.fillCircle(x + 2, y - 2, 2.4);
    }
    refs.duckweed.add(weed);
    label(scene, 280, 872, 'ряска', { color: '#e8f0d8', alpha: 0.5, depth: 811 });

    // мельничное колесо с опорной рамой
    const wheelRig = scene.add.container(440, 720).setDepth(698);
    const wheelFrame = scene.add.graphics();
    wheelFrame.lineStyle(9, RIVER.woodDark, 1);
    wheelFrame.lineBetween(-96, 96, -96, 196);
    wheelFrame.lineBetween(96, 96, 96, 196);
    wheelFrame.lineBetween(-96, 196, 96, 196);
    wheelFrame.lineStyle(6, RIVER.wood, 0.9);
    wheelFrame.lineBetween(-4, 0, -110, 180);
    wheelFrame.lineBetween(4, 0, 110, 180);
    wheelFrame.fillStyle(0x241709, 0.4);
    wheelFrame.fillEllipse(0, 206, 240, 26);
    wheelRig.add(wheelFrame);
    refs.wheel = scene.add.container(440, 720).setDepth(700);
    const wheel = scene.add.graphics();
    // спицы
    wheel.lineStyle(6, RIVER.wood, 1);
    for (let i = 0; i < 10; i += 1) {
      const a = (Math.PI * 2 * i) / 10;
      wheel.lineBetween(0, 0, Math.cos(a) * 88, Math.sin(a) * 88);
    }
    // обод
    wheel.lineStyle(11, RIVER.woodDark, 1);
    wheel.strokeCircle(0, 0, 92);
    wheel.lineStyle(4, RIVER.wood, 1);
    wheel.strokeCircle(0, 0, 86);
    // лопатки
    for (let i = 0; i < 16; i += 1) {
      const a = (Math.PI * 2 * i) / 16;
      wheel.fillStyle(i % 2 === 0 ? RIVER.wood : 0x6a4a2e, 1);
      wheel.fillRect(Math.cos(a) * 84 - 11, Math.sin(a) * 84 - 5, 22, 10);
    }
    // ступица
    wheel.fillStyle(0x4a3421, 1);
    wheel.fillCircle(0, 0, 14);
    wheel.fillStyle(0x7a5a34, 1);
    wheel.fillCircle(-3, -3, 7);
    // всплеск у нижней лопатки
    wheel.fillStyle(0xe4f0ee, 0.28);
    wheel.fillEllipse(0, 104, 150, 22);
    wheel.fillStyle(0xf4fbf6, 0.18);
    wheel.fillEllipse(-18, 98, 70, 12);
    refs.wheel.add(wheel);
    label(scene, 440, 830, 'колесо', { color: '#f0e2cc', alpha: 0.45, depth: 701 });

    // Барин на берегу
    refs.barin = drawBarin(scene, 620, 840);

    // мост
    refs.bridge = scene.add.container(1180, 700).setDepth(690);
    planksHorizontalTexture(scene);
    // отражение моста в воде
    scene.add
      .tileSprite(1180, 748, 760, 34, 'pvd-planks-h')
      .setTint(0x6d8a86)
      .setAlpha(0.28)
      .setFlipY(true)
      .setDepth(688);
    refs.bridge.add(scene.add.tileSprite(0, -6, 760, 32, 'pvd-planks-h').setTint(0xd8b48a));
    const bridge = scene.add.graphics();
    // продольные лаги под настилом
    bridge.fillStyle(RIVER.woodDark, 1);
    bridge.fillRect(-380, 22, 760, 8);
    bridge.fillStyle(0x2c1d10, 0.5);
    bridge.fillRect(-380, 30, 760, 4);
    // сваи-опоры, уходящие в воду
    for (const x of [-362, -120, 120, 362]) {
      bridge.fillStyle(RIVER.woodDark, 1);
      bridge.fillRect(x - 7, 12, 14, 74);
      bridge.fillStyle(0x2c1d10, 0.45);
      bridge.fillRect(x + 2, 12, 4, 74);
      // отражение сваи
      bridge.fillStyle(0x2c1d10, 0.18);
      bridge.fillRect(x - 7, 86, 14, 30);
    }
    // перила: стойки и две перекладины
    bridge.fillStyle(RIVER.woodDark, 1);
    for (const x of [-356, -180, 0, 180, 356]) bridge.fillRect(x - 4, -46, 8, 42);
    bridge.fillStyle(0x8a5f37, 1);
    bridge.fillRect(-380, -48, 760, 8);
    bridge.fillStyle(0x5f4026, 1);
    bridge.fillRect(-380, -18, 760, 6);
    bridge.fillStyle(0xffe3b8, 0.16);
    bridge.fillRect(-380, -48, 760, 2);
    // редкие гвозди
    bridge.fillStyle(0x2c1d10, 0.6);
    for (const x of [-330, -210, -90, 90, 210, 330]) bridge.fillRect(x, -8, 3, 3);
    refs.bridge.add(bridge);
    label(scene, 1180, 664, 'мост', { color: '#f0e2cc', alpha: 0.4, depth: 691 });

    // четыре лошади-опоры
    refs.horses = [
      drawHorse(scene, 900, 800, 0xd8c9a8),
      drawHorse(scene, 1100, 810, 0xc9b28a),
      drawHorse(scene, 1320, 806, 0xd8c9a8),
      drawHorse(scene, 1540, 812, 0xc9b28a),
    ];

    // колокольчик на столбе
    const post = scene.add.graphics().setDepth(550);
    post.fillStyle(RIVER.woodDark, 1);
    post.fillRect(1352, 520, 16, 220);
    post.fillRect(1310, 720, 100, 14);
    refs.bell = scene.add.container(1360, 570).setDepth(560);
    const bell = scene.add.graphics();
    bell.fillStyle(RIVER.bell, 1);
    bell.fillTriangle(-14, -14, 14, -14, 10, 22);
    bell.fillEllipse(0, 22, 22, 10);
    bell.fillStyle(0x8a6a34, 1);
    bell.fillRect(-3, -28, 6, 14);
    bell.fillStyle(0xd8b45a, 0.8);
    bell.fillEllipse(-4, -2, 6, 14);
    refs.bell.add(bell);
    label(scene, 1360, 620, 'колокольчик', { color: '#f0e2cc', alpha: 0.5, depth: 561 });

    // водяной Прохор
    refs.prokhor = drawProkhor(scene, 820, 600).setVisible(false);

    // камыш
    const reeds = scene.add.graphics().setDepth(760);
    for (let i = 0; i < 26; i += 1) {
      const x = 80 + Math.random() * 2040;
      const y = 900 - Math.random() * 40;
      const h = 40 + Math.random() * 70;
      reeds.lineStyle(2, RIVER.reed, 0.6);
      reeds.lineBetween(x, y, x - 5, y - h);
      reeds.fillStyle(0x6d5a34, 0.7);
      reeds.fillEllipse(x - 5, y - h, 5, 12);
    }

    glow(scene, 1360, 570, 90, 0xffd79a, 0.08).setDepth(562);
    glow(scene, 820, 620, 130, RIVER.waterLight, 0.08).setDepth(761);
    dust(scene, { x: 80, y: 300, width: 2000, height: 600 }, 20, 0xd8e2e0);
    paintMood(scene, {
      x: 30, y: 110, width: 2140, height: 880,
      roomWidth: W, roomHeight: H,
      warm: 0xffd2a8, warmAlpha: 0.08,
      grain: 0.16, vignette: 0.42, ao: 0.34,
      dustCount: 0,
    });

    // физика: колесо, столб, лошади
    solid(scene, solids, 440, 720, 170, 170);
    solid(scene, solids, 1360, 700, 40, 240);
    for (const x of [900, 1100, 1320, 1540]) solid(scene, solids, x, 810, 90, 70);

    return { solids, refs };
  },

  points: {
    route_duckweed: { x: 280, y: 800, radius: 70, label: 'ряска', hint: 'F — перейти по ряске' },
    route_wheel: { x: 440, y: 680, radius: 70, label: 'мельничное колесо', hint: 'F — забраться на колесо' },
    route_barin: { x: 620, y: 820, radius: 70, label: 'Барин', hint: 'F — проехать на Барине' },
    prokhor: { x: 820, y: 600, radius: 78, label: 'водяной Прохор', hint: 'F — заговорить с Прохором' },
    bridge: { x: 1120, y: 700, radius: 78, label: 'мост из четырёх лошадей', hint: 'F — ступить на мост' },
    bell: { x: 1360, y: 560, radius: 76, label: 'колокольчик', hint: 'F — дотянуться до колокольчика' },
    horses: { x: 1560, y: 780, radius: 76, label: 'четыре лошади', hint: 'F — посмотреть на лошадей' },
    choice_ring: { x: 1400, y: 920, radius: 62, label: 'позвонить', hint: 'F — позвонить в колокольчик' },
    choice_take: { x: 1560, y: 920, radius: 62, label: 'унести колокольчик', hint: 'F — унести колокольчик' },
    choice_lead: { x: 1720, y: 920, radius: 62, label: 'провести людей', hint: 'F — провести людей с кольями' },
  },

  cinematics: {
    async duckweed_cross(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(300, 820);
      for (let i = 0; i < 5; i += 1) {
        const pad = scene.add.ellipse(360 + i * 90, 820 - (i % 2) * 16, 54, 18, RIVER.duckweed, 0.9).setDepth(9300);
        scene.tweens.add({ targets: pad, alpha: 0, duration: 620, delay: 220 + i * 140, onComplete: () => pad.destroy() });
        await tween(scene, { targets: ctx.cat.sprite, x: 360 + i * 90, y: 818 - (i % 2) * 16, duration: 260, ease: 'Sine.easeInOut' });
        ctx.puff(RIVER.waterLight, 3);
      }
      await later(scene, 220);
      ctx.cat.setLocked(false);
    },

    async wheel_ride(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(440, 620);
      scene.tweens.add({ targets: ctx.refs.wheel, angle: 180, duration: 1200, ease: 'Sine.easeInOut' });
      scene.tweens.add({ targets: ctx.cat.sprite, angle: { from: -6, to: 6 }, duration: 200, yoyo: true, repeat: 3 });
      ctx.puff(RIVER.waterLight, 8);
      await later(scene, 1220);
      scene.tweens.add({ targets: ctx.cat.sprite, angle: 0, duration: 240 });
      await later(scene, 240);
      ctx.cat.setLocked(false);
    },

    async barin_ride(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(650, 820);
      scene.tweens.add({ targets: ctx.refs.barin, y: '-=6', duration: 160, yoyo: true, repeat: 3 });
      await tween(scene, { targets: [ctx.refs.barin, ctx.cat.sprite], x: '+=420', duration: 1000, ease: 'Sine.easeInOut' });
      ctx.puff(0x8a6a4a, 6);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async prokhor_talk(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(880, 700);
      ctx.refs.prokhor.setVisible(true).setAlpha(0).setY(660);
      await tween(scene, { targets: ctx.refs.prokhor, y: 600, alpha: 0.9, duration: 520, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: ctx.refs.prokhor, y: '+=5', duration: 260, yoyo: true, repeat: 3 });
      for (let i = 0; i < 6; i += 1) {
        const bubble = scene.add.circle(820 + (Math.random() * 80 - 40), 640 - i * 12, 4 + Math.random() * 4, RIVER.waterLight, 0.5).setDepth(9300);
        scene.tweens.add({ targets: bubble, y: 520, alpha: 0, duration: 720, delay: i * 90, onComplete: () => bubble.destroy() });
      }
      await later(scene, 620);
      ctx.cat.setLocked(false);
    },

    async bridge_creak(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1040, 720);
      await tween(scene, { targets: ctx.refs.bridge, angle: 1.4, duration: 260, ease: 'Sine.easeInOut' });
      await tween(scene, { targets: ctx.refs.bridge, angle: -1.4, duration: 260, ease: 'Sine.easeInOut' });
      scene.tweens.add({ targets: ctx.refs.horses, y: '-=4', duration: 200, yoyo: true, repeat: 2 });
      scene.cameras.main.shake(180, 0.003);
      await tween(scene, { targets: ctx.refs.bridge, angle: 0, duration: 220 });
      ctx.puff(RIVER.woodDark, 6);
      await later(scene, 220);
      ctx.cat.setLocked(false);
    },

    async bell_reach(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1300, 740);
      await tween(scene, { targets: ctx.cat.sprite, y: 640, duration: 300, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: ctx.refs.bell, angle: { from: -10, to: 10 }, duration: 180, yoyo: true, repeat: 2 });
      ctx.sparkle(1360, 570);
      await later(scene, 420);
      scene.tweens.add({ targets: ctx.cat.sprite, y: 740, duration: 220 });
      await later(scene, 220);
      ctx.cat.setLocked(false);
    },

    async ring_bell(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1360, 760);
      scene.tweens.add({ targets: ctx.refs.bell, angle: { from: -24, to: 24 }, duration: 160, yoyo: true, repeat: 4 });
      ctx.sparkle(1360, 600);
      for (const [i, horse] of ctx.refs.horses.entries()) {
        scene.tweens.add({
          targets: horse,
          x: `+=${120 + i * 30}`,
          alpha: 0.45,
          duration: 720,
          delay: i * 120,
          ease: 'Quad.easeOut',
        });
      }
      ctx.puff(0xf0e2cc, 8);
      await later(scene, 900);
      ctx.cat.setLocked(false);
    },

    async take_bell(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1340, 760);
      await tween(scene, { targets: ctx.refs.bell, x: 1480, y: 860, scale: 0.8, duration: 620, ease: 'Quad.easeIn' });
      scene.tweens.add({ targets: ctx.refs.bridge, angle: 0, scaleX: 1.02, duration: 260, yoyo: true, repeat: 1 });
      ctx.sparkle(1460, 840);
      await later(scene, 320);
      ctx.cat.setLocked(false);
    },

    async lead_people(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1500, 860);
      for (let i = 0; i < 3; i += 1) {
        const person = scene.add.container(1680 + i * 60, 880).setDepth(870);
        const pBody = scene.add.container(0, 0);
        const p = scene.add.graphics();
        p.fillStyle(0x4a4038, 1);
        p.fillEllipse(0, 0, 30, 64);
        p.fillStyle(0xc9a87a, 1);
        p.fillCircle(0, -36, 11);
        p.lineStyle(4, 0x6d5a44, 1);
        p.lineBetween(-14, 10, -22, 54);
        pBody.add(p);
        person.add(pBody);
        aliveWalker(scene, pBody);
        scene.tweens.add({ targets: person, x: 1120, duration: 1200, delay: i * 160, ease: 'Sine.easeInOut', onComplete: () => person.destroy() });
      }
      for (const [i, horse] of ctx.refs.horses.entries()) {
        if (i === 1 || i === 2) {
          scene.tweens.add({ targets: horse, x: `+=${100 + i * 20}`, alpha: 0.4, duration: 820, delay: 240, ease: 'Quad.easeOut' });
        }
      }
      ctx.puff(RIVER.woodDark, 8);
      await later(scene, 1200);
      ctx.cat.setLocked(false);
    },

    async crack_freeze(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1180, 720);
      const crack = scene.add.graphics().setDepth(9300);
      crack.lineStyle(3, 0xe8f0f0, 0.85);
      crack.beginPath();
      crack.moveTo(1180, 690);
      crack.lineTo(1160, 710);
      crack.lineTo(1190, 726);
      crack.lineTo(1170, 748);
      crack.strokePath();
      scene.cameras.main.flash(180, 220, 232, 236, false);
      scene.tweens.add({ targets: crack, alpha: 0.2, duration: 900, ease: 'Sine.easeInOut' });
      scene.tweens.add({ targets: ctx.cat.sprite, angle: -10, duration: 240, yoyo: true, repeat: 1 });
      ctx.puff(0xd8e8ea, 7);
      await later(scene, 900);
      crack.destroy();
      ctx.cat.setLocked(false);
    },
  },
};
