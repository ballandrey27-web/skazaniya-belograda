import { aliveBeast, aliveBird } from '../alive.js';
import { dust, glow, label, later, solid, tween } from '../decor.js';
import { paintMood, plasterTexture, planksHorizontalTexture } from '../paint.js';

const W = 2000;
const H = 1000;

const WALL = {
  plaster: 0x7a6a55,
  plasterDark: 0x5f5242,
  plasterLight: 0x8f7d63,
  beam: 0x5a3f28,
  beamDark: 0x3a2718,
  tunnel: 0x241a12,
  tunnelLight: 0x3a2c1e,
  paper: 0xf0e2cc,
  ink: 0x3a2a1c,
  brass: 0xb08a4a,
  raven: 0x1f2126,
  mouse: 0x8a8078,
};

function drawMakar(scene, x, y) {
  const raven = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(WALL.raven, 1);
  g.fillEllipse(0, 0, 46, 26);
  g.fillCircle(16, -14, 12);
  g.fillStyle(0x2f3338, 1);
  g.fillTriangle(-18, -4, -38, -16, -18, 8);
  g.fillStyle(0x4a4d50, 1);
  g.fillTriangle(-10, -2, -24, 10, -8, 10);
  g.fillStyle(0x9aa4aa, 1);
  g.fillCircle(20, -16, 2.2);
  g.fillStyle(0x2a2d30, 1);
  g.fillCircle(20, -16, 1.2);
  g.fillStyle(0x1a1c1f, 1);
  g.fillTriangle(27, -14, 40, -11, 27, -8);
  g.lineStyle(3, 0x2a2d30, 1);
  g.lineBetween(-4, 12, -4, 24);
  g.lineBetween(4, 12, 4, 24);
  body.add(g);
  raven.add(body);
  aliveBird(scene, body, {
    eyes: [{ x: 20, y: -16, w: 6, h: 5 }],
    feather: WALL.raven,
    amp: 0.016,
  });
  label(scene, x, y + 40, 'Макар', { color: '#f0e2cc', alpha: 0.5, depth: y + 1 });
  return raven;
}

function drawKrupinka(scene, x, y) {
  const cat = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x8a8f92, 1);
  g.fillEllipse(0, 0, 34, 20);
  g.fillCircle(12, -14, 10);
  g.fillTriangle(5, -21, 7, -30, 13, -21);
  g.fillTriangle(14, -21, 19, -30, 22, -21);
  g.fillStyle(0xf0e2cc, 0.9);
  g.fillCircle(9, -15, 1.8);
  g.fillCircle(16, -15, 1.8);
  g.lineStyle(2, 0x8a8f92, 1);
  g.lineBetween(-16, 2, -28, -4);
  body.add(g);
  cat.add(body);
  const thread = scene.add.container(0, 0);
  const t = scene.add.graphics();
  t.lineStyle(1.5, 0xf0e2cc, 0.8);
  t.beginPath();
  t.moveTo(-20, 0);
  t.lineTo(-38, -8);
  t.lineTo(-54, 2);
  t.lineTo(-70, -4);
  t.strokePath();
  t.fillStyle(0xf0e2cc, 1);
  t.fillCircle(-70, -4, 3);
  thread.add(t);
  body.add(thread);
  aliveBeast(scene, body, {
    eyes: [{ x: 9, y: -15, w: 6, h: 5 }, { x: 16, y: -15, w: 6, h: 5 }],
    fur: 0x8a8f92,
    amp: 0.022,
    swayAmount: 1.2,
  });
  label(scene, x, y + 36, 'Крупинка', { color: '#f0e2cc', alpha: 0.5, depth: y + 1 });
  return cat;
}

/** Стена меняльной лавки: ходы в стене, косточки, весы, береста и ворон Макар. */
export const stena = {
  id: 'stena',
  title: 'Стена меняльной лавки',
  width: W,
  height: H,
  bounds: { x: 70, y: 150, width: 1860, height: 800 },
  spawn: { x: 260, y: 860 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    scene.add.rectangle(W / 2, H / 2, W, H, WALL.beamDark).setDepth(-900);

    // штукатурка между балками
    plasterTexture(scene);
    scene.add.tileSprite(1000, 490, 1900, 700, 'pvd-plaster').setTint(0xd8c8ac).setDepth(-800);
    // подтёки и выцветшие пятна на штукатурке
    const stains = scene.add.graphics().setDepth(-795);
    for (let i = 0; i < 18; i += 1) {
      const x = 120 + Math.random() * 1760;
      const y = 190 + Math.random() * 560;
      stains.fillStyle(Math.random() > 0.5 ? 0xb8a888 : 0x8a7a62, 0.06 + Math.random() * 0.05);
      stains.fillEllipse(x, y, 90 + Math.random() * 180, 50 + Math.random() * 110);
    }
    const wall = scene.add.graphics().setDepth(-799);
    for (let x = 100; x < 1950; x += 240) {
      wall.fillStyle(WALL.beam, 1);
      wall.fillRect(x, 140, 26, 700);
      wall.fillStyle(WALL.beamDark, 0.6);
      wall.fillRect(x + 26, 160, 208, 14);
      wall.fillStyle(0x241708, 0.22);
      wall.fillRect(x + 26, 174, 8, 666);
      // светлая грань бруса
      wall.fillStyle(0xa87c52, 0.3);
      wall.fillRect(x, 140, 4, 700);
    }
    const cracks = scene.add.graphics().setDepth(-700);
    for (let i = 0; i < 18; i += 1) {
      let x = 100 + Math.random() * 1800;
      let y = 180 + Math.random() * 600;
      cracks.lineStyle(1.5, WALL.beamDark, 0.4);
      for (let s = 0; s < 4; s += 1) {
        const nx = x + (Math.random() * 40 - 20);
        const ny = y + Math.random() * 40;
        cracks.lineBetween(x, y, nx, ny);
        x = nx;
        y = ny;
      }
    }

    // пол — доска у стены
    planksHorizontalTexture(scene);
    scene.add.tileSprite(1000, 895, 1900, 110, 'pvd-planks-h').setTint(0xb08a68).setDepth(-680);
    const floorG = scene.add.graphics().setDepth(-679);
    floorG.fillStyle(0x1c1008, 0.4);
    floorG.fillRect(50, 840, 1900, 8);
    floorG.lineStyle(3, 0x2c1d12, 0.4);
    for (let x = 70; x < 1950; x += 180) floorG.lineBetween(x, 840, x, 950);

    // ходы в стене: тёмные коридоры с глубиной
    const maze = scene.add.graphics().setDepth(-400);
    const tunnels = [
      [140, 760, 740, 760],
      [520, 760, 520, 560],
      [520, 560, 860, 560],
      [860, 560, 860, 700],
      [860, 700, 1160, 700],
      [1160, 700, 1160, 480],
      [1160, 480, 1420, 480],
      [740, 760, 740, 860],
    ];
    for (const [x1, y1, x2, y2] of tunnels) {
      // размягчённая кромка штукатурки вокруг хода
      maze.lineStyle(64, 0x4a3a2a, 0.5);
      maze.lineBetween(x1, y1, x2, y2);
      // сам коридор
      maze.lineStyle(50, WALL.tunnel, 1);
      maze.lineBetween(x1, y1, x2, y2);
      // тёмная сердцевина
      maze.lineStyle(30, 0x150e08, 1);
      maze.lineBetween(x1, y1, x2, y2);
      // верхняя кромка ловит свет
      maze.lineStyle(2.5, WALL.tunnelLight, 0.55);
      maze.lineBetween(x1, y1 - 23, x2, y2 - (y1 === y2 ? 23 : 0));
      // нижняя кромка в тени
      maze.lineStyle(2.5, 0x0c0704, 0.6);
      maze.lineBetween(x1, y1 + 23, x2, y2 + (y1 === y2 ? 23 : 0));
    }
    // норы с ободком
    for (const [x, y] of [[160, 760], [740, 860], [1400, 480], [1170, 470]]) {
      maze.fillStyle(0x4a3a2a, 0.6);
      maze.fillEllipse(x, y + 2, 52, 38);
      maze.fillStyle(0x120c07, 1);
      maze.fillEllipse(x, y, 40, 30);
      maze.fillStyle(0x1f160e, 1);
      maze.fillEllipse(x, y + 4, 30, 20);
      maze.fillStyle(0x0b0705, 1);
      maze.fillEllipse(x, y + 6, 18, 12);
      maze.lineStyle(1.6, 0x5f4c38, 0.5);
      maze.strokeEllipse(x, y, 40, 30);
    }
    // мыши в ходах
    const mice = scene.add.graphics().setDepth(-398);
    for (const [mx, my, flip] of [[600, 738, 1], [980, 682, -1], [1240, 458, 1]]) {
      mice.fillStyle(0x8a8078, 0.95);
      mice.fillEllipse(mx, my, 20, 11);
      mice.fillCircle(mx + flip * 9, my - 4, 5.5);
      mice.fillTriangle(mx + flip * 5, my - 8, mx + flip * 7, my - 13, mx + flip * 10, my - 8);
      mice.fillStyle(0xc9a8a0, 0.8);
      mice.fillTriangle(mx + flip * 12, my - 4, mx + flip * 17, my - 6, mx + flip * 12, my - 1);
      mice.fillStyle(0x1a120c, 0.9);
      mice.fillCircle(mx + flip * 11, my - 5, 1.1);
      mice.lineStyle(1.3, 0x8a8078, 0.8);
      mice.beginPath();
      mice.moveTo(mx - flip * 10, my + 2);
      mice.lineTo(mx - flip * 20, my + 6);
      mice.lineTo(mx - flip * 26, my + 1);
      mice.strokePath();
    }
    label(scene, 300, 800, 'ходы', { color: '#f0e2cc', alpha: 0.4, depth: -396 });

    // косточки вишен
    refs.pits = scene.add.container(480, 800).setDepth(780);
    const pits = scene.add.graphics();
    for (let i = 0; i < 40; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 44;
      pits.fillStyle(i % 3 === 0 ? 0x6d4a34 : 0x8a5a3a, 0.95);
      pits.fillEllipse(Math.cos(a) * r, Math.sin(a) * r * 0.5, 7, 5);
    }
    refs.pits.add(pits);
    label(scene, 480, 840, 'косточки', { color: '#f0e2cc', alpha: 0.45, depth: 781 });

    // три пропавшие поставки: мешочки
    refs.delivery = scene.add.container(720, 760).setDepth(750);
    const bags = scene.add.graphics();
    for (const [dx, dy, s] of [[-46, 10, 0.9], [0, -6, 1], [48, 12, 0.85]]) {
      bags.fillStyle(0xa8956f, 1);
      bags.fillEllipse(dx, dy, 44 * s, 54 * s);
      bags.fillStyle(0xc9b28a, 1);
      bags.fillEllipse(dx, dy - 20 * s, 26 * s, 10 * s);
      bags.lineStyle(2, 0x8a7448, 0.7);
      bags.lineBetween(dx - 12, dy, dx + 12, dy);
    }
    refs.delivery.add(bags);
    label(scene, 720, 820, 'поставки', { color: '#f0e2cc', alpha: 0.45, depth: 751 });

    // весы
    refs.scales = scene.add.container(980, 560).setDepth(550);
    const scales = scene.add.graphics();
    scales.fillStyle(WALL.brass, 1);
    scales.fillRect(-4, -90, 8, 150);
    scales.fillStyle(0x8a6a34, 1);
    scales.fillEllipse(0, 62, 62, 18);
    scales.lineStyle(4, WALL.brass, 1);
    scales.lineBetween(-72, -70, 72, -70);
    scales.lineStyle(2, 0x8a6a34, 0.9);
    scales.lineBetween(-72, -70, -72, -40);
    scales.lineBetween(72, -70, 72, -40);
    scales.fillStyle(0x8a6a34, 1);
    scales.fillEllipse(-72, -34, 56, 16);
    scales.fillEllipse(72, -34, 56, 16);
    scales.fillStyle(0xd8c9a8, 0.9);
    scales.fillEllipse(-72, -38, 42, 10);
    refs.scales.add(scales);
    label(scene, 980, 640, 'весы', { color: '#3a2a1c', alpha: 0.5, depth: 551 });

    // береста в нише
    refs.letter = scene.add.container(1240, 840).setDepth(830);
    const letter = scene.add.graphics();
    letter.fillStyle(0x6d4c2f, 1);
    letter.fillRoundedRect(-64, -34, 128, 68, 6);
    letter.fillStyle(WALL.paper, 1);
    letter.fillRoundedRect(-56, -26, 112, 52, 4);
    letter.lineStyle(2, 0x8a7a62, 0.8);
    for (let i = 0; i < 5; i += 1) letter.lineBetween(-44, -14 + i * 9, 44, -14 + i * 9);
    letter.fillStyle(WALL.ink, 0.7);
    for (let i = 0; i < 12; i += 1) letter.fillCircle(-40 + i * 7, -14 + (i % 3) * 9, 1.8);
    refs.letter.add(letter);
    label(scene, 1240, 890, 'береста', { color: '#f0e2cc', alpha: 0.5, depth: 831 });

    // ворон
    refs.makar = drawMakar(scene, 1180, 420);
    const perch = scene.add.graphics().setDepth(400);
    perch.fillStyle(WALL.beamDark, 1);
    perch.fillRect(1120, 436, 130, 12);
    perch.fillRect(1140, 448, 10, 60);

    // Крупинка
    refs.krupinka = drawKrupinka(scene, 1500, 780).setVisible(false);

    // щель в лавку справа
    const gap = scene.add.graphics().setDepth(760);
    gap.fillStyle(0xffe9b8, 0.12);
    gap.fillRect(1880, 320, 70, 520);
    gap.lineStyle(3, WALL.beamDark, 1);
    gap.lineBetween(1880, 320, 1880, 840);
    label(scene, 1915, 600, 'лавка', { color: '#ffe9b8', alpha: 0.35, depth: 761 });
    // тёплый свет из щели ложится на пол
    const gapLight = scene.add.graphics().setDepth(759);
    gapLight.fillStyle(0xffe3a8, 0.1);
    gapLight.fillPoints([
      { x: 1880, y: 840 },
      { x: 1950, y: 840 },
      { x: 1840, y: 950 },
      { x: 1620, y: 950 },
    ], true);
    gapLight.fillStyle(0xffe3a8, 0.07);
    gapLight.fillPoints([
      { x: 1880, y: 840 },
      { x: 1950, y: 840 },
      { x: 1800, y: 950 },
      { x: 1500, y: 950 },
    ], true);

    // жестяная лампа на стене над берестой
    const lamp = scene.add.graphics().setDepth(410);
    lamp.fillStyle(WALL.beamDark, 1);
    lamp.fillRect(1236, 640, 10, 44);
    lamp.fillStyle(0x8a6a34, 1);
    lamp.fillRoundedRect(1214, 676, 54, 16, 5);
    lamp.fillStyle(0xb08a4a, 1);
    lamp.fillEllipse(1241, 700, 34, 26);
    lamp.fillStyle(0xffe3a8, 0.9);
    lamp.fillEllipse(1241, 702, 20, 14);
    glow(scene, 1241, 702, 90, 0xffd79a, 0.12).setDepth(409);
    const lampLight = scene.add.graphics().setDepth(-690);
    lampLight.fillStyle(0xffdc9a, 0.05);
    lampLight.fillPoints([
      { x: 1226, y: 706 },
      { x: 1256, y: 706 },
      { x: 1320, y: 860 },
      { x: 1130, y: 860 },
    ], true);

    glow(scene, 1240, 840, 100, 0xffd79a, 0.08).setDepth(832);
    dust(scene, { x: 100, y: 200, width: 1800, height: 700 }, 22, 0xe8d8b8);
    paintMood(scene, {
      x: 50, y: 140, width: 1900, height: 810,
      roomWidth: W, roomHeight: H,
      warm: 0xffbe86, warmAlpha: 0.12,
      grain: 0.18, vignette: 0.48, ao: 0.6,
      dustCount: 0,
    });

    // физика: весы, поставки
    solid(scene, solids, 980, 600, 110, 90);
    solid(scene, solids, 720, 780, 150, 70);

    return { solids, refs };
  },

  points: {
    maze: { x: 220, y: 700, radius: 76, label: 'ходы в стене', hint: 'F — войти в ходы' },
    pits: { x: 480, y: 800, radius: 76, label: 'косточки вишен', hint: 'F — пересчитать косточки' },
    delivery: { x: 720, y: 800, radius: 76, label: 'пропавшие поставки', hint: 'F — обнюхать поставки' },
    scales: { x: 980, y: 520, radius: 76, label: 'весы', hint: 'F — проверить вес' },
    letter: { x: 1240, y: 840, radius: 76, label: 'береста', hint: 'F — прочесть бересту' },
    makar: { x: 1180, y: 460, radius: 76, label: 'ворон Макар', hint: 'F — заговорить с Макаром' },
    krupinka: { x: 1500, y: 780, radius: 78, label: 'Крупинка', hint: 'F — подойти к Крупинке' },
    choice_read: { x: 1180, y: 930, radius: 62, label: 'прочесть', hint: 'F — прочесть бересту' },
    choice_hide: { x: 1320, y: 930, radius: 62, label: 'спрятать', hint: 'F — спрятать бересту' },
    choice_peace: { x: 1400, y: 920, radius: 62, label: 'мир', hint: 'F — заключить мир' },
    choice_exile: { x: 1560, y: 920, radius: 62, label: 'изгнание', hint: 'F — изгнать мышей' },
    choice_hunt: { x: 1700, y: 920, radius: 62, label: 'охота', hint: 'F — начать охоту' },
  },

  cinematics: {
    async maze_run(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(180, 760);
      const path = [[520, 760], [520, 560], [860, 560], [860, 700], [1120, 700]];
      for (const [x, y] of path) {
        await tween(scene, { targets: ctx.cat.sprite, x, y, duration: 380, ease: 'Sine.easeInOut' });
        ctx.puff(0x3a2c1e, 3);
      }
      scene.cameras.main.shake(160, 0.003);
      await later(scene, 260);
      ctx.hop(220, 700);
      ctx.cat.setLocked(false);
    },

    async pits_count(scene, ctx) {
      ctx.hop(480, 840);
      scene.tweens.add({ targets: ctx.refs.pits, scaleX: 1.08, scaleY: 1.08, duration: 240, yoyo: true, repeat: 2 });
      for (let i = 0; i < 4; i += 1) {
        ctx.sparkle(460 + i * 16, 820);
        await later(scene, 120);
      }
      await later(scene, 240);
    },

    async delivery_trace(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(720, 840);
      scene.tweens.add({ targets: ctx.refs.delivery, x: '+=6', duration: 160, yoyo: true, repeat: 3 });
      const shadow = scene.add.ellipse(760, 800, 60, 26, 0x140d08, 0.35).setDepth(9400);
      scene.tweens.add({ targets: shadow, x: 900, alpha: 0, duration: 640, ease: 'Quad.easeOut' });
      ctx.puff(0xa8956f, 5);
      await later(scene, 620);
      shadow.destroy();
      ctx.cat.setLocked(false);
    },

    async scales_weigh(scene, ctx) {
      ctx.hop(980, 640);
      scene.tweens.add({ targets: ctx.refs.scales, angle: { from: -2, to: 2 }, duration: 260, yoyo: true, repeat: 2 });
      await later(scene, 720);
      ctx.sparkle(980, 580);
      await later(scene, 220);
    },

    async letter_find(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1240, 880);
      await tween(scene, { targets: ctx.refs.letter, y: 800, scale: 1.1, duration: 420, ease: 'Back.easeOut' });
      glow(scene, 1240, 820, 80, 0xffd79a, 0.16).setDepth(835);
      await later(scene, 320);
      ctx.cat.setLocked(false);
    },

    async letter_read(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1240, 880);
      for (let i = 0; i < 6; i += 1) {
        ctx.sparkle(1200 + i * 18, 820 - (i % 2) * 14);
        await later(scene, 110);
      }
      scene.tweens.add({ targets: ctx.refs.letter, angle: { from: -2, to: 2 }, duration: 240, yoyo: true, repeat: 2 });
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async letter_hide(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1240, 880);
      await tween(scene, { targets: ctx.refs.letter, y: 850, alpha: 0.35, duration: 420, ease: 'Quad.easeIn' });
      ctx.puff(0x8a7a62, 5);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async makar_talk(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1140, 560);
      scene.tweens.add({ targets: ctx.refs.makar, y: '-=14', x: '-=10', duration: 260, yoyo: true, repeat: 1 });
      scene.tweens.add({ targets: ctx.refs.makar, scaleX: 1.06, duration: 180, yoyo: true, repeat: 2 });
      ctx.puff(0x2f3338, 5);
      await later(scene, 620);
      ctx.cat.setLocked(false);
    },

    async krupinka_meet(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1450, 820);
      ctx.refs.krupinka.setVisible(true).setAlpha(0).setScale(0.7);
      await tween(scene, { targets: ctx.refs.krupinka, alpha: 1, scale: 1, duration: 420, ease: 'Back.easeOut' });
      scene.tweens.add({ targets: ctx.refs.krupinka, x: '+=10', duration: 240, yoyo: true, repeat: 1 });
      ctx.sparkle(1500, 780);
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async peace(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1420, 860);
      scene.tweens.add({ targets: ctx.refs.krupinka, x: 1440, y: 830, duration: 420, ease: 'Sine.easeInOut' });
      ctx.puff(0xf0e2cc, 6);
      ctx.sparkle(1460, 810);
      await tween(scene, { targets: ctx.refs.krupinka, scaleX: 0.9, scaleY: 0.9, duration: 220, yoyo: true });
      await later(scene, 260);
      ctx.cat.setLocked(false);
    },

    async exile(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1560, 860);
      await tween(scene, { targets: ctx.refs.krupinka, x: 1300, y: 700, alpha: 0.5, duration: 620, ease: 'Quad.easeIn' });
      ctx.puff(0x8a8f92, 7);
      ctx.sparkle(1320, 720);
      await later(scene, 300);
      ctx.cat.setLocked(false);
    },

    async hunt(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1680, 860);
      scene.cameras.main.shake(220, 0.004);
      scene.tweens.add({ targets: ctx.refs.krupinka, x: 1800, y: 760, alpha: 0, duration: 420, ease: 'Quad.easeIn' });
      for (let i = 0; i < 4; i += 1) {
        const shadow = scene.add.ellipse(1500 + i * 50, 820, 40, 16, 0x140d08, 0.3).setDepth(9400);
        scene.tweens.add({ targets: shadow, x: 1800, alpha: 0, duration: 420, delay: i * 80, onComplete: () => shadow.destroy() });
      }
      ctx.puff(0x3a2c1e, 9);
      await later(scene, 620);
      ctx.cat.setLocked(false);
    },
  },
};
