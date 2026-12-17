import Phaser from 'phaser';
import { SCENE_IDS, getScene } from '../content/scenes.js';

const MUTED = '#b9a184';
const INK = '#f0e2cc';
const GOLD = '#e8c99a';
const LINE = 0x8a6a46;

const DIALOG = { x: 140, y: 508, width: 1000, height: 156 };

/**
 * Экранный слой: реплики, цель, выбор точкой, карточки, переходы и журнал.
 * Живёт отдельной сценой, чтобы не масштабироваться камерой мира.
 */
export class UIScene extends Phaser.Scene {
  constructor() {
    super('UI');
  }

  create() {
    this.isReady = true;
    this.blocking = false;
    this.dialogActive = false;
    this.titleActive = false;
    this.endActive = false;
    this.journalOpen = false;
    this.choiceOpen = false;
    this.objectiveText = '';

    this.promptText = '';
    this.toastTween = null;

    this.buildStatus();
    this.buildObjective();
    this.buildPrompt();
    this.buildDialog();
    this.buildChoice();
    this.buildTitleCard();
    this.buildEndCard();
    this.buildJournal();
    this.buildToast();
    this.buildFade();

    this.input.keyboard.on('keydown', this.onKey, this);
    this.input.on('pointerdown', this.onPointerDown, this);
    this.events.once('shutdown', () => {
      this.input.keyboard.off('keydown', this.onKey, this);
      this.input.off('pointerdown', this.onPointerDown, this);
    });
  }

  // ------------------------------------------------------------------ каркас

  buildStatus() {
    this.statusLine = this.add.text(24, 22, '', {
      fontFamily: 'Georgia, serif',
      fontSize: '12px',
      color: MUTED,
    });
    this.fpsLine = this.add
      .text(1256, 22, '', { fontFamily: 'Georgia, serif', fontSize: '11px', color: '#8d7860' })
      .setOrigin(1, 0);
    this.hintLine = this.add
      .text(1256, 698, 'J — журнал', { fontFamily: 'Georgia, serif', fontSize: '11px', color: '#6f5b45' })
      .setOrigin(1, 0);
  }

  buildObjective() {
    this.objectiveLabel = this.add
      .text(640, 22, 'ХОЧУ', {
        fontFamily: 'Georgia, serif',
        fontSize: '11px',
        color: '#8d7860',
      })
      .setOrigin(0.5, 0)
      .setVisible(false);
    this.objectiveLine = this.add
      .text(640, 38, '', {
        fontFamily: 'Georgia, serif',
        fontSize: '21px',
        color: GOLD,
        align: 'center',
        wordWrap: { width: 720 },
      })
      .setOrigin(0.5, 0)
      .setVisible(false);
  }

  buildPrompt() {
    this.promptBg = this.add.graphics();
    this.promptLabel = this.add
      .text(640, 486, '', { fontFamily: 'Georgia, serif', fontSize: '15px', color: INK })
      .setOrigin(0.5)
      .setVisible(false);
  }

  buildDialog() {
    this.dialog = this.add.container(0, 0).setDepth(300).setVisible(false);
    const bg = this.add.graphics();
    bg.fillStyle(0x140f0a, 0.95);
    bg.fillRoundedRect(DIALOG.x, DIALOG.y, DIALOG.width, DIALOG.height, 14);
    bg.lineStyle(1, LINE, 0.55);
    bg.strokeRoundedRect(DIALOG.x, DIALOG.y, DIALOG.width, DIALOG.height, 14);
    bg.fillStyle(0x8a6a46, 0.5);
    bg.fillRect(DIALOG.x + 18, DIALOG.y + 46, DIALOG.width - 36, 1);

    this.speakerText = this.add.text(DIALOG.x + 24, DIALOG.y + 16, '', {
      fontFamily: 'Georgia, serif',
      fontSize: '17px',
      color: GOLD,
    });
    this.bodyText = this.add.text(DIALOG.x + 24, DIALOG.y + 60, '', {
      fontFamily: 'Georgia, serif',
      fontSize: '18px',
      color: INK,
      lineSpacing: 7,
      wordWrap: { width: DIALOG.width - 48 },
    });
    this.advanceHint = this.add
      .text(DIALOG.x + DIALOG.width - 24, DIALOG.y + DIALOG.height - 26, 'Пробел ▸', {
        fontFamily: 'Georgia, serif',
        fontSize: '12px',
        color: MUTED,
      })
      .setOrigin(1, 0)
      .setVisible(false);
    this.tweens.add({
      targets: this.advanceHint,
      alpha: { from: 0.35, to: 0.9 },
      duration: 900,
      yoyo: true,
      repeat: -1,
    });

    this.dialog.add([bg, this.speakerText, this.bodyText, this.advanceHint]);
  }

  buildChoice() {
    this.choiceBox = this.add.container(640, 148).setDepth(280).setVisible(false);
    const bg = this.add.graphics();
    bg.fillStyle(0x140f0a, 0.92);
    bg.fillRoundedRect(-330, -38, 660, 76, 14);
    bg.lineStyle(1, 0xa8d8ff, 0.45);
    bg.strokeRoundedRect(-330, -38, 660, 76, 14);
    this.choicePrompt = this.add
      .text(0, -16, '', {
        fontFamily: 'Georgia, serif',
        fontSize: '19px',
        color: INK,
        align: 'center',
        wordWrap: { width: 620 },
      })
      .setOrigin(0.5);
    this.choiceHint = this.add
      .text(0, 16, 'подойди к месту и нажми F', {
        fontFamily: 'Georgia, serif',
        fontSize: '12px',
        color: '#a8d8ff',
      })
      .setOrigin(0.5);
    this.choiceBox.add([bg, this.choicePrompt, this.choiceHint]);
  }

  buildTitleCard() {
    this.titleCardBox = this.add.container(0, 0).setDepth(600).setVisible(false);
    const shade = this.add.rectangle(640, 360, 1280, 720, 0x0b0705, 0.72);
    const card = this.add.graphics();
    card.lineStyle(1, LINE, 0.45);
    card.strokeRect(390, 268, 500, 184);
    this.titleMain = this.add
      .text(640, 320, '', { fontFamily: 'Georgia, serif', fontSize: '38px', color: INK, align: 'center' })
      .setOrigin(0.5);
    this.titleSub = this.add
      .text(640, 378, '', { fontFamily: 'Georgia, serif', fontSize: '14px', color: MUTED, align: 'center' })
      .setOrigin(0.5);
    this.titleCardBox.add([shade, card, this.titleMain, this.titleSub]);
  }

  buildEndCard() {
    this.endCardBox = this.add.container(0, 0).setDepth(700).setVisible(false);
    const shade = this.add.rectangle(640, 360, 1280, 720, 0x0b0705, 0.92);
    this.endMain = this.add
      .text(640, 300, '', { fontFamily: 'Georgia, serif', fontSize: '40px', color: GOLD, align: 'center' })
      .setOrigin(0.5);
    this.endSub = this.add
      .text(640, 366, '', {
        fontFamily: 'Georgia, serif',
        fontSize: '15px',
        color: MUTED,
        align: 'center',
        wordWrap: { width: 760 },
      })
      .setOrigin(0.5);
    this.endHint = this.add
      .text(640, 470, 'Пробел — в начало', { fontFamily: 'Georgia, serif', fontSize: '13px', color: '#8d7860' })
      .setOrigin(0.5);
    this.endCardBox.add([shade, this.endMain, this.endSub, this.endHint]);
  }

  buildJournal() {
    this.journal = this.add.container(0, 0).setDepth(650).setVisible(false);
    const shade = this.add.rectangle(640, 360, 1280, 720, 0x0b0705, 0.9).setInteractive();
    const frame = this.add.graphics();
    frame.lineStyle(1, LINE, 0.5);
    frame.strokeRoundedRect(280, 150, 720, 430, 14);
    const title = this.add.text(320, 178, 'Журнал', {
      fontFamily: 'Georgia, serif',
      fontSize: '26px',
      color: INK,
    });
    this.journalList = this.add.text(320, 226, '', {
      fontFamily: 'Georgia, serif',
      fontSize: '15px',
      color: MUTED,
      lineSpacing: 10,
    });
    const hint = this.add.text(320, 542, 'J или Esc — закрыть', {
      fontFamily: 'Georgia, serif',
      fontSize: '12px',
      color: '#8d7860',
    });
    this.journal.add([shade, frame, title, this.journalList, hint]);
  }

  buildToast() {
    this.toastBg = this.add.graphics().setDepth(320).setAlpha(0);
    this.toastLabel = this.add
      .text(640, 122, '', {
        fontFamily: 'Georgia, serif',
        fontSize: '16px',
        color: '#1b120b',
        align: 'center',
        wordWrap: { width: 760 },
      })
      .setOrigin(0.5)
      .setDepth(321)
      .setAlpha(0);
  }

  buildFade() {
    this.fadeRect = this.add.rectangle(640, 360, 1280, 720, 0x0b0705, 1).setDepth(1000).setAlpha(1);
  }

  // ------------------------------------------------------------- публичный API

  reset() {
    if (!this.sys.isActive()) return;
    this.finishDialog(false);
    this.hideChoice();
    this.hideCard();
    this.hideEnd();
    this.closeJournal();
    this.setPrompt('');
    this.setObjective('');
    this.setStatus({ title: '', fps: 0 });
    this.blocking = false;
  }

  setStatus({ title, fps } = {}) {
    this.statusLine.setText(title ?? '');
    this.fpsLine.setText(fps ? `${fps} fps` : '');
  }

  setObjective(text) {
    this.objectiveText = text ?? '';
    const visible = Boolean(this.objectiveText);
    this.objectiveLabel.setVisible(visible);
    this.objectiveLine.setText(this.objectiveText).setVisible(visible);
  }

  setPrompt(text) {
    const value = text ?? '';
    if (value === this.promptText) return;
    this.promptText = value;

    this.promptBg.clear();
    if (!value) {
      this.promptLabel.setVisible(false);
      return;
    }

    this.promptLabel.setText(value).setVisible(true);
    const width = Math.max(240, this.promptLabel.width + 44);
    const x = 640 - width / 2;
    const y = 486 - 20;
    this.promptBg.fillStyle(0x140f0a, 0.86);
    this.promptBg.fillRoundedRect(x, y, width, 40, 12);
    this.promptBg.lineStyle(1, 0xc9a778, 0.55);
    this.promptBg.strokeRoundedRect(x, y, width, 40, 12);
  }

  toast(text) {
    if (!text) return;
    this.toastTween?.stop();
    this.toastLabel.setText(text).setAlpha(1).setY(122);
    this.toastBg.clear().setAlpha(1);
    const width = this.toastLabel.width + 52;
    const height = 42;
    this.toastBg
      .fillStyle(0xe8c99a, 0.95)
      .fillRoundedRect(640 - width / 2, 122 - height / 2, width, height, 14);

    this.toastTween = this.tweens.add({
      targets: [this.toastLabel, this.toastBg],
      alpha: 0,
      y: '-=10',
      delay: 1900,
      duration: 520,
      ease: 'Quad.easeIn',
    });
  }

  showChoice(prompt) {
    this.choiceOpen = true;
    this.choicePrompt.setText(prompt ?? '');
    this.choiceBox.setVisible(true);
    this.choiceBox.setAlpha(0);
    this.tweens.add({ targets: this.choiceBox, alpha: 1, duration: 200 });
  }

  hideChoice() {
    this.choiceOpen = false;
    this.choiceBox.setVisible(false);
  }

  // ------------------------------------------------------------------ реплики

  say(line) {
    if (!line?.text) return Promise.resolve();
    return new Promise((resolve) => {
      this.dialogResolve = resolve;
      this.dialogActive = true;
      this.blocking = true;
      this.dialog.setVisible(true);
      this.dialog.setAlpha(0);
      this.tweens.add({ targets: this.dialog, alpha: 1, duration: 140 });

      const think = Boolean(line.think) || !line.who;
      this.speakerText.setText(think ? '' : line.who);
      this.bodyText.setColor(think ? '#cbb79a' : INK);
      this.bodyText.setFontStyle(think ? 'italic' : 'normal');

      this.fullText = line.text;
      this.shownChars = 0;
      this.typing = true;
      this.advanceHint.setVisible(false);
      this.bodyText.setText('');

      this.typeTimer?.remove();
      this.typeTimer = this.time.addEvent({
        delay: 16,
        loop: true,
        callback: () => {
          this.shownChars += 1;
          this.bodyText.setText(this.fullText.slice(0, this.shownChars));
          if (this.shownChars >= this.fullText.length) this.finishTyping();
        },
      });
    });
  }

  finishTyping() {
    this.typeTimer?.remove();
    this.typeTimer = null;
    this.typing = false;
    this.bodyText.setText(this.fullText ?? '');
    this.advanceHint.setVisible(true);
  }

  advance() {
    if (!this.dialogActive) return;
    if (this.typing) {
      this.finishTyping();
      return;
    }
    this.finishDialog(true);
  }

  finishDialog(resolve) {
    this.typeTimer?.remove();
    this.typeTimer = null;
    this.typing = false;
    this.dialogActive = false;
    this.blocking = this.titleActive || this.endActive || this.journalOpen;
    this.dialog.setVisible(false);
    this.advanceHint.setVisible(false);
    this.bodyText.setText('');
    const done = this.dialogResolve;
    this.dialogResolve = null;
    if (resolve && done) done();
  }

  // -------------------------------------------------------------- карточки

  titleCard(text, sub) {
    return new Promise((resolve) => {
      this.titleActive = true;
      this.blocking = true;
      this.titleMain.setText(text ?? '');
      this.titleSub.setText(sub ?? '');
      this.titleCardBox.setVisible(true).setAlpha(0);
      this.tweens.add({ targets: this.titleCardBox, alpha: 1, duration: 240 });

      const finish = () => {
        if (!this.titleActive) return;
        this.titleActive = false;
        this.blocking = this.dialogActive || this.endActive || this.journalOpen;
        this.tweens.add({
          targets: this.titleCardBox,
          alpha: 0,
          duration: 240,
          onComplete: () => {
            this.titleCardBox.setVisible(false);
            resolve();
          },
        });
      };
      this.titleSkip = finish;
      this.time.delayedCall(1700, finish);
    });
  }

  hideCard() {
    this.titleActive = false;
    this.titleSkip = null;
    this.titleCardBox.setVisible(false);
  }

  endCard(text) {
    return new Promise((resolve) => {
      this.endActive = true;
      this.blocking = true;
      this.endMain.setText(text ?? 'Конец');
      const raw = String(text ?? '');
      const actEnd = raw.includes('акта');
      let sub;
      if (raw.includes('акта II')) {
        sub = 'Четырнадцать сцен актов I–II пройдены. Дальше — третий акт и новые дороги кота.';
      } else if (actEnd) {
        sub = 'Восемь сцен акта I пройдены. Дальше — большой сюжет о том, как кот становится своим в доме.';
      } else {
        sub = 'Три первых сцены пройдены. Дальше — большой сюжет о том, как кот становится своим в доме.';
      }
      this.endSub.setText(sub);
      this.endCardBox.setVisible(true).setAlpha(0);
      this.tweens.add({ targets: this.endCardBox, alpha: 1, duration: 320 });
      const finish = () => {
        if (!this.endActive) return;
        this.endActive = false;
        this.blocking = this.dialogActive || this.titleActive || this.journalOpen;
        this.endSkip = null;
        resolve();
      };
      this.endSkip = finish;
      this.time.delayedCall(2800, finish);
    });
  }

  hideEnd() {
    this.endActive = false;
    this.endSkip = null;
    this.endCardBox.setVisible(false);
  }

  // ------------------------------------------------------------------ журнал

  openJournal() {
    const world = window.__pvd?.world;
    const lines = SCENE_IDS.map((id) => {
      const doc = getScene(id);
      const record = world?.scenes?.[id];
      const title = doc?.title ?? id;
      if (!record) return `${id.toUpperCase()}  ·  ${title}  ·  впереди`;
      const branch = (doc?.branches ?? []).find((item) => item.options.some((option) => option.value === record.branch));
      const label = branch?.options.find((option) => option.value === record.branch)?.label;
      return `${id.toUpperCase()}  ·  ${title}  ·  ${label ? `выбор: ${label}` : 'пройдено'}`;
    });
    this.journalList.setText(lines.join('\n'));
    this.journalOpen = true;
    this.blocking = true;
    this.journal.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.journal, alpha: 1, duration: 180 });
  }

  closeJournal() {
    this.journalOpen = false;
    this.blocking = this.dialogActive || this.titleActive || this.endActive;
    this.journal.setVisible(false);
  }

  toggleJournal() {
    if (this.journalOpen) this.closeJournal();
    else this.openJournal();
  }

  // ------------------------------------------------------------------ ввод

  onKey(event) {
    const code = event.code;
    if (code === 'KeyJ' || event.key === 'j' || event.key === 'J' || event.key === 'о' || event.key === 'О') {
      if (this.dialogActive || this.titleActive || this.endActive) return;
      this.toggleJournal();
      return;
    }
    if (code === 'Escape') {
      if (this.journalOpen) this.closeJournal();
      return;
    }
    if (code !== 'Space' && code !== 'Enter') return;

    if (this.journalOpen) {
      this.closeJournal();
      return;
    }
    if (this.endActive) {
      this.time.delayedCall(0, () => this.endSkip?.());
      return;
    }
    if (this.titleActive) {
      this.time.delayedCall(0, () => this.titleSkip?.());
      return;
    }
    if (this.dialogActive) this.advance();
  }

  onPointerDown() {
    if (this.dialogActive) this.advance();
    else if (this.endActive) this.endSkip?.();
    else if (this.titleActive) this.titleSkip?.();
  }

  // ------------------------------------------------------------------ переходы

  fadeOut(ms = 480) {
    return new Promise((resolve) => {
      this.fadeRect.setDepth(1000).setAlpha(this.fadeRect.alpha);
      this.tweens.add({
        targets: this.fadeRect,
        alpha: 1,
        duration: ms,
        ease: 'Quad.easeIn',
        onComplete: resolve,
      });
    });
  }

  fadeIn(ms = 360) {
    return new Promise((resolve) => {
      this.fadeRect.setAlpha(1);
      this.tweens.add({
        targets: this.fadeRect,
        alpha: 0,
        duration: ms,
        ease: 'Quad.easeOut',
        onComplete: resolve,
      });
    });
  }
}
