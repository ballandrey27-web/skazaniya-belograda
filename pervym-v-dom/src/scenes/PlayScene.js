import Phaser from 'phaser';
import { CatController } from '../cat/CatController.js';
import { FORM_LABEL, FORMS } from '../cat/forms.js';
import { createInput } from '../core/Input.js';
import { Flow } from '../core/Flow.js';
import { WorldState } from '../core/WorldState.js';
import { getScene, nextSceneId, sceneTitle } from '../content/scenes.js';
import { getRoom } from '../world/rooms/index.js';
import { clearSave, loadSave, writeSave } from '../save/SaveStore.js';

const params = new URLSearchParams(window.location.search);

/** Нейтральный ввод: интерфейс забирает клавиши, кот просто стоит. */
const IDLE = Object.freeze({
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
});

/**
 * Играбельная сцена сюжета: комната, кот, точки и исполнение flow-шагов.
 * Сценарий остаётся в JSON, комната — в src/world/rooms, здесь только клей.
 */
export class PlayScene extends Phaser.Scene {
  constructor() {
    super('Play');
  }

  init(data = {}) {
    this.sceneId = data.sceneId ?? params.get('scene') ?? this.registry.get('startScene') ?? 's01';
    this.ending = false;
    this.finished = false;
    this.finishTarget = null;
    this.begun = false;
    this.wiping = false;
    this.pendingNext = null;
    this.choice = null;
    this.nearPoint = null;
    this.markers = new Map();
  }

  create() {
    const doc = getScene(this.sceneId) ?? getScene('s01');
    this.doc = doc;
    this.sceneId = doc.id;

    const save = loadSave();
    this.world = WorldState.fromSave(save);
    this.world.seed(doc.flags ?? {});
    const sameScene = save?.scene === doc.id;
    this.room = getRoom(doc.location, doc.layout?.room);
    this.flags = this.world.flags;

    const built = this.room.build(this, this);
    this.solids = built.solids;
    this.refs = built.refs;

    const bounds = this.room.bounds;
    this.physics.world.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);

    const spawn = (sameScene && { x: save.x, y: save.y }) || doc.layout?.spawn || this.room.spawn;
    const available = this.registry.get('formsLoaded') ?? ['cat'];
    this.cat = new CatController(this, spawn.x, spawn.y, {
      form: sameScene ? save.form : 'cat',
      availableForms: available,
      onAction: (name) => this.handleCatAction(name),
      onFormChange: (form) => this.ui?.toast(`Форма: ${FORM_LABEL[form] ?? form}`),
    });
    if (this.world.has('s01_bow')) this.cat.setBowtie(true);
    this.physics.add.collider(this.cat.sprite, this.solids);

    this.inputState = createInput(this);
    this.buildMarkers();
    this.setupCamera();

    this.flow = new Flow(this.buildFlowContext());
    this.ui = this.scene.get('UI');
    if (!this.scene.isActive('UI')) {
      // После карточки конца акта UI останавливают. Сбрасываем старый isReady,
      // иначе waitUi примет прошлый экземпляр за готовый и начнёт интро раньше create.
      if (this.ui) this.ui.isReady = false;
      this.scene.launch('UI');
    }

    this.setupPersistence();
    window.__pvd.scene = this;
    window.__pvd.cat = this.cat;
    window.__pvd.world = this.world;
    window.__pvd.flow = this.flow;
    window.__pvd.roomId = this.room.id;
    window.__pvd.mode = 'play';

    this.uiReady = this.waitUi();
    this.begun = false;
    window.__pvd.ready = true;
    console.info('[Play] сцена', this.sceneId, 'комната', this.room.id);

    this.events.once('shutdown', () => {
      this.flow?.cancel();
      this.persist();
      window.removeEventListener('beforeunload', this.beforeUnload);
    });
    this.beforeUnload = () => this.persist();
    window.addEventListener('beforeunload', this.beforeUnload);
  }

  async waitUi() {
    for (let i = 0; i < 60; i += 1) {
      this.ui = this.scene.get('UI');
      if (this.ui?.isReady) break;
      await new Promise((resolve) => this.time.delayedCall(32, resolve));
    }
    if (!this.ui?.isReady) console.warn('[Play] UI не поднялся');
    window.__pvd.ui = this.ui;
    this.ui?.reset?.();
    this.ui?.setObjective?.('');
    this.ui?.setPrompt?.('');
    await this.begin();
    return true;
  }

  async begin() {
    if (this.begun) return;
    this.begun = true;
    this.cameras.main.fadeIn(360, 18, 12, 8);
    await this.ui.fadeIn?.(320);
    const intro = this.doc.flow?.intro ?? [];
    await this.flow.run(intro, `${this.doc.id}:intro`);
  }

  buildFlowContext() {
    return {
      say: async (line) => {
        this.cat.setLocked(true);
        await this.ui.say(line);
        this.cat.setLocked(false);
      },
      wait: (ms) => new Promise((resolve) => {
        if (ms <= 0) resolve();
        else this.time.delayedCall(ms, resolve);
      }),
      titleCard: async (text, sub) => {
        this.cat.setLocked(true);
        await this.ui.titleCard(text, sub);
        this.cat.setLocked(false);
      },
      toast: (text) => this.ui.toast(text),
      objective: (text) => this.ui.setObjective(text),
      setFlags: (patch) => this.world.set(patch),
      addCounter: (name, delta) => this.world.add(name, delta),
      cinematic: (name) => this.playCinematic(name),
      fragment: (name) => this.doc.flow?.fragments?.[name] ?? [],
      resolveIf: (step) => (this.world.has(step.flag) ? step.then : step.else ?? []),
      choice: (step) => this.runChoice(step),
      points: (step) => this.applyPoints(step),
      nextScene: (id) => this.goNext(id),
      endScene: (text) => this.finish(text),
    };
  }

  // ------------------------------------------------------------------ точки

  buildMarkers() {
    const definitions = this.room.points ?? {};
    for (const [id, def] of Object.entries(definitions)) {
      const marker = this.add.container(def.x, def.y - 26).setDepth(9000).setVisible(false);
      const ring = this.add.circle(0, 0, 11, 0xffd79a, 0.16).setStrokeStyle(1.5, 0xffd79a, 0.65);
      const dot = this.add.circle(0, 0, 4, 0xffe9b8, 0.95);
      marker.add([ring, dot]);
      this.tweens.add({
        targets: dot,
        y: -5,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.markers.set(id, { id, def, marker, ring, dot, enabled: false });
    }
  }

  enablePoint(id, kind = 'action') {
    const entry = this.markers.get(id);
    if (!entry) return false;
    entry.enabled = true;
    entry.kind = kind;
    const color = kind === 'choice' ? 0xa8d8ff : 0xffd79a;
    entry.ring.setFillStyle(color, 0.18).setStrokeStyle(1.5, color, 0.7);
    entry.dot.setFillStyle(color, 0.95);
    entry.marker.setVisible(true);
    return true;
  }

  disablePoint(id) {
    const entry = this.markers.get(id);
    if (!entry) return;
    entry.enabled = false;
    entry.marker.setVisible(false);
  }

  applyPoints(step) {
    for (const id of step.enable ?? []) this.enablePoint(id, 'action');
    for (const id of step.disable ?? []) this.disablePoint(id);
  }

  // ------------------------------------------------------------- выбор точкой

  async runChoice(step) {
    const options = (step.options ?? []).filter((option) => this.markers.has(option.point));
    if (!options.length) {
      console.warn('[Play] у выбора нет точек', step.id);
      return;
    }

    this.ui.showChoice(step.prompt);
    for (const option of options) this.enablePoint(option.point, 'choice');

    const picked = await new Promise((resolve) => {
      this.choice = { step, options, resolve };
    });
    this.choice = null;

    this.ui.hideChoice();
    for (const option of options) this.disablePoint(option.point);
    return picked;
  }

  pickChoice(id) {
    const option = this.choice?.options.find((item) => item.point === id);
    if (!option) return;
    const resolve = this.choice.resolve;
    this.choice = null;
    resolve(option);
  }

  // ------------------------------------------------------------- катсцены

  async playCinematic(name) {
    const fn = this.room.cinematics?.[name];
    if (!fn) {
      console.warn('[Play] нет катсцены', name);
      await new Promise((resolve) => this.time.delayedCall(200, resolve));
      return;
    }
    const helpers = {
      cat: this.cat,
      refs: this.refs,
      ui: this.ui,
      sparkle: (x, y) => this.sparkle(x, y),
      puff: (color, count = 5) => this.cat.puff(color, count),
      hop: (x, y) => this.hop(x, y),
    };
    this.ui?.setPrompt?.('');
    await fn(this, helpers);
  }

  hop(x, y) {
    this.cat.warp(x, y);
    this.cat.syncVisuals();
    this.cameras.main.centerOn(x, y);
  }

  // -------------------------------------------------------------- управление

  update(_time, delta) {
    this.inputState.update();

    if (!this.ending) {
      if (this.inputState.resetPressed) {
        this.resetRun();
        return;
      }
      if (this.inputState.formSlot >= 0) {
        const form = FORMS[this.inputState.formSlot];
        if (!this.cat.availableForms.includes(form)) this.ui.toast('Форма не загружена: ?forms=all');
        else if (!this.cat.setForm(form)) this.ui.toast(`Уже ${FORM_LABEL[form] ?? form}`);
      }
      if (this.inputState.nextFormPressed) this.cat.cycleForm(1);
    }

    // Пока идёт реплика, карточка или журнал, кот не должен прыгать и бить лапой:
    // пробел принадлежит интерфейсу, а не коту.
    const input = this.ui?.blocking ? IDLE : this.inputState;
    this.cat.update(input, delta);
    this.nearPoint = this.findNearPoint();
    const line = this.promptFor(this.nearPoint);
    const showPrompt = Boolean(this.choice) || !this.ui?.blocking;
    this.ui?.setPrompt?.(showPrompt ? line : '');

    if (this.ui?.blocking) return;

    this.hudClock = (this.hudClock ?? 0) + delta;
    if (this.hudClock > 240) {
      this.hudClock = 0;
      this.ui?.setStatus?.(this.statusLine());
    }
  }

  statusLine() {
    return {
      title: sceneTitle(this.doc.id),
      fps: Math.round(this.game.loop.actualFps),
      objective: this.ui?.objectiveText ?? '',
    };
  }

  findNearPoint() {
    const feet = this.cat.feet;
    let best = null;
    let bestDistance = Infinity;
    for (const entry of this.markers.values()) {
      if (!entry.enabled) continue;
      const distance = Phaser.Math.Distance.Between(feet.x, feet.y, entry.def.x, entry.def.y);
      if (distance <= (entry.def.radius ?? 80) && distance < bestDistance) {
        best = entry;
        bestDistance = distance;
      }
    }
    return best;
  }

  promptFor(entry) {
    if (!entry) return '';
    return entry.def.hint ?? `F — ${entry.def.label ?? entry.id}`;
  }

  handleCatAction(action) {
    if (action !== 'swipe') return;
    const entry = this.nearPoint;
    const log = (window.__pvd.actionLog ??= []);
    log.push({
      at: Math.round(this.time.now),
      action,
      near: entry?.id ?? null,
      flow: this.flow?.state ?? null,
      busy: Boolean(this.flow?.busy),
      ending: Boolean(this.ending),
      choice: Boolean(this.choice),
      blocked: Boolean(this.ui?.blocking),
    });
    if (log.length > 40) log.shift();

    if (this.choice) {
      if (entry && this.choice.options.some((option) => option.point === entry.id)) {
        this.pickChoice(entry.id);
      }
      return;
    }

    if (this.flow.busy || this.ending) return;
    if (entry) this.interact(entry);
  }

  async interact(entry) {
    const action = this.doc.flow?.interactions?.[entry.id];
    if (!action) {
      this.ui?.toast(entry.def.label ?? 'Здесь пока ничего');
      return;
    }

    if (action.once) this.disablePoint(entry.id);
    this.ui?.setPrompt?.('');
    await this.flow.run(action.steps ?? [], `${this.doc.id}:${entry.id}`);
    if (action.once) this.disablePoint(entry.id);
    this.persist();
  }

  // --------------------------------------------------------------- переходы

  async goNext(id) {
    if (this.ending) return;
    this.ending = true;
    this.persist();
    this.finishScene();

    const target = id ?? nextSceneId(this.doc.id);
    if (!target || !getScene(target)) {
      await this.finish(null);
      return;
    }

    this.pendingNext = target;
    this.ui?.setPrompt?.('');
    await this.ui?.fadeOut?.(460);
    this.scene.restart({ sceneId: target });
  }

  async finish(text) {
    if (this.finished) return;
    this.finished = true;
    this.ending = true;
    // Карточка конца акта сохраняет уже следующую сцену, чтобы «Продолжить»
    // вело в новый акт, а не перезапускало финал предыдущего.
    this.finishTarget = nextSceneId(this.doc.id);
    this.finishScene();
    this.persist();

    if (text) await this.ui.endCard(text);
    else await this.ui.endCard('Конец');
    await this.ui.fadeOut(600);
    this.scene.stop('UI');
    this.scene.start('Title');
  }

  finishScene() {
    const branches = this.doc.branches ?? [];
    const branch = branches
      .map((item) => this.world.get(item.flag))
      .find((value) => value && value !== 'unset') ?? null;
    this.world.completeScene(this.doc.id, branch);
  }

  setupCamera() {
    const zoom = this.doc.layout?.camera?.zoom ?? 1.5;
    const camera = this.cameras.main;
    camera.setBounds(0, 0, this.room.width, this.room.height);
    camera.setZoom(Phaser.Math.Clamp(zoom, 1.2, 2.2));
    camera.startFollow(this.cat.sprite, true, 0.2, 0.2);
    camera.setDeadzone(160, 90);
  }

  sparkle(x, y) {
    for (let i = 0; i < 9; i += 1) {
      const angle = (Math.PI * 2 * i) / 9;
      const star = this.add.circle(x, y, 2.4, 0xffe9b8, 0.95).setDepth(9500);
      this.tweens.add({
        targets: star,
        x: x + Math.cos(angle) * Phaser.Math.Between(20, 42),
        y: y + Math.sin(angle) * Phaser.Math.Between(12, 30) - 12,
        alpha: 0,
        scale: 0.2,
        duration: 560 + i * 22,
        ease: 'Quad.easeOut',
        onComplete: () => star.destroy(),
      });
    }
    this.cameras.main.flash(90, 255, 235, 190, false);
  }

  // ------------------------------------------------------------------- сейв

  setupPersistence() {
    this.persist();
    this.time.addEvent({ delay: 2500, loop: true, callback: () => this.persist() });
  }

  persist() {
    if (this.wiping || !this.cat || !this.world) return;
    writeSave({
      scene: this.pendingNext ?? this.finishTarget ?? this.doc.id,
      form: this.cat.form,
      x: Math.round(this.cat.sprite.x),
      y: Math.round(this.cat.sprite.y),
      flags: this.world.flags,
      world: this.world.snapshot(),
    });
  }

  resetRun() {
    this.wiping = true;
    clearSave();
    this.pendingNext = null;
    this.scene.restart({ sceneId: this.doc.id });
  }
}
