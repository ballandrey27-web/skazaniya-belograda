// Проверка «живых» персонажей: находит у каждого ref внутренний body-контейнер
// и печатает, как меняются его масштаб/угол/смещение за пару секунд.
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9341;
const PROFILE = 'C:/Users/serge/AppData/Local/Temp/opencode/chrome-pvd-alive';
const id = process.argv[2] ?? 's04';

rmSync(PROFILE, { recursive: true, force: true });
mkdirSync(PROFILE, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=1440,900', '--hide-scrollbars', '--mute-audio',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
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

const SAMPLE = `(() => {
  const scene = window.__pvd?.scene;
  if (!scene) return null;
  const refs = scene.refs ?? {};
  const out = {};
  for (const [name, ref] of Object.entries(refs)) {
    const obj = Array.isArray(ref) ? ref[0] : ref;
    if (!obj || !obj.list) continue;
    const body = obj.list.find((c) => c && c.list);
    if (!body) continue;
    out[name] = {
      sx: +body.scaleX.toFixed(4),
      sy: +body.scaleY.toFixed(4),
      a: +body.angle.toFixed(2),
      x: +body.x.toFixed(2),
      y: +body.y.toFixed(2),
    };
  }
  // куры во дворе: контейнеры с внутренним body в области двора
  const hens = scene.children.list.filter((o) => o.type === 'Container'
    && o.x > 760 && o.x < 950 && o.y > 730 && o.y < 850
    && o.list?.some((c) => c && c.list));
  out.__hens = hens.map((h) => ({ x: +h.x.toFixed(1), y: +h.y.toFixed(1) }));
  return out;
})()`;

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: `http://127.0.0.1:5174/?scene=${id}&forms=all&fresh=1` });
await sleep(9000);

const a = await evalJs(SAMPLE);
await sleep(1700);
const b = await evalJs(SAMPLE);

console.log('scene', id);
for (const name of Object.keys(a ?? {})) {
  if (name === '__hens') {
    const moved = (a.__hens ?? []).some((h, i) => {
      const n = b.__hens?.[i];
      return n && (Math.abs(n.x - h.x) > 0.4 || Math.abs(n.y - h.y) > 0.4);
    });
    console.log(`  ${name}: ${moved ? 'бродят' : 'стоят'}`, JSON.stringify(a.__hens), '->', JSON.stringify(b.__hens));
    continue;
  }
  const p = a[name];
  const q = b[name];
  const changed = Math.abs(q.sx - p.sx) > 0.0005
    || Math.abs(q.sy - p.sy) > 0.0005
    || Math.abs(q.a - p.a) > 0.05
    || Math.abs(q.x - p.x) > 0.2
    || Math.abs(q.y - p.y) > 0.2;
  console.log(`  ${name}: ${changed ? 'живой' : 'СТАТИЧЕН'}`, JSON.stringify(p), '->', JSON.stringify(q));
}

chrome.kill();
ws.close();
