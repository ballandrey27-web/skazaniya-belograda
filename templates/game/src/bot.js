// Бот-тестировщик: сам играет, чтобы проверять баланс и длину забега. В архив игры не идёт.
// В консоли браузера:
//   const bot = await import('./src/bot.js'); bot.batch(5)
// За секунды проходит несколько забегов и возвращает сводку: исход, время, минимальное здоровье.
// skill от 0 до 1 — насколько бот осторожен (отходит лечиться, не лезет в толпу). Живой игрок обычно
// медленнее бота в полтора-два раза: умножай время бота, когда оцениваешь длину забега для человека.
import { G, startRun, update, cast } from './game.js';
import { ABILITY } from './data.js';

const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const cfg = { skill: 0.7, log: [], minHp: 1 };
const note = msg => cfg.log.push(Math.round(G.run) + 'с ' + msg);

// Одно решение бота: он не рисует и не нажимает кнопки, а ставит герою ту же цель, что ставит игрок кликом
export function botStep() {
  const h = G.hero;
  if (G.mode !== 'play' || !h.alive) return;
  cfg.minHp = Math.min(cfg.minHp, h.hp / h.maxHp);
  const foes = G.foes.filter(f => f.alive), near = foes.filter(f => d2(f, h) < 4.5);
  if (near.length >= 2 && G.abilityCd <= 0 && near.some(f => d2(f, h) < ABILITY.r)) { cast(); note('способность по ' + near.length); }
  // осторожный бот при малом здоровье убегает от ближайшего врага
  if (h.hp < h.maxHp * 0.3 * cfg.skill && near.length) {
    const f = near[0], d = d2(f, h) || 1;
    h.target = null; h.moveTo = { x: h.x + (h.x - f.x) / d * 6, z: h.z + (h.z - f.z) / d * 6 };
    return;
  }
  if (near.length) { h.target = near.sort((a, b) => d2(a, h) - d2(b, h))[0]; h.moveTo = null; return; }
  // иначе к ближайшей звезде
  let best = null, bd = 1e9;
  for (const p of G.picks) { const d = d2(p, h); if (d < bd) { bd = d; best = p; } }
  if (best) { h.target = null; h.moveTo = { x: best.x, z: best.z }; }
}

// Прогоняет игру на seconds секунд вперёд без отрисовки
export function simulate(seconds, dt = 1 / 30) {
  for (let i = 0, n = Math.round(seconds / dt); i < n; i++) {
    botStep();
    update(dt);
    if (G.mode !== 'play') break;
  }
  return { mode: G.mode, time: Math.round(G.run), score: G.score, hp: Math.round(G.hero.hp), minHp: Math.round(cfg.minHp * 100) + '%', log: cfg.log.slice() };
}

// Несколько полных забегов подряд: сводка для настройки баланса
export function batch(n = 5, skill = 0.7, limit = 1200) {
  const out = [];
  for (let i = 0; i < n; i++) {
    startRun();
    cfg.skill = skill; cfg.log = []; cfg.minHp = 1;
    const s = simulate(limit);
    out.push({ mode: s.mode, time: s.time, score: s.score, minHp: s.minHp });
  }
  const wins = out.filter(r => r.mode === 'won');
  console.table(out);
  return { runs: out, wins: wins.length + ' из ' + n, avgTime: wins.length ? Math.round(wins.reduce((a, r) => a + r.time, 0) / wins.length) : null };
}
