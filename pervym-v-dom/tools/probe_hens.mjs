// Проверка кур: записываем размах позиции и угла тела, ускорив игровое время.
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9342;
const PROFILE = 'C:/Users/serge/AppData/Local/Temp/opencode/chrome-pvd-hens';

rmSync(PROFILE, { recursive: true, force: true });
mkdirSync(PROFILE, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=1440,900', '--hide-scrollbars', '--mute-audio',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
], { stdio: 'ignore' });

async function target() {
  for (let i = 0; i < 120; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* ждём */ }
    await sleep(300);
  }
  throw new Error('headless Chrome не поднялся');
}

const page = await target();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let seq = 0;
const pending = new Map();
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
function send(method, params = {}) {
  const id2 = ++seq;
  ws.send(JSON.stringify({ id: id2, method, params }));
  return new Promise((resolve) => pending.set(id2, resolve));
}
async function evalJs(expression) {
  const out = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return out.result?.result?.value;
}

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: 'http://127.0.0.1:5174/?scene=s04&forms=all&fresh=1' });
await sleep(9000);

const started = await evalJs(`(() => {
  const s = window.__pvd.scene;
  s.time.timeScale = 4;
  s.tweens.timeScale = 4;
  const hs = s.children.list.filter((o) => o.type === 'Container'
    && o.x > 740 && o.x < 970 && o.y > 720 && o.y < 860
    && o.list?.some((c) => c && c.list));
  const rec = { runs: 0, hens: hs.map((h) => ({
    x0: h.x, y0: h.y, xmin: h.x, xmax: h.x, ymin: h.y, ymax: h.y,
    amin: h.list[0].angle, amax: h.list[0].angle,
  })) };
  window.__rec = rec;
  window.__recIv = setInterval(() => {
    rec.runs += 1;
    hs.forEach((h, i) => {
      const r = rec.hens[i];
      const b = h.list[0];
      r.xmin = Math.min(r.xmin, h.x); r.xmax = Math.max(r.xmax, h.x);
      r.ymin = Math.min(r.ymin, h.y); r.ymax = Math.max(r.ymax, h.y);
      r.amin = Math.min(r.amin, b.angle); r.amax = Math.max(r.amax, b.angle);
    });
  }, 16);
  return { count: hs.length, now: Math.round(s.time.now) };
})()`);

await sleep(7000);
const rec = await evalJs(`(() => { clearInterval(window.__recIv); return window.__rec; })()`);

console.log('started', JSON.stringify(started));
console.log('runs', rec?.runs);
for (const [i, r] of (rec?.hens ?? []).entries()) {
  const dx = +(r.xmax - r.xmin).toFixed(1);
  const dy = +(r.ymax - r.ymin).toFixed(1);
  const da = +(r.amax - r.amin).toFixed(1);
  console.log(`hen${i}: dx=${dx} dy=${dy} dAngle=${da} ${(dx > 1 || dy > 1) ? 'бродит' : 'стоит'} ${da > 1 ? 'клюёт' : 'не клюёт'}`);
}

chrome.kill();
ws.close();
