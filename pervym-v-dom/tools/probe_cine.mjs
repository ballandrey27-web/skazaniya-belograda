// Проверка: катсцены двигают внешние контейнеры, а внутренние body продолжают
// дышать. Запускаем по одной катсцене и смотрим, что нет исключений и твины живы.
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9344;
const PROFILE = 'C:/Users/serge/AppData/Local/Temp/opencode/chrome-pvd-cine';
const BASE = 'http://127.0.0.1:5174/';

const CASES = [
  ['s03', 'goat_ride', 'goat'],
  ['s04', 'map_pull', 'frosya'],
  ['s05', 'barin_ride', 'barin'],
  ['s06', 'doves_flap', 'doves'],
  ['s07', 'ambush_chest', 'magpie'],
  ['s08', 'queue_water', 'queue'],
  ['s09', 'susedko_appear', 'susedko'],
  ['s10', 'gordey_wait', 'gordey'],
  ['s11', 'makar_talk', 'makar'],
  ['s12', 'lead_people', 'horses'],
  ['s13', 'dream_agafya', 'agafya'],
];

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
  if (out.result?.exceptionDetails) return { evalError: out.result.exceptionDetails.text };
  return out.result?.result?.value;
}
async function tapSpace() {
  const base = { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32 };
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}

await send('Runtime.enable');
await send('Page.enable');

for (const [scene, cine, refName] of CASES) {
  await send('Page.navigate', { url: `${BASE}?scene=${scene}&forms=all&fresh=1` });
  await sleep(1200);
  for (let i = 0; i < 60; i += 1) {
    const ready = await evalJs(`Boolean(window.__pvd?.ready && window.__pvd.scene?.sceneId === '${scene}')`).catch(() => false);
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
    await sleep(300);
  }
  await sleep(400);

  const result = await evalJs(`(async () => {
    const s = window.__pvd.scene;
    let obj = s.refs?.['${refName}'];
    if (Array.isArray(obj)) obj = obj[0];
    const body = obj?.list?.find((c) => c && c.list);
    const snap = () => ({
      ox: obj ? +obj.x.toFixed(2) : null,
      oy: obj ? +obj.y.toFixed(2) : null,
      oa: obj ? +obj.angle.toFixed(2) : null,
      bx: body ? +body.x.toFixed(2) : null,
      ba: body ? +body.angle.toFixed(2) : null,
      bs: body ? +body.scaleX.toFixed(3) : null,
    });
    const before = snap();
    let error = null;
    try {
      await s.playCinematic('${cine}');
    } catch (e) {
      error = String(e && e.message ? e.message : e);
    }
    const after = snap();
    return { before, after, error };
  })()`);

  const movedOuter = result?.before && result?.after
    && (Math.abs(result.after.ox - result.before.ox) > 0.5
      || Math.abs(result.after.oy - result.before.oy) > 0.5
      || Math.abs(result.after.oa - result.before.oa) > 0.5);
  const bodyAlive = result?.before && result?.after
    && (result.after.bs !== result.before.bs || result.after.ba !== result.before.ba || result.after.bx !== result.before.bx);
  console.log(`${scene} ${cine}: ${result?.error ? 'ОШИБКА ' + result.error : 'ok'}`);
  console.log(`   outer ${movedOuter ? 'двигался' : 'на месте'}  body ${bodyAlive ? 'живой' : 'не двигался'}`, JSON.stringify(result?.before), '->', JSON.stringify(result?.after));
}

chrome.kill();
ws.close();
