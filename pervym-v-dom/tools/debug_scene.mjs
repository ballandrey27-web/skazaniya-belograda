// Отладка одной сцены: печатает консоль и исключения страницы.
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9337;
const PROFILE = 'C:/Users/serge/AppData/Local/Temp/opencode/chrome-pvd-debug';
const id = process.argv[2] ?? 's05';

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
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') {
    console.log('EXCEPTION', JSON.stringify(m.params.exceptionDetails).slice(0, 1200));
  }
  if (m.method === 'Runtime.consoleAPICalled') {
    const text = (m.params.args ?? []).map((a) => a.value ?? a.description ?? '').join(' ');
    console.log('CONSOLE', m.params.type, text.slice(0, 800));
  }
  if (m.method === 'Log.entryAdded') {
    console.log('LOG', m.params.entry.level, String(m.params.entry.text).slice(0, 800));
  }
};
function send(method, params = {}) {
  const id2 = ++seq;
  ws.send(JSON.stringify({ id: id2, method, params }));
  return new Promise((resolve) => pending.set(id2, resolve));
}

await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
await send('Page.navigate', { url: `http://127.0.0.1:5174/?scene=${id}&forms=all&fresh=1` });
await sleep(12000);
const state = await send('Runtime.evaluate', {
  expression: `(() => { const p = window.__pvd; return { ready: p?.ready, mode: p?.mode, scene: p?.scene?.sceneId, err: String(p?.error ?? '') }; })()`,
  returnByValue: true,
  awaitPromise: true,
});
console.log('STATE', JSON.stringify(state.result?.result?.value));
chrome.kill();
ws.close();
