// Р‘С‹СЃС‚СЂС‹Р№ СЃРЅРёРјРѕРє РѕРґРЅРѕР№ РєРѕРјРЅР°С‚С‹: S01 РІ РЅРѕРІРѕРј Р¶РёРІРѕРїРёСЃРЅРѕРј СЃС‚РёР»Рµ.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9334;
const PROFILE = 'C:/Users/serge/AppData/Local/Temp/opencode/chrome-pvd-room';
const PAGE_URL = 'http://127.0.0.1:5174/?scene=s01&forms=all&fresh=1';
const OUT = fileURLToPath(new URL('./out/', import.meta.url));
rmSync(PROFILE, { recursive: true, force: true });
mkdirSync(PROFILE, { recursive: true });
mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=1440,900', '--hide-scrollbars', '--mute-audio',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  PAGE_URL,
], { stdio: 'ignore' });

async function target() {
  for (let i = 0; i < 100; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page' && t.url.includes('5174'));
      if (page) return page;
    } catch { /* РµС‰С‘ РЅРµ РїРѕРґРЅСЏР»СЃСЏ */ }
    await sleep(300);
  }
  throw new Error('headless Chrome РЅРµ РїРѕРґРЅСЏР»СЃСЏ');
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
  if (!data) throw new Error('РїСѓСЃС‚РѕР№ СЃРєСЂРёРЅС€РѕС‚');
  writeFileSync(OUT + name + '.png', Buffer.from(data, 'base64'));
  console.log('shot', name);
}

for (let i = 0; i < 120; i += 1) {
  const ready = await evaljs('Boolean(window.__pvd && window.__pvd.ready && window.__pvd.mode === "play" && window.__pvd.scene?.sceneId === "s01")');
  if (ready) break;
  await sleep(300);
}
await sleep(1600);
await shot('pilot_izba_intro');

// РџСЂРѕРјРѕС‚Р°С‚СЊ С‚РёС‚СѓР»СЊРЅСѓСЋ РєР°СЂС‚РѕС‡РєСѓ Рё СЂРµРїР»РёРєРё РґРѕ СЃРІРѕР±РѕРґРЅРѕР№ РєРѕРјРЅР°С‚С‹.
for (let i = 0; i < 40; i += 1) {
  const state = await evaljs(`(() => { const p = window.__pvd; return { flow: p.flow?.state, dialog: p.ui?.dialogActive, title: p.ui?.titleActive }; })()`);
  if (state.flow === 'idle' && !state.dialog && !state.title) break;
  await tapSpace();
  await sleep(220);
}
await sleep(900);
await shot('pilot_izba');

// Общий план комнаты без зума камеры.
await evaljs(`(() => {
  const cam = window.__pvd.scene.cameras.main;
  cam.stopFollow();
  cam.removeBounds();
  cam.setBackgroundColor(0x120b06);
  cam.setZoom(0.75);
  cam.centerOn(700, 480);
})()`);
await sleep(500);
await shot('pilot_izba_wide');

console.log('state', JSON.stringify(await evaljs(`(() => { const p = window.__pvd; return { scene: p.scene?.sceneId, flow: p.flow?.state, fps: Math.round(p.game.loop.actualFps) }; })()`)));

chrome.kill();
ws.close();

