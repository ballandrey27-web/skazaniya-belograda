import { aliveBird } from '../alive.js';
import { dust, glow, label, later, solid, tween } from '../decor.js';
import {
  benchTexture,
  chestTexture,
  logWallTexture,
  paintMood,
  plankWallTexture,
  rugTexture,
  stoveTexture,
  tableTexture,
  windowSkyTexture,
  woodFloorTexture,
} from '../paint.js';

const W = 1400;
const H = 960;

const EVE = {
  wall: 0x3f2e20,
  wallDark: 0x2f2116,
  beam: 0x5a3f28,
  cloth: 0xc9b28a,
  pie: 0xc98a4a,
  pieDark: 0x9a5f2f,
  copper: 0xc08048,
  eye: 0xd8c9a8,
};

function drawPie(scene, x, y) {
  const pie = scene.add.container(x, y).setDepth(y);
  const g = scene.add.graphics();
  g.fillStyle(0xd8c9a8, 1);
  g.fillEllipse(0, 10, 74, 20);
  g.fillStyle(EVE.pie, 1);
  g.fillEllipse(0, 0, 66, 30);
  g.fillStyle(EVE.pieDark, 1);
  g.fillEllipse(0, -6, 54, 22);
  g.lineStyle(2, 0xf0e2cc, 0.5);
  for (let i = -2; i <= 2; i += 1) g.lineBetween(i * 10, -14, i * 10 + 6, 6);
  pie.add(g);
  return pie;
}

function drawMagpie(scene, x, y) {
  const bird = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x2a2d30, 1);
  g.fillEllipse(0, 0, 34, 18);
  g.fillCircle(13, -10, 8);
  g.fillStyle(0xf0f0e8, 1);
  g.fillEllipse(-2, 2, 20, 10);
  g.fillStyle(0x2a2d30, 1);
  g.fillTriangle(-14, -2, -30, -12, -14, 6);
  g.fillStyle(0xc08048, 1);
  g.fillTriangle(20, -10, 26, -8, 20, -5);
  g.fillStyle(0xd8c9a8, 1);
  g.fillCircle(15, -11, 1.6);
  body.add(g);
  bird.add(body);
  aliveBird(scene, body, {
    eyes: [{ x: 15, y: -11, w: 6, h: 5 }],
    feather: 0x2a2d30,
    amp: 0.022,
  });
  return bird;
}

function drawValenki(scene, x, y) {
  const boots = scene.add.container(x, y).setDepth(y);
  const g = scene.add.graphics();
  g.fillStyle(0x6d5a4a, 1);
  g.fillRoundedRect(-26, -30, 22, 46, 6);
  g.fillRoundedRect(4, -26, 22, 42, 6);
  g.fillStyle(0x8a7460, 1);
  g.fillEllipse(-15, 16, 26, 12);
  g.fillEllipse(15, 16, 26, 12);
  g.lineStyle(1.5, 0x4a3a2e, 0.6);
  g.lineBetween(-24, -6, -6, -6);
  g.lineBetween(6, -2, 24, -2);
  boots.add(g);
  return boots;
}

/** Вечерняя изба: три засады, сорока, пирожок, пуговица и глаз в полу. */
export const izbaVecher = {
  id: 'izba-vecher',
  title: 'Изба вечером',
  width: W,
  height: H,
  bounds: { x: 70, y: 150, width: 1260, height: 760 },
  spawn: { x: 1180, y: 790 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    scene.add.rectangle(W / 2, H / 2, W, H, EVE.wallDark).setDepth(-700);

    // брёвна у потолка и под полом, как в срубе
    logWallTexture(scene);
    scene.add.tileSprite(700, 66, 1280, 132, 'pvd-logs').setTint(0xc9a17a).setDepth(-610);
    scene.add.tileSprite(700, 925, 1280, 70, 'pvd-logs').setTint(0x8a6850).setDepth(-505);
    plankWallTexture(scene, 'pvd-planks-eve', '#3a2818');
    scene.add
      .tileSprite(700, 390, 1280, 520, 'pvd-planks-eve')
      .setTint(0xbf9878)
      .setDepth(-600);
    const wall = scene.add.graphics().setDepth(-599);
    wall.fillStyle(EVE.beam, 1);
    wall.fillRect(60, 130, 1280, 26);
    wall.fillRect(60, 300, 1280, 16);
    wall.lineStyle(2, 0x241708, 0.5);
    wall.lineBetween(60, 640, 1340, 640);

    woodFloorTexture(scene);
    scene.add
      .tileSprite(700, 780, 1280, 280, 'pvd-floor')
      .setTint(0x9a7250)
      .setDepth(-500);

    // окно с вечерним светом
    windowSkyTexture(scene);
    scene.add
      .tileSprite(1055, 385, 166, 146, 'pvd-window-sky')
      .setTint(0x6f7fa8)
      .setDepth(-401);
    const window = scene.add.graphics().setDepth(-400);
    window.fillStyle(0xf3ecd2, 0.16);
    window.fillCircle(1104, 336, 20);
    window.fillStyle(0xf3ecd2, 0.85);
    window.fillCircle(1104, 336, 11);
    window.fillStyle(0x2b3550, 0.9);
    window.fillCircle(1109, 331, 10);
    window.fillStyle(0x1f2a40, 1);
    window.fillRect(1052, 312, 8, 146);
    window.fillRect(972, 382, 166, 8);
    window.lineStyle(10, 0x5a3f28, 1);
    window.strokeRect(952, 292, 206, 186);
    window.lineStyle(2, 0x2a1a0e, 0.7);
    window.strokeRect(962, 302, 186, 166);
    label(scene, 1055, 492, 'окно', { color: '#c9d8e8', alpha: 0.4, depth: 490 });

    // занавески с узором
    const curtains = scene.add.graphics().setDepth(-398);
    for (const side of [-1, 1]) {
      const cx = side < 0 ? 936 : 1174;
      curtains.fillStyle(0x2a1b10, 0.35);
      curtains.fillRect(cx - 24, 286, 54, 336);
      curtains.fillStyle(0xcbb691, 0.96);
      curtains.fillRect(cx - 22, 292, 44, 324);
      curtains.fillStyle(0xa8916c, 0.5);
      for (let y = 310; y < 616; y += 46) curtains.fillRect(cx - 22, y, 44, 7);
      curtains.fillStyle(0xa8663a, 0.75);
      for (let y = 322; y < 608; y += 46) {
        for (let i = 0; i < 2; i += 1) {
          const dx = cx - 11 + i * 20;
          curtains.fillTriangle(dx - 4, y, dx + 4, y, dx, y + 9);
        }
      }
      // фестоны внизу
      curtains.fillStyle(0xcbb691, 1);
      for (let i = 0; i < 3; i += 1) curtains.fillCircle(cx - 14 + i * 14, 618, 8);
      curtains.fillStyle(0x8a4a2a, 0.45);
      for (let i = 0; i < 3; i += 1) curtains.fillCircle(cx - 14 + i * 14, 622, 4.5);
    }

    // свет из окна: косой луч на пол
    const shaft = scene.add.graphics().setDepth(8350);
    shaft.fillStyle(0xffe3a8, 0.05);
    shaft.fillPoints([
      { x: 962, y: 296 },
      { x: 1148, y: 296 },
      { x: 1206, y: 900 },
      { x: 700, y: 900 },
    ], true);
    shaft.fillStyle(0xffe3a8, 0.05);
    shaft.fillPoints([
      { x: 992, y: 300 },
      { x: 1092, y: 300 },
      { x: 1090, y: 900 },
      { x: 812, y: 900 },
    ], true);
    label(scene, 1040, 600, 'свет', { color: '#ffe3a8', alpha: 0.25, depth: 8351 });

    // половик
    rugTexture(scene);
    scene.add.image(800, 806, 'pvd-rug').setDisplaySize(320, 168).setDepth(700);

    // печь
    stoveTexture(scene);
    scene.add.image(232, 578, 'pvd-stove').setDisplaySize(310, 310).setTint(0xcbbba4).setDepth(520);
    label(scene, 225, 754, 'печь', { color: '#e0d0a0', alpha: 0.4, depth: 521 });

    // стол
    refs.table = scene.add.container(560, 712).setDepth(710);
    tableTexture(scene);
    refs.table.add(scene.add.image(0, 0, 'pvd-table').setDisplaySize(290, 145));
    label(scene, 560, 792, 'стол', { color: '#e0d0a0', alpha: 0.38, depth: 711 });

    // пирожок
    refs.pie = drawPie(scene, 520, 700);
    refs.pieLabel = label(scene, 520, 664, 'пирожок', { color: '#f0e2cc', alpha: 0.55, depth: 701 });

    // лавка
    benchTexture(scene);
    scene.add.image(430, 792, 'pvd-bench').setDisplaySize(210, 105).setDepth(730);
    label(scene, 430, 846, 'лавка', { color: '#e0d0a0', alpha: 0.38, depth: 731 });

    // сундук
    refs.chest = scene.add.container(160, 776).setDepth(750);
    chestTexture(scene);
    refs.chest.add(scene.add.image(0, 0, 'pvd-chest').setDisplaySize(220, 137));
    label(scene, 160, 838, 'сундук', { color: '#e0d0a0', alpha: 0.38, depth: 751 });

    // полка: крынки и плошки, сорока
    const shelf = scene.add.graphics().setDepth(540);
    shelf.fillStyle(0x6d4c2f, 1);
    shelf.fillRect(900, 520, 180, 10);
    shelf.fillStyle(0x4a3018, 0.6);
    shelf.fillRect(900, 530, 180, 4);
    shelf.fillStyle(0x8a6537, 0.8);
    shelf.fillRect(912, 510, 44, 16);
    shelf.fillStyle(0xc9b28a, 1);
    shelf.fillEllipse(934, 508, 26, 12);
    shelf.fillStyle(0x9aaeb8, 1);
    shelf.fillEllipse(1032, 506, 20, 10);
    shelf.fillStyle(0xd8c9a8, 1);
    shelf.fillEllipse(1056, 510, 18, 9);
    refs.magpie = drawMagpie(scene, 980, 492);
    refs.magpieLabel = label(scene, 990, 540, 'сорока', { color: '#e0d0a0', alpha: 0.42, depth: 541 });

    // валенки и нитка
    refs.valenki = drawValenki(scene, 330, 820);
    refs.thread = scene.add.graphics().setDepth(800);
    refs.thread.lineStyle(1.5, 0xc9b28a, 0.7);
    refs.thread.lineBetween(330, 824, 420, 852);
    refs.thread.lineBetween(420, 852, 520, 838);
    label(scene, 340, 876, 'валенки', { color: '#e0d0a0', alpha: 0.35, depth: 821 });

    // мешок муки в углу
    const sack = scene.add.graphics().setDepth(770);
    sack.fillStyle(0x2a1b10, 0.3);
    sack.fillEllipse(1258, 872, 92, 20);
    sack.fillStyle(0xd8c9a8, 1);
    sack.fillEllipse(1258, 832, 84, 96);
    sack.fillStyle(0xc2b394, 1);
    sack.fillEllipse(1258, 786, 52, 22);
    sack.fillStyle(0xf0e2cc, 0.4);
    sack.fillEllipse(1246, 812, 44, 46);
    sack.lineStyle(2, 0x9a8a6a, 0.6);
    sack.strokeEllipse(1258, 832, 84, 96);
    label(scene, 1258, 890, 'мука', { color: '#3a2a1c', alpha: 0.4, depth: 771 });

    // пуговица и глаз — спрятаны до поры
    refs.button = scene.add.container(760, 840).setDepth(830).setVisible(false);
    const button = scene.add.graphics();
    button.fillStyle(EVE.copper, 1);
    button.fillCircle(0, 0, 11);
    button.lineStyle(2, 0x6d4527, 0.8);
    button.strokeCircle(0, 0, 11);
    button.fillStyle(0x3a2718, 1);
    button.fillCircle(-3, 0, 1.6);
    button.fillCircle(3, 0, 1.6);
    refs.button.add(button);

    refs.eye = scene.add.container(1080, 820).setDepth(820).setVisible(false);
    const eye = scene.add.graphics();
    eye.fillStyle(0x2a1d12, 1);
    eye.fillEllipse(0, 0, 54, 26);
    eye.fillStyle(EVE.eye, 1);
    eye.fillEllipse(0, 0, 34, 18);
    eye.fillStyle(0x3a2a1c, 1);
    eye.fillCircle(0, 0, 8);
    eye.fillStyle(0x0f0c08, 1);
    eye.fillCircle(0, 0, 3.4);
    refs.eye.add(eye);

    // лампа
    glow(scene, 820, 430, 210, 0xffd79a, 0.1).setDepth(-390);
    glow(scene, 225, 590, 90, 0xff8a4a, 0.12).setDepth(522);
    dust(scene, { x: 100, y: 380, width: 1200, height: 500 }, 18, 0xffe3a8);
    paintMood(scene, {
      x: 60, y: 130, width: 1280, height: 790,
      roomWidth: W, roomHeight: H,
      warm: 0xffb070, warmAlpha: 0.16,
      grain: 0.17, vignette: 0.5, ao: 0.5,
      dustCount: 0,
    });

    // физика
    solid(scene, solids, 225, 730, 210, 40);
    solid(scene, solids, 560, 736, 260, 20);
    solid(scene, solids, 160, 786, 140, 26);
    solid(scene, solids, 430, 776, 180, 14);

    return { solids, refs };
  },

  points: {
    hide_oven: { x: 360, y: 740, radius: 78, label: 'за печкой', hint: 'F — спрятаться за печкой' },
    hide_bench: { x: 420, y: 820, radius: 72, label: 'под лавкой', hint: 'F — спрятаться под лавкой' },
    hide_chest: { x: 140, y: 840, radius: 72, label: 'за сундуком', hint: 'F — спрятаться за сундуком' },
    pie: { x: 520, y: 820, radius: 76, label: 'пирожок', hint: 'F — понюхать пирожок' },
    magpie: { x: 950, y: 560, radius: 84, label: 'сорока', hint: 'F — проследить за сорокой' },
    button: { x: 760, y: 840, radius: 70, label: 'пуговица', hint: 'F — взять пуговицу' },
    eye: { x: 1080, y: 820, radius: 76, label: 'глаз в полу', hint: 'F — заглянуть в щель' },
    choice_take: { x: 640, y: 890, radius: 62, label: 'унести пуговицу', hint: 'F — унести пуговицу' },
    choice_bury: { x: 880, y: 890, radius: 62, label: 'зарыть в муке', hint: 'F — зарыть пуговицу в муке' },
  },

  cinematics: {
    async ambush_oven(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(370, 800);
      scene.tweens.add({ targets: ctx.cat.sprite, angle: -10, duration: 240, yoyo: true, repeat: 1 });
      scene.tweens.add({ targets: ctx.refs.magpie, x: '+=14', duration: 220, yoyo: true, repeat: 1 });
      ctx.puff(0x8a7460, 4);
      await later(scene, 560);
      ctx.cat.setLocked(false);
    },

    async ambush_bench(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(430, 840);
      scene.tweens.add({ targets: ctx.cat.sprite, scaleX: 0.9, scaleY: 1.1, duration: 220, yoyo: true });
      scene.tweens.add({ targets: ctx.refs.magpie, y: '-=12', duration: 200, yoyo: true, repeat: 2 });
      ctx.puff(0x7a5a34, 3);
      await later(scene, 560);
      ctx.cat.setLocked(false);
    },

    async ambush_chest(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(160, 860);
      await tween(scene, { targets: ctx.refs.magpie, x: 540, y: 660, duration: 480, ease: 'Quad.easeInOut' });
      ctx.hop(300, 840);
      await tween(scene, { targets: ctx.refs.pie, x: 640, y: 560, alpha: 0, duration: 520, ease: 'Quad.easeIn' });
      scene.tweens.add({ targets: ctx.refs.magpie, x: 940, y: 380, duration: 520, ease: 'Quad.easeOut' });
      ctx.refs.pieLabel?.setVisible(false);
      ctx.refs.magpieLabel?.setVisible(false);
      ctx.refs.button.setVisible(true);
      ctx.sparkle(760, 840);
      await tween(scene, { targets: ctx.refs.button, scale: 1.3, duration: 220, yoyo: true });
      await tween(scene, { targets: ctx.refs.valenki, x: 370, duration: 320, ease: 'Sine.easeOut' });
      ctx.puff(0xd8c9a8, 6);
      await later(scene, 200);
      ctx.cat.setLocked(false);
    },

    async thread_tug(scene, ctx) {
      await tween(scene, { targets: ctx.refs.valenki, x: '+=24', angle: 6, duration: 280, ease: 'Sine.easeInOut' });
      await tween(scene, { targets: ctx.refs.valenki, x: '-=24', angle: 0, duration: 280, ease: 'Sine.easeInOut' });
    },

    async button_take(scene, ctx) {
      ctx.cat.setLocked(true);
      await tween(scene, { targets: ctx.refs.button, x: 760, y: 800, scale: 0.8, duration: 320, ease: 'Sine.easeIn' });
      ctx.sparkle(760, 800);
      await tween(scene, { targets: ctx.refs.button, alpha: 0, duration: 260 });
      await later(scene, 200);
      ctx.cat.setLocked(false);
    },

    async button_bury(scene, ctx) {
      ctx.cat.setLocked(true);
      await tween(scene, { targets: ctx.refs.button, x: 1170, y: 790, angle: 180, duration: 520, ease: 'Quad.easeInOut' });
      ctx.puff(0xf0e2cc, 9);
      await tween(scene, { targets: ctx.refs.button, alpha: 0, scale: 0.5, duration: 260 });
      await later(scene, 200);
      ctx.cat.setLocked(false);
    },

    async eye_open(scene, ctx) {
      ctx.refs.eye.setVisible(true).setScale(0.4);
      await tween(scene, { targets: ctx.refs.eye, scale: 1.15, duration: 300, yoyo: true, ease: 'Quad.easeOut' });
      scene.tweens.add({ targets: ctx.refs.eye, x: '+=6', duration: 220, yoyo: true, repeat: 2 });
      scene.cameras.main.shake(140, 0.003);
      ctx.sparkle(1080, 820);
      await later(scene, 260);
    },
  },
};
