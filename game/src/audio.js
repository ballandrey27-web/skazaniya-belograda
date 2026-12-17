// Звук: эффекты синтезируются кодом (файлы не нужны), реплики — файлы из assets/voice (их делает tools/make_voice.py).
let ctx = null, out, sfxBus, voiceBus, noiseBuf, muted = false;
const last = {}, raw = {}, voices = {};
let wanted = null;                       // реплика, которую попросили раньше, чем она загрузилась
const KEY = 'game_mute';

try { muted = localStorage.getItem(KEY) === '1'; } catch (e) { /* хранилище закрыто (так бывает во встроенном окне на сайте) */ }
// адрес с ?mute открывает игру без звука: так её проверяют, не мешая человеку за компьютером
if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('mute')) muted = true;

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  if (out) out.gain.value = m ? 0 : 0.9;
  try { localStorage.setItem(KEY, m ? '1' : '0'); } catch (e) { /* без записи */ }
}

// Реплики скачиваются заранее, пока идёт загрузка игры. На своём компьютере файлы читаются мгновенно,
// а на сайте идут по сети: без этого первые реплики не успевают загрузиться и молчат.
// urgent — ключи, которые нужны в первые секунды: их дожидаемся, остальные докачиваются на фоне.
export async function preloadVoices(urgent = []) {
  let list = [];
  try { const r = await fetch('assets/voice/index.json'); if (r.ok) list = await r.json(); } catch (e) { /* озвучки ещё нет */ }
  const get = k => fetch('assets/voice/' + k + '.mp3').then(r => r.arrayBuffer()).then(b => { raw[k] = b; decode(k); }).catch(() => {});
  const first = list.filter(k => urgent.includes(k));
  list.filter(k => !urgent.includes(k)).forEach(get);
  await Promise.all(first.map(get));
}
function decode(k) {
  if (!ctx || !raw[k]) return;
  const b = raw[k];
  delete raw[k];
  ctx.decodeAudioData(b).then(buf => {
    voices[k] = buf;
    if (wanted && wanted.key === k && performance.now() - wanted.t < 1500) playVoice(k);
  }).catch(() => {});
}

// Звук в браузере разрешён только после действия человека: вызывать по нажатию кнопки «Играть»
export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  out = ctx.createGain(); out.gain.value = muted ? 0 : 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 5;
  out.connect(comp); comp.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.5; sfxBus.connect(out);
  voiceBus = ctx.createGain(); voiceBus.gain.value = 1.4; voiceBus.connect(out);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const k of Object.keys(raw)) decode(k);
  // вкладку свернули — звук молчит
  document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend(); else ctx.resume(); });
}

// Проигрывает реплику, возвращает её длину в секундах (0, если звука пока нет)
export function playVoice(key) {
  if (!ctx) return 0;
  if (!voices[key]) { wanted = { key, t: performance.now() }; return 0; }
  wanted = null;
  const s = ctx.createBufferSource();
  s.buffer = voices[key];
  s.connect(voiceBus);
  s.start();
  return s.buffer.duration;
}

function tone(type, f0, f1, dur, vol, delay = 0) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(sfxBus);
  o.start(t); o.stop(t + dur + 0.03);
}
function noise(dur, f0, f1, q, vol, delay = 0, type = 'bandpass') {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxBus);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
}

// Каждый звук — пара тонов и шумов. Новый звук добавляется одной строкой.
const SFX = {
  swing: () => noise(0.13, 500, 2600, 1.2, 0.35),
  hit: () => { noise(0.07, 2400, 600, 0.8, 0.5, 0, 'lowpass'); tone('sine', 170, 60, 0.11, 0.6); },
  hurt: () => { tone('sawtooth', 190, 90, 0.14, 0.3); noise(0.08, 900, 300, 1, 0.3); },
  coin: () => { tone('sine', 1320, 1320, 0.05, 0.25); tone('sine', 1760, 1760, 0.09, 0.25, 0.05); },
  cast: () => { noise(0.4, 500, 60, 0.6, 0.9, 0, 'lowpass'); tone('sine', 90, 32, 0.4, 1.0); },
  ui: () => tone('square', 700, 500, 0.04, 0.12),
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, 0.4, 0.4, i * 0.14)),
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone('sawtooth', f, f * 0.97, 0.5, 0.25, i * 0.28)),
};

export function sfx(name, gap = 0.045) {
  if (!ctx || muted || !SFX[name]) return;
  const t = ctx.currentTime;
  if (last[name] && t - last[name] < gap) return;       // один и тот же звук не чаще раза в 45 мс
  last[name] = t;
  SFX[name]();
}
