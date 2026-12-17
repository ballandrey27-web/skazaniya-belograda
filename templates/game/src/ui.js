// Интерфейс поверх игры: полоска здоровья, счёт, время, реплика, экраны начала и конца.
// Каждый кадр читает состояние G и меняет страницу только там, где что-то изменилось.
import { RUN, ABILITY } from './data.js';

const $ = id => document.getElementById(id);
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const seen = {};
const put = (id, key, value, apply) => { if (seen[id + key] !== value) { seen[id + key] = value; apply($(id), value); } };

export const ui = {
  loading(f) { $('loadFill').style.width = Math.round(f * 100) + '%'; },
  ready(onPlay) {
    $('loadbar').classList.add('hidden');
    $('play').classList.remove('hidden');
    $('play').onclick = onPlay;
    $('again').onclick = onPlay;
  },
  ability(onCast) { $('ability').addEventListener('pointerdown', e => { e.stopPropagation(); onCast(); }); },
  mute(isOn, onToggle) {
    $('mute').classList.toggle('off', !isOn);
    if (onToggle) $('mute').onclick = onToggle;
  },
  update(G) {
    put('title', 'hid', G.mode !== 'title', (el, v) => el.classList.toggle('hidden', v));
    put('hud', 'hid', G.mode === 'title', (el, v) => el.classList.toggle('hidden', v));
    put('end', 'hid', G.mode !== 'won' && G.mode !== 'over', (el, v) => el.classList.toggle('hidden', v));
    if (G.mode === 'title') return;
    const h = G.hero;
    put('hpFill', 'w', Math.round(h.hp / h.maxHp * 100), (el, v) => { el.style.width = v + '%'; });
    put('hpText', 't', Math.ceil(h.hp) + ' / ' + h.maxHp, (el, v) => { el.textContent = v; });
    put('score', 't', G.score + ' / ' + RUN.goal, (el, v) => { el.textContent = v; });
    put('time', 't', fmt(G.run), (el, v) => { el.textContent = v; });
    put('abilityCd', 'h', Math.round(G.abilityCd / ABILITY.cd * 100), (el, v) => { el.style.height = v + '%'; });
    put('bubble', 'hid', !G.bubble, (el, v) => el.classList.toggle('hidden', v));
    if (G.bubble) {
      put('bubbleName', 't', G.bubble.who, (el, v) => { el.textContent = v; });
      put('bubbleText', 't', G.bubble.text, (el, v) => { el.textContent = v; });
    }
    if (G.mode === 'won' || G.mode === 'over') {
      put('endTitle', 't', G.mode === 'won' ? 'ПОБЕДА' : 'НЕ ВЫШЛО', (el, v) => { el.textContent = v; });
      put('endText', 't', G.mode === 'won' ? 'Время: ' + fmt(G.run) : 'Собрано ' + G.score + ' из ' + RUN.goal, (el, v) => { el.textContent = v; });
    }
  },
};
