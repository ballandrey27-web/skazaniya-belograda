import Phaser from 'phaser';
import { ANIMS, DIRS, LOOPING } from '../cat/forms.js';

const params = new URLSearchParams(window.location.search);

/**
 * Boot: читает манифест прототипа, догружает нужные формы кота,
 * собирает анимации вида `<форма>-<анимация>-<направление>`.
 *
 * ?forms=all — тянет все четыре формы (для отладки), иначе только кота.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    this.load.json('manifest', 'assets/chars/manifest.json');
    // Живописный слой: PNG из «Кота-Баюна» для вида за окном.
    for (const [key, file] of [
      ['style-window-house', 'assets/style/window-house.png'],
      ['style-window-tree', 'assets/style/window-tree.png'],
      ['style-window-fence', 'assets/style/window-fence.png'],
      ['style-bush', 'assets/style/bush.png'],
      ['style-flowers', 'assets/style/flowers.png'],
      ['style-bench', 'assets/style/bench.png'],
      ['style-apples', 'assets/style/apples.png'],
      ['style-berries', 'assets/style/berries.png'],
    ]) {
      this.load.image(key, file);
    }

    // Деревня для титульного экрана: PNG из «Кота-Баюна», как в первой игре.
    for (const [key, file] of [
      ['village-house-big', 'assets/style/village/house-big.png'],
      ['village-barn', 'assets/style/village/barn.png'],
      ['village-house-porch', 'assets/style/village/house-porch.png'],
      ['village-house-stone', 'assets/style/village/house-stone.png'],
      ['village-house-small', 'assets/style/village/house-small.png'],
      ['village-well', 'assets/style/village/well.png'],
      ['village-fence', 'assets/style/village/fence.png'],
      ['village-cart', 'assets/style/village/cart.png'],
      ['village-altar', 'assets/style/village/altar.png'],
      ['village-pine', 'assets/style/village/pine.png'],
      ['village-bush-a', 'assets/style/village/bush-a.png'],
      ['village-bush-b', 'assets/style/village/bush-b.png'],
      ['village-flowers-pink', 'assets/style/village/flowers-pink.png'],
    ]) {
      this.load.image(key, file);
    }
    this.load.spritesheet('cat-title', 'assets/style/village/cat-title.png', {
      frameWidth: 96,
      frameHeight: 130,
    });
  }

  create() {
    const manifest = this.cache.json.get('manifest');

    if (!manifest) {
      this.fail('Не найден assets/chars/manifest.json — запустите python tools/build_cat_atlas.py');
      return;
    }

    this.registry.set('manifest', manifest);

    const wanted = params.get('forms') === 'all'
      ? Object.keys(manifest.forms)
      : ['cat'];

    let queued = 0;
    for (const form of wanted) {
      const spec = manifest.forms[form];
      if (!spec) continue;
      for (const anim of ANIMS) {
        const sheet = spec.anims?.[anim];
        if (!sheet) continue;
        const key = `${form}-${anim}`;
        if (this.textures.exists(key)) continue;
        this.load.spritesheet(key, `assets/${sheet.file}`, {
          frameWidth: manifest.cell,
          frameHeight: manifest.cell,
        });
        queued += 1;
      }
    }

    if (queued === 0) {
      this.buildAnimations(wanted, manifest);
      this.startGame(manifest);
      return;
    }

    this.load.once('complete', () => {
      this.buildAnimations(wanted, manifest);
      this.startGame(manifest);
    });
    this.load.once('loaderror', (file) => {
      console.error('[Boot] не загрузился файл', file?.src);
    });
    this.load.start();
  }

  buildAnimations(forms, manifest) {
    for (const form of forms) {
      const spec = manifest.forms[form];
      if (!spec) continue;

      for (const anim of ANIMS) {
        const sheet = spec.anims?.[anim];
        const textureKey = `${form}-${anim}`;
        if (!sheet || !this.textures.exists(textureKey)) continue;

        DIRS.forEach((dir, row) => {
          const animKey = `${form}-${anim}-${dir}`;
          if (this.anims.exists(animKey)) return;

          const frames = [];
          for (let col = 0; col < manifest.framesPerDir; col += 1) {
            frames.push({ key: textureKey, frame: row * manifest.cols + col });
          }

          this.anims.create({
            key: animKey,
            frames,
            frameRate: sheet.fps || 8,
            repeat: LOOPING.has(anim) ? -1 : 0,
            skipMissedFrames: false,
          });
        });
      }
    }

    this.registry.set('formsLoaded', forms);
  }

  startGame(manifest) {
    const loaded = this.registry.get('formsLoaded') ?? ['cat'];
    console.info('[Boot] формы:', loaded.join(', '));
    if (!loaded.includes('cat')) {
      this.fail('Форма «кот» не загрузилась.');
      return;
    }

    const boot = document.getElementById('boot');
    if (boot) {
      boot.classList.add('gone');
      window.setTimeout(() => boot.remove(), 400);
    }

    this.scene.start('Title');
  }

  fail(message) {
    console.error('[Boot]', message);
    const boot = document.getElementById('boot');
    if (boot) {
      boot.innerHTML = `<div class="mark">Первым в дом</div><div class="sub" style="max-width:520px;text-transform:none;letter-spacing:0">${message}</div>`;
    }
  }
}
