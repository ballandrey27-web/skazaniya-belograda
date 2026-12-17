import Phaser from 'phaser';
import { DEFAULT_FORM, DIRS, FORMS, ORIGIN, dirFromVector } from './forms.js';

const SPEED = {
  walk: 94,
  run: 170,
  sneak: 48,
};

const BODY = {
  width: 24,
  height: 14,
  offsetX: 56,
  offsetY: 88,
};

const MODE_LABEL = {
  idle: 'стоит',
  walk: 'шаг',
  run: 'бег',
  sneak: 'крадётся',
  jump: 'прыжок',
  swipe: 'удар',
};

/**
 * Кот: восемь направлений, шаг/бег/крадучись, прыжок и удар лапой.
 * Тело физики — маленький прямоугольник у лап, а не весь кадр 128×128.
 */
export class CatController {
  constructor(scene, x, y, options = {}) {
    this.scene = scene;
    this.form = FORMS.includes(options.form) ? options.form : DEFAULT_FORM;
    this.dir = options.dir && DIRS.includes(options.dir) ? options.dir : 'S';
    this.state = 'idle';
    this.oneshot = null;
    this.oneshotUntil = 0;
    this.animKey = null;
    this.stepAccum = 0;
    this.onAction = options.onAction ?? null;
    this.onFormChange = options.onFormChange ?? null;
    this.availableForms = options.availableForms ?? [DEFAULT_FORM];
    this.locked = false;
    this.bowtie = null;

    this.shadow = scene.add
      .ellipse(x + 2, y + 5, 44, 15, 0x120c08, 0.32)
      .setDepth(y - 4);

    this.sprite = scene.physics.add.sprite(x, y, `${this.form}-idle`, 0);
    this.sprite.setOrigin(ORIGIN.x, ORIGIN.y);
    this.sprite.setDepth(y + 6);
    this.sprite.body.setSize(BODY.width, BODY.height, false);
    this.sprite.body.setOffset(BODY.offsetX, BODY.offsetY);
    this.sprite.body.setCollideWorldBounds(true);
    this.sprite.on('animationcomplete', (anim) => this.handleAnimationComplete(anim));

    this.playState('idle', true);
  }

  get body() {
    return this.sprite.body;
  }

  get feet() {
    return { x: this.sprite.x + 4, y: this.sprite.y + 6 };
  }

  get modeLabel() {
    return MODE_LABEL[this.state] ?? this.state;
  }

  update(input, delta) {
    if (this.locked) {
      this.body.setVelocity(0, 0);
      this.oneshot = null;
      this.state = 'idle';
      this.playState('idle');
      this.syncVisuals();
      return;
    }

    const rawX = input.x;
    const rawY = input.y;

    // Страховка: если анимация удара/прыжка не прислала complete, не залипаем навсегда.
    if (this.oneshot && this.oneshotUntil && this.scene.time.now > this.oneshotUntil) {
      this.oneshot = null;
      this.oneshotUntil = 0;
    }
    const length = Math.hypot(rawX, rawY);
    const moving = length > 0;
    const nx = moving ? rawX / length : 0;
    const ny = moving ? rawY / length : 0;

    let mode = 'walk';
    if (input.sneak) mode = 'sneak';
    else if (input.run) mode = 'run';

    let speed = SPEED[mode];
    if (this.oneshot === 'swipe') speed *= 0.12;
    if (this.oneshot === 'jump') speed *= 0.85;

    this.body.setVelocity(nx * speed, ny * speed);

    if (moving) {
      this.dir = dirFromVector(nx, ny);
      this.stepAccum += (speed * delta) / 1000;
      if (this.stepAccum > (mode === 'sneak' ? 34 : 26)) {
        this.stepAccum = 0;
        this.puff();
      }
    }

    if (input.swipePressed) this.trigger('swipe');
    if (input.jumpPressed) this.trigger('jump');

    if (this.oneshot) {
      this.state = this.oneshot;
    } else {
      this.state = moving ? mode : 'idle';
    }

    this.playState(this.state);
    this.syncVisuals();
  }

  syncVisuals() {
    const feet = this.feet;
    this.sprite.setDepth(feet.y + 1);
    this.shadow.setPosition(this.sprite.x + 2, feet.y);
    this.shadow.setDepth(feet.y - 3);

    const targetScale = this.state === 'sneak' ? 0.82 : this.state === 'run' ? 1.1 : 1;
    const current = this.shadow.scaleX;
    const next = Phaser.Math.Linear(current, targetScale, 0.15);
    this.shadow.setScale(next, next * 0.9);

    if (this.bowtie) {
      this.bowtie.setPosition(this.sprite.x + 1, this.sprite.y - 46);
      this.bowtie.setDepth(this.sprite.depth + 1);
    }
  }

  setLocked(value) {
    this.locked = Boolean(value);
    if (this.locked) {
      this.body.setVelocity(0, 0);
      this.oneshot = null;
      this.oneshotUntil = 0;
      this.state = 'idle';
    }
  }

  /** Полотняный бантик — метка «свой» после S01. */
  setBowtie(on = true) {
    if (!on) {
      this.bowtie?.destroy();
      this.bowtie = null;
      return;
    }
    if (this.bowtie) return;

    const g = this.scene.add.graphics();
    g.fillStyle(0xe7dcc4, 1);
    g.fillTriangle(-2, 0, -16, -8, -16, 8);
    g.fillTriangle(2, 0, 16, -8, 16, 8);
    g.fillStyle(0xcdbf9f, 1);
    g.fillCircle(0, 0, 4);
    g.lineStyle(1, 0x9a8a6c, 0.9);
    g.strokeTriangle(-2, 0, -16, -8, -16, 8);
    g.strokeTriangle(2, 0, 16, -8, 16, 8);
    g.setPosition(this.sprite.x + 1, this.sprite.y - 46);
    g.setDepth(this.sprite.depth + 1);
    this.bowtie = g;
  }

  /** Короткий поклон: голова вниз, хвост вверх. */
  bow() {
    const sprite = this.sprite;
    this.scene.tweens.add({
      targets: sprite,
      angle: -16,
      y: sprite.y + 6,
      duration: 240,
      yoyo: true,
      hold: 320,
      ease: 'Sine.easeInOut',
    });
  }

  trigger(name) {
    if (this.oneshot === 'swipe') return;
    // Удар лапой важнее декоративного прыжка: F должен срабатывать всегда.
    if (this.oneshot === 'jump' && name !== 'swipe') return;
    if (!this.scene.anims.exists(`${this.form}-${name}-${this.dir}`)) return;

    this.oneshot = name;
    this.state = name;
    this.playState(name, true);
    const duration = this.sprite.anims.currentAnim?.duration ?? 600;
    this.oneshotUntil = this.scene.time.now + duration + 400;

    if (name === 'jump') {
      this.scene.tweens.add({
        targets: this.shadow,
        scaleX: 0.62,
        scaleY: 0.62,
        alpha: 0.16,
        duration: 200,
        yoyo: true,
        ease: 'Sine.easeOut',
      });
    }

    if (this.onAction) this.onAction(name, this);
  }

  handleAnimationComplete(anim) {
    if (!this.oneshot) return;
    if (!anim.key.startsWith(`${this.form}-${this.oneshot}-`)) return;
    this.oneshot = null;
    this.oneshotUntil = 0;
    this.state = 'idle';
    this.syncVisuals();
  }

  playState(name, force = false) {
    let key = `${this.form}-${name}-${this.dir}`;
    if (!this.scene.anims.exists(key)) {
      key = `${this.form}-${name}-S`;
      if (!this.scene.anims.exists(key)) return;
    }
    if (this.animKey === key && !force) return;

    this.animKey = key;
    this.sprite.anims.play(key, !force);
  }

  setForm(form) {
    if (!FORMS.includes(form) || form === this.form) return false;
    if (!this.availableForms.includes(form)) return false;
    if (!this.scene.anims.exists(`${form}-idle-S`)) return false;

    const changed = this.form !== form;
    this.form = form;
    this.oneshot = null;
    this.animKey = null;
    this.sprite.anims.stop();
    this.sprite.setTexture(`${form}-idle`, 0);
    this.playState('idle', true);
    this.puff(0x7fd0c0, 10);

    if (changed && this.onFormChange) this.onFormChange(form);
    return changed;
  }

  cycleForm(step = 1) {
    const pool = this.availableForms.length ? this.availableForms : [DEFAULT_FORM];
    const index = pool.indexOf(this.form);
    const next = pool[(index + step + pool.length) % pool.length];
    return this.setForm(next);
  }

  warp(x, y) {
    this.sprite.setPosition(x, y);
    this.body.reset(x, y);
    this.syncVisuals();
  }

  puff(tint = 0xb59a76, count = 5) {
    const feet = this.feet;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const radius = 6 + Math.random() * 8;
      const dot = this.scene.add
        .circle(feet.x, feet.y - 2, 3 + Math.random() * 2, tint, 0.45)
        .setDepth(feet.y - 2);
      this.scene.tweens.add({
        targets: dot,
        x: feet.x + Math.cos(angle) * radius,
        y: feet.y - 2 + Math.sin(angle) * radius * 0.5,
        alpha: 0,
        scale: 0.3,
        duration: 420 + Math.random() * 220,
        ease: 'Quad.easeOut',
        onComplete: () => dot.destroy(),
      });
    }
  }
}
