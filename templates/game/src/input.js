// Управление для компьютера и телефона одним кодом: события pointer работают и с мышью, и с пальцем.
// Клик или тап — идти и бить, зажать и вести — герой идёт за пальцем, стрелки и WASD тоже двигают.

export function bindInput(canvas, G, gfx, api) {
  const I = G.input;
  addEventListener('contextmenu', e => e.preventDefault());        // меню правой кнопки в игре не нужно
  canvas.addEventListener('pointerdown', e => {
    if (G.mode !== 'play') return;
    I.held = true; I.pid = e.pointerId; I.px = e.clientX; I.py = e.clientY; I.downT = performance.now();
    const p = gfx.groundAt(I.px, I.py);
    if (p) api.click(p);
  });
  canvas.addEventListener('pointermove', e => { if (I.held && e.pointerId === I.pid) { I.px = e.clientX; I.py = e.clientY; } });
  const up = e => { if (e.pointerId === I.pid) I.held = false; };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); gfx.zoomBy(e.deltaY > 0 ? 1.08 : 0.93); }, { passive: false });
  const MOVE = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', e => {
    if (MOVE[e.code]) { I[MOVE[e.code]] = 1; e.preventDefault(); return; }     // preventDefault: страница сайта не должна прокручиваться
    if (e.repeat || G.mode !== 'play') return;
    if (e.code === 'KeyQ' || e.code === 'Space') { e.preventDefault(); api.cast(); }
  });
  addEventListener('keyup', e => { if (MOVE[e.code]) I[MOVE[e.code]] = 0; });
  addEventListener('blur', () => { I.up = I.down = I.left = I.right = 0; I.held = false; });   // окно потеряло фокус: клавиши «отпущены»
}

// Каждый кадр: зажатый палец ведёт героя, клавиши задают направление
export function applyInput(G, gfx) {
  const I = G.input, h = G.hero;
  if (G.mode !== 'play' || !h || !h.alive) return;
  if (I.held && performance.now() - I.downT > 180) {
    const p = gfx.groundAt(I.px, I.py);
    if (p) { h.moveTo = p; h.target = null; }
  }
  const kx = I.right - I.left, kz = I.down - I.up;
  if (kx || kz) {
    const d = Math.hypot(kx, kz);
    h.moveTo = { x: h.x + kx / d * 2, z: h.z + kz / d * 2 }; h.target = null; I.keys = true;
  } else if (I.keys) { I.keys = false; h.moveTo = null; }
}
