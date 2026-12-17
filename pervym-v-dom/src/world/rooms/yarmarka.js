import { aliveBeast, alivePerson } from '../alive.js';
import { dust, glow, label, later, solid, tween } from '../decor.js';
import {
  earthTexture,
  paintMood,
  planksHorizontalTexture,
  shingleTexture,
  snowTexture,
  stoveTexture,
} from '../paint.js';

const W = 1800;
const H = 1000;

const FAIR = {
  sky: 0x8a8f86,
  skyDark: 0x6f756c,
  snow: 0xd8dcd2,
  ground: 0x8a7a62,
  groundDark: 0x6f614c,
  wood: 0x9a6b43,
  woodDark: 0x6d4527,
  cloth: 0xc9b28a,
  red: 0x8a4a3a,
  brass: 0xb08a4a,
  iron: 0x6f7376,
};

function drawPestrushka(scene, x, y) {
  const cow = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0xe8e2d2, 1);
  g.fillEllipse(0, 0, 118, 74);
  g.fillStyle(0x8a5a3a, 1);
  g.fillEllipse(-34, -6, 44, 34);
  g.fillEllipse(26, 10, 36, 28);
  g.fillStyle(0xe8e2d2, 1);
  g.fillCircle(52, -24, 24);
  g.fillStyle(0xd8d2c2, 1);
  g.fillEllipse(70, -18, 26, 20);
  g.fillStyle(0x2a1d12, 0.7);
  g.fillCircle(60, -28, 2);
  g.fillStyle(0x8a5a3a, 1);
  g.fillTriangle(44, -44, 52, -56, 58, -40);
  g.fillTriangle(60, -42, 68, -54, 70, -38);
  g.lineStyle(8, 0x8a7a62, 1);
  g.lineBetween(-28, 32, -32, 62);
  g.lineBetween(24, 32, 28, 62);
  g.lineStyle(3, 0xc9a87a, 1);
  g.lineBetween(52, 18, 72, 34);
  body.add(g);
  cow.add(body);
  aliveBeast(scene, body, {
    eyes: [{ x: 60, y: -28, w: 8, h: 5 }],
    fur: 0xe8e2d2,
    amp: 0.008,
    swayAmount: 0.6,
  });
  label(scene, x, y + 76, 'Пеструшка', { color: '#3a2a1c', alpha: 0.55, depth: y + 1 });
  return cow;
}

function drawGordey(scene, x, y) {
  const man = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x3a4038, 1);
  g.fillRoundedRect(-22, -56, 44, 92, 8);
  g.fillStyle(0x4f564a, 1);
  g.fillRoundedRect(-18, -52, 36, 34, 6);
  g.fillStyle(0xc9a87a, 1);
  g.fillCircle(0, -72, 15);
  g.fillStyle(0x6d5a44, 1);
  g.fillEllipse(0, -86, 36, 12);
  g.fillStyle(0x3a2a1c, 0.8);
  g.fillCircle(-5, -72, 1.8);
  g.fillCircle(5, -72, 1.8);
  g.lineStyle(2, 0x2a1d12, 0.6);
  g.lineBetween(-7, -64, 7, -64);
  g.fillStyle(0xd8c9a8, 1);
  g.fillRoundedRect(-40, -34, 26, 34, 3);
  g.lineStyle(2, 0x8a7a62, 0.8);
  g.lineBetween(-38, -28, -16, -28);
  g.lineBetween(-38, -20, -16, -20);
  body.add(g);
  man.add(body);
  alivePerson(scene, body, {
    eyes: [{ x: -5, y: -72, w: 8, h: 5 }, { x: 5, y: -72, w: 8, h: 5 }],
    skin: 0xc9a87a,
  });
  label(scene, x, y + 46, 'Гордей', { color: '#f0e2cc', alpha: 0.5, depth: y + 1 });
  return man;
}

function drawOldWoman(scene, x, y) {
  const woman = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x5a4a40, 1);
  g.fillEllipse(0, 6, 60, 70);
  g.fillStyle(0x6d5a48, 1);
  g.fillEllipse(0, -6, 48, 46);
  g.fillStyle(0xc9a87a, 1);
  g.fillCircle(0, -34, 14);
  g.fillStyle(0x8a7a62, 1);
  g.fillTriangle(-28, -30, 28, -30, 0, -56);
  g.fillStyle(0x5a4a40, 1);
  g.fillRect(-28, -34, 8, 26);
  g.fillStyle(0x2a1d12, 0.8);
  g.fillCircle(-5, -34, 1.6);
  g.fillCircle(5, -34, 1.6);
  g.fillStyle(0xc9a87a, 1);
  g.fillEllipse(-18, 6, 22, 12);
  g.fillEllipse(18, 6, 22, 12);
  body.add(g);
  woman.add(body);
  alivePerson(scene, body, {
    eyes: [{ x: -5, y: -34, w: 8, h: 5 }, { x: 5, y: -34, w: 8, h: 5 }],
    skin: 0xc9a87a,
    shift: 0.9,
  });
  label(scene, x, y + 50, 'старуха', { color: '#f0e2cc', alpha: 0.5, depth: y + 1 });
  return woman;
}

/** Ярмарка в Бережках: воз с яйцами, опыт с маслом, помост, модель печи и Гордей. */
export const yarmarka = {
  id: 'yarmarka',
  title: 'Ярмарка',
  width: W,
  height: H,
  bounds: { x: 70, y: 150, width: 1660, height: 800 },
  spawn: { x: 180, y: 840 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    scene.add.rectangle(W / 2, H / 2, W, H, FAIR.skyDark).setDepth(-900);

    // небо и дальние крыши
    const sky = scene.add.graphics().setDepth(-800);
    sky.fillStyle(FAIR.sky, 1);
    sky.fillRect(40, 120, 1720, 420);
    for (let i = 0; i < 18; i += 1) {
      sky.fillStyle(i % 2 === 0 ? 0x979b92 : 0x7f857c, 0.5);
      sky.fillEllipse(100 + Math.random() * 1600, 160 + Math.random() * 240, 180 + Math.random() * 260, 36 + Math.random() * 44);
    }
    sky.fillStyle(0x6d5a44, 0.9);
    for (let x = 60; x < 1740; x += 210) {
      sky.fillTriangle(x, 470, x + 210, 470, x + 105, 350);
      sky.fillRect(x + 24, 470, 162, 60);
    }
    shingleTexture(scene);
    const roofMask = scene.make.graphics({ x: 0, y: 0, add: false });
    roofMask.fillStyle(0xffffff, 1);
    for (let x = 60; x < 1740; x += 210) roofMask.fillTriangle(x, 470, x + 210, 470, x + 105, 350);
    const roofMaskRef = roofMask.createGeometryMask();
    scene.add
      .tileSprite(890, 410, 1700, 130, 'pvd-shingles')
      .setTint(0xb8b0a0)
      .setDepth(-799)
      .setMask(roofMaskRef);
    scene.events.once('shutdown', () => roofMask.destroy());

    // земля, притоптанный снег
    earthTexture(scene);
    scene.add.tileSprite(905, 730, 1710, 420, 'pvd-earth').setTint(0xc8b9a2).setDepth(-700);
    snowTexture(scene);
    scene.add.tileSprite(905, 730, 1710, 420, 'pvd-snow').setTint(0xe0d8cc).setAlpha(0.3).setDepth(-699);
    const ground = scene.add.graphics().setDepth(-698);
    ground.fillStyle(FAIR.snow, 0.14);
    for (let i = 0; i < 16; i += 1) {
      ground.fillEllipse(120 + Math.random() * 1560, 560 + Math.random() * 340, 100 + Math.random() * 190, 22 + Math.random() * 30);
    }
    ground.fillStyle(FAIR.groundDark, 0.3);
    ground.fillEllipse(900, 860, 900, 220);
    ground.lineStyle(3, 0x4f4436, 0.4);
    ground.strokeRect(50, 520, 1710, 420);
    // протоптанная дорожка к помосту
    ground.fillStyle(0x8a7a62, 0.22);
    ground.fillEllipse(760, 800, 520, 150);
    ground.fillStyle(0xa89880, 0.16);
    ground.fillEllipse(760, 792, 300, 90);

    // лавки слева
    const stalls = scene.add.graphics().setDepth(400);
    for (const [x, color] of [[180, FAIR.cloth], [340, FAIR.red]]) {
      stalls.fillStyle(FAIR.woodDark, 1);
      stalls.fillRect(x - 80, 470, 160, 26);
      stalls.fillRect(x - 74, 496, 14, 80);
      stalls.fillRect(x + 60, 496, 14, 80);
      stalls.fillStyle(color, 1);
      stalls.fillTriangle(x - 92, 470, x + 92, 470, x, 390);
      stalls.fillStyle(0xf0e2cc, 0.18);
      stalls.fillTriangle(x - 70, 462, x + 70, 462, x, 404);
    }
    label(scene, 260, 590, 'лавки', { color: '#f0e2cc', alpha: 0.45, depth: 401 });

    // гирлянда флажков над ярмаркой
    const bunting = scene.add.graphics().setDepth(395);
    bunting.lineStyle(2, 0x5a4a38, 0.7);
    bunting.beginPath();
    bunting.moveTo(60, 400);
    bunting.lineTo(900, 350);
    bunting.lineTo(1740, 410);
    bunting.strokePath();
    const flagColors = [0xa8463a, 0xd8b45a, 0x6f8a4a, 0x8fa6c4, 0xc9a87a];
    for (let i = 0; i < 30; i += 1) {
      const t = i / 29;
      const fx = 60 + t * 1680;
      const fy = t < 0.5
        ? 400 + (350 - 400) * (t / 0.5)
        : 350 + (410 - 350) * ((t - 0.5) / 0.5);
      bunting.fillStyle(flagColors[i % flagColors.length], 0.85);
      bunting.fillTriangle(fx - 8, fy, fx + 8, fy, fx, fy + 18);
      bunting.fillStyle(0xffffff, 0.12);
      bunting.fillTriangle(fx - 6, fy + 1, fx + 2, fy + 1, fx - 1, fy + 12);
    }

    // воз с яйцами
    refs.cart = scene.add.container(240, 820).setDepth(810);
    const cart = scene.add.graphics();
    cart.fillStyle(FAIR.wood, 1);
    cart.fillRoundedRect(-110, -26, 220, 56, 6);
    cart.fillStyle(FAIR.woodDark, 1);
    cart.fillRect(-96, 30, 16, 46);
    cart.fillRect(80, 30, 16, 46);
    cart.fillStyle(0x5a3f28, 1);
    cart.fillCircle(-70, 84, 26);
    cart.fillCircle(70, 84, 26);
    cart.lineStyle(4, 0x3a2718, 0.8);
    cart.strokeCircle(-70, 84, 26);
    cart.strokeCircle(70, 84, 26);
    cart.fillStyle(0xc9a55e, 1);
    cart.fillRoundedRect(-96, -60, 192, 38, 6);
    for (let i = 0; i < 9; i += 1) {
      cart.fillStyle(0xf0e2cc, 1);
      cart.fillEllipse(-82 + i * 20, -64 - (i % 2) * 5, 15, 20);
    }
    refs.cart.add(cart);
    label(scene, 240, 910, 'воз с яйцами', { color: '#3a2a1c', alpha: 0.55, depth: 811 });

    // плетень
    refs.fence = scene.add.container(420, 650).setDepth(640);
    const fence = scene.add.graphics();
    for (let i = 0; i < 7; i += 1) {
      fence.fillStyle(i % 2 === 0 ? 0x9a7a4a : 0x8a6a3a, 1);
      fence.fillRect(-84 + i * 28, -44, 12, 88);
    }
    fence.fillStyle(0x7a5a34, 1);
    fence.fillRect(-88, -24, 176, 8);
    fence.fillRect(-88, 24, 176, 8);
    refs.fence.add(fence);
    label(scene, 420, 708, 'плетень', { color: '#3a2a1c', alpha: 0.5, depth: 641 });

    // помост и навес
    planksHorizontalTexture(scene);
    const platform = scene.add.graphics().setDepth(520);
    // тень под помостом
    platform.fillStyle(0x241a10, 0.28);
    platform.fillEllipse(970, 900, 780, 64);
    // толстые столбы
    for (const x of [640, 890, 1140, 1290]) {
      platform.fillStyle(FAIR.woodDark, 1);
      platform.fillRect(x - 13, 576, 26, 318);
      platform.fillStyle(0x2c1d12, 0.4);
      platform.fillRect(x + 7, 576, 6, 318);
      platform.fillStyle(0xffe3b8, 0.07);
      platform.fillRect(x - 13, 576, 4, 318);
    }
    // раскосы между столбами
    platform.lineStyle(8, FAIR.woodDark, 0.85);
    platform.lineBetween(640, 700, 890, 600);
    platform.lineBetween(890, 700, 640, 600);
    platform.lineBetween(1140, 700, 1290, 600);
    platform.lineBetween(1290, 700, 1140, 600);
    // верхний венец и нижняя обвязка
    platform.fillStyle(FAIR.woodDark, 1);
    platform.fillRect(620, 560, 700, 26);
    platform.fillStyle(FAIR.wood, 1);
    platform.fillRect(620, 700, 700, 18);
    platform.fillStyle(0x3a2718, 0.5);
    platform.fillRect(620, 718, 700, 5);
    scene.add.tileSprite(970, 573, 700, 26, 'pvd-planks-h').setTint(0xcfa878).setDepth(520.5);
    scene.add.tileSprite(970, 709, 700, 18, 'pvd-planks-h').setTint(0xd8b48a).setDepth(520.5);
    // ступеньки слева
    platform.fillStyle(FAIR.wood, 1);
    platform.fillRect(560, 700, 70, 18);
    platform.fillStyle(FAIR.woodDark, 1);
    platform.fillRect(566, 718, 58, 16);
    platform.fillRect(544, 734, 80, 16);
    // крайние сваи уходят в землю
    platform.fillStyle(0x2c1d12, 0.6);
    platform.fillRect(632, 890, 16, 18);
    platform.fillRect(1282, 890, 16, 18);
    label(scene, 970, 746, 'помост', { color: '#3a2a1c', alpha: 0.45, depth: 521 });

    // две заслонки и масло
    refs.damper = scene.add.container(1000, 600).setDepth(600);
    const damper = scene.add.graphics();
    for (const [dx, color] of [[-48, 0x8c8f92], [48, 0x7a7d80]]) {
      damper.fillStyle(color, 1);
      damper.fillRoundedRect(dx - 26, -34, 52, 68, 5);
      damper.fillStyle(0x3a3a3a, 1);
      damper.fillRect(dx - 16, 26, 32, 7);
      damper.lineStyle(2, 0x4a4d50, 0.7);
      damper.strokeRoundedRect(dx - 26, -34, 52, 68, 5);
    }
    damper.fillStyle(0xd8b45a, 1);
    damper.fillCircle(0, -46, 5);
    refs.damper.add(damper);
    label(scene, 1000, 650, 'заслонки', { color: '#2a1d12', alpha: 0.5, depth: 601 });

    // масло в плошке
    const oil = scene.add.container(760, 700).setDepth(690);
    const oilG = scene.add.graphics();
    oilG.fillStyle(0x8a7a62, 1);
    oilG.fillEllipse(0, 10, 52, 20);
    oilG.fillStyle(0xd8b45a, 0.9);
    oilG.fillEllipse(0, 0, 42, 16);
    oilG.fillStyle(0xf0d88a, 0.6);
    oilG.fillEllipse(-6, -3, 20, 7);
    oil.add(oilG);
    label(scene, 760, 752, 'масло', { color: '#3a2a1c', alpha: 0.5, depth: 691 });

    // модель печи под помостом
    refs.model = scene.add.container(1160, 800).setDepth(790);
    stoveTexture(scene);
    const modelG = scene.add.graphics();
    modelG.fillStyle(0x5a4a40, 1);
    modelG.fillRoundedRect(-58, 26, 116, 12, 4);
    modelG.fillStyle(0x3a2f28, 0.5);
    modelG.fillEllipse(0, 44, 130, 16);
    refs.model.add(modelG);
    refs.model.add(scene.add.image(0, -14, 'pvd-stove').setDisplaySize(128, 128));
    label(scene, 1160, 852, 'модель печи', { color: '#f0e2cc', alpha: 0.45, depth: 791 });

    // Пеструшка у заслонки
    refs.pestrushka = drawPestrushka(scene, 1090, 700);

    // старуха на краю помоста
    refs.oldwoman = drawOldWoman(scene, 1380, 800);

    // Гордей у денежной лавки
    refs.gordey = drawGordey(scene, 1600, 680);
    const stallG = scene.add.graphics().setDepth(660);
    stallG.fillStyle(0x5a4034, 1);
    stallG.fillRect(1510, 540, 190, 26);
    stallG.fillRect(1518, 566, 12, 86);
    stallG.fillRect(1680, 566, 12, 86);
    stallG.fillStyle(0x8a4a3a, 1);
    stallG.fillTriangle(1498, 540, 1712, 540, 1605, 470);
    label(scene, 1605, 636, 'денежная лавка', { color: '#f0e2cc', alpha: 0.4, depth: 661 });

    // дымок и пар
    glow(scene, 760, 690, 90, 0xffd79a, 0.08).setDepth(692);
    glow(scene, 1160, 780, 100, 0xff8a4a, 0.12).setDepth(792);
    dust(scene, { x: 100, y: 520, width: 1600, height: 380 }, 16, 0xffe3a8);
    paintMood(scene, {
      x: 50, y: 130, width: 1710, height: 810,
      roomWidth: W, roomHeight: H,
      warm: 0xffd0a0, warmAlpha: 0.08,
      grain: 0.16, vignette: 0.4, ao: 0.3,
      dustCount: 0,
    });

    // физика: воз, плетень, помост, лавка
    solid(scene, solids, 240, 820, 220, 90);
    solid(scene, solids, 420, 650, 180, 90);
    solid(scene, solids, 1160, 780, 110, 90);
    solid(scene, solids, 1600, 600, 190, 90);

    return { solids, refs };
  },

  points: {
    route_cart: { x: 260, y: 720, radius: 70, label: 'воз с яйцами', hint: 'F — поехать на возу' },
    route_fence: { x: 430, y: 570, radius: 70, label: 'плетень', hint: 'F — пройти по плетню' },
    oil: { x: 760, y: 720, radius: 78, label: 'масло на заслонках', hint: 'F — капнуть масла' },
    damper: { x: 1010, y: 540, radius: 78, label: 'заслонка', hint: 'F — тронуть заслонку' },
    under: { x: 720, y: 860, radius: 78, label: 'под помостом', hint: 'F — пролезть под помост' },
    model: { x: 1160, y: 740, radius: 78, label: 'модель печи', hint: 'F — разглядеть модель' },
    oldwoman: { x: 1380, y: 760, radius: 78, label: 'старуха с замёрзшими руками', hint: 'F — подойти к старухе' },
    gordey: { x: 1600, y: 620, radius: 78, label: 'Гордей', hint: 'F — подойти к Гордею' },
    choice_thief: { x: 1430, y: 920, radius: 62, label: 'украсть кошель', hint: 'F — украсть кошель' },
    choice_rest: { x: 1590, y: 920, radius: 62, label: 'погреться', hint: 'F — погреться у печи' },
    choice_follow: { x: 1700, y: 860, radius: 62, label: 'следить за Гордеем', hint: 'F — следить за Гордеем' },
  },

  cinematics: {
    async cart_ride(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(240, 740);
      await later(scene, 220);
      scene.tweens.add({ targets: ctx.refs.cart, y: '-=6', angle: { from: -1.5, to: 1.5 }, duration: 140, yoyo: true, repeat: 5 });
      await tween(scene, { targets: [ctx.refs.cart, ctx.cat.sprite], x: '+=260', duration: 900, ease: 'Sine.easeInOut' });
      ctx.puff(0xf0e2cc, 6);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async fence_balance(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(430, 600);
      await tween(scene, { targets: ctx.cat.sprite, x: 640, y: 600, duration: 720, ease: 'Sine.easeInOut' });
      scene.tweens.add({ targets: ctx.cat.sprite, angle: { from: -6, to: 6 }, duration: 180, yoyo: true, repeat: 2 });
      ctx.puff(0x9a7a4a, 4);
      await tween(scene, { targets: ctx.cat.sprite, x: 860, y: 720, duration: 420, ease: 'Quad.easeIn' });
      await later(scene, 220);
      ctx.cat.setLocked(false);
    },

    async oil_test(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(820, 740);
      const drop = scene.add.circle(780, 700, 4, 0xf0d88a, 0.95).setDepth(9300);
      scene.tweens.add({ targets: drop, x: 1000, y: 580, duration: 720, ease: 'Sine.easeInOut' });
      await later(scene, 760);
      drop.destroy();
      scene.tweens.add({ targets: ctx.refs.damper, angle: { from: -2, to: 2 }, duration: 140, yoyo: true, repeat: 3 });
      ctx.sparkle(1000, 600);
      await later(scene, 420);
      ctx.cat.setLocked(false);
    },

    async damper_hold(scene, ctx) {
      ctx.hop(1060, 760);
      scene.tweens.add({ targets: ctx.refs.pestrushka, angle: -4, duration: 220, yoyo: true, repeat: 1 });
      scene.tweens.add({ targets: ctx.refs.damper, x: '+=10', duration: 260, yoyo: true, repeat: 1 });
      ctx.puff(0xd8d2c2, 4);
      await later(scene, 620);
    },

    async under_crawl(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(760, 880);
      await tween(scene, { targets: ctx.cat.sprite, y: 920, scaleY: 0.8, duration: 360, ease: 'Sine.easeInOut' });
      scene.tweens.add({ targets: ctx.cat.sprite, x: 1100, duration: 760, ease: 'Sine.easeInOut' });
      ctx.puff(0x8a7a62, 8);
      await later(scene, 780);
      scene.tweens.add({ targets: ctx.cat.sprite, scaleY: 1, duration: 220 });
      await later(scene, 240);
      ctx.cat.setLocked(false);
    },

    async model_light(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1160, 780);
      glow(scene, 1160, 760, 90, 0xff8a4a, 0.2).setDepth(795);
      scene.tweens.add({ targets: ctx.refs.model, scale: 1.06, duration: 260, yoyo: true, repeat: 1 });
      ctx.sparkle(1160, 760);
      await later(scene, 620);
      ctx.cat.setLocked(false);
    },

    async old_hands(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1340, 840);
      scene.tweens.add({ targets: ctx.refs.oldwoman, y: '-=4', duration: 240, yoyo: true, repeat: 2 });
      scene.tweens.add({ targets: ctx.cat.sprite, angle: 78, duration: 360, ease: 'Sine.easeOut' });
      ctx.puff(0xc9a87a, 5);
      await later(scene, 620);
      scene.tweens.add({ targets: ctx.cat.sprite, angle: 0, duration: 260 });
      await later(scene, 220);
      ctx.cat.setLocked(false);
    },

    async gordey_wait(scene, ctx) {
      ctx.hop(1580, 740);
      scene.tweens.add({ targets: ctx.refs.gordey, angle: { from: -3, to: 3 }, duration: 200, yoyo: true, repeat: 2 });
      scene.tweens.add({ targets: ctx.refs.gordey, y: '-=3', duration: 260, yoyo: true, repeat: 1 });
      await later(scene, 620);
    },

    async thief(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1620, 760);
      const purse = scene.add.container(1600, 700).setDepth(9300);
      const p = scene.add.graphics();
      p.fillStyle(0x5a4a40, 1);
      p.fillRoundedRect(-10, -14, 20, 28, 5);
      p.lineStyle(2, 0xb08a4a, 0.8);
      p.lineBetween(-6, -14, 0, -22);
      p.lineBetween(6, -14, 0, -22);
      purse.add(p);
      await tween(scene, { targets: purse, x: 1450, y: 880, duration: 520, ease: 'Quad.easeIn' });
      ctx.sparkle(1460, 860);
      await later(scene, 300);
      purse.destroy();
      scene.tweens.add({ targets: ctx.refs.gordey, angle: -4, duration: 200, yoyo: true, repeat: 2 });
      ctx.cat.setLocked(false);
    },

    async rest(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1180, 840);
      scene.tweens.add({ targets: ctx.cat.sprite, angle: 80, duration: 420, ease: 'Sine.easeOut' });
      glow(scene, 1180, 820, 120, 0xffd79a, 0.16).setDepth(800);
      ctx.puff(0xffd79a, 6);
      await later(scene, 760);
      ctx.cat.setLocked(false);
    },

    async follow(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1600, 760);
      await tween(scene, { targets: ctx.refs.gordey, x: 1750, duration: 720, ease: 'Sine.easeInOut' });
      await tween(scene, { targets: ctx.cat.sprite, x: 1680, duration: 520, ease: 'Sine.easeInOut' });
      ctx.puff(0x8a7a62, 5);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },
  },
};
