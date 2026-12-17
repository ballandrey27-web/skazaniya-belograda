import { bob } from '../alive.js';
import { dust, glow, label, later, solid, tween } from '../decor.js';
import {
  glowTexture,
  paintMood,
  plankWallTexture,
  planksHorizontalTexture,
  woodFloorTexture,
} from '../paint.js';

const W = 1400;
const H = 960;

const BARN = {
  plankA: 0x6b4d31,
  plankB: 0x63472c,
  beam: 0x3f2b19,
  straw: 0xc9a55e,
  sack: 0xbfae8b,
  flour: 0xefe6d0,
  nest: 0xb08d55,
};

function mice(scene, from, to, count = 3, delay = 0) {
  for (let i = 0; i < count; i += 1) {
    const mouse = scene.add
      .ellipse(from.x + i * 6, from.y + i * 4, 9, 6, 0x6f665c, 0.95)
      .setDepth(4600)
      .setAlpha(0);
    scene.time.delayedCall(delay + i * 90, () => {
      mouse.setAlpha(1);
      scene.tweens.add({
        targets: mouse,
        x: to.x + (i - 1) * 34,
        y: to.y + (i % 2) * 26,
        alpha: 0,
        duration: 900 + i * 120,
        ease: 'Sine.easeIn',
        onComplete: () => mouse.destroy(),
      });
    });
  }
}

/** Амбар: мешки, снопы на верхнем ярусе, гнездо и щель с грушей. */
export const ambarny = {
  id: 'ambarny',
  title: 'Амбар',
  width: W,
  height: H,
  bounds: { x: 70, y: 120, width: 1260, height: 770 },
  spawn: { x: 180, y: 780 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = {};

    scene.add.rectangle(W / 2, H / 2, W, H, 0x120d08).setDepth(-600);
    // стена из горизонтальных досок
    planksHorizontalTexture(scene, 'pvd-planks-barnwall', '#5a3f28');
    scene.add
      .tileSprite(700, 398, 1280, 576, 'pvd-planks-barnwall')
      .setTint(0xc9a888)
      .setDepth(-499);
    // пол из досок, уходящих в глубину
    woodFloorTexture(scene);
    scene.add
      .tileSprite(700, 818, 1280, 264, 'pvd-floor')
      .setTint(0x8a6548)
      .setDepth(-498);
    // шов стены и пола
    const seam = scene.add.graphics().setDepth(-497);
    seam.fillStyle(0x1a0f07, 0.5);
    seam.fillRect(60, 680, 1280, 14);
    seam.fillStyle(0xffe3b8, 0.05);
    seam.fillRect(60, 694, 1280, 3);
    // тень у стен и потёртости пола
    const floorShade = scene.add.graphics().setDepth(-496);
    floorShade.fillStyle(0x1a0f07, 0.28);
    floorShade.fillRect(60, 110, 1280, 60);
    floorShade.fillStyle(0x1a0f07, 0.18);
    floorShade.fillRect(60, 110, 70, 840);
    floorShade.fillRect(1270, 110, 70, 840);
    floorShade.fillStyle(0x8a6537, 0.1);
    for (let i = 0; i < 18; i += 1) {
      floorShade.fillEllipse(110 + Math.random() * 1180, 720 + Math.random() * 180, 40 + Math.random() * 110, 8 + Math.random() * 18);
    }
    // тёплое пятно от фонаря на полу
    floorShade.fillStyle(0xffd79a, 0.04);
    floorShade.fillEllipse(940, 790, 260, 120);
    floorShade.fillStyle(0xffd79a, 0.03);
    floorShade.fillEllipse(940, 786, 170, 80);

    // дальняя стена и балки
    plankWallTexture(scene, 'pvd-planks-barn', '#3f2a18');
    scene.add.tileSprite(W / 2, 60, W, 120, 'pvd-planks-barn').setDepth(110);
    const beams = scene.add.graphics().setDepth(111);
    beams.lineStyle(10, BARN.beam, 0.9);
    for (const x of [320, 700, 1080]) beams.lineBetween(x, 0, x, 120);
    beams.lineStyle(4, 0x2c1d10, 0.7);
    beams.lineBetween(0, 105, W, 105);
    scene.add.tileSprite(30, H / 2, 60, H, 'pvd-planks-barn').setDepth(112);
    scene.add.tileSprite(W - 30, H / 2, 60, H, 'pvd-planks-barn').setDepth(112);

    // большой воротный проём слева
    scene.add.rectangle(140, 560, 180, 380, 0x1a120a).setDepth(300);
    scene.add.rectangle(140, 560, 150, 350, 0x2c1e11).setDepth(301);
    const doorPlanks = scene.add.graphics().setDepth(302);
    for (let x = 82; x < 200; x += 26) {
      doorPlanks.lineStyle(2, 0x1c1208, 0.7);
      doorPlanks.lineBetween(x, 386, x, 734);
    }
    scene.add.rectangle(140, 560, 12, 360, 0x120b05).setDepth(303);
    label(scene, 140, 764, 'ворота', { color: '#c9b28a', alpha: 0.55, depth: 304 });

    // верхний ярус-сеновал
    planksHorizontalTexture(scene, 'pvd-planks-h');
    scene.add.tileSprite(1000, 236, 660, 58, 'pvd-planks-h').setDepth(209);
    scene.add.rectangle(1000, 214, 660, 18, 0x6a4a2c).setDepth(210);
    scene.add.rectangle(1000, 234, 660, 16, 0x33220f).setDepth(209.5);
    const loftPosts = scene.add.graphics().setDepth(208);
    for (const x of [720, 1000, 1280]) loftPosts.lineBetween(x, 222, x, 260);
    this.buildSheaves(scene, refs);

    // лестница к ярусу
    const ladder = scene.add.graphics().setDepth(700);
    ladder.lineStyle(7, 0x5a3d24, 0.9);
    ladder.lineBetween(672, 700, 672, 300);
    ladder.lineBetween(712, 700, 712, 300);
    ladder.lineStyle(2, 0x2a1a0e, 0.6);
    ladder.lineBetween(676, 700, 676, 300);
    ladder.lineBetween(716, 700, 716, 300);
    for (let y = 330; y < 700; y += 44) {
      ladder.lineStyle(5, 0x6d4c2f, 1);
      ladder.lineBetween(672, y, 712, y);
      ladder.lineStyle(1.5, 0x9a7547, 0.5);
      ladder.lineBetween(672, y - 2, 712, y - 2);
    }
    ladder.fillStyle(0x1a0f07, 0.25);
    ladder.fillEllipse(690, 706, 70, 14);

    // мешки с зерном: мешковина с плетением и складками
    refs.sacks = scene.add.container(300, 610);
    scene.add.ellipse(300, 690, 268, 40, 0x170d05, 0.34).setDepth(605);
    const sackG = scene.add.graphics();
    const sackBoxes = [
      [-84, 20, 108, 96],
      [30, 30, 112, 100],
      [-20, -54, 104, 92],
    ];
    for (const [x, y, w, h] of sackBoxes) {
      // контактная тень
      sackG.fillStyle(0x1c1108, 0.32);
      sackG.fillEllipse(x + 4, y + h * 0.46, w * 0.98, h * 0.2);
      // основа с неровным силуэтом
      sackG.fillStyle(0xb09a76, 1);
      sackG.fillEllipse(x, y + 4, w, h * 0.94);
      sackG.fillEllipse(x - w * 0.24, y + h * 0.16, w * 0.62, h * 0.66);
      sackG.fillEllipse(x + w * 0.24, y + h * 0.18, w * 0.66, h * 0.62);
      // объём: тень справа-снизу и мягкий свет слева-сверху
      sackG.fillStyle(0x8a7658, 0.5);
      sackG.fillEllipse(x + w * 0.16, y + h * 0.22, w * 0.74, h * 0.62);
      sackG.fillStyle(0xcbb896, 0.45);
      sackG.fillEllipse(x - w * 0.2, y + 2, w * 0.5, h * 0.5);
      // переплетение мешковины
      sackG.lineStyle(1, 0x8a7658, 0.32);
      const cols = 9;
      const rows = 6;
      for (let c = 0; c < cols; c += 1) {
        for (let r = 0; r < rows; r += 1) {
          const px = x - w * 0.34 + (c / (cols - 1)) * w * 0.68;
          const py = y - h * 0.3 + (r / (rows - 1)) * h * 0.6;
          if ((c + r) % 2 === 0) sackG.lineBetween(px - 4, py, px + 4, py);
          else sackG.lineBetween(px, py - 3, px, py + 3);
        }
      }
      // складки
      sackG.lineStyle(1.6, 0x7a664a, 0.32);
      for (const [fy, fw] of [[-0.1, 0.62], [0.12, 0.68], [0.3, 0.56]]) {
        sackG.beginPath();
        sackG.moveTo(x - w * fw * 0.5, y + h * fy);
        sackG.lineTo(x - w * fw * 0.2, y + h * (fy + 0.04));
        sackG.lineTo(x + w * fw * 0.25, y + h * (fy - 0.01));
        sackG.lineTo(x + w * fw * 0.5, y + h * (fy + 0.03));
        sackG.strokePath();
      }
      // горловина, стянутая верёвкой
      sackG.fillStyle(0xa8916c, 1);
      sackG.fillTriangle(x - w * 0.16, y - h * 0.4, x + w * 0.16, y - h * 0.4, x, y - h * 0.58);
      sackG.fillRoundedRect(x - w * 0.16, y - h * 0.5, w * 0.32, 18, 6);
      sackG.fillStyle(0x8a7658, 0.55);
      sackG.fillRoundedRect(x - w * 0.16, y - h * 0.5, w * 0.32, 7, 5);
      sackG.lineStyle(2.4, 0x6b5a40, 0.9);
      sackG.strokeRoundedRect(x - w * 0.17, y - h * 0.46, w * 0.34, 10, 5);
      sackG.lineStyle(1.3, 0xc0ae88, 0.55);
      sackG.strokeRoundedRect(x - w * 0.17, y - h * 0.455, w * 0.34, 7, 4);
    }
    refs.sacks.add(sackG);
    label(scene, 300, 686, 'мешки', { alpha: 0.45, depth: 610 });
    solid(scene, solids, 300, 610, 260, 150);

    // полосы муки по полу: мягкие радиальные размытия без чётких краёв
    glowTexture(scene);
    const streaks = [
      [[240, 780], [340, 748], [430, 720], [525, 680], [620, 640], [690, 580], [760, 520]],
      [[430, 820], [545, 790], [660, 760], [780, 730], [900, 700]],
    ];
    for (const pts of streaks) {
      for (let i = 0; i < pts.length - 1; i += 1) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];
        const len = Math.hypot(x2 - x1, y2 - y1);
        const steps = Math.max(2, Math.round(len / 38));
        for (let s = 0; s <= steps; s += 1) {
          const t = s / steps;
          const x = x1 + (x2 - x1) * t + (Math.random() - 0.5) * 20;
          const y = y1 + (y2 - y1) * t + (Math.random() - 0.5) * 12;
          scene.add
            .image(x, y, 'pvd-glow')
            .setTint(0xdccfb4)
            .setAlpha(0.035 + Math.random() * 0.025)
            .setScale(0.75 + Math.random() * 0.35, 0.3 + Math.random() * 0.12)
            .setDepth(-280);
        }
      }
    }
    // редкая мучная пыль поверх
    const flour = scene.add.graphics().setDepth(-279);
    flour.fillStyle(BARN.flour, 0.13);
    for (let i = 0; i < 52; i += 1) {
      const x = 200 + Math.random() * 900;
      const y = 480 + Math.random() * 380;
      flour.fillCircle(x, y, 1.2 + Math.random() * 2.6);
    }
    // следы лап кота в муке
    flour.fillStyle(0x4a3520, 0.3);
    for (let i = 0; i < 4; i += 1) {
      const x = 520 + i * 26;
      const y = 700 + i * 18;
      flour.fillEllipse(x - 6, y, 9, 12);
      flour.fillEllipse(x + 6, y - 3, 9, 12);
    }

    // гнездо
    refs.nest = scene.add.container(1010, 736).setDepth(736);
    scene.add.ellipse(1010, 772, 192, 34, 0x170d05, 0.32).setDepth(730);
    const nestG = scene.add.graphics();
    nestG.fillStyle(0x8a6a3a, 1);
    nestG.fillEllipse(0, 6, 176, 96);
    nestG.fillStyle(BARN.nest, 1);
    nestG.fillEllipse(0, 0, 168, 88);
    nestG.fillStyle(0x6b5027, 1);
    nestG.fillEllipse(0, -4, 122, 54);
    nestG.fillStyle(0x4a3518, 1);
    nestG.fillEllipse(0, -2, 100, 40);
    nestG.lineStyle(3, 0x7a5c33, 0.8);
    for (let i = 0; i < 9; i += 1) {
      const a = (Math.PI * 2 * i) / 9;
      nestG.lineBetween(Math.cos(a) * 60, Math.sin(a) * 32, Math.cos(a) * 82, Math.sin(a) * 46);
    }
    // соломинки по краю
    nestG.lineStyle(2, 0xc9a55e, 0.75);
    for (let i = 0; i < 22; i += 1) {
      const a = (Math.PI * 2 * i) / 22;
      const spread = 0.82 + Math.random() * 0.22;
      nestG.beginPath();
      nestG.moveTo(Math.cos(a) * 56, Math.sin(a) * 26);
      nestG.lineTo(Math.cos(a) * 92 * spread, Math.sin(a) * 50 * spread);
      nestG.strokePath();
    }
    nestG.lineStyle(2, 0x8a6a3a, 0.6);
    for (let i = 0; i < 10; i += 1) {
      const a = (Math.PI * 2 * i) / 10 + 0.2;
      nestG.lineBetween(Math.cos(a) * 30, Math.sin(a) * 12, Math.cos(a + 0.4) * 52, Math.sin(a + 0.4) * 22);
    }
    refs.nest.add(nestG);
    refs.nestMice = scene.add.container(0, -10);
    for (let i = 0; i < 3; i += 1) {
      refs.nestMice.add(scene.add.ellipse(i * 16 - 16, i * 5, 10, 7, 0x6f665c, 0.95));
    }
    refs.nest.add(refs.nestMice);
    bob(scene, refs.nestMice, { amount: 1.4, dur: 2200 + Math.random() * 900 });
    label(scene, 1010, 806, 'гнездо', { alpha: 0.45, depth: 4700 });

    // щель у пола
    const gap = scene.add.rectangle(1180, 878, 120, 16, 0x120b05).setDepth(4000);
    gap.setStrokeStyle(2, 0x5a3d24, 0.8);
    label(scene, 1180, 862, 'щель', { color: '#d8b88a', alpha: 0.4, depth: 4001 });

    // фонарь
    refs.lamp = glow(scene, 940, 360, 120, 0xffd79a, 0.1).setDepth(205);
    scene.add.rectangle(940, 330, 4, 40, 0x2c1d10).setDepth(206);
    scene.add.rectangle(940, 372, 34, 46, 0x4a3320).setDepth(207);
    scene.add.rectangle(940, 372, 22, 32, 0xffe3a8, 0.8).setDepth(208);

    dust(scene, { x: 80, y: 130, width: 1240, height: 750 }, 26, 0xfff0c8);
    paintMood(scene, {
      x: 60, y: 110, width: 1280, height: 790,
      roomWidth: W, roomHeight: H,
      warm: 0xffc888, warmAlpha: 0.14,
      grain: 0.18, vignette: 0.46, ao: 0.58,
      dustCount: 0,
    });
    return { solids, refs };
  },

  buildSheaves(scene, refs) {
    refs.sheaves = scene.add.container(1080, 196);
    const strawG = scene.add.graphics();
    for (const [x, y, w, h, color] of [
      [-150, 6, 130, 76, 0xc9a55e],
      [-30, -6, 120, 84, 0xb8934a],
      [96, 4, 128, 78, 0xd2ae68],
      [180, 26, 90, 60, 0xa8843f],
    ]) {
      strawG.fillStyle(color, 1);
      strawG.fillRoundedRect(x - w / 2, y - h / 2, w, h, 16);
      strawG.lineStyle(2, 0x8a6a34, 0.6);
      for (let i = -3; i <= 3; i += 1) {
        strawG.lineBetween(x + i * 16, y - h / 2 + 4, x + i * 20, y + h / 2 - 4);
      }
      strawG.lineStyle(2.2, 0x5f4a24, 0.7);
      strawG.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 16);
      strawG.fillStyle(0xfff0c0, 0.18);
      strawG.fillRoundedRect(x - w / 2 + 8, y - h / 2 + 6, w - 16, 8, 6);
    }
    refs.sheaves.add(strawG);
    label(scene, 1080, 252, 'снопы', { color: '#e0c58f', alpha: 0.5, depth: 212 });
  },

  points: {
    trail: { x: 560, y: 780, radius: 96, label: 'следы в муке', hint: 'F — принюхаться к следам' },
    sheaves: { x: 1080, y: 300, radius: 90, label: 'качающиеся снопы', hint: 'F — прыгнуть на снопы' },
    nest: { x: 1010, y: 700, radius: 92, label: 'тёплое гнездо', hint: 'F — заглянуть в гнездо' },
    choice_hunt: { x: 860, y: 800, radius: 66, label: 'охотиться', hint: 'F — охотиться' },
    choice_evict: { x: 760, y: 690, radius: 66, label: 'выгнать', hint: 'F — выгнать' },
    choice_occupy: { x: 1170, y: 640, radius: 66, label: 'занять амбар', hint: 'F — занять амбар' },
  },

  cinematics: {
    async barn_hunt(scene, ctx) {
      ctx.cat.setLocked(true);
      for (const [x, y] of [[930, 700], [880, 760], [990, 770]]) {
        ctx.hop(x, y);
        ctx.cat.trigger('swipe');
        await later(scene, 380);
        ctx.sparkle(x, y - 10);
        ctx.puff(0xbfae8b, 6);
        await later(scene, 160);
      }
      mice(scene, { x: 1000, y: 720 }, { x: 1180, y: 872 }, 3, 0);
      await later(scene, 900);
      ctx.hop(1000, 640);
      ctx.cat.setLocked(false);
    },

    async barn_evict(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(940, 740);
      await later(scene, 260);
      ctx.cat.trigger('swipe');
      ctx.sparkle(1000, 740);
      await later(scene, 420);
      mice(scene, { x: 1000, y: 725 }, { x: 1190, y: 880 }, 3, 0);
      await later(scene, 1100);
      ctx.cat.setLocked(false);
    },

    async barn_occupy(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(1010, 745);
      await later(scene, 240);
      scene.tweens.add({ targets: ctx.cat.sprite, scaleX: 1.08, scaleY: 0.92, duration: 300, yoyo: true });
      mice(scene, { x: 1000, y: 725 }, { x: 1120, y: 300 }, 3, 0);
      await later(scene, 1200);
      ctx.hop(1010, 660);
      ctx.cat.setLocked(false);
    },
  },
};
