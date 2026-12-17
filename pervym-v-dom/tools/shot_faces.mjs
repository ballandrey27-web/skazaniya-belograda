// Крупные планы лиц: проверяем, что веки ложатся на глаза, а не мимо.
// Для каждого кадра можно принудительно закрыть глаза (alpha век = 1).
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9343;
const PROFILE = 'C:/Users/serge/AppData/Local/Temp/opencode/chrome-pvd-faces';
const OUT = fileURLToPath(new URL('./out/', import.meta.url));
const BASE = 'http://127.0.0.1:5174/';

rmSync(PROFILE, { recursive: true, force: true });
mkdirSync(PROFILE, { recursive: true });
mkdirSync(OUT, { recursive: true });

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
async function shot(name) {
  const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  writeFileSync(OUT + name + '.png', Buffer.from(result.result.data, 'base64'));
  console.log('shot', name);
}
async function tapSpace() {
  const base = { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32 };
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}

const FRAMES = [
  { id: 's04', ref: 'frosya', x: 400, y: 660, zoom: 4, lids: false },
  { id: 's04', ref: 'frosya', x: 400, y: 660, zoom: 4, lids: true },
  { id: 's05', ref: 'kittens', x: 1240, y: 820, zoom: 4.5, lids: true },
  { id: 's10', ref: 'gordey', x: 1600, y: 680, zoom: 4, lids: true },
  { id: 's03', ref: 'goat', x: 700, y: 575, zoom: 4, lids: true },
];

for (const frame of FRAMES) {
  await send('Page.navigate', { url: `${BASE}?scene=${frame.id}&forms=all&fresh=1` });
  await sleep(1000);
  for (let i = 0; i < 60; i += 1) {
    const ready = await evalJs(`Boolean(window.__pvd?.ready && window.__pvd.scene?.sceneId === '${frame.id}')`).catch(() => false);
    if (ready) break;
    await sleep(300);
  }
  await sleep(1800);
  let calm = 0;
  for (let i = 0; i < 40; i += 1) {
    const state = await evalJs(`(() => { const p = window.__pvd; return { idle: p.flow?.state === 'idle', title: Boolean(p.ui?.titleActive), dialog: Boolean(p.ui?.dialogActive), blocking: Boolean(p.ui?.blocking) }; })()`);
    if (state.idle && !state.title && !state.dialog && !state.blocking) {
      calm += 1;
      if (calm >= 3) break;
    } else {
      calm = 0;
      await tapSpace();
    }
    await sleep(350);
  }
  await sleep(600);
  const info = await evalJs(`(() => {
    const s = window.__pvd.scene;
    const refs = s.refs ?? {};
    let obj = refs['${frame.ref}'];
    if (Array.isArray(obj)) obj = obj[0];
    const body = obj?.list?.find((c) => c && c.list);
    const lids = body?.list?.find((c) => c && c.type === 'Graphics' && body.list.indexOf(c) === body.list.length - 1);
    if (${frame.lids ? 'true' : 'false'} && lids) lids.setAlpha(1);
    else if (lids) lids.setAlpha(0);
    const cam = s.cameras.main;
    cam.stopFollow();
    cam.setZoom(${frame.zoom});
    cam.centerOn(${frame.x}, ${frame.y});
    return { body: Boolean(body), lids: Boolean(lids), children: body?.list?.length ?? 0 };
  })()`);
  await sleep(260);
  await evalJs(`(() => {
    let obj = window.__pvd.scene.refs['${frame.ref}'];
    if (Array.isArray(obj)) obj = obj[0];
    const body = obj?.list?.find((c) => c && c.list);
    const lids = body?.list?.find((c, i) => c && c.type === 'Graphics' && i === body.list.length - 1);
    if (lids) lids.setAlpha(${frame.lids ? 1 : 0});
  })()`);
  const name = `face_${frame.id}_${frame.ref}_${frame.lids ? 'closed' : 'open'}`;
  await shot(name);
  console.log(' info', name, JSON.stringify(info));
}

chrome.kill();
ws.close();
