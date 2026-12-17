// Печатает верхние объекты сцены: тип, глубина, альфа, размер, цвет.
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9338;
const PROFILE = 'C:/Users/serge/AppData/Local/Temp/opencode/chrome-pvd-inspect';
const id = process.argv[2] ?? 's10';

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

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: `http://127.0.0.1:5174/?scene=${id}&forms=all&fresh=1` });
await sleep(9000);

const out = await send('Runtime.evaluate', {
  expression: `(() => {
    const p = window.__pvd;
    const list = p.scene.children.list;
    const rows = list.map((o) => ({
      type: o.type,
      depth: o.depth ?? 0,
      alpha: Math.round((o.alpha ?? 1) * 100) / 100,
      visible: o.visible !== false,
      w: Math.round(o.displayWidth ?? o.width ?? 0),
      h: Math.round(o.displayHeight ?? o.height ?? 0),
      x: Math.round(o.x ?? 0),
      y: Math.round(o.y ?? 0),
      fill: o.fillColor ?? null,
      blend: o.blendMode ?? null,
    })).filter((r) => r.visible && r.alpha > 0.01 && (r.depth > 8000 || (r.w > 1000 && r.h > 400)));
    return rows.sort((a, b) => a.depth - b.depth);
  })()`,
  returnByValue: true,
});
console.log(JSON.stringify(out.result?.result?.value, null, 1));
chrome.kill();
ws.close();
