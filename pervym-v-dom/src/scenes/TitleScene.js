import Phaser from 'phaser';
import { clearSave, loadSave } from '../save/SaveStore.js';
import { getScene, SCENE_IDS } from '../content/scenes.js';

const INK = '#f0e2cc';
const MUTED = '#b9a184';
const GOLD = '#e8c99a';

const params = new URLSearchParams(window.location.search);

/**
 * Титульный экран: продолжить, новая игра, управление.
 * Никакой игры здесь нет — только вход в срез.
 */
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    this.items = [];
    this.index = 0;
    this.mode = 'menu';
    this.confirmUntil = 0;
    this.busy = false;

    this.buildBackdrop();
    this.buildTitle();

    const save = loadSave();
    this.save = save;
    this.menuItems = [];
    if (save) {
      this.menuItems.push({
        id: 'continue',
        label: 'Продолжить',
        note: getScene(save.scene) ? `${save.scene.toUpperCase()} · ${getScene(save.scene).title}` : save.scene,
      });
    }
    this.menuItems.push({ id: 'new', label: save ? 'Новая игра' : 'Начать' });
    this.menuItems.push({ id: 'controls', label: 'Управление' });

    this.buildMenu();
    this.buildFooter();
    this.buildControlsPanel();

    this.input.keyboard.on('keydown', this.onKey, this);
    this.input.on('pointermove', this.onPointerMove, this);
    this.input.on('pointerdown', this.onPointerDown, this);
    this.events.once('shutdown', () => {
      this.input.keyboard.off('keydown', this.onKey, this);
      this.input.off('pointermove', this.onPointerMove, this);
      this.input.off('pointerdown', this.onPointerDown, this);
    });

    this.refresh();
    this.cameras.main.fadeIn(420, 9, 14, 7);
    window.__pvd.ready = true;
    window.__pvd.mode = 'title';
    window.__pvd.scene = this;
    console.info('[Title] готов, сейв:', save ? save.scene : 'нет');

    if (params.get('fresh') === '1') clearSave();
    const requested = params.get('scene');
    if (requested && getScene(requested)) {
      this.time.delayedCall(60, () => this.startGame(requested, false));
    }
  }

  buildBackdrop() {
    this.add.rectangle(640, 360, 1280, 720, 0x0b1008);
    this.drawVillage();
    this.drawLight();
    this.drawVignette();
  }

  drawVillage() {
    const field = this.add.graphics().setDepth(-100);
    field.fillStyle(0x4b6132, 1);
    field.fillEllipse(660, 500, 1780, 900);
    field.fillStyle(0x567039, 0.85);
    field.fillEllipse(640, 520, 1540, 760);
    field.fillStyle(0x5f7d3f, 0.5);
    field.fillEllipse(620, 470, 1200, 560);
    for (let i = 0; i < 40; i += 1) {
      const x = 80 + Math.random() * 1140;
      const y = 200 + Math.random() * 500;
      field.fillStyle(i % 2 ? 0x678548 : 0x4d6433, 0.16);
      field.fillEllipse(x, y, 90 + Math.random() * 170, 26 + Math.random() * 40);
    }

    // тропинки: пятна одинакового цвета сливаются в дорогу
    const paths = this.add.graphics().setDepth(-60);
    const road = (points, r) => {
      for (const [x, y] of points) {
        paths.fillStyle(0x9c8154, 0.55);
        paths.fillCircle(x, y, r);
      }
    };
    road([[770, 760], [745, 690], [712, 620], [685, 555], [665, 500], [655, 462]], 62);
    road([[645, 470], [575, 502], [500, 535], [430, 565], [372, 588]], 42);
    road([[665, 470], [745, 505], [830, 540], [905, 570], [960, 592]], 42);
    road([[655, 455], [660, 410], [668, 360], [676, 316]], 34);
    for (const [x, y] of [[745, 690], [712, 620], [685, 555], [665, 500], [575, 502], [500, 535], [745, 505], [830, 540]]) {
      paths.fillStyle(0xc2a976, 0.18);
      paths.fillCircle(x, y, 30);
    }

    // дальний лес за домами
    for (const [x, y, s, key] of [
      [90, 205, 1.35, 'style-window-tree'], [220, 185, 1.1, 'village-pine'],
      [420, 175, 1.25, 'village-pine'], [560, 165, 1.05, 'style-window-tree'],
      [820, 168, 1.2, 'style-window-tree'], [930, 180, 1.3, 'village-pine'],
      [1150, 190, 1.4, 'style-window-tree'], [1240, 170, 1.6, 'village-pine'],
    ]) {
      this.add.image(x, y, key).setOrigin(0.5, 1).setScale(s).setDepth(y - 120).setTint(0x4a5f36);
    }

    // дома и реквизит: позиция — точка у земли
    const put = (key, x, y, scale = 1, flip = false) => {
      const img = this.add.image(x, y, key).setOrigin(0.5, 1).setScale(scale).setDepth(y);
      if (flip) img.setFlipX(true);
      return img;
    };
    put('village-house-big', 258, 320, 1.12);
    put('village-barn', 1038, 306, 1.08, true);
    put('village-altar', 690, 250, 0.95);
    put('village-house-stone', 282, 566, 1.08);
    put('village-house-porch', 1040, 566, 1.04, true);
    put('village-house-small', 78, 700, 0.98);
    put('village-well', 642, 470, 0.8);
    put('village-cart', 434, 646, 0.98);
    put('village-fence', 168, 712, 1);
    put('village-fence', 1110, 704, 0.9, true);
    put('village-fence', 560, 724, 0.62, true);

    for (const [key, x, y, s] of [
      ['style-bush', 560, 532, 1], ['village-bush-a', 802, 574, 0.9],
      ['village-bush-b', 330, 668, 0.95], ['style-bush', 1006, 664, 0.85],
      ['village-bush-a', 900, 690, 0.7], ['village-bush-b', 540, 690, 0.8],
      ['village-flowers-pink', 528, 606, 0.85], ['village-flowers-pink', 872, 628, 0.8],
      ['style-flowers', 356, 632, 0.8], ['village-flowers-pink', 1176, 648, 0.75],
      ['style-flowers', 84, 560, 0.85], ['village-bush-a', 1206, 470, 0.9],
    ]) {
      this.add.image(x, y, key).setOrigin(0.5, 1).setScale(s).setDepth(y);
    }

    // кот-баюн на двух лапах
    if (!this.anims.exists('cat-title-idle')) {
      this.anims.create({
        key: 'cat-title-idle',
        frames: this.anims.generateFrameNumbers('cat-title', { start: 0, end: 5 }),
        frameRate: 4,
        repeat: -1,
      });
    }
    this.add.ellipse(966, 660, 126, 26, 0x0c1208, 0.38).setDepth(897);
    this.titleCat = this.add
      .sprite(966, 652, 'cat-title', 0)
      .setOrigin(0.5, 0.94)
      .setScale(2)
      .setDepth(900);
    this.titleCat.play('cat-title-idle');
  }

  drawLight() {
    const glow = this.add.graphics().setDepth(820);
    glow.fillStyle(0xffdf9a, 0.07);
    glow.fillCircle(640, 300, 260);
    glow.fillStyle(0xffe9b8, 0.05);
    glow.fillCircle(640, 300, 160);
    for (let i = 0; i < 24; i += 1) {
      const mote = this.add.circle(
        90 + Math.random() * 1100,
        260 + Math.random() * 400,
        1 + Math.random() * 1.5,
        0xffe3a8,
        0.18,
      ).setDepth(825);
      this.tweens.add({
        targets: mote,
        y: mote.y - 30 - Math.random() * 30,
        alpha: { from: 0.05, to: 0.28 },
        duration: 3800 + Math.random() * 4200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  drawVignette() {
    const vig = this.add.graphics().setDepth(850);
    vig.fillStyle(0x060a05, 0.5);
    vig.fillEllipse(-40, -40, 520, 420);
    vig.fillEllipse(1320, -40, 520, 420);
    vig.fillEllipse(-40, 760, 620, 480);
    vig.fillEllipse(1320, 760, 620, 480);
    vig.fillStyle(0x060a05, 0.22);
    vig.fillRect(0, 0, 1280, 90);
    vig.fillRect(0, 664, 1280, 56);
    vig.fillStyle(0x060a05, 0.16);
    vig.fillRect(0, 0, 1280, 170);
  }

  buildTitle() {
    this.add.ellipse(640, 118, 800, 200, 0x0a0f07, 0.3).setDepth(990);
    this.add
      .text(640, 54, 'ПЕРВЫМ В ДОМ', { fontFamily: 'Georgia, serif', fontSize: '54px', color: '#f0d9a8' })
      .setOrigin(0.5, 0)
      .setLetterSpacing?.(5)
      .setShadow(0, 4, '#0a0705', 10)
      .setDepth(1000);
    this.add
      .text(640, 124, 'кошачья история в пяти действиях', {
        fontFamily: 'Georgia, serif',
        fontSize: '15px',
        color: MUTED,
      })
      .setOrigin(0.5, 0)
      .setShadow(0, 2, '#0a0705', 6)
      .setDepth(1000);
    this.add
      .text(640, 148, 'срез 01–03 · «Белое в синем»', {
        fontFamily: 'Georgia, serif',
        fontSize: '13px',
        color: '#c6ae8e',
      })
      .setOrigin(0.5, 0)
      .setShadow(0, 2, '#0a0705', 6)
      .setDepth(1000);
    this.add.rectangle(640, 178, 300, 2, 0x8a6a46, 0.8).setDepth(1000);
  }

  buildMenu() {
    const cx = 640;
    const width = 420;
    const height = 58;
    const startY = 236;
    this.menuItems.forEach((item, index) => {
      const y = startY + index * 68;
      const card = this.add
        .rectangle(cx, y, width, height, 0x0d140b, 0.5)
        .setStrokeStyle(1, 0x8a6a46, 0.3)
        .setDepth(1000)
        .setInteractive({ useHandCursor: true });
      const label = this.add
        .text(cx - width / 2 + 26, y, item.label, { fontFamily: 'Georgia, serif', fontSize: '23px', color: INK })
        .setOrigin(0, 0.5)
        .setDepth(1001);
      const note = this.add
        .text(cx + width / 2 - 26, y, item.note ?? '', {
          fontFamily: 'Georgia, serif',
          fontSize: '12px',
          color: '#8d7860',
        })
        .setOrigin(1, 0.5)
        .setDepth(1001);
      card.on('pointerover', () => {
        this.index = index;
        this.refresh();
      });
      card.on('pointerdown', () => {
        this.index = index;
        this.activate();
      });
      this.items.push({ ...item, card, label, note, zone: card });
    });
  }

  buildFooter() {
    this.footer = this.add
      .text(640, 688, 'W / S — выбор    Пробел — войти', {
        fontFamily: 'Georgia, serif',
        fontSize: '13px',
        color: '#a89477',
      })
      .setOrigin(0.5, 0)
      .setDepth(1000)
      .setShadow(0, 2, '#0a0705', 5);
    this.stats = this.add
      .text(1240, 688, '', { fontFamily: 'Georgia, serif', fontSize: '13px', color: '#a89477' })
      .setOrigin(1, 0)
      .setDepth(1000)
      .setShadow(0, 2, '#0a0705', 5);
  }

  buildControlsPanel() {
    this.panel = this.add.container(0, 0).setVisible(false).setDepth(2000);
    const bg = this.add.rectangle(640, 360, 1280, 720, 0x0b0705, 0.94).setInteractive();
    const frame = this.add.graphics();
    frame.lineStyle(1, 0x8a6a46, 0.5);
    frame.strokeRoundedRect(240, 130, 800, 460, 16);
    const title = this.add.text(300, 172, 'Управление', {
      fontFamily: 'Georgia, serif',
      fontSize: '30px',
      color: INK,
    });
    const lines = [
      ['WASD / стрелки', 'идти'],
      ['Shift', 'бежать'],
      ['Ctrl', 'крадучись'],
      ['Пробел', 'прыжок и продолжение диалога'],
      ['F', 'удар лапой / действие у точки'],
      ['1–4, F2', 'смена формы кота'],
      ['J', 'журнал сцен'],
      ['R', 'сбросить сейв'],
    ];
    const rows = lines.map(([key, what], index) => {
      const y = 232 + index * 38;
      const left = this.add.text(300, y, key, {
        fontFamily: 'Georgia, serif',
        fontSize: '16px',
        color: GOLD,
      });
      const right = this.add.text(520, y, what, {
        fontFamily: 'Georgia, serif',
        fontSize: '16px',
        color: MUTED,
      });
      return [left, right];
    });
    const hint = this.add.text(300, 548, 'Esc или Пробел — назад', {
      fontFamily: 'Georgia, serif',
      fontSize: '13px',
      color: '#8d7860',
    });
    this.panel.add([bg, frame, title, ...rows.flat(), hint]);
  }

  refresh() {
    this.items.forEach((item, index) => {
      const active = index === this.index;
      item.label.setColor(active ? GOLD : INK);
      item.card.setFillStyle(active ? 0x241a10 : 0x0d140b, active ? 0.82 : 0.5);
      item.card.setStrokeStyle(active ? 2 : 1, active ? 0xe8c99a : 0x8a6a46, active ? 0.85 : 0.3);
      item.note.setColor(active ? GOLD : '#8d7860');
      if (item.id === 'new' && this.confirmUntil > this.time.now) {
        item.label.setText('Точно стереть прогресс?');
        item.label.setColor('#f0b090');
      } else {
        item.label.setText(this.menuItems[index].label);
      }
    });
    const save = this.save;
    this.stats.setText(save ? `сцен пройдено: ${Object.keys(save.world?.scenes ?? {}).length} из ${SCENE_IDS.length}` : '');
  }

  onKey(event) {
    const code = event.code;
    const key = event.key;
    if (this.busy) return;

    if (this.mode === 'controls') {
      if (code === 'Escape' || code === 'Space' || code === 'Enter') this.closeControls();
      return;
    }

    if (code === 'ArrowUp' || code === 'KeyW') {
      this.index = (this.index + this.items.length - 1) % this.items.length;
      this.refresh();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.index = (this.index + 1) % this.items.length;
      this.refresh();
    } else if (code === 'Space' || code === 'Enter' || key === 'Enter') {
      this.activate();
    }
  }

  onPointerMove() {
    // hover уже обработан зонами
  }

  onPointerDown() {
    // клик по зонам уже обработан
  }

  activate() {
    const item = this.items[this.index];
    if (!item || this.busy) return;

    if (item.id === 'controls') {
      this.mode = 'controls';
      this.panel.setVisible(true);
      return;
    }

    if (item.id === 'new' && this.save && this.confirmUntil < this.time.now) {
      this.confirmUntil = this.time.now + 3200;
      this.refresh();
      return;
    }

    if (item.id === 'continue') {
      this.startGame(this.save.scene, false);
      return;
    }

    this.startGame('s01', true);
  }

  closeControls() {
    this.mode = 'menu';
    this.panel.setVisible(false);
  }

  startGame(sceneId, fresh) {
    if (this.busy) return;
    this.busy = true;
    if (fresh) clearSave();
    this.registry.set('startScene', sceneId);
    this.cameras.main.fadeOut(360, 10, 7, 4);
    this.time.delayedCall(380, () => this.scene.start('Play', { sceneId }));
  }
}
