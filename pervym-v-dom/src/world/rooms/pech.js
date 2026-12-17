import { dust, glow, label, later, solid, tween } from '../decor.js';
import {
  benchTexture,
  paintMood,
  plankWallTexture,
  windowSkyTexture,
  woodFloorTexture,
} from '../paint.js';

const W = 1600;
const H = 1000;

const PECH = {
  wall: 0x4a3421,
  wallDark: 0x392715,
  floorA: 0x7a5838,
  floorB: 0x715032,
  stove: 0xb3a898,
  stoveLight: 0xcabfb0,
  brick: 0x9a6a5a,
  brickDark: 0x6f4a3e,
  mortar: 0xc9bfae,
  iron: 0x4a4d50,
  cloth: 0xc9b28a,
  thread: 0xe8dcc0,
};

function drawCastIron(scene, x, y) {
  const pot = scene.add.container(x, y).setDepth(y);
  const g = scene.add.graphics();
  g.fillStyle(0x3a3d40, 1);
  g.fillEllipse(0, 0, 96, 58);
  g.fillStyle(0x2a2d30, 1);
  g.fillEllipse(0, -6, 90, 50);
  g.lineStyle(3, 0x5a5d60, 0.9);
  g.strokeEllipse(0, -6, 90, 50);
  g.lineStyle(4, 0x5a5d60, 1);
  g.beginPath();
  g.arc(0, -6, 40, Math.PI * 1.1, Math.PI * 1.9);
  g.strokePath();
  pot.add(g);
  label(scene, x, y + 40, 'чугунок', { color: '#e0d0a0', alpha: 0.5, depth: y + 1 });
  return pot;
}

/** Четвёртая печь: голос из кладки, Суседко в чугунке, три места для нитки. */
export const pech = {
  id: 'pech',
  title: 'Четвёртая печь',
  width: W,
  height: H,
  bounds: { x: 70, y: 150, width: 1460, height: 800 },
  spawn: { x: 1420, y: 860 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    scene.add.rectangle(W / 2, H / 2, W, H, PECH.wallDark).setDepth(-900);

    // стена
    plankWallTexture(scene, 'pvd-planks-pech', '#3a2818');
    scene.add.tileSprite(800, 390, 1480, 500, 'pvd-planks-pech').setTint(0xc09a78).setDepth(-800);
    const wall = scene.add.graphics().setDepth(-799);
    wall.fillStyle(0x5a3f28, 1);
    wall.fillRect(60, 140, 1480, 26);
    wall.fillRect(60, 320, 1480, 16);
    wall.fillStyle(0x2a1d12, 0.35);
    wall.fillRect(60, 336, 1480, 6);

    woodFloorTexture(scene);
    scene.add.tileSprite(800, 795, 1480, 310, 'pvd-floor').setTint(0xc39a72).setDepth(-700);

    // четвёртая печь
    refs.stove = scene.add.container(760, 510).setDepth(510);
    const stove = scene.add.graphics();
    // тень и кирпичный под
    stove.fillStyle(0x140b05, 0.32);
    stove.fillEllipse(8, 202, 540, 52);
    stove.fillStyle(0x6b5d4d, 1);
    stove.fillRoundedRect(-246, 160, 492, 42, 8);
    for (let i = 0; i < 8; i += 1) {
      stove.fillStyle(i % 2 === 0 ? 0x7a6a58 : 0x5f5142, 1);
      stove.fillRoundedRect(-240 + i * 60, 166, 52, 14, 3);
      stove.fillRoundedRect(-212 + i * 60, 184, 52, 12, 3);
    }
    // белёный корпус
    stove.fillStyle(PECH.stove, 1);
    stove.fillRoundedRect(-230, -160, 460, 326, 16);
    stove.fillStyle(0xf0e8d4, 0.3);
    stove.fillRoundedRect(-226, -156, 150, 318, 14);
    stove.fillStyle(0x8a7f70, 0.18);
    stove.fillRoundedRect(100, -156, 126, 318, 14);
    // верхняя плита с чугунными кольцами
    stove.fillStyle(PECH.stoveLight, 1);
    stove.fillRoundedRect(-246, -180, 492, 44, 14);
    stove.fillStyle(0x9a8f80, 1);
    stove.fillRoundedRect(-238, -138, 476, 10, 4);
    for (const [cx, cy, r] of [[-96, -160, 24], [0, -158, 21], [92, -156, 18]]) {
      stove.fillStyle(0x4a4038, 0.9);
      stove.fillEllipse(cx, cy, r * 2, r * 0.9);
      stove.fillStyle(0x2a221b, 1);
      stove.fillEllipse(cx, cy - 1, r * 1.5, r * 0.6);
      stove.lineStyle(2, 0x6f665a, 0.8);
      stove.strokeEllipse(cx, cy, r * 2, r * 0.9);
    }
    // устье-арка
    stove.fillStyle(0x8a7a64, 1);
    stove.fillRoundedRect(-108, -36, 216, 152, { tl: 96, tr: 96, bl: 10, br: 10 });
    stove.fillStyle(0x1c120b, 1);
    stove.fillRoundedRect(-96, -26, 192, 138, { tl: 86, tr: 86, bl: 8, br: 8 });
    stove.fillStyle(0x2e1a10, 1);
    stove.fillEllipse(0, 96, 180, 44);
    // огонь
    stove.fillStyle(0x8a3a1a, 0.9);
    stove.fillEllipse(0, 84, 132, 40);
    stove.fillStyle(0xe0803a, 0.8);
    stove.fillTriangle(-46, 84, -18, 26, 6, 84);
    stove.fillTriangle(-8, 84, 24, 18, 50, 84);
    stove.fillStyle(0xffc078, 0.75);
    stove.fillTriangle(-26, 86, -8, 46, 10, 86);
    stove.fillTriangle(10, 86, 30, 40, 46, 86);
    stove.fillStyle(0xffe3a8, 0.6);
    stove.fillEllipse(2, 88, 44, 14);
    // закопчённая кромка и сажа
    stove.fillStyle(0x3a2a1c, 0.2);
    stove.fillEllipse(0, -30, 230, 26);
    stove.fillStyle(0x3a2a1c, 0.12);
    stove.fillEllipse(-120, -100, 90, 160);
    // трещины
    stove.lineStyle(2, 0x6a5a48, 0.6);
    stove.beginPath();
    stove.moveTo(120, -120);
    stove.lineTo(146, -70);
    stove.lineTo(128, -20);
    stove.lineTo(150, 30);
    stove.strokePath();
    stove.lineStyle(1.5, 0x6a5a48, 0.45);
    stove.beginPath();
    stove.moveTo(146, -70);
    stove.lineTo(180, -84);
    stove.strokePath();
    // белёные разводы
    stove.fillStyle(0xfff6e0, 0.08);
    for (let i = 0; i < 7; i += 1) {
      stove.fillEllipse(-190 + i * 58, -120 + (i % 3) * 68, 26 + i * 6, 60 + (i % 2) * 30);
    }
    // приступок
    stove.fillStyle(0xa8947a, 1);
    stove.fillRoundedRect(-120, 150, 240, 32, 6);
    stove.fillStyle(0x3a2a1c, 0.3);
    stove.fillRoundedRect(-120, 178, 240, 6, 3);
    refs.stove.add(stove);
    label(scene, 760, 730, 'четвёртая печь', { color: '#e0d0a0', alpha: 0.45, depth: 511 });

    // кладка сбоку: открытые кирпичи
    refs.masonry = scene.add.container(985, 630).setDepth(640);
    const bricks = scene.add.graphics();
    bricks.fillStyle(0x9a8b74, 1);
    bricks.fillRoundedRect(-106, -92, 212, 186, 6);
    bricks.fillStyle(0x3a2a1c, 0.3);
    bricks.fillRoundedRect(-106, -92, 212, 10, 4);
    for (let row = 0; row < 6; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        const bx = (col - 1.5) * 48 + (row % 2) * 24;
        const by = -72 + row * 28;
        bricks.fillStyle(row % 2 === 0 ? PECH.brick : PECH.brickDark, 0.95);
        bricks.fillRoundedRect(bx - 22, by - 11, 44, 22, 3);
        bricks.fillStyle(0xe8d0b8, 0.18);
        bricks.fillRect(bx - 18, by - 8, 36, 3);
        bricks.lineStyle(1.4, 0x4a2a1c, 0.4);
        bricks.strokeRoundedRect(bx - 22, by - 11, 44, 22, 3);
      }
    }
    refs.masonry.add(bricks);
    label(scene, 985, 716, 'кладка', { color: '#f0e2cc', alpha: 0.45, depth: 641 });

    // отпечаток лапы в кладке
    refs.paw = scene.add.container(1000, 600).setDepth(645).setVisible(false);
    const paw = scene.add.graphics();
    paw.fillStyle(0x3a2a1c, 0.55);
    paw.fillEllipse(0, 0, 26, 20);
    for (let i = 0; i < 4; i += 1) paw.fillCircle(-12 + i * 8, -14, 3.4);
    refs.paw.add(paw);

    // нитка с узлом
    refs.yarn = scene.add.container(400, 840).setDepth(830);
    const yarn = scene.add.graphics();
    yarn.lineStyle(2, PECH.thread, 0.9);
    yarn.beginPath();
    yarn.moveTo(-70, -20);
    yarn.lineTo(-30, 6);
    yarn.lineTo(20, -10);
    yarn.lineTo(80, 14);
    yarn.strokePath();
    yarn.fillStyle(0xd8c9a8, 1);
    yarn.fillCircle(80, 14, 6);
    yarn.lineStyle(2, 0x8a7a62, 0.8);
    yarn.strokeCircle(80, 14, 6);
    refs.yarn.add(yarn);
    label(scene, 400, 880, 'нитка', { color: '#f0e2cc', alpha: 0.45, depth: 831 });

    // три места для нитки
    benchTexture(scene);
    scene.add.image(420, 802, 'pvd-bench').setDisplaySize(180, 90).setDepth(700);
    label(scene, 420, 852, 'лавка', { color: '#e0d0a0', alpha: 0.4, depth: 701 });

    const stool = scene.add.graphics().setDepth(720);
    stool.fillStyle(0x6d4c2f, 1);
    stool.fillRoundedRect(640, 770, 120, 18, 5);
    stool.fillRect(656, 788, 12, 48);
    stool.fillRect(732, 788, 12, 48);
    label(scene, 700, 848, 'табурет', { color: '#e0d0a0', alpha: 0.38, depth: 721 });

    windowSkyTexture(scene);
    scene.add.tileSprite(1105, 360, 166, 136, 'pvd-window-sky').setTint(0xd8e4e8).setDepth(399);
    const window = scene.add.graphics().setDepth(400);
    window.fillStyle(0x5a3d24, 1);
    window.fillRect(1100, 292, 8, 136);
    window.fillRect(1022, 356, 166, 8);
    window.lineStyle(6, 0x5a3d24, 1);
    window.strokeRect(1010, 280, 190, 160);
    window.fillStyle(0xffe3a8, 0.12);
    window.fillTriangle(1022, 428, 1188, 428, 1050, 620);
    label(scene, 1105, 452, 'окно', { color: '#c9d8e8', alpha: 0.4, depth: 401 });

    // инструменты на табурете
    refs.tools = scene.add.container(1220, 600).setDepth(590);
    const tools = scene.add.graphics();
    tools.fillStyle(0x6d4527, 1);
    tools.fillRect(-46, 10, 92, 8);
    tools.fillStyle(0x8c8f92, 1);
    tools.fillRect(-30, -30, 8, 40);
    tools.fillRect(-34, -36, 16, 10);
    tools.fillStyle(0x9a6b43, 1);
    tools.fillRect(10, -24, 34, 8);
    tools.fillRect(18, -18, 8, 28);
    refs.tools.add(tools);
    label(scene, 1220, 650, 'инструменты', { color: '#e0d0a0', alpha: 0.45, depth: 591 });

    // щель в полу
    const gap = scene.add.graphics().setDepth(780);
    gap.fillStyle(0x140d08, 1);
    gap.fillEllipse(1000, 820, 96, 30);
    gap.lineStyle(2, 0x3a2a18, 0.8);
    gap.strokeEllipse(1000, 820, 96, 30);
    label(scene, 1000, 848, 'щель', { color: '#e0d0a0', alpha: 0.4, depth: 781 });

    // летняя кухня справа
    const kitchen = scene.add.graphics().setDepth(500);
    kitchen.fillStyle(0x3a2718, 1);
    kitchen.fillRect(1330, 380, 190, 320);
    plankWallTexture(scene, 'pvd-planks-kitchen', '#4a3320');
    scene.add.tileSprite(1425, 540, 166, 296, 'pvd-planks-kitchen').setTint(0xa87f60).setDepth(500.5);
    const kitchenProps = scene.add.graphics().setDepth(501);
    // полки с утварью
    for (const sy of [446, 508]) {
      kitchenProps.fillStyle(0x7a5a34, 1);
      kitchenProps.fillRect(1348, sy, 150, 9);
      kitchenProps.fillStyle(0x3a2718, 0.6);
      kitchenProps.fillRect(1348, sy + 9, 150, 4);
    }
    for (const [kx, ky, kw, kh, color] of [
      [1366, 446, 20, 26, 0xc9b28a],
      [1394, 446, 16, 22, 0x9aaeb8],
      [1418, 446, 22, 30, 0xb28a6a],
      [1446, 446, 18, 24, 0xcbb98f],
      [1378, 508, 24, 30, 0x8fa6a6],
      [1412, 508, 18, 26, 0xc9b28a],
      [1440, 508, 26, 34, 0xa87a5a],
    ]) {
      kitchenProps.fillStyle(color, 1);
      kitchenProps.fillRoundedRect(kx, ky - kh, kw, kh, 4);
      kitchenProps.fillStyle(0xffffff, 0.16);
      kitchenProps.fillRect(kx + 3, ky - kh + 3, 4, kh - 6);
      kitchenProps.fillStyle(0x4a3018, 0.8);
      kitchenProps.fillRect(kx + kw / 4, ky - kh - 3, kw / 2, 4);
    }
    // связка трав
    kitchenProps.lineStyle(2, 0x7a5a34, 0.9);
    kitchenProps.lineBetween(1476, 392, 1476, 424);
    kitchenProps.fillStyle(0x6f8a4a, 0.9);
    for (let i = 0; i < 5; i += 1) {
      kitchenProps.fillEllipse(1462 + i * 7, 434 + (i % 2) * 8, 10, 30);
    }
    kitchenProps.fillStyle(0xc9a35f, 0.8);
    kitchenProps.fillRect(1468, 412, 16, 5);
    // низкий столик с самоваром
    kitchenProps.fillStyle(0x6d4c2f, 1);
    kitchenProps.fillRoundedRect(1356, 624, 128, 14, 4);
    kitchenProps.fillRect(1366, 638, 10, 44);
    kitchenProps.fillRect(1464, 638, 10, 44);
    kitchenProps.fillStyle(0xb87a42, 1);
    kitchenProps.fillEllipse(1420, 600, 44, 52);
    kitchenProps.fillStyle(0xd8a05a, 1);
    kitchenProps.fillEllipse(1414, 590, 24, 34);
    kitchenProps.fillStyle(0x6d4527, 1);
    kitchenProps.fillRect(1416, 566, 8, 14);
    kitchenProps.fillStyle(0x3a2718, 0.5);
    kitchenProps.fillEllipse(1420, 632, 50, 12);
    label(scene, 1425, 716, 'летняя кухня', { color: '#e0d0a0', alpha: 0.45, depth: 502 });

    // чугунок с Суседко
    refs.sedko = drawCastIron(scene, 1180, 800);
    refs.sedko.setVisible(false);

    // пар и тепло
    glow(scene, 760, 500, 200, 0xffd79a, 0.06).setDepth(512);
    glow(scene, 1425, 540, 110, 0xff8a4a, 0.1).setDepth(502);
    glow(scene, 1000, 810, 70, 0x8fa6a6, 0.07).setDepth(782);
    dust(scene, { x: 100, y: 160, width: 1400, height: 760 }, 18, 0xffe3a8);
    paintMood(scene, {
      x: 60, y: 140, width: 1480, height: 810,
      roomWidth: W, roomHeight: H,
      warm: 0xffc078, warmAlpha: 0.13,
      grain: 0.18, vignette: 0.5, ao: 0.6,
      dustCount: 0,
    });

    // физика: печь, лавка, табурет, стена кухни
    solid(scene, solids, 760, 540, 460, 340);
    solid(scene, solids, 420, 790, 160, 26);
    solid(scene, solids, 700, 780, 120, 20);
    solid(scene, solids, 1425, 540, 190, 320);

    return { solids, refs };
  },

  points: {
    voice: { x: 600, y: 560, radius: 78, label: 'голос из печи', hint: 'F — прислушаться к печи' },
    masonry: { x: 900, y: 620, radius: 76, label: 'кладка', hint: 'F — осмотреть кладку' },
    yarn: { x: 400, y: 840, radius: 76, label: 'нитка с узлом', hint: 'F — взять нитку' },
    sedko: { x: 1180, y: 800, radius: 78, label: 'Суседко в чугунке', hint: 'F — заглянуть в чугунок' },
    repair: { x: 820, y: 700, radius: 76, label: 'четвёртая печь', hint: 'F — решить, как чинить печь' },
    place_bench: { x: 420, y: 880, radius: 62, label: 'на лавку', hint: 'F — положить нитку на лавку' },
    place_stove: { x: 700, y: 800, radius: 62, label: 'на табурет', hint: 'F — положить нитку на табурет' },
    place_window: { x: 1080, y: 880, radius: 62, label: 'на окно', hint: 'F — положить нитку на окно' },
    choice_tools: { x: 1220, y: 920, radius: 62, label: 'инструменты', hint: 'F — взяться за инструменты' },
    choice_gap: { x: 1000, y: 920, radius: 62, label: 'щель', hint: 'F — заглянуть в щель' },
    choice_kitchen: { x: 1400, y: 920, radius: 62, label: 'летняя кухня', hint: 'F — уйти на летнюю кухню' },
    choice_wait: { x: 760, y: 930, radius: 62, label: 'ждать', hint: 'F — лечь и ждать' },
    choice_open: { x: 900, y: 900, radius: 62, label: 'раскрыть щель', hint: 'F — раскрыть щель' },
    choice_closed: { x: 1080, y: 940, radius: 62, label: 'закрыть щель', hint: 'F — закрыть щель' },
  },

  cinematics: {
    async voice_call(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(640, 660);
      scene.tweens.add({ targets: ctx.refs.stove, x: '+=4', duration: 120, yoyo: true, repeat: 4 });
      scene.cameras.main.shake(220, 0.003);
      ctx.puff(0x8a7a62, 7);
      await later(scene, 820);
      ctx.cat.setLocked(false);
    },

    async masonry_trace(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(940, 700);
      ctx.refs.paw.setVisible(true).setAlpha(0).setScale(0.6);
      await tween(scene, { targets: ctx.refs.paw, alpha: 1, scale: 1, duration: 420, ease: 'Back.easeOut' });
      ctx.sparkle(1000, 600);
      await later(scene, 320);
      ctx.cat.setLocked(false);
    },

    async yarn_pull(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(440, 860);
      await tween(scene, { targets: ctx.refs.yarn, x: 500, angle: 8, duration: 320, ease: 'Sine.easeInOut' });
      await tween(scene, { targets: ctx.refs.yarn, x: 400, angle: 0, duration: 320, ease: 'Sine.easeInOut' });
      ctx.puff(0xe8dcc0, 5);
      await later(scene, 220);
      ctx.cat.setLocked(false);
    },

    async place_bench(scene, ctx) {
      ctx.hop(420, 840);
      await tween(scene, { targets: ctx.refs.yarn, x: 420, y: 780, duration: 420, ease: 'Sine.easeInOut' });
      ctx.sparkle(420, 780);
      await later(scene, 320);
    },

    async place_stove(scene, ctx) {
      ctx.hop(700, 820);
      await tween(scene, { targets: ctx.refs.yarn, x: 700, y: 760, duration: 420, ease: 'Sine.easeInOut' });
      ctx.sparkle(700, 760);
      await later(scene, 320);
    },

    async place_window(scene, ctx) {
      ctx.hop(1080, 840);
      await tween(scene, { targets: ctx.refs.yarn, x: 1080, y: 780, duration: 520, ease: 'Sine.easeInOut' });
      ctx.sparkle(1080, 780);
      await later(scene, 320);
    },

    async sedko_iron(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1140, 840);
      ctx.refs.sedko.setVisible(true).setAlpha(0).setScale(0.8);
      await tween(scene, { targets: ctx.refs.sedko, alpha: 1, scale: 1, duration: 420, ease: 'Back.easeOut' });
      scene.tweens.add({ targets: ctx.refs.sedko, y: '-=4', duration: 240, yoyo: true, repeat: 1 });
      ctx.sparkle(1180, 800);
      await later(scene, 320);
      ctx.cat.setLocked(false);
    },

    async tools_fix(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1180, 860);
      scene.tweens.add({ targets: ctx.refs.tools, angle: { from: -4, to: 4 }, duration: 180, yoyo: true, repeat: 2 });
      await tween(scene, { targets: ctx.refs.stove, scaleX: 1.01, duration: 260, yoyo: true });
      ctx.puff(0xb3a898, 6);
      ctx.sparkle(1000, 600);
      await later(scene, 620);
      ctx.cat.setLocked(false);
    },

    async gap_peek(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1000, 860);
      scene.tweens.add({ targets: ctx.refs.paw, scale: 1.2, duration: 220, yoyo: true, repeat: 1 });
      const cold = scene.add.ellipse(1000, 820, 120, 40, 0x8fa6a6, 0.18).setDepth(9300);
      scene.tweens.add({ targets: cold, alpha: 0, scaleX: 1.3, duration: 720, onComplete: () => cold.destroy() });
      ctx.puff(0x8fa6a6, 6);
      await later(scene, 620);
      ctx.cat.setLocked(false);
    },

    async gap_widen(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(960, 860);
      scene.cameras.main.flash(180, 200, 220, 236, false);
      scene.tweens.add({ targets: ctx.refs.paw, y: '-=10', scale: 1.3, duration: 520, ease: 'Quad.easeOut' });
      ctx.puff(0x8fa6a6, 8);
      await later(scene, 620);
      ctx.cat.setLocked(false);
    },

    async gap_seal(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1040, 860);
      const plug = scene.add.ellipse(1000, 820, 96, 30, 0x6d5638, 0.9).setDepth(9300);
      await tween(scene, { targets: plug, scaleX: 0.7, scaleY: 0.5, alpha: 0.4, duration: 520, ease: 'Quad.easeIn' });
      ctx.puff(0x8a7a62, 6);
      await later(scene, 260);
      plug.destroy();
      ctx.cat.setLocked(false);
    },

    async kitchen_warm(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1360, 860);
      glow(scene, 1425, 540, 140, 0xffd79a, 0.16).setDepth(505);
      scene.tweens.add({ targets: ctx.cat.sprite, angle: 80, duration: 420, ease: 'Sine.easeOut' });
      ctx.puff(0xffd79a, 6);
      await later(scene, 760);
      ctx.cat.setLocked(false);
    },

    async wait_quiet(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(780, 860);
      scene.tweens.add({ targets: ctx.cat.sprite, angle: 82, duration: 520, ease: 'Sine.easeOut' });
      scene.cameras.main.zoomTo(1.4, 900, 'Sine.easeInOut');
      ctx.puff(0x8a7a62, 5);
      await later(scene, 1000);
      ctx.cat.setLocked(false);
    },
  },
};
