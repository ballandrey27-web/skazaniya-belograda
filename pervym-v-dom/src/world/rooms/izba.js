import { dust, later, solid, tween } from '../decor.js';
import { paintIzba } from '../paint.js';

const W = 1400;
const H = 960;

/**
 * Изба Агафьи. Сени с крынкой, рубахи на верёвке, таз и корзина.
 * Комната знает свои точки и катсцены, сценарий только называет их.
 */
export const izbaAgafyi = {
  id: 'izba-agafyi',
  title: 'Изба Агафьи',
  width: W,
  height: H,
  bounds: { x: 76, y: 140, width: 1248, height: 728 },
  spawn: { x: 1180, y: 790 },

  build(scene) {
    const solids = scene.physics.add.staticGroup();
    const refs = paintIzba(scene, W, H);

    // Твёрдые тела остаются прежними: меняется только живопись.
    solid(scene, solids, 240, 280, 226, 190);
    solid(scene, solids, 215, 655, 220, 30);
    solid(scene, solids, 200, 800, 160, 88);

    dust(scene, { x: 80, y: 140, width: 1240, height: 740 }, 26);
    return { solids, refs };
  },

  points: {
    shirts: { x: 1080, y: 430, radius: 96, label: 'рубахи и полка', hint: 'F — забраться по рубахам' },
    basin: { x: 700, y: 700, radius: 84, label: 'таз под крынкой', hint: 'F — подкатить таз' },
    basket: { x: 380, y: 540, radius: 84, label: 'корзина для полотенец', hint: 'F — сесть в корзину' },
    choice_lick: { x: 700, y: 640, radius: 62, label: 'лакать до дна', hint: 'F — лакать до дна' },
    choice_share: { x: 1020, y: 700, radius: 62, label: 'сдвинуть крышку', hint: 'F — сдвинуть крышку Пеструшке' },
    choice_half: { x: 480, y: 720, radius: 62, label: 'оставить половину', hint: 'F — оставить половину' },
  },

  cinematics: {
    async climb_shirts(scene, ctx) {
      ctx.cat.setLocked(true);
      const cat = ctx.cat.sprite;
      ctx.hop(1080, 520);
      await later(scene, 320);
      await tween(scene, { targets: cat, y: 400, x: 1040, duration: 620, ease: 'Sine.easeInOut' });
      ctx.puff(0xd7cbb4);
      await later(scene, 260);
      await tween(scene, { targets: cat, x: 880, y: 300, duration: 520, ease: 'Sine.easeInOut' });
      ctx.puff(0xbfd0cc);
      await later(scene, 220);
      await tween(scene, { targets: cat, x: 700, y: 400, duration: 620, ease: 'Sine.easeInOut' });
      ctx.sparkle(700, 372);
      await later(scene, 300);
      ctx.hop(700, 650);
      ctx.cat.setLocked(false);
    },

    async basin_push(scene, ctx) {
      ctx.cat.setLocked(true);
      const basin = ctx.refs.basin;
      ctx.hop(560, 730);
      await later(scene, 260);
      await tween(scene, { targets: basin, x: 700, duration: 900, ease: 'Sine.easeInOut' });
      ctx.puff(0x9aa0a2);
      await later(scene, 220);
      ctx.cat.setLocked(false);
    },

    async basket_lift(scene, ctx) {
      ctx.cat.setLocked(true);
      ctx.hop(380, 560);
      await later(scene, 200);
      scene.tweens.add({ targets: ctx.cat.sprite, scaleX: 0.9, scaleY: 0.92, duration: 180, yoyo: true });
      await later(scene, 420);
      await tween(scene, {
        targets: [ctx.refs.basket, ctx.cat.sprite],
        y: '-=150',
        duration: 900,
        ease: 'Sine.easeInOut',
      });
      ctx.sparkle(700, 372);
      await later(scene, 260);
      ctx.hop(700, 650);
      // корзина не должна висеть в воздухе после прыжка кота
      await tween(scene, {
        targets: ctx.refs.basket,
        y: 512,
        duration: 420,
        ease: 'Bounce.easeOut',
      });
      ctx.cat.setLocked(false);
    },

    async jug_fall(scene, ctx) {
      const jug = ctx.refs.jug;
      // Крынка падает на пол рядом с тазом, а не висит в воздухе у полки.
      ctx.refs.jugGlow?.destroy();
      ctx.refs.jugLabel?.setAlpha(0);
      await tween(scene, { targets: jug, angle: -78, x: 560, y: 672, duration: 520, ease: 'Quad.easeIn' });
      ctx.puff(0xf2f4ef, 8);

      const milk = scene.add.graphics().setDepth(650);
      milk.fillStyle(0xf4f1e4, 0.95);
      const stream = scene.add.ellipse(620, 690, 18, 30, 0xf4f1e4, 0.9).setDepth(650);
      scene.tweens.add({ targets: stream, y: 700, scaleY: 1.8, duration: 420, ease: 'Quad.easeIn' });
      await later(scene, 470);
      stream.destroy();
      milk.destroy();

      ctx.refs.basinMilk.setVisible(true).setAlpha(0.92);
      scene.tweens.add({ targets: ctx.refs.basinMilk, scaleX: 1.06, scaleY: 1.06, duration: 420, yoyo: true });
      ctx.sparkle(700, 700);
      await later(scene, 420);
    },

    async bow(scene, ctx) {
      ctx.cat.setLocked(true);
      await later(scene, 200);
      const shadow = scene.add
        .ellipse(0, 0, 220, 260, 0x1b1208, 0.35)
        .setDepth(9400)
        .setAlpha(0);
      scene.tweens.add({ targets: shadow, alpha: 1, duration: 500 });
      await later(scene, 460);
      ctx.cat.setBowtie(true);
      ctx.cat.bow();
      ctx.sparkle(ctx.cat.sprite.x, ctx.cat.sprite.y - 40);
      await later(scene, 620);
      scene.tweens.add({ targets: shadow, alpha: 0, duration: 500 });
      await later(scene, 480);
      shadow.destroy();
      ctx.cat.setLocked(false);
    },
  },
};
