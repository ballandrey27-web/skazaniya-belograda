/**
 * Живой мир комнат: дыхание, перенос веса, кивки, моргание, шивер,
 * блуждание и клевание.
 *
 * Каждый персонаж — это внешний контейнер (его двигают катсцены по
 * x/y/angle/scale) и внутренний `body` в точке (0, 0). Все idle-твины
 * вешаются только на `body`, поэтому не спорят с катсценами за свойства.
 *
 * Модуль намеренно не импортирует Phaser: всё идёт через объект сцены,
 * как и в decor.js.
 */

function alive(target) {
  return !!target && target.active !== false && !!target.scene;
}

/** Дыхание: контейнер мягко расширяется и сжимается от точки у лап. */
export function breathe(scene, body, { amp = 0.012, dur = 2400 } = {}) {
  scene.tweens.add({
    targets: body,
    scaleX: { from: 1 - amp, to: 1 + amp },
    scaleY: { from: 1 + amp * 0.6, to: 1 - amp * 0.6 },
    duration: dur,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
    delay: Math.random() * dur,
  });
  return body;
}

/** Мягкое покачивание корпуса вокруг точки у лап. */
export function sway(scene, body, { amount = 1.2, dur = 4200 } = {}) {
  scene.tweens.add({
    targets: body,
    angle: { from: -amount, to: amount },
    duration: dur,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
    delay: Math.random() * dur,
  });
  return body;
}

/** Перенос веса с лапы на лапу: медленное смещение корпуса вбок. */
export function weightShift(scene, body, { amount = 1.4, dur = 5200 } = {}) {
  scene.tweens.add({
    targets: body,
    x: { from: -amount, to: amount },
    duration: dur,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
    delay: Math.random() * dur,
  });
  return body;
}

/** Мелкое подпрыгивание/покачивание по вертикали: мыши, шаг, дыхание мелких. */
export function bob(scene, body, { amount = 1.2, dur = 2400 } = {}) {
  scene.tweens.add({
    targets: body,
    y: { from: 0, to: -amount },
    duration: dur,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
    delay: Math.random() * dur,
  });
  return body;
}

/**
 * Моргание: поверх глаз кладутся веки цвета кожи/шерсти и на миг закрываются.
 * `eyes` — координаты в системе body: { x, y, w, h }.
 */
export function blink(scene, body, eyes = [], color = 0xc9a87a, { min = 2400, max = 6200 } = {}) {
  if (!eyes.length) return null;
  const lids = scene.add.graphics();
  for (const eye of eyes) {
    lids.fillStyle(color, 1);
    lids.fillEllipse(eye.x, eye.y, eye.w ?? 9, eye.h ?? 6);
  }
  lids.setAlpha(0);
  body.add(lids);

  const loop = () => {
    if (!alive(body)) return;
    scene.time.delayedCall(min + Math.random() * (max - min), () => {
      if (!alive(body)) return;
      scene.tweens.add({
        targets: lids,
        alpha: { from: 0, to: 0.94 },
        duration: 70,
        hold: 30,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: () => {
          lids.setAlpha(0);
          loop();
        },
      });
    });
  };
  loop();
  return lids;
}

/** Шивер: промокший или замёрзший человек мелко дрожит. */
export function shiver(scene, body, { amp = 1.1, min = 700, max = 2600 } = {}) {
  const loop = () => {
    if (!alive(body)) return;
    scene.time.delayedCall(min + Math.random() * (max - min), () => {
      if (!alive(body)) return;
      scene.tweens.add({
        targets: body,
        x: { from: -amp, to: amp },
        duration: 55,
        yoyo: true,
        repeat: 5,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          body.x = 0;
          loop();
        },
      });
    });
  };
  loop();
  return body;
}

/** Редкий кивок: человеческая фигура на миг склоняет голову-корпус и выпрямляется. */
export function nod(scene, body, { amount = 3.5, min = 2600, max = 6200 } = {}) {
  const loop = () => {
    if (!alive(body)) return;
    scene.time.delayedCall(min + Math.random() * (max - min), () => {
      if (!alive(body)) return;
      scene.tweens.add({
        targets: body,
        angle: amount,
        duration: 190,
        yoyo: true,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          body.angle = 0;
          loop();
        },
      });
    });
  };
  loop();
  return body;
}

/**
 * Блуждание животного: короткие шаги в пределах пятна вокруг родной точки.
 * Двигается внешний контейнер, поэтому блуждать можно только там, где нет
 * катсценовых твинов по x/y.
 */
export function wander(scene, sprite, { x = sprite.x, y = sprite.y, rx = 40, ry = 24, min = 900, max = 3000 } = {}) {
  const loop = () => {
    if (!alive(sprite)) return;
    scene.time.delayedCall(min + Math.random() * (max - min), () => {
      if (!alive(sprite)) return;
      scene.tweens.add({
        targets: sprite,
        x: x + (Math.random() * 2 - 1) * rx,
        y: y + (Math.random() * 2 - 1) * ry,
        duration: 560 + Math.random() * 900,
        ease: 'Sine.easeInOut',
        onUpdate: () => sprite.setDepth(Math.round(sprite.y)),
        onComplete: loop,
      });
    });
  };
  loop();
  return sprite;
}

/** Клевание: птица наклоняется к земле и выпрямляется, иногда два-три раза подряд. */
export function peck(scene, body, { amount = 11, min = 1500, max = 4200 } = {}) {
  const loop = () => {
    if (!alive(body)) return;
    scene.time.delayedCall(min + Math.random() * (max - min), () => {
      if (!alive(body)) return;
      scene.tweens.add({
        targets: body,
        angle: amount,
        duration: 110,
        yoyo: true,
        repeat: 1 + Math.floor(Math.random() * 2),
        ease: 'Quad.easeIn',
        onComplete: () => {
          body.angle = 0;
          loop();
        },
      });
    });
  };
  loop();
  return body;
}

/** Живой человек: дыхание, перенос веса, редкий кивок и моргание. */
export function alivePerson(scene, body, { eyes = null, skin = 0xc9a87a, shift = 1.4, doNod = true } = {}) {
  breathe(scene, body, { amp: 0.01, dur: 2600 + Math.random() * 600 });
  weightShift(scene, body, { amount: shift, dur: 4600 + Math.random() * 1400 });
  if (eyes) blink(scene, body, eyes, skin);
  if (doNod) nod(scene, body, { amount: 3.5 });
  return body;
}

/** Живой зверь: дыхание, покачивание корпуса и моргание. */
export function aliveBeast(scene, body, { eyes = null, fur = 0x8a8578, amp = 0.018, swayAmount = 1.1 } = {}) {
  breathe(scene, body, { amp, dur: 1500 + Math.random() * 500 });
  sway(scene, body, { amount: swayAmount, dur: 3200 + Math.random() * 1400 });
  if (eyes) blink(scene, body, eyes, fur, { min: 2800, max: 6800 });
  return body;
}

/** Живая птица: дыхание, клевание и моргание. */
export function aliveBird(scene, body, { eyes = null, feather = 0x9aa4aa, amp = 0.02 } = {}) {
  breathe(scene, body, { amp, dur: 1400 + Math.random() * 400 });
  if (eyes) blink(scene, body, eyes, feather, { min: 1600, max: 4200 });
  peck(scene, body, { amount: 10 + Math.random() * 4 });
  return body;
}

/** Промокший человек: дыхание и озноб. */
export function aliveWet(scene, body, { amp = 0.012 } = {}) {
  breathe(scene, body, { amp, dur: 2100 + Math.random() * 400 });
  shiver(scene, body, { amp: 1.2, min: 600, max: 2000 });
  return body;
}

/** Идущий человек: дыхание и шаговое покачивание корпуса. */
export function aliveWalker(scene, body) {
  breathe(scene, body, { amp: 0.008, dur: 1200 });
  bob(scene, body, { amount: 1.6, dur: 320 });
  return body;
}
