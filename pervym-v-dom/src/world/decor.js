/**
 * Мелкие рисовальщики для комнат. Намеренно не импортируют Phaser:
 * всё идёт через объект сцены, поэтому комнаты можно проверять в тестах.
 */

export const PALETTE = {
  floorA: 0x7a5838,
  floorB: 0x715032,
  seam: 0x46301f,
  wall: 0x4a3421,
  wallDark: 0x392715,
  wood: 0x9a6b43,
  woodDark: 0x6d4527,
  cloth: 0xd8c9a8,
  stove: 0xb3a898,
  stoveTop: 0xcabfb0,
  metal: 0x8c8f92,
  water: 0x5f7f86,
  rug: 0x6d3630,
  ink: 0x3a2a1c,
  paper: 0xf0e2cc,
  straw: 0xc9a55e,
  hay: 0xa8843f,
  grass: 0x5f7d3f,
  grassDark: 0x47612f,
  earth: 0x7b5f3c,
};

export function solid(scene, group, x, y, width, height) {
  const rect = scene.add.rectangle(x, y, width, height, 0xff0000, 0);
  scene.physics.add.existing(rect, true);
  group.add(rect);
  return rect;
}

export function label(scene, x, y, text, options = {}) {
  return scene.add
    .text(x, y, text, {
      fontFamily: 'Georgia, serif',
      fontSize: `${options.size ?? 12}px`,
      color: options.color ?? '#3a2a1c',
    })
    .setOrigin(options.originX ?? 0.5, options.originY ?? 0.5)
    .setAlpha(options.alpha ?? 0.45)
    .setDepth(options.depth ?? 900);
}

export function floor(scene, rect, options = {}) {
  const g = scene.add.graphics().setDepth(options.depth ?? -500);
  const a = options.a ?? PALETTE.floorA;
  const b = options.b ?? PALETTE.floorB;
  g.fillStyle(a, 1);
  g.fillRect(rect.x, rect.y, rect.width, rect.height);

  const plank = options.plank ?? 62;
  for (let row = 0; row * plank < rect.height; row += 1) {
    const y = rect.y + row * plank;
    const h = Math.min(plank, rect.y + rect.height - y);
    g.fillStyle(row % 2 === 0 ? a : b, 1);
    g.fillRect(rect.x, y, rect.width, h);
    g.lineStyle(2, options.seam ?? PALETTE.seam, 0.28);
    g.lineBetween(rect.x, y, rect.x + rect.width, y);

    const offset = row % 2 === 0 ? 150 : 330;
    for (let x = rect.x + offset; x < rect.x + rect.width; x += 380) {
      g.lineStyle(2, options.seam ?? PALETTE.seam, 0.2);
      g.lineBetween(x, y, x, y + h);
    }
  }

  g.lineStyle(3, 0x2c1d12, 0.8);
  g.strokeRect(rect.x, rect.y, rect.width, rect.height);
  return g;
}

export function dust(scene, rect, count = 22, color = 0xffe3a8) {
  for (let i = 0; i < count; i += 1) {
    const x = rect.x + 40 + Math.random() * (rect.width - 80);
    const y = rect.y + 40 + Math.random() * (rect.height - 80);
    const mote = scene.add.circle(x, y, 1 + Math.random() * 1.4, color, 0.16).setDepth(8000);
    scene.tweens.add({
      targets: mote,
      y: y - (18 + Math.random() * 28),
      x: x + (Math.random() * 48 - 24),
      alpha: { from: 0.04, to: 0.2 },
      duration: 4200 + Math.random() * 4800,
      delay: Math.random() * 3000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}

export function glow(scene, x, y, radius, color = 0xffe7b0, alpha = 0.12) {
  const dot = scene.add.circle(x, y, radius, color, alpha);
  scene.tweens.add({
    targets: dot,
    alpha: { from: alpha / 2, to: alpha },
    scale: { from: 0.9, to: 1.12 },
    duration: 1600,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  return dot;
}

export function later(scene, ms) {
  return new Promise((resolve) => scene.time.delayedCall(ms, resolve));
}

export function tween(scene, config) {
  return new Promise((resolve) => {
    scene.tweens.add({ ...config, onComplete: resolve });
  });
}
