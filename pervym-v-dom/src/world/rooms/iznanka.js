import { aliveBeast, aliveWet } from '../alive.js';
import { dust, glow, label, later, solid, tween } from '../decor.js';
import {
  paintMood,
  plankWallTexture,
  planksHorizontalTexture,
  rugTexture,
  stoveTexture,
  tableTexture,
  waterTexture,
  windowSkyTexture,
  woodFloorTexture,
} from '../paint.js';

const W = 2400;
const H = 1000;

const INK = {
  dark: 0x171520,
  cold: 0x232a33,
  coldFloor: 0x2c333c,
  coldSeam: 0x1a2027,
  water: 0x3f6670,
  waterLight: 0x6d949a,
  warm: 0x3f2e20,
  warmFloor: 0x6d4c2f,
  warmSeam: 0x4a3018,
  door: 0x5a3f28,
  doorDark: 0x3a2718,
};

function drawWetPerson(scene, x, y, scale = 1) {
  const person = scene.add.container(x, y).setDepth(y).setScale(scale);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x2a2d33, 1);
  g.fillEllipse(0, 0, 34, 78);
  g.fillStyle(0x1f2126, 1);
  g.fillCircle(0, -48, 13);
  g.fillStyle(0x3f4750, 0.8);
  g.fillEllipse(0, 20, 28, 20);
  g.lineStyle(2, 0x4f5a66, 0.34);
  g.lineBetween(-8, -36, -10, 6);
  g.lineBetween(8, -30, 10, 12);
  body.add(g);
  person.add(body);
  aliveWet(scene, body, { amp: 0.014 });
  return person;
}

function drawKrupinka(scene, x, y) {
  const cat = scene.add.container(x, y).setDepth(y);
  const body = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x6b6f78, 1);
  g.fillEllipse(0, 0, 30, 18);
  g.fillCircle(10, -12, 9);
  g.fillTriangle(4, -19, 6, -27, 11, -19);
  g.fillTriangle(12, -19, 16, -27, 19, -19);
  g.fillStyle(0xf0e2cc, 0.9);
  g.fillCircle(6, -13, 1.6);
  g.fillCircle(14, -13, 1.6);
  g.lineStyle(2, 0x6b6f78, 1);
  g.lineBetween(-14, 2, -24, -4);
  body.add(g);
  cat.add(body);

  const thread = scene.add.container(0, 0);
  const t = scene.add.graphics();
  t.lineStyle(1.5, 0xd8c9a8, 0.85);
  t.beginPath();
  t.moveTo(-18, 0);
  t.lineTo(-34, -6);
  t.lineTo(-46, 2);
  t.lineTo(-60, -2);
  t.strokePath();
  t.fillStyle(0xd8c9a8, 1);
  t.fillCircle(-60, -2, 3);
  thread.add(t);
  body.add(thread);
  aliveBeast(scene, body, {
    eyes: [{ x: 6, y: -13, w: 6, h: 5 }, { x: 14, y: -13, w: 6, h: 5 }],
    fur: 0x6b6f78,
    amp: 0.022,
    swayAmount: 1.2,
  });
  return cat;
}

function drawWheel(scene, x, y) {
  const wheel = scene.add.container(x, y).setDepth(y);
  const g = scene.add.graphics();
  g.lineStyle(7, 0x6d5a4a, 1);
  g.strokeCircle(0, 0, 46);
  g.lineStyle(4, 0x5a4a3c, 1);
  for (let i = 0; i < 8; i += 1) {
    const a = (Math.PI * 2 * i) / 8;
    g.lineBetween(0, 0, Math.cos(a) * 44, Math.sin(a) * 44);
  }
  g.fillStyle(0x3a2f28, 1);
  g.fillCircle(0, 0, 7);
  wheel.add(g);
  return wheel;
}

/** Изнанка избы: сон, перевёрнутые половицы, вода, очередь мокрых людей и первое слово. */
export const iznanka = {
  id: 'iznanka',
  title: 'Изнанка',
  width: W,
  height: H,
  bounds: { x: 60, y: 150, width: 2280, height: 800 },
  spawn: { x: 1980, y: 780 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    scene.add.rectangle(W / 2, H / 2, W, H, INK.dark).setDepth(-900);

    // ------------------------------------------------------- верх: тёплая изба
    plankWallTexture(scene, 'pvd-planks-warm', '#3f2e20');
    scene.add
      .tileSprite(1840, 390, 1120, 520, 'pvd-planks-warm')
      .setTint(0xc09a78)
      .setDepth(-700);
    const warm = scene.add.graphics().setDepth(-699);
    warm.fillStyle(0x2a1d12, 0.18);
    warm.fillRect(1280, 130, 1120, 520);
    warm.fillStyle(0x5a3f28, 1);
    warm.fillRect(1280, 130, 1120, 28);
    warm.fillRect(1280, 300, 1120, 16);
    warm.lineStyle(2, 0x2a1d12, 0.5);
    warm.lineBetween(1280, 636, 2400, 636);

    woodFloorTexture(scene);
    scene.add
      .tileSprite(1840, 780, 1120, 280, 'pvd-floor')
      .setTint(0xc39a72)
      .setDepth(-690);

    // окно с луной
    windowSkyTexture(scene);
    scene.add
      .tileSprite(2295, 385, 126, 146, 'pvd-window-sky')
      .setTint(0x4a5a7a)
      .setDepth(-601);
    const window = scene.add.graphics().setDepth(-600);
    window.fillStyle(0xf0e2cc, 0.16);
    window.fillCircle(2290, 350, 26);
    window.fillStyle(0xf0e2cc, 0.7);
    window.fillCircle(2290, 350, 15);
    window.lineStyle(8, 0x5a3f28, 1);
    window.strokeRect(2214, 294, 162, 182);
    window.lineStyle(2, 0x2a1b10, 0.7);
    window.strokeRect(2224, 304, 142, 162);

    // печь
    stoveTexture(scene);
    scene.add.image(2205, 580, 'pvd-stove').setDisplaySize(320, 320).setDepth(520);
    label(scene, 2200, 754, 'печь', { color: '#e0d0a0', alpha: 0.38, depth: 521 });

    // стол и половик
    tableTexture(scene);
    scene.add.image(1800, 728, 'pvd-table').setDisplaySize(280, 140).setDepth(730);
    label(scene, 1800, 798, 'стол', { color: '#e0d0a0', alpha: 0.34, depth: 731 });

    rugTexture(scene);
    scene.add.image(1565, 845, 'pvd-rug').setDisplaySize(230, 115).setDepth(745);

    // --------------------------------------------------- трещина между мирами
    refs.crack = scene.add.graphics().setDepth(7600);
    refs.crack.lineStyle(4, 0xd8e8ea, 0.5);
    refs.crack.beginPath();
    refs.crack.moveTo(1270, 160);
    refs.crack.lineTo(1240, 330);
    refs.crack.lineTo(1280, 470);
    refs.crack.lineTo(1250, 640);
    refs.crack.lineTo(1290, 820);
    refs.crack.lineTo(1260, 950);
    refs.crack.strokePath();
    refs.crack.lineStyle(12, 0x8fa6a6, 0.12);
    refs.crack.beginPath();
    refs.crack.moveTo(1270, 160);
    refs.crack.lineTo(1240, 330);
    refs.crack.lineTo(1280, 470);
    refs.crack.lineTo(1250, 640);
    refs.crack.lineTo(1290, 820);
    refs.crack.lineTo(1260, 950);
    refs.crack.strokePath();
    glow(scene, 1265, 560, 160, 0xd8e8ea, 0.06).setDepth(7500);

    // ------------------------------------------------------ изнанка: холод и вода
    plankWallTexture(scene, 'pvd-planks-cold', '#2c333c');
    scene.add
      .tileSprite(670, 390, 1220, 520, 'pvd-planks-cold')
      .setTint(0x8fa6b0)
      .setDepth(-680);
    planksHorizontalTexture(scene, 'pvd-planks-coldfloor', '#2c333c');
    scene.add
      .tileSprite(670, 800, 1220, 300, 'pvd-planks-coldfloor')
      .setTint(0x8fa6b0)
      .setDepth(-679);
    const cold = scene.add.graphics().setDepth(-678);
    // балки потолка, ставшие полом
    cold.fillStyle(0x1f252c, 0.9);
    for (let x = 80; x < 1280; x += 190) cold.fillRect(x, 130, 26, 520);
    for (let x = 80; x < 1280; x += 190) {
      cold.fillStyle(0x2c333c, 0.8);
      cold.fillRect(x + 26, 160, 150, 18);
    }

    // перевёрнутый стол: ножки вверх
    scene.add
      .image(415, 405, 'pvd-table')
      .setDisplaySize(270, 135)
      .setFlipY(true)
      .setTint(0x8fa6b0)
      .setAlpha(0.92)
      .setDepth(-400);

    // опрокинутая крынка
    const jug = scene.add.graphics().setDepth(640);
    jug.fillStyle(0x6d7f86, 1);
    jug.fillEllipse(230, 700, 58, 44);
    jug.fillStyle(0xc9d8d8, 0.35);
    jug.fillEllipse(230, 694, 34, 18);
    jug.fillStyle(0x8fa6a6, 0.25);
    jug.fillEllipse(260, 716, 44, 14);

    // следы: сметана, амбарная труха, мята
    const traces = scene.add.graphics().setDepth(620);
    traces.fillStyle(0xe8e0cc, 0.7);
    traces.fillEllipse(300, 702, 56, 20);
    traces.fillEllipse(330, 712, 30, 12);
    traces.fillStyle(0x8a7448, 0.6);
    for (let i = 0; i < 9; i += 1) traces.fillCircle(430 + i * 14, 760 + (i % 3) * 5, 2.4);
    traces.fillStyle(0x6fa05a, 0.6);
    traces.fillEllipse(600, 700, 26, 14);
    traces.fillEllipse(632, 708, 18, 10);
    label(scene, 300, 676, 'сметана', { color: '#d8e2e0', alpha: 0.35, depth: 621 });
    label(scene, 470, 736, 'труха', { color: '#d8e2e0', alpha: 0.32, depth: 621 });
    label(scene, 620, 676, 'мята', { color: '#b8d8a8', alpha: 0.35, depth: 621 });

    // дверь в полу, из-под неё вода
    refs.door = scene.add.container(820, 600).setDepth(600);
    const door = scene.add.graphics();
    door.fillStyle(INK.doorDark, 1);
    door.fillRoundedRect(-72, -32, 144, 190, 6);
    door.fillStyle(INK.door, 1);
    door.fillRoundedRect(-64, -24, 128, 174, 4);
    door.lineStyle(2, 0x2a1b10, 0.7);
    for (let i = 0; i < 4; i += 1) door.lineBetween(-58, -8 + i * 40, 58, -8 + i * 40);
    door.fillStyle(0xc08048, 1);
    door.fillCircle(38, 70, 5);
    refs.door.add(door);

    refs.water = scene.add.container(860, 790).setDepth(580);
    waterTexture(scene);
    refs.water.add(scene.add.image(0, 0, 'pvd-water').setDisplaySize(220, 84).setAlpha(0.8));
    const waterGlow = scene.add.graphics();
    waterGlow.fillStyle(INK.waterLight, 0.2);
    for (let i = 0; i < 5; i += 1) {
      waterGlow.fillEllipse(-56 + i * 26, -10 + (i % 3) * 8, 56, 8);
    }
    refs.water.add(waterGlow);

    // очередь мокрых людей
    refs.queue = [
      drawWetPerson(scene, 1080, 640, 0.92),
      drawWetPerson(scene, 1140, 700, 1),
      drawWetPerson(scene, 1196, 664, 0.95),
      drawWetPerson(scene, 1230, 740, 0.88),
    ];
    label(scene, 1150, 800, 'очередь', { color: '#c9d8e8', alpha: 0.32, depth: 745 });

    // Крупинка и нитка — появляются после очереди
    refs.krupinka = drawKrupinka(scene, 700, 860).setVisible(false);
    refs.krupinkaLabel = label(scene, 700, 892, 'Крупинка', { color: '#f0e2cc', alpha: 0.45, depth: 861 }).setVisible(false);

    // первое колесо
    refs.wheel = drawWheel(scene, 420, 860);
    label(scene, 420, 918, 'колесо', { color: '#c9d8e8', alpha: 0.3, depth: 861 });

    glow(scene, 1265, 560, 200, 0xd8e8ea, 0.05).setDepth(-650);
    glow(scene, 2200, 640, 120, 0xff8a4a, 0.1).setDepth(522);
    glow(scene, 860, 780, 140, 0x6d949a, 0.09).setDepth(581);

    paintMood(scene, {
      x: 60, y: 130, width: 2280, height: 820,
      roomWidth: W, roomHeight: H,
      warm: 0xffc078, warmAlpha: 0.07,
      grain: 0.2, vignette: 0.5, ao: 0.5,
      dustCount: 0,
    });
    // холодная половина: синий грейд поверх общей живописи
    scene.add
      .rectangle(670, 545, 1220, 790, 0x7fa6b8, 0.12)
      .setBlendMode('MULTIPLY')
      .setDepth(8395);

    // физика: печь, стол, сундук-лавка
    solid(scene, solids, 2200, 730, 280, 40);
    solid(scene, solids, 1800, 740, 260, 20);
    solid(scene, solids, 1565, 845, 210, 90);

    return { solids, refs };
  },

  points: {
    trace_smetana: { x: 300, y: 700, radius: 78, label: 'след сметаны', hint: 'F — понюхать след сметаны' },
    trace_barn: { x: 460, y: 760, radius: 78, label: 'амбарная труха', hint: 'F — понюхать труху' },
    trace_mint: { x: 620, y: 700, radius: 78, label: 'след мяты', hint: 'F — понюхать мяту' },
    door: { x: 820, y: 700, radius: 82, label: 'дверь в полу', hint: 'F — тронуть дверь' },
    water: { x: 1000, y: 780, radius: 82, label: 'вода', hint: 'F — ступить в воду' },
    queue: { x: 1140, y: 700, radius: 86, label: 'очередь', hint: 'F — подойти к очереди' },
    choice_talk: { x: 520, y: 800, radius: 62, label: '«Ты разговариваешь»', hint: 'F — сказать: ты разговариваешь' },
    choice_question: { x: 680, y: 760, radius: 62, label: '«Я разговариваю?»', hint: 'F — спросить: я разговариваю?' },
    choice_silent: { x: 880, y: 800, radius: 62, label: 'поднять дужку молча', hint: 'F — поднять дужку молча' },
    choice_hold: { x: 880, y: 880, radius: 62, label: 'держать дверь', hint: 'F — держать дверь' },
    choice_close: { x: 1040, y: 880, radius: 62, label: 'закрыть дверь', hint: 'F — закрыть дверь' },
  },

  cinematics: {
    async sleep_roll(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1980, 780);
      scene.cameras.main.zoomTo(1.34, 900, 'Sine.easeInOut');
      scene.tweens.add({ targets: ctx.cat.sprite, angle: 82, y: '+=10', duration: 760, ease: 'Sine.easeOut' });
      await later(scene, 900);
      scene.cameras.main.flash(220, 20, 16, 24, false);
      await later(scene, 200);
      ctx.cat.setLocked(false);
    },

    async floor_turn(scene, ctx) {
      ctx.cat.setLocked(true);
      scene.cameras.main.flash(320, 220, 232, 236, false);
      scene.cameras.main.shake(260, 0.006);
      ctx.hop(320, 720);
      scene.cameras.main.zoomTo(1.2, 700, 'Sine.easeInOut');
      ctx.puff(0x8fa6a6, 12);
      ctx.sparkle(320, 700);
      await later(scene, 760);
      ctx.cat.setLocked(false);
    },

    async trace_smetana(scene, ctx) {
      ctx.hop(320, 730);
      ctx.puff(0xe8e0cc, 7);
      ctx.sparkle(300, 700);
      await later(scene, 360);
    },

    async trace_barn(scene, ctx) {
      ctx.hop(460, 790);
      ctx.puff(0x8a7448, 8);
      ctx.sparkle(460, 760);
      await later(scene, 360);
    },

    async trace_mint(scene, ctx) {
      ctx.hop(620, 730);
      ctx.puff(0x6fa05a, 7);
      ctx.sparkle(620, 700);
      await later(scene, 360);
    },

    async door_water(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(830, 680);
      scene.tweens.add({ targets: ctx.refs.door, angle: { from: -1.5, to: 1.5 }, duration: 150, yoyo: true, repeat: 4 });
      scene.tweens.add({ targets: ctx.refs.water, alpha: { from: 0.8, to: 1 }, scaleX: 1.12, duration: 520, yoyo: true, repeat: 1 });
      scene.cameras.main.shake(200, 0.004);
      await later(scene, 760);
      ctx.cat.setLocked(false);
    },

    async queue_water(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1020, 780);
      for (const [i, person] of (ctx.refs.queue ?? []).entries()) {
        scene.tweens.add({
          targets: person,
          y: '-=8',
          angle: i % 2 === 0 ? -2 : 2,
          duration: 320,
          delay: i * 90,
          yoyo: true,
          repeat: 1,
        });
      }
      ctx.refs.krupinka.setVisible(true).setAlpha(0);
      ctx.refs.krupinkaLabel.setVisible(true).setAlpha(0);
      await tween(scene, { targets: [ctx.refs.krupinka, ctx.refs.krupinkaLabel], alpha: 1, duration: 420 });
      ctx.sparkle(700, 860);
      await later(scene, 420);
      ctx.cat.setLocked(false);
    },

    async krupinka_thread(scene, ctx) {
      await tween(scene, { targets: ctx.refs.krupinka, x: 760, y: 840, duration: 520, ease: 'Sine.easeInOut' });
      scene.tweens.add({ targets: ctx.refs.krupinka, y: '-=6', duration: 240, yoyo: true, repeat: 1 });
      ctx.sparkle(760, 840);
      await later(scene, 420);
    },

    async first_talk(scene, ctx) {
      ctx.hop(540, 800);
      scene.tweens.add({ targets: ctx.refs.krupinka, x: 580, y: 840, duration: 420, ease: 'Sine.easeInOut' });
      ctx.sparkle(580, 830);
      scene.cameras.main.flash(120, 220, 232, 236, false);
      await later(scene, 520);
    },

    async first_question(scene, ctx) {
      ctx.hop(700, 790);
      scene.tweens.add({ targets: ctx.cat.sprite, angle: -12, duration: 220, yoyo: true, repeat: 2 });
      scene.tweens.add({ targets: ctx.refs.krupinka, x: 720, y: 850, duration: 420, ease: 'Sine.easeInOut' });
      ctx.sparkle(720, 840);
      await later(scene, 560);
    },

    async first_silent(scene, ctx) {
      ctx.hop(860, 800);
      scene.tweens.add({ targets: ctx.refs.krupinka, x: 830, y: 850, duration: 420, ease: 'Sine.easeInOut' });
      ctx.puff(0x8fa6a6, 4);
      await later(scene, 560);
    },

    async door_hold(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(880, 840);
      scene.tweens.add({ targets: ctx.refs.door, x: '+=6', duration: 300, yoyo: true, repeat: 2 });
      scene.tweens.add({ targets: ctx.refs.water, alpha: 0.5, scaleX: 0.8, duration: 620, ease: 'Sine.easeOut' });
      ctx.sparkle(900, 800);
      await later(scene, 620);
      ctx.cat.setLocked(false);
    },

    async door_close(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1020, 840);
      await tween(scene, { targets: ctx.refs.door, angle: 84, alpha: 0.4, duration: 620, ease: 'Quad.easeIn' });
      scene.tweens.add({ targets: ctx.refs.water, alpha: 1, scaleX: 1.3, scaleY: 1.2, duration: 620, ease: 'Sine.easeInOut' });
      scene.cameras.main.shake(220, 0.005);
      await later(scene, 380);
      ctx.cat.setLocked(false);
    },

    async wake(scene, ctx) {
      ctx.cat.setLocked(true);
      scene.cameras.main.flash(520, 240, 236, 224, false);
      ctx.hop(1980, 780);
      scene.cameras.main.zoomTo(1.4, 700, 'Sine.easeInOut');
      scene.tweens.add({ targets: ctx.cat.sprite, angle: 0, duration: 420 });
      await later(scene, 620);
      ctx.cat.setLocked(false);
    },
  },
};
