// Запуск: загрузка, сборка мира, главный цикл.
import { VIEW } from './data.js';
import { G, startRun, update, click, cast, buildWorld } from './game.js';
import { bindInput, applyInput } from './input.js';
import { initAudio, preloadVoices, setMuted, isMuted } from './audio.js';
import { ui } from './ui.js';

const canvas = document.getElementById('c');
const qs = new URLSearchParams(location.search);
const flat2d = qs.has('2d') || (VIEW.render === '2d' && !qs.has('3d'));      // адрес с ?2d или ?3d — посмотреть другой вид, не трогая код
const gfx = await import(flat2d ? './gfx2d.js' : './gfx3d.js');
const amb = flat2d ? null : await import('./ambient.js');

gfx.init(canvas);
try {
  await Promise.all([gfx.loadAssets(f => ui.loading(f)), preloadVoices(['start'])]);
} catch (e) {
  document.querySelector('#title .how').textContent = 'Не удалось загрузить игру. Обнови страницу.';
  throw e;
}
buildWorld();
for (const s of G.statics) gfx.addStatic(s.key, s.x, s.z, { yaw: s.yaw, vary: true });
gfx.finishStatics();
if (amb) amb.init(G.statics);
bindInput(canvas, G, gfx, { click, cast });
ui.ability(cast);
ui.mute(!isMuted(), () => { setMuted(!isMuted()); ui.mute(!isMuted()); });
ui.ready(() => { initAudio(); startRun(); });

// Один шаг игры. Логика не зависит от частоты кадров: ей передаётся прошедшее время.
function step(dt) {
  applyInput(G, gfx);
  update(dt);
  if (amb) amb.update(dt, G);
  ui.update(G);
}

let last = performance.now();
function frame(t) {
  const real = (t - last) / 1000, dt = Math.min(0.05, real);     // длинная пауза (вкладку прятали) не превращается в один огромный шаг
  last = t;
  if (G.mode === 'play') gfx.perfTick(real);
  step(dt);
  gfx.render(G, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Для проверок из консоли браузера. Вкладка в фоне почти не рисует кадры, поэтому игру шагают руками:
//   __game.run(5)  — прожить 5 секунд игры и нарисовать кадр;  __game.G — всё состояние
window.__game = {
  G, gfx, startRun, click, cast,
  update: step,
  render: () => gfx.render(G, 0),
  run(seconds, dt = 1 / 30) { for (let i = 0, n = Math.round(seconds / dt); i < n; i++) step(dt); gfx.render(G, dt); return G.mode; },
};
