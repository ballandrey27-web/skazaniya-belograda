import Phaser from 'phaser';

const C = Phaser.Input.Keyboard.KeyCodes;

function pair(kb, a, b) {
  const first = kb.addKey(C[a], true, false);
  if (!b) return [first];
  return [first, kb.addKey(C[b], true, false)];
}

const isDown = (keys) => keys.some((key) => key.isDown);
const justDown = (keys) => keys.some((key) => Phaser.Input.Keyboard.JustDown(key));

/**
 * Один снимок ввода на кадр. Возвращает нормализованные оси и разовые нажатия.
 * Клавиши: WASD/стрелки, Shift — бег, Ctrl — крадучись,
 * Space — прыжок, F — удар лапой, 1–4 — форма, F1 — отладка, R — сброс сейва.
 */
export function createInput(scene) {
  const kb = scene.input.keyboard;
  if (!kb) {
    return {
      x: 0, y: 0,
      run: false, sneak: false,
      jumpPressed: false, swipePressed: false,
      formSlot: -1, nextFormPressed: false,
      debugPressed: false, resetPressed: false,
      update() {},
    };
  }

  const sets = {
    up: pair(kb, 'W', 'UP'),
    down: pair(kb, 'S', 'DOWN'),
    left: pair(kb, 'A', 'LEFT'),
    right: pair(kb, 'D', 'RIGHT'),
    run: pair(kb, 'SHIFT'),
    sneak: pair(kb, 'CTRL'),
    jump: pair(kb, 'SPACE'),
    swipe: pair(kb, 'F'),
    nextForm: pair(kb, 'F2'),
    debug: pair(kb, 'F1'),
    reset: pair(kb, 'R'),
  };

  const formKeys = [C.ONE, C.TWO, C.THREE, C.FOUR]
    .map((code) => kb.addKey(code, true, false));

  const state = {
    x: 0,
    y: 0,
    run: false,
    sneak: false,
    jumpPressed: false,
    swipePressed: false,
    formSlot: -1,
    nextFormPressed: false,
    debugPressed: false,
    resetPressed: false,

    update() {
      const x = (isDown(sets.right) ? 1 : 0) - (isDown(sets.left) ? 1 : 0);
      const y = (isDown(sets.down) ? 1 : 0) - (isDown(sets.up) ? 1 : 0);

      this.x = x;
      this.y = y;
      this.run = isDown(sets.run);
      this.sneak = isDown(sets.sneak);
      this.jumpPressed = justDown(sets.jump);
      this.swipePressed = justDown(sets.swipe);
      this.nextFormPressed = justDown(sets.nextForm);
      this.debugPressed = justDown(sets.debug);
      this.resetPressed = justDown(sets.reset);

      this.formSlot = -1;
      formKeys.forEach((key, index) => {
        if (Phaser.Input.Keyboard.JustDown(key)) this.formSlot = index;
      });
    },
  };

  return state;
}
