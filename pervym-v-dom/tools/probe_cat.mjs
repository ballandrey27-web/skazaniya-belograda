// Проверка анимации кота: открывает сцену, проматывает интро, идёт вправо
// и печатает ключ анимации, кадр и позицию несколько раз подряд.
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9340;
const PROFILE = 'C:/Users/serge/AppData/Local/Temp/opencode/chrome-pvd-probe';
const id = process.argv[2] ?? 's04';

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
function key(type, code, keyName) {
  return send('Input.dispatchKeyEvent', {
    type,
    code,
    key: keyName,
    windowsVirtualKeyCode: keyName.length === 1 ? keyName.toUpperCase().charCodeAt(0) : 0,
  });
}
async function evalJs(expression) {
  const out = await send('Runtime.evaluate', { expression, returnByValue: true });
  return out.result?.result?.value;
}
function sample() {
  return evalJs(`(() => {
    const c = window.__pvd?.cat;
    if (!c) return null;
    return {
      anim: c.sprite.anims.currentAnim?.key ?? null,
      frame: c.sprite.anims.currentFrame?.index ?? null,
      playing: c.sprite.anims.isPlaying,
      state: c.state,
      dir: c.dir,
      x: Math.round(c.sprite.x),
      y: Math.round(c.sprite.y),
    };
  })()`);
}

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: `http://127.0.0.1:5174/?scene=${id}&forms=all&fresh=1` });
await sleep(8000);

// проматываем интро
for (let i = 0; i < 30; i += 1) {
  const flow = await evalJs("window.__pvd?.flow?.state ?? window.__pvd?.flow ?? ''");
  if (String(flow).includes('idle')) break;
  await key('keyDown', 'Space', ' ');
  await key('keyUp', 'Space', ' ');
  await sleep(300);
}

console.log('before', JSON.stringify(await sample()));
await key('keyDown', 'KeyD', 'd');
for (let i = 0; i < 6; i += 1) {
  await sleep(140);
  console.log(`t${i}`, JSON.stringify(await sample()));
}
await key('keyUp', 'KeyD', 'd');
await sleep(400);
console.log('after', JSON.stringify(await sample()));

chrome.kill();
ws.close();
