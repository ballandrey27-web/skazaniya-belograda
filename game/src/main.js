// Запуск: загрузка, сборка мира, переключение зон, диалоги, летопись и главный цикл.
import { VIEW } from './data.js';
import { G, zone, enterZone, startRun, update, click, cast, dash, jump, strikeNearest, selectHero, setShop, buyUpgrade, closeIntro, chooseDialog, talkTo, buildWorld, openJournal, closeJournal, setJournalTab, resetGame, toggleHud, zoneUnlocked } from './game.js';
import { bindInput, applyInput } from './input.js';
import { initAudio, preloadVoices, setMuted, isMuted } from './audio.js';
import { ui } from './ui.js';

addEventListener('error', e => ui.error(e.message || 'Неизвестная ошибка'));
addEventListener('unhandledrejection', e => ui.error(e.reason?.message || String(e.reason || 'Ошибка загрузки')));

const canvas = document.getElementById('c');
const qs = new URLSearchParams(location.search);
const flat2d = qs.has('2d') || (VIEW.render === '2d' && !qs.has('3d'));
const gfx = await import(flat2d ? './gfx2d.js' : './gfx3d.js');
const amb = flat2d ? null : await import('./ambient.js');

gfx.init(canvas);
try {
  await Promise.all([gfx.loadAssets(f => ui.loading(f)), preloadVoices(['hub'])]);
} catch (e) {
  document.querySelector('#title .how').textContent = 'Не удалось загрузить игру. Обнови страницу.';
  throw e;
}

let renderedRev = -1;
function syncWorld() {
  if (renderedRev === G.worldRev) return;
  renderedRev = G.worldRev;
  gfx.clearStatics();
  gfx.setPalette(zone().sky, zone().ground, zone());
  for (const s of G.statics) gfx.addStatic(s.key, s.x, s.z, { yaw: s.yaw, vary: s.vary !== false, label: s.label });
  gfx.finishStatics(G);
  if (amb) amb.init(G.statics);
}

buildWorld(0);
syncWorld();
ui.renderIntro();
ui.renderHeroSelect(G.save.heroId, id => selectHero(id));
bindInput(canvas, G, gfx, { click, cast, dash, jump, toggleHud });
ui.bindActions({
  onCast: cast,
  onDash: dash,
  onJump: jump,
  onAttack: strikeNearest,
  onOpenShop: () => setShop(true),
  onCloseShop: () => setShop(false),
  onEnterGate: () => { setShop(false); if (G.hero && zone().waystone) { G.hero.moveTo = { x: zone().waystone.x, z: zone().waystone.z }; } },
  onBuy: key => buyUpgrade(key),
  onCloseIntro: closeIntro,
  onChooseDialog: idx => chooseDialog(idx),
  onOpenJournal: () => openJournal(G.journalTab || 'story'),
  onCloseJournal: closeJournal,
  onJournalTab: tab => setJournalTab(tab),
  onToggleHud: toggleHud,
});
ui.mute(!isMuted(), () => { setMuted(!isMuted()); ui.mute(!isMuted()); });
document.getElementById('reset').onclick = () => resetGame();
ui.ready(
  () => { initAudio(); startRun(0); },
  () => { initAudio(); startRun(1); },
  zoneUnlocked(4) ? () => { initAudio(); startRun(4); } : null,
);

addEventListener('keydown', e => {
  if (G.mode !== 'play') return;
  if (e.code === 'KeyJ' || e.code === 'Tab') {
    e.preventDefault();
    if (G.journalOpen) closeJournal(); else openJournal();
  } else if (e.code === 'Escape' && G.journalOpen) closeJournal();
});

function step(dt) {
  applyInput(G, gfx);
  update(dt);
  syncWorld();
  if (amb) amb.update(dt, G);
  ui.update(G);
}

let last = performance.now();
function frame(t) {
  const real = (t - last) / 1000, dt = Math.min(0.05, real);
  last = t;
  if (G.mode === 'play') gfx.perfTick(real);
  step(dt);
  gfx.render(G, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = {
  G, gfx, startRun, click, cast, dash, jump, buyUpgrade, setShop, talkTo, chooseDialog, toggleHud, enterZone, zone, zoneUnlocked,
  update: step,
  render: () => gfx.render(G, 0),
  run(seconds, dt = 1 / 30) { for (let i = 0, n = Math.round(seconds / dt); i < n; i++) step(dt); gfx.render(G, dt); return G.mode; },
};
