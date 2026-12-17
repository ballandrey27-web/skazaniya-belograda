// Headless-прогон среза 01–03 и актов I–II: титул, четырнадцать сцен, ветки, сейв.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9331;
const PROFILE = 'C:/Users/serge/AppData/Local/Temp/opencode/chrome-pvd-slice';
const PAGE_URL = 'http://127.0.0.1:5174/?forms=all';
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

async function targets() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page' && t.url.includes('5174'));
      if (page) return page;
    } catch {}
    await sleep(300);
  }
  throw new Error('chrome target timeout');
}

const page = await targets();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let seq = 0;
const pending = new Map();
const events = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    const details = msg.params.exceptionDetails;
    events.push(details?.exception?.description || details?.text || 'exception');
  } else if (msg.method === 'Runtime.consoleAPICalled') {
    const level = msg.params.type;
    if (level === 'error' || level === 'warning') {
      const text = msg.params.args.map((a) => a.value ?? a.description ?? a.type).join(' ');
      events.push(`[console.${level}] ${text}`);
    }
  } else if (msg.method === 'Log.entryAdded') {
    const entry = msg.params.entry;
    if (entry.level === 'error') events.push(entry.text);
  }
};

function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((res) => pending.set(id, res));
}

async function evaljs(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.text);
  return r.result?.result?.value;
}

async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64'));
  console.log('shot', name);
}

const VK = { KeyW: 87, KeyA: 65, KeyS: 83, KeyD: 68, KeyF: 70, Space: 32, Enter: 13, KeyJ: 74, Escape: 27 };
async function keyDown(code) {
  await send('Input.dispatchKeyEvent', {
    type: 'keyDown', code, key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code,
    windowsVirtualKeyCode: VK[code], nativeVirtualKeyCode: VK[code],
  });
}
async function keyUp(code) {
  await send('Input.dispatchKeyEvent', {
    type: 'keyUp', code, key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code,
    windowsVirtualKeyCode: VK[code], nativeVirtualKeyCode: VK[code],
  });
}
async function tap(code, hold = 70) {
  await keyDown(code);
  await sleep(hold);
  await keyUp(code);
}

async function waitFor(expression, timeout = 40000, label = expression) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaljs(expression)) return true;
    await sleep(160);
  }
  throw new Error(`timeout: ${label}`);
}

const SNAP = `(() => {
  const p = window.__pvd;
  const ui = p.ui;
  const s = p.scene;
  return {
    mode: p.mode,
    ready: Boolean(p.ready),
    sceneId: s?.sceneId ?? null,
    room: p.roomId,
    sceneKey: s?.scene?.key ?? null,
    flow: p.flow?.state ?? null,
    flowLabel: p.flow?.label ?? null,
    locked: Boolean(p.cat?.locked),
    x: p.cat ? Math.round(p.cat.sprite.x) : null,
    y: p.cat ? Math.round(p.cat.sprite.y) : null,
    blocking: Boolean(ui?.blocking),
    dialog: Boolean(ui?.dialogActive),
    title: Boolean(ui?.titleActive),
    end: Boolean(ui?.endActive),
    choiceOpen: Boolean(ui?.choiceOpen),
    objective: ui?.objectiveText ?? '',
    bowtie: Boolean(p.cat?.bowtie),
    flags: p.world ? { ...p.world.flags } : {},
    scenes: p.world?.scenes ?? {},
  };
})()`;

async function snap() {
  return evaljs(SNAP);
}

async function advanceAll(max = 420) {
  for (let i = 0; i < max; i++) {
    const s = await snap();
    const running = s.flow === 'run';
    if (!s.dialog && !s.title && !s.end && !running) return s;
    if (s.dialog || s.title || s.end) await tap('Space', 60);
    await sleep(190);
  }
  return snap();
}

/** Ждёт старта шагов (после F сцена входит в flow) и прокручивает до выбора/конца. */
async function settle(max = 220) {
  for (let i = 0; i < 60; i++) {
    const s = await snap();
    if (s.dialog || s.title || s.end || s.flow === 'run' || s.flow === 'choice') break;
    await sleep(100);
  }
  return advanceAll(max);
}

/** Дожимает диалоги до карточки конца акта, снимает её и ждёт титул. */
async function waitEnd(shotName, label) {
  let endShot = false;
  for (let i = 0; i < 200; i++) {
    const now = await snap();
    if (now.end && !endShot) {
      endShot = true;
      await sleep(500);
      await shot(shotName);
    }
    if (now.mode === 'title') break;
    if (now.dialog || now.title) await tap('Space', 60);
    await sleep(250);
  }
  if (!endShot) throw new Error(`карточка не показалась: ${label}`);
  await waitFor('window.__pvd.mode === "title"', 60000, label);
  await sleep(900);
}

/** Ждёт интро нужной сцены, попутно дожимая диалоги прошлой. */
async function introOf(id) {
  const start = Date.now();
  let seen = null;
  while (Date.now() - start < 60000) {
    const s = await snap();
    seen = s;
    if (s.flowLabel === `${id}:intro`) break;
    if (s.dialog || s.title || s.end) await tap('Space', 60);
    await sleep(160);
  }
  const ok = await evaljs(`window.__pvd.flow?.label === '${id}:intro'`);
  if (!ok) {
    const log = await evaljs('window.__pvd.actionLog ?? []');
    throw new Error(`не дождались ${id}:intro ${JSON.stringify({ seen, log: log.slice(-6) })}`);
  }
  return settle();
}

async function waitMarkers(ids) {
  await waitFor(
    `(() => {
      const s = window.__pvd.scene;
      if (!s?.markers) return false;
      const on = [...s.markers.values()].filter((m) => m.enabled).map((m) => m.id);
      return ${JSON.stringify(ids)}.every((id) => on.includes(id));
    })()`,
    40000,
    `точки ${ids.join(', ')}`,
  );
}

async function actAt(x, y, label = '') {  await evaljs(`(() => {
    const p = window.__pvd;
    p.cat.setLocked(false);
    p.cat.warp(${x}, ${y});
    p.scene.cameras.main.centerOn(${x}, ${y});
    return true;
  })()`);
  await sleep(340);
  const near = await evaljs(`(() => {
    const s = window.__pvd.scene;
    return s.nearPoint ? { id: s.nearPoint.id, hint: s.promptFor(s.nearPoint) } : null;
  })()`);
  if (!near) throw new Error(`нет точки рядом: ${label} (${x}, ${y})`);

  const before = await evaljs(`(() => ({ choice: Boolean(window.__pvd.scene.choice), flow: window.__pvd.flow?.state }))()`);
  for (let attempt = 0; attempt < 4; attempt++) {
    await tap('KeyF', 90);
    for (let tick = 0; tick < 14; tick++) {
      await sleep(220);
      const after = await evaljs(`(() => ({
        choice: Boolean(window.__pvd.scene.choice),
        flow: window.__pvd.flow?.state,
        dialog: Boolean(window.__pvd.ui?.dialogActive),
      }))()`);
      const picked = before.choice && !after.choice;
      const started = !before.choice && (after.flow === 'run' || after.flow === 'choice' || after.dialog);
      if (picked || started) return near;
    }
    await sleep(200);
  }
  const dump = await snap();
  const log = await evaljs('window.__pvd.actionLog ?? []');
  throw new Error(`F не сработал: ${label} ${JSON.stringify({ dump, near, before, log })}`);
}

await send('Runtime.enable');
await send('Page.enable');
await send('Log.enable');

await waitFor('Boolean(window.__pvd && window.__pvd.ready)', 40000, 'boot');
await sleep(900);
console.log('title', JSON.stringify(await snap()));
await shot('slice_title');

await tap('Enter', 90);
await waitFor(`(() => { const p = window.__pvd; return p.mode === 'play' && p.ui && p.ui.isReady; })()`, 40000, 'play s01');
await sleep(700);
await shot('slice_s01_intro');

let s = await introOf('s01');
await waitFor(`window.__pvd.ui?.objectiveText === 'Хочу'`, 30000, 'цель s01');
await waitFor(`window.__pvd.flow?.state === 'idle'`, 30000, 'интро s01 завершилось');
await waitMarkers(['shirts', 'basin', 'basket']);
s = await snap();
if (s.sceneId !== 's01') throw new Error('не s01 после вступления');
const markers = await evaljs(`(() => {
  const s = window.__pvd.scene;
  return [...s.markers.values()].filter((m) => m.enabled).map((m) => m.id);
})()`);
console.log('s01 markers', markers.join(','));

await actAt(1080, 470, 'shirts');
s = await settle();
await waitFor(`Boolean(window.__pvd.scene.choice)`, 40000, 's01 choice');
await sleep(600);
await shot('slice_s01_choice');
console.log('s01 choice points', JSON.stringify(await evaljs(`(() => [...window.__pvd.scene.choice.options].map((o) => o.point))()`)));

await actAt(480, 720, 'choice_half');
s = await settle(140);
s = await introOf('s02');
await waitMarkers(['trail']);
s = await snap();
console.log('after s01', JSON.stringify({ flags: s.flags, bowtie: s.bowtie, scenes: Object.keys(s.scenes) }));
if (s.flags.s01_share !== 'half') throw new Error('ветка s01_share не half');
if (!s.bowtie) throw new Error('бантик не появился');
await shot('slice_s02_intro');

if (s.sceneId !== 's02') throw new Error('не s02');
await actAt(560, 780, 'trail');
await settle();
await actAt(1010, 700, 'nest');
s = await settle();
await waitFor(`Boolean(window.__pvd.scene.choice)`, 40000, 's02 choice');
await sleep(700);
await shot('slice_s02_choice');

await actAt(760, 690, 'choice_evict');
s = await settle(140);
s = await introOf('s03');
await waitMarkers(['melissa', 'pepper', 'catnip']);
console.log('s02 done', JSON.stringify({ mice: s.flags.s02_mice, scenes: Object.keys(s.scenes) }));
if (s.flags.s02_mice !== 'evicted') throw new Error('ветка s02_mice не evicted');
if (s.sceneId !== 's03') throw new Error('не s03');

await actAt(640, 660, 'catnip');
await settle();
await waitFor(`window.__pvd.ui?.objectiveText === 'За изгородь'`, 30000, 'цель s03');
await waitFor(`window.__pvd.flow?.state === 'idle'`, 30000, 'котовник завершён');
console.log('s03 objective', (await snap()).objective);

await actAt(700, 700, 'gate');
s = await settle();
await waitFor(`Boolean(window.__pvd.scene.choice)`, 40000, 's03 goat choice');
await sleep(600);
await shot('slice_s03_gate');

await actAt(565, 760, 'choice_bow');
s = await settle(140);
await actAt(1060, 400, 'mint_bush');
await settle();
await waitFor(`Boolean(window.__pvd.scene.choice)`, 40000, 's03 mint choice');
await sleep(700);
await shot('slice_s03_choice');

await actAt(900, 430, 'choice_basket');
await sleep(600);
console.log('after mint pick', JSON.stringify(await evaljs(`(() => ({
  choice: Boolean(__pvd.scene?.choice),
  flow: __pvd.flow?.state,
  flags: __pvd.world?.flags,
  dialog: Boolean(__pvd.ui?.dialogActive),
  end: Boolean(__pvd.ui?.endActive),
  mode: __pvd.mode,
}))()`)));

// ------------------------------------------------------------------ акт I
s = await settle(140);
s = await introOf('s04');
await waitMarkers(['yarn']);
console.log('s04 start', JSON.stringify({ scene: s.sceneId, room: s.room }));

await actAt(620, 700, 'yarn');
await settle();
await waitFor(`window.__pvd.ui?.objectiveText === 'Догнать'`, 30000, 'цель s04');
await waitMarkers(['yard']);

await actAt(860, 660, 'yard');
await settle();
await waitMarkers(['canopy']);

await actAt(1110, 430, 'canopy');
await settle();
await waitMarkers(['map']);

await actAt(940, 730, 'map');
s = await settle();
await waitFor(`Boolean(window.__pvd.scene.choice)`, 40000, 's04 choice');
await sleep(600);
await shot('slice_s04_choice');
console.log('s04 choice points', JSON.stringify(await evaljs(`(() => [...window.__pvd.scene.choice.options].map((o) => o.point))()`)));

await actAt(760, 800, 'choice_pull');
s = await settle(140);
s = await introOf('s05');
await waitMarkers(['fish']);
console.log('after s04', JSON.stringify({ map: s.flags.s04_map, scenes: Object.keys(s.scenes) }));
if (s.flags.s04_map !== 'street') throw new Error('ветка s04_map не street');

await actAt(620, 620, 'fish');
await settle();
await waitMarkers(['boat']);

await actAt(1020, 620, 'boat');
s = await settle();
await waitFor(`Boolean(window.__pvd.scene.choice)`, 40000, 's05 barin choice');
await sleep(600);
await shot('slice_s05_barin');

await actAt(1160, 800, 'choice_free');
s = await settle();
await waitMarkers(['basket']);

await actAt(700, 760, 'basket');
s = await settle();
await waitFor(`Boolean(window.__pvd.scene.choice)`, 40000, 's05 fish choice');
await sleep(600);
await shot('slice_s05_fish');

await actAt(640, 860, 'choice_share');
s = await settle(140);
s = await introOf('s06');
await waitMarkers(['sun']);
console.log('after s05', JSON.stringify({ barin: s.flags.s05_barin, fish: s.flags.s05_fish, scenes: Object.keys(s.scenes) }));
if (s.flags.s05_barin !== 'free') throw new Error('ветка s05_barin не free');
if (s.flags.s05_fish !== 'shared') throw new Error('ветка s05_fish не shared');

await actAt(900, 520, 'sun');
await settle();
await waitFor(`window.__pvd.ui?.objectiveText === 'Бельё'`, 30000, 'цель s06');
await waitMarkers(['laundry']);

await actAt(540, 620, 'laundry');
await settle();
await waitMarkers(['doves']);

await actAt(1170, 560, 'doves');
await settle();
await waitFor(`window.__pvd.ui?.objectiveText === 'Фрося'`, 30000, 'Фрося s06');
await waitMarkers(['frosya']);

await actAt(720, 700, 'frosya');
s = await settle();
await waitFor(`Boolean(window.__pvd.scene.choice)`, 40000, 's06 choice');
await sleep(600);
await shot('slice_s06_choice');

await actAt(820, 650, 'choice_secret');
s = await settle(140);
s = await introOf('s07');
await waitMarkers(['hide_oven']);
console.log('after s06', JSON.stringify({ roof: s.flags.s06_roof, scenes: Object.keys(s.scenes) }));
if (s.flags.s06_roof !== 'secret') throw new Error('ветка s06_roof не secret');

await actAt(360, 740, 'hide_oven');
await settle();
await waitMarkers(['hide_bench']);

await actAt(420, 820, 'hide_bench');
await settle();
await waitMarkers(['hide_chest']);

await actAt(140, 840, 'hide_chest');
await settle();
await waitMarkers(['button', 'eye']);
await waitFor(`window.__pvd.ui?.objectiveText === 'Пуговица'`, 30000, 'пуговица s07');
await sleep(500);
await shot('slice_s07_floor');

await actAt(760, 840, 'button');
s = await settle();
await waitFor(`Boolean(window.__pvd.scene.choice)`, 40000, 's07 choice');
await sleep(600);
await shot('slice_s07_choice');

await actAt(880, 890, 'choice_bury');
s = await settle(140);
s = await introOf('s08');
await waitMarkers(['trace_smetana']);
console.log('after s07', JSON.stringify({ button: s.flags.s07_button, scenes: Object.keys(s.scenes) }));
if (s.flags.s07_button !== 'buried') throw new Error('ветка s07_button не buried');

await actAt(300, 700, 'trace_smetana');
await settle();
await waitMarkers(['trace_barn']);

await actAt(460, 760, 'trace_barn');
await settle();
await waitMarkers(['trace_mint']);

await actAt(620, 700, 'trace_mint');
await settle();
await waitMarkers(['door']);

await actAt(820, 700, 'door');
await settle();
await waitMarkers(['water']);

await actAt(1000, 780, 'water');
await settle();
await waitMarkers(['queue']);

await actAt(1140, 700, 'queue');
s = await settle();
await waitFor(`Boolean(window.__pvd.scene.choice)`, 40000, 's08 first word');
await sleep(700);
await shot('slice_s08_words');

await actAt(520, 800, 'choice_talk');
s = await settle();
await waitFor(`Boolean(window.__pvd.scene.choice)`, 40000, 's08 door');
await sleep(700);
await shot('slice_s08_door');

await actAt(880, 880, 'choice_hold');
await waitEnd('slice_end', 'финал акта I');

const afterActOne = await snap();
console.log('after act I', JSON.stringify({ flags: afterActOne.flags, scenes: Object.keys(afterActOne.scenes) }, null, 2));
const actOne = {
  s03_mint: 'kept',
  s04_map: 'street',
  s05_barin: 'free',
  s05_fish: 'shared',
  s06_roof: 'secret',
  s07_button: 'buried',
  s08_first_word: 'talk',
  s08_door: 'hold',
};
for (const [flag, value] of Object.entries(actOne)) {
  if (afterActOne.flags[flag] !== value) throw new Error(`ветка ${flag} не ${value}: ${afterActOne.flags[flag]}`);
}
if (Object.keys(afterActOne.scenes).length !== 8) throw new Error('не все сцены акта I закрыты');

// ------------------------------------------------------------------ акт II
// «Продолжить» после карточки акта I должно вести в s09, а не перезапускать s08.
await tap('Enter', 90);
await waitFor(
  `(() => { const p = window.__pvd; return p.mode === 'play' && p.scene?.sceneId === 's09'; })()`,
  60000,
  'продолжить в s09',
);
await sleep(700);
await shot('slice_s09_intro');

s = await introOf('s09');
await waitMarkers(['stairs']);
await actAt(1440, 820, 'stairs');
await settle();
await waitMarkers(['shelf']);
await actAt(880, 560, 'shelf');
await settle();
await waitMarkers(['susedko']);
await actAt(700, 820, 'susedko');
await settle();
await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's09 token');
await sleep(600);
await shot('slice_s09_token');
await actAt(520, 930, 'choice_button');
await settle();
await waitMarkers(['grain']);
await actAt(1180, 760, 'grain');
await settle();
await waitMarkers(['whistles']);
await actAt(1260, 560, 'whistles');
await settle();
await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's09 whistles');
await sleep(600);
await shot('slice_s09_whistles');
await actAt(1420, 930, 'choice_leave');
await settle();
await waitMarkers(['susedko_lie']);
await actAt(620, 700, 'susedko_lie');
await settle();
await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's09 susedko');
await sleep(600);
await shot('slice_s09_choice');
await actAt(560, 640, 'choice_believe');
s = await settle(160);
s = await introOf('s10');
console.log('after s09', JSON.stringify({ token: s.flags.s09_token, whistles: s.flags.s09_whistles, susedko: s.flags.s09_susedko, scenes: Object.keys(s.scenes) }));
if (s.flags.s09_susedko !== 'ally') throw new Error('ветка s09_susedko не ally');
if (s.flags.s09_token !== 'button') throw new Error('ветка s09_token не button');
if (s.flags.s09_whistles !== 'left') throw new Error('ветка s09_whistles не left');

await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's10 road');
await sleep(500);
await shot('slice_s10_road');
await actAt(260, 720, 'route_cart');
await settle();
await waitMarkers(['oil']);
await actAt(760, 720, 'oil');
await settle();
await waitMarkers(['damper']);
await actAt(1010, 540, 'damper');
await settle();
await waitMarkers(['under']);
await actAt(720, 860, 'under');
await settle();
await waitMarkers(['model']);
await actAt(1160, 740, 'model');
await settle();
await waitMarkers(['oldwoman']);
await actAt(1380, 760, 'oldwoman');
await settle();
await waitMarkers(['gordey']);
await actAt(1600, 620, 'gordey');
await settle();
await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's10 gordey');
await sleep(600);
await shot('slice_s10_choice');
await actAt(1590, 920, 'choice_rest');
s = await settle(160);
s = await introOf('s11');
await waitMarkers(['maze']);
console.log('after s10', JSON.stringify({ road: s.flags.s10_road, gordey: s.flags.s10_gordey, scenes: Object.keys(s.scenes) }));
if (s.flags.s10_road !== 'cart') throw new Error('ветка s10_road не cart');
if (s.flags.s10_gordey !== 'rest') throw new Error('ветка s10_gordey не rest');

await actAt(220, 700, 'maze');
await settle();
await waitMarkers(['pits']);
await actAt(480, 800, 'pits');
await settle();
await waitMarkers(['delivery']);
await actAt(720, 800, 'delivery');
await settle();
await waitMarkers(['scales']);
await actAt(980, 520, 'scales');
await settle();
await waitMarkers(['letter']);
await actAt(1240, 840, 'letter');
await settle();
await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's11 letter');
await sleep(600);
await shot('slice_s11_letter');
await actAt(1180, 930, 'choice_read');
await settle();
await waitMarkers(['makar']);
await actAt(1180, 460, 'makar');
await settle();
await waitMarkers(['krupinka']);
await actAt(1500, 780, 'krupinka');
await settle();
await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's11 krupinka');
await sleep(600);
await shot('slice_s11_choice');
await actAt(1400, 920, 'choice_peace');
s = await settle(160);
s = await introOf('s12');
console.log('after s11', JSON.stringify({ letter: s.flags.s11_letter, krupinka: s.flags.s11_krupinka, scenes: Object.keys(s.scenes) }));
if (s.flags.s11_letter !== 'read') throw new Error('ветка s11_letter не read');
if (s.flags.s11_krupinka !== 'ally') throw new Error('ветка s11_krupinka не ally');

await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's12 road');
await sleep(500);
await shot('slice_s12_road');
await actAt(280, 800, 'route_duckweed');
await settle();
await waitMarkers(['prokhor']);
await actAt(820, 600, 'prokhor');
await settle();
await waitMarkers(['bridge']);
await actAt(1120, 700, 'bridge');
await settle();
await waitMarkers(['bell']);
await actAt(1360, 560, 'bell');
await settle();
await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's12 horses');
await sleep(600);
await shot('slice_s12_choice');
await actAt(1400, 920, 'choice_ring');
s = await settle(160);
s = await introOf('s13');
console.log('after s12', JSON.stringify({ road: s.flags.s12_road, horses: s.flags.s12_horses, bridge: s.flags.s12_bridge, scenes: Object.keys(s.scenes) }));
if (s.flags.s12_road !== 'duckweed') throw new Error('ветка s12_road не duckweed');
if (s.flags.s12_horses !== 'three') throw new Error('ветка s12_horses не three');
if (s.flags.s12_bridge !== 'remains') throw new Error('флаг s12_bridge не remains');

await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's13 dream');
await sleep(500);
await shot('slice_s13_dream');
await actAt(1440, 920, 'choice_agafya');
await settle();
await waitMarkers(['threshold']);
await actAt(900, 880, 'threshold');
await settle();
await waitMarkers(['breath']);
await actAt(660, 860, 'breath');
await settle();
await waitMarkers(['shoe']);
await actAt(1120, 760, 'shoe');
await settle();
await waitMarkers(['letter']);
await actAt(1540, 760, 'letter');
await settle();
await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's13 agafya');
await sleep(600);
await shot('slice_s13_agafya');
await actAt(1360, 840, 'choice_read_letter');
await settle();
await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's13 word');
await sleep(600);
await shot('slice_s13_word');
await actAt(700, 930, 'choice_speak');
s = await settle(160);
s = await introOf('s14');
await waitMarkers(['voice']);
console.log('after s13', JSON.stringify({ dream: s.flags.s13_dream, agafya: s.flags.s13_agafya, speech: s.flags.s13_night_speech, scenes: Object.keys(s.scenes) }));
if (s.flags.s13_dream !== 'agafya') throw new Error('ветка s13_dream не agafya');
if (s.flags.s13_agafya !== 'ally') throw new Error('ветка s13_agafya не ally');
if (s.flags.s13_night_speech !== true) throw new Error('флаг s13_night_speech не true');

await actAt(600, 560, 'voice');
await settle();
await waitMarkers(['masonry']);
await actAt(900, 620, 'masonry');
await settle();
await waitMarkers(['yarn']);
await actAt(400, 840, 'yarn');
await settle();
await waitMarkers(['place_bench', 'place_stove', 'place_window']);
await actAt(420, 880, 'place_bench');
await settle();
await waitMarkers(['sedko']);
await actAt(1180, 800, 'sedko');
await settle();
await waitMarkers(['repair']);
await actAt(820, 700, 'repair');
await settle();
await waitFor('Boolean(window.__pvd.scene.choice)', 40000, 's14 choice');
await sleep(600);
await shot('slice_s14_choice');
await actAt(1220, 920, 'choice_tools');
await waitEnd('slice_act2_end', 'финал акта II');

const final = await snap();
console.log('final', JSON.stringify({ flags: final.flags, scenes: final.scenes }, null, 2));
const actTwo = {
  s09_token: 'button',
  s09_whistles: 'left',
  s09_susedko: 'ally',
  s10_road: 'cart',
  s10_gordey: 'rest',
  s11_letter: 'read',
  s11_krupinka: 'ally',
  s12_road: 'duckweed',
  s12_horses: 'three',
  s12_bridge: 'remains',
  s13_dream: 'agafya',
  s13_agafya: 'ally',
  s14_choice: 'tools',
};
for (const [flag, value] of Object.entries(actTwo)) {
  if (final.flags[flag] !== value) throw new Error(`ветка ${flag} не ${value}: ${final.flags[flag]}`);
}
if (final.flags.s13_night_speech !== true) throw new Error('флаг s13_night_speech не true');
if (Object.keys(final.scenes).length !== 14) throw new Error('не все сцены актов I–II закрыты');
if (!final.scenes.s14) throw new Error('сцена s14 не закрыта');

const saved = await evaljs(`(() => {
  const raw = localStorage.getItem('pvd.save.v1');
  if (!raw) return null;
  const data = JSON.parse(raw);
  return { scene: data.scene, world: data.world, flags: data.flags };
})()`);
console.log('save', JSON.stringify({ scene: saved?.scene, scenes: saved && Object.keys(saved.world?.scenes ?? {}) }));
if (!saved?.world?.scenes?.s08) throw new Error('сейв не сохранил сцену s08');
if (!saved?.world?.scenes?.s14) throw new Error('сейв не сохранил сцену s14');
if (saved?.scene !== 's14') throw new Error(`сейв указывает на ${saved?.scene}, а не s14`);

// Метка в старой странице: после reload её уже не будет, поэтому ждём именно новую.
await evaljs('window.__pvdBeforeReload = true');
await send('Page.reload', { ignoreCache: false });
await waitFor(
  `(() => {
    const p = window.__pvd;
    return Boolean(!window.__pvdBeforeReload && p && p.mode === 'title' && p.scene?.scene?.key === 'Title' && p.ready);
  })()`,
  90000,
  'title после reload',
);
await sleep(1200);
await shot('slice_title_after');
const menu = await evaljs(`(() => {
  try {
    return window.__pvd.scene.menuItems?.map((item) => item.label) ?? null;
  } catch (error) {
    return { error: String(error) };
  }
})()`);
console.log('menu after reload', JSON.stringify(menu));
if (!Array.isArray(menu) || !menu.includes('Продолжить')) {
  throw new Error(`после reload нет «Продолжить»: ${JSON.stringify(menu)}`);
}

const errors = events.filter((line) => line.startsWith('[console.error]') || line.startsWith('[console.warning]') || !line.startsWith('[console.'));
console.log('events', JSON.stringify(events.slice(0, 16), null, 2));

chrome.kill();
ws.close();

if (errors.length) process.exitCode = 4;
