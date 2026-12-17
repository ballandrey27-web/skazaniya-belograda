// Снимки всех комнат актов I–II в едином живописном стиле.
// Каждая сцена открывается напрямую (?scene=sNN), снимается обычный вид и общий план.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9336;
const PROFILE = 'C:/Users/serge/AppData/Local/Temp/opencode/chrome-pvd-gallery';
const BASE = 'http://127.0.0.1:5174/';
const OUT = fileURLToPath(new URL('./out/', import.meta.url));
const IDS = Array.from({ length: 14 }, (_, i) => `s${String(i + 1).padStart(2, '0')}`);
const ONLY = process.argv.slice(2).filter((arg) => /^s\d\d$/.test(arg));
const SCENES = ONLY.length ? ONLY : IDS;

rmSync(PROFILE, { recursive: true, force: true });
mkdirSync(PROFILE, { recursive: true });
mkdirSync(OUT, { recursive: true });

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
    } catch { /* ещё не поднялся */ }
    await sleep(300);
  }
  throw new Error('headless Chrome не поднялся');
}

const page = await target();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});

let seq = 0;
const pending = new Map();
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    pending.get(message.id)(message);
    pending.delete(message.id);
  }
};
function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve) => pending.set(id, resolve));
}
async function evaljs(expression) {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.result?.exceptionDetails) {
    throw new Error(result.result.exceptionDetails.text ?? 'ошибка в странице');
  }
  return result.result?.result?.value;
}
async function tapSpace() {
  const base = { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32 };
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}
async function shot(name) {
  const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const data = result.result?.data;
  if (!data) throw new Error('пустой скриншот');
  writeFileSync(OUT + name + '.png', Buffer.from(data, 'base64'));
  console.log('shot', name);
}

async function waitReady(id) {
  for (let i = 0; i < 160; i += 1) {
    const ready = await evaljs(
      `Boolean(window.__pvd && window.__pvd.ready && window.__pvd.mode === 'play' && window.__pvd.scene?.sceneId === '${id}')`,
    ).catch(() => false);
    if (ready) return true;
    await sleep(250);
  }
  throw new Error(`сцена ${id} не поднялась`);
}

for (const id of SCENES) {
  await send('Page.navigate', { url: `${BASE}?scene=${id}&forms=all&fresh=1` });
  await sleep(900);
  await waitReady(id);
  await sleep(1600);

  for (let round = 0; round < 3; round += 1) {
    let settled = false;
    for (let i = 0; i < 50; i += 1) {
      const state = await evaljs(
        `(() => {
          const p = window.__pvd;
          return {
            flow: p.flow?.state,
            dialog: Boolean(p.ui?.dialogActive),
            title: Boolean(p.ui?.titleActive),
            blocking: Boolean(p.ui?.blocking),
            markers: p.scene?.markers ? p.scene.markers.size : 0,
          };
        })()`,
      );
      if (state.flow === 'idle' && !state.dialog && !state.title && !state.blocking && state.markers > 0) {
        settled = true;
        break;
      }
      await tapSpace();
      await sleep(240);
    }
    await sleep(500);
    if (settled) {
      const still = await evaljs(
        `(() => { const p = window.__pvd; return !p.ui?.titleActive && !p.ui?.dialogActive && p.flow?.state === 'idle'; })()`,
      );
      if (still) break;
    }
  }
  await sleep(500);
  await shot(`gallery_${id}`);

  const wide = await evaljs(`(() => {
    const p = window.__pvd;
    const room = p.scene?.room;
    const cam = p.scene.cameras.main;
    if (!room) return null;
    cam.stopFollow();
    cam.removeBounds();
    cam.setBackgroundColor(0x120b06);
    const zoom = Math.min(cam.width / room.width, cam.height / room.height) * 0.97;
    cam.setZoom(zoom);
    cam.centerOn(room.width / 2, room.height / 2);
    return { room: room.id, w: room.width, h: room.height, zoom: Math.round(zoom * 100) / 100 };
  })()`);
  await sleep(500);
  await shot(`gallery_${id}_wide`);
  console.log('room', id, JSON.stringify(wide));
}

chrome.kill();
ws.close();
