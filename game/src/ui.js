// Интерфейс поверх игры: летопись, диалоги с NPC, квест-трекер, Алтарь, выбор героя и кнопки боя.
import { HEROES, UPGRADES, ABILITY, STORY_INTRO, LORE, CHARMS, HOME_STORY } from './data.js';
import { zone, upgradeCost, questLog, fatesLog, bestiaryLog, MAP_FOG, storyLog, storyProgress, storyScene, zoneUnlocked, storyStepDone } from './game.js';

const $ = id => document.getElementById(id);
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const seen = {};
const put = (id, key, value, apply) => { if (seen[id + key] !== value) { seen[id + key] = value; apply($(id), value); } };

// Текст вкладок журнала
function journalBody(G) {
  const tab = G.journalTab;
  if (tab === 'quests') {
    const qs = questLog();
    return `<div class="jList">${qs.map(q => `
      <div class="jCard ${q.state === 'Выполнено' ? 'done' : ''}">
        <div class="jCardHead"><b>${q.title}</b><span>${q.reward}</span></div>
        <small>${q.who} • ${q.state}</small>
        <p>${q.desc}</p>
      </div>`).join('')}</div>`;
  }
  if (tab === 'bestiary') {
    const bs = bestiaryLog();
    const met = bs.filter(b => b.seen > 0).length, slain = bs.filter(b => b.kills > 0).length;
    return `<div class="jList">
      <div class="jCard">
        <div class="jCardHead"><b>Бестиарий Белограда</b><span>${met} / ${bs.length}</span></div>
        <p>Записи о нечисти, что встречалась Коту в пути. Зверь попадает в бестиарий, только когда Кот действительно его встретил. Побеждено видов: ${slain}.</p>
      </div>
      ${bs.map(b => {
        if (!b.seen) return `<div class="jCard locked">
          <div class="bestRow">
            <img class="bestPic" src="assets/portraits/${b.id}.png" alt="" draggable="false">
            <div class="bestInfo">
              <b>??? — ещё не встречен</b>
              <small>${b.where}</small>
              <p>Эта нечисть водится здесь, но Коту ещё не довелось с ней столкнуться.</p>
            </div>
          </div>
        </div>`;
        return `<div class="jCard ${b.kills ? 'done' : ''}">
          <div class="bestRow">
            <img class="bestPic" src="assets/portraits/${b.id}.png" alt="${b.name}" draggable="false">
            <div class="bestInfo">
              <div class="jCardHead"><b>${b.name}</b><span>${b.kind}</span></div>
              <small>${b.where} • побед: ${b.kills}</small>
              <p>${b.desc}</p>
            </div>
          </div>
          <div class="bstats">
            <span>❤ Здоровье ${b.hp}</span>
            <span>⚔ Урон ${b.dmg}</span>
            <span>➶ Скорость ${(b.speed || 0).toFixed(1)}</span>
            <span>◆ Добыча ${b.gems}</span>
          </div>
          <p class="btip"><b>Совет:</b> ${b.tip}</p>
        </div>`;
      }).join('')}
    </div>`;
  }
  if (tab === 'lore') {
    const charmsFound = Object.keys(G.save.charms || {}).length, charmsTotal = Object.keys(CHARMS).length;
    return `<div class="jList">${Object.entries(LORE).map(([id, l]) => {
      const open = !!G.save.lore[id];
      return `<div class="jCard ${open ? '' : 'locked'}">
        <b>${open ? l.title : '??? — запись не найдена'}</b>
        <p>${open ? l.text : 'Отыщите светящийся камень Летописи в одной из зон — и запись откроется сама.'}</p>
      </div>`;
    }).join('')}
      <div class="jCard">
        <div class="jCardHead"><b>Обереги-находки</b><span>${charmsFound} / ${charmsTotal}</span></div>
        <p>Маленькие вещицы с постоянной силой. Прячутся в дальних уголках зон: у мельницы, пасеки, старого дуба и разрушенных капищ.</p>
        ${Object.values(CHARMS).map(c => `<p class="charmRow ${G.save.charms[c.id] ? '' : 'locked'}">${G.save.charms[c.id] ? `<b>${c.name}</b> — ${c.desc}` : '<b>???</b> — ещё не найден'}</p>`).join('')}
      </div>
    </div>`;
  }
  if (tab === 'fates') {
    const fs = fatesLog();
    const st = s => s === 'done' ? 'Судьба решена' : s === 'ready' ? 'Ждёт решения' : s === 'active' ? 'В работе' : 'Ещё не встречено';
    return `<div class="jList">${fs.map(q => {
      const open = q.state !== 'new';
      return `<div class="jCard ${q.state === 'done' ? 'done' : ''} ${open ? '' : 'locked'}">
        <div class="jCardHead"><b>${open ? q.title : '??? — судьба не открыта'}</b><span>${st(q.state)}</span></div>
        <small>${open ? q.giver : 'Встретится в пути'}</small>
        <p>${open ? q.summary : 'Моральный выбор откроется, когда вы встретите того, кому нужна помощь.'}</p>
        ${q.choiceLabel ? `<p class="fatePick"><b>Ваш выбор:</b> ${q.choiceLabel}. ${q.choiceDesc}</p>` : ''}
      </div>`;
    }).join('')}</div>`;
  }
  if (tab === 'home') {
    const scenes = storyLog();
    const pr = storyProgress();
    const now = scenes[pr.done] || null;
    const nowStep = now
      ? (now.stepDone
        ? `Дело сделано — вернись к ${now.whoName} за решением.`
        : (now.step ? now.step.goal : now.task))
      : '';
    return `<div class="jList">
      <div class="jCard">
        <div class="jCardHead"><b>${HOME_STORY.title}</b><span>${pr.done} / ${pr.total}</span></div>
        <small>${HOME_STORY.subtitle}</small>
        <p>${HOME_STORY.intro[0]}</p>
        <p>${pr.finished ? 'Глава пройдена: четвёртая печь молчит, но уже не холодно. Бережки приняли кота.'
          : now ? `Сейчас ждёт сцена «${now.title}»: ${nowStep}` : 'Глава ждёт начала — найди Агафью у её избы.'}</p>
      </div>
      ${scenes.map(sc => `<div class="jCard ${sc.state === 'Выполнено' ? 'done' : ''} ${sc.open ? '' : 'locked'}">
        <div class="jCardHead"><b>${sc.open ? `${sc.index + 1}. ${sc.title}` : `${sc.index + 1}. ??? — впереди`}</b><span>${sc.state}</span></div>
        <small>${sc.open ? `${sc.whoName} • ${sc.place}` : 'Сцена ещё не открыта'}</small>
        <p>${sc.open ? sc.summary : 'Пройди предыдущие сцены — и эта дверь откроется.'}</p>
        ${sc.open && sc.step ? `<p class="fatePick"><b>${sc.stepDone ? '✓ Дело:' : 'Дело:'}</b> ${sc.step.label}${sc.stepDone ? ' — сделано' : ` — ${sc.step.goal}`}</p>` : ''}
        ${sc.choiceLabel ? `<p class="fatePick"><b>Выбор:</b> ${sc.choiceLabel}. ${sc.choiceDesc}</p>` : ''}
      </div>`).join('')}
    </div>`;
  }
  if (tab === 'help') {
    return `<div class="jList">
      <div class="jCard"><b>Движение</b><p>WASD или стрелки. Можно кликнуть (или коснуться) по земле — Кот пойдёт туда сам. Зажми и веди, чтобы бежать.</p></div>
      <div class="jCard"><b>Удар</b><p>Клик по врагу или кнопка ⚔ — Кот подбежит и ударит когтями. Держи врага на расстоянии, когда он замахивается.</p></div>
      <div class="jCard"><b>Мурлыканье-Сон (Q)</b><p>Круговое мурлыканье замедляет и ранит всех врагов рядом. Хорошо работает в толпе шишиг.</p></div>
      <div class="jCard"><b>Прыжок (Пробел / ⤒)</b><p>Короткий скачок с неуязвимостью: уйти от удара или перескочить канаву. Глубокую реку прыжком не перелететь — ищи мост или брод.</p></div>
      <div class="jCard"><b>Рывок (Shift / E / ПКМ / ⚡)</b><p>Быстрый отскок с короткой неуязвимостью. Когда под лапами вспыхивает красный круг Лешего — жми рывок в сторону!</p></div>
      <div class="jCard"><b>Древний обелиск</b><p>Когда зона очищена, руны на обелиске загораются. Подойди к нему и выбери: продолжить путешествие или вернуться в лагерь. Даже если руны ещё спят, камень помнит дорогу домой.</p></div>
      <div class="jCard"><b>Тропы, сундуки и обереги</b><p>Главная тропа ведёт к древнему обелиску, но в сторону уходят петли и боковые дорожки. Там прячутся сундуки, старые знаки и обереги — вещи с постоянными бонусами. Найденные обереги видны во вкладке «Летопись».</p></div>
      <div class="jCard"><b>Судьбы (вкладка «Судьбы»)</b><p>Многие встречи заканчиваются выбором: помочь или получить выгоду. Каждое решение записывается в «Судьбах» и меняет награду, диалоги и судьбу Белограда.</p></div>
      <div class="jCard"><b>Реки и мосты</b><p>Глубокая вода не пускает: ищите мост. А где-то в камышах прячется мелкий брод — его нет на карте, но чуткое ухо услышит плеск. Озёра и реки видны на миникарте.</p></div>
      <div class="jCard"><b>Костёр и мясо</b><p>Лесные проказники иногда роняют сырое мясо. Подойдите к костру и нажмите на огонь — жаркое затягивает раны. Карта в углу открывается по мере того, как вы проходите зону.</p></div>
      <div class="jCard"><b>Лечебная трава</b><p>Светлые пучки целебных трав растут в стороне от троп. Подойдите к ним — здоровье восстановится. А зайцы, козы, коровы, куры и ежи живут своей жизнью и украшают околицу.</p></div>
      <div class="jCard"><b>Летопись (J / 📖)</b><p>Здесь хранятся сказание, заказы, судьбы, бестиарий встреченной нечисти, найденные записи мира и эта памятка. Игра ставится на паузу, пока журнал открыт.</p></div>
      <div class="jCard"><b>Полоса жизни и добыча (P / ❤)</b><p>Здоровье, самоцветы, мясо и время вылазки собраны в нижней панели. Она спрятана, чтобы не заслонять мир: откройте её клавишей P или кнопкой ❤ в правом верхнем углу.</p></div>
    </div>`;
  }
  return `<div class="jStory">
    <h3>${STORY_INTRO.title}</h3>
    ${STORY_INTRO.text.map(p => `<p>${p}</p>`).join('')}
    <div class="jCard">
      <div class="jCardHead"><b>Глава 2: Первым в дом</b><span>${storyProgress().done} / ${storyProgress().total}</span></div>
      <p>За Берёзовой околицей — Бережки: четыре печи, амбар, ярмарка и старый мост. Четырнадцать сцен, четырнадцать выборов и четырнадцать оберегов ждут кота, который первым войдёт в дом.</p>
      <p>Открой главу кнопкой «ПЕРВЫМ В ДОМ» на титуле или через древний обелиск в Белограде. Ход главы и все решения — во вкладке «Первым в дом».</p>
    </div>
    <div class="jNote">Глава 1: Солнечная Явь • Лучший пройденный рубеж: ${Math.max(0, G.save.bestZone)} / 3<br>
    Глава 2: «Первым в дом» — ${storyProgress().done} / ${storyProgress().total} сцен${storyProgress().finished ? ' • пройдена' : ''}<br>
    Заказов выполнено: ${Object.values(G.save.quests).filter(v => v === 'done').length} • Записей Летописи: ${Object.keys(G.save.lore).length} / ${Object.keys(LORE).length} • Оберегов: ${Object.keys(G.save.charms || {}).length} / ${Object.keys(CHARMS).length} • Бестиарий: ${bestiaryLog().filter(b => b.seen > 0).length} / ${Object.keys(bestiaryLog()).length}</div>
  </div>`;
}

// Миникарта: зона, враги, NPC, находки, камень и сам Кот
const mini = { cv: null, g: null };
function drawMinimap(G) {
  if (!mini.cv) { mini.cv = $('minimap'); mini.g = mini.cv.getContext('2d'); }
  const c = mini.cv, g = mini.g, W = c.width, H = c.height, z = zone(), h = G.hero;
  g.clearRect(0, 0, W, H);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#22381d'); bg.addColorStop(1, '#141f11');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const pad = 14, s = Math.min((W - pad * 2) / (z.halfW * 2), (H - pad * 2) / (z.halfH * 2));
  const cx = W / 2, cz = H / 2, mx = x => cx + x * s, mz = zz => cz + zz * s;
  g.strokeStyle = 'rgba(255,211,90,0.35)'; g.lineWidth = 1.5;
  g.strokeRect(mx(-z.halfW), mz(-z.halfH), z.halfW * 2 * s, z.halfH * 2 * s);
  // Вода на миникарте: озёра, реки и мосты
  for (const l of (z.lakes || [])) {
    g.fillStyle = 'rgba(91,155,145,0.85)';
    g.beginPath(); g.arc(mx(l.x), mz(l.z), l.r * s, 0, 6.283); g.fill();
  }
  g.strokeStyle = 'rgba(91,155,145,0.85)'; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const rv of (z.rivers || [])) {
    const pts = rv.pts || [];
    g.lineWidth = Math.max(2, rv.w * s);
    g.beginPath(); g.moveTo(mx(pts[0][0]), mz(pts[0][1]));
    for (let i = 1; i < pts.length; i++) g.lineTo(mx(pts[i][0]), mz(pts[i][1]));
    g.stroke();
  }
  for (const b of (z.bridges || [])) {
    g.save(); g.translate(mx(b.x), mz(b.z)); g.rotate(-(b.yaw || 0));
    g.fillStyle = '#c9a05a'; g.fillRect(-2.2, -4, 4.4, 8); g.restore();
  }
  if (z.trails) {
    g.strokeStyle = 'rgba(214,194,138,0.24)'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const t of z.trails) {
      const pts = t.pts || t;
      g.beginPath(); g.moveTo(mx(pts[0][0]), mz(pts[0][1]));
      for (let i = 1; i < pts.length; i++) g.lineTo(mx(pts[i][0]), mz(pts[i][1]));
      g.stroke();
    }
  } else if (z.waystone) {
    g.strokeStyle = 'rgba(210,190,130,0.28)'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(mx(0), mz(z.spawn.z)); g.lineTo(mx(z.waystone.x), mz(z.waystone.z)); g.stroke();
  }
  for (const p of G.picks) {
    const isStory = p.kind === 'story';
    const isQ = p.kind && p.kind.startsWith('quest_');
    g.fillStyle = isStory ? '#ffe9a8' : p.kind === 'herb' ? '#6ee08a' : isQ ? '#7df7ff' : p.kind === 'lore' ? '#f2d36a'
      : p.kind === 'charm' ? '#d9a6ff' : p.kind === 'meat' ? '#d9705a' : p.kind === 'gems' ? '#ffe27a'
        : p.kind === 'chest' ? (p.tier === 'gold' ? '#ffcf4a' : '#c8834a') : '#ffd23c';
    g.beginPath(); g.arc(mx(p.x), mz(p.z), isStory ? 3.8 : p.kind === 'chest' ? 3.2 : 2.7, 0, 6.283); g.fill();
    if (isStory) {
      g.strokeStyle = 'rgba(255,233,168,0.8)'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(mx(p.x), mz(p.z), 6, 0, 6.283); g.stroke();
    }
  }
  for (const e of (z.events || [])) {
    if (e.id === 'mq_nest' && (G.save.mq?.mq_nest?.state || 'new') === 'new') {
      g.fillStyle = '#d9a6ff'; g.beginPath(); g.arc(mx(e.x), mz(e.z), 3.4, 0, 6.283); g.fill();
    }
  }
  for (const n of G.npcs) { g.fillStyle = '#ffd35a'; g.beginPath(); g.arc(mx(n.x), mz(n.z), 3, 0, 6.283); g.fill(); }
  for (const f of G.foes) if (f.alive) {
    g.fillStyle = f.boss ? '#ff4a2a' : '#e0684a';
    g.beginPath(); g.arc(mx(f.x), mz(f.z), f.boss ? 4.5 : 2.6, 0, 6.283); g.fill();
  }
  if (z.waystone) {
    const wx = mx(z.waystone.x), wz = mz(z.waystone.z);
    if (G.zoneCleared) {
      g.strokeStyle = 'rgba(174,240,122,0.55)'; g.lineWidth = 2;
      g.beginPath(); g.arc(wx, wz, 9, 0, 6.283); g.stroke();
    }
    g.save(); g.translate(wx, wz); g.rotate(Math.PI / 4);
    g.fillStyle = G.zoneCleared ? '#aef07a' : '#7fa4b4';
    g.fillRect(-3.6, -3.6, 7.2, 7.2); g.restore();
  }
  // Туман миникарты: открывается по мере прохождения
  const exp = G.explored[z.id];
  if (exp) {
    g.save();
    g.beginPath();
    g.rect(mx(-z.halfW), mz(-z.halfH), z.halfW * 2 * s, z.halfH * 2 * s);
    g.clip();
    g.fillStyle = 'rgba(9, 14, 8, 0.88)';
    for (let cz = 0; cz < exp.rows; cz++) for (let cx = 0; cx < exp.cols; cx++) {
      if (exp.data[cz * exp.cols + cx]) continue;
      const px = mx(-z.halfW + cx * MAP_FOG) - 0.5;
      const pz = mz(-z.halfH + cz * MAP_FOG) - 0.5;
      g.fillRect(px, pz, MAP_FOG * s + 1, MAP_FOG * s + 1);
    }
    g.restore();
  }
  if (h && h.alive) {
    g.save(); g.translate(mx(h.x), mz(h.z)); g.rotate(Math.PI - (h.fa || 0));
    g.fillStyle = '#fff7e0'; g.strokeStyle = '#2a1a06'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(0, -6); g.lineTo(4.4, 5); g.lineTo(0, 2.6); g.lineTo(-4.4, 5); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
  g.fillStyle = 'rgba(255,247,224,0.75)'; g.font = 'bold 12px Trebuchet MS';
  g.textAlign = 'center'; g.fillText('С', W / 2, 13);
  g.strokeStyle = 'rgba(255,211,90,0.5)'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
}

export const ui = {
  loading(f) { $('loadFill').style.width = Math.round(f * 100) + '%'; },
  ready(onPlayHub, onPlayBattle, onPlayStory) {
    $('loadbar').classList.add('hidden');
    $('play').classList.remove('hidden');
    $('reset').classList.remove('hidden');
    $('play').onclick = onPlayHub;
    if ($('playStory')) {
      $('playStory').classList.toggle('hidden', !onPlayStory);
      if (onPlayStory) $('playStory').onclick = onPlayStory;
    }
    $('toHub').onclick = onPlayHub;
    $('again').onclick = onPlayBattle;
  },
  renderIntro() {
    $('introTitle').textContent = STORY_INTRO.title;
    $('introText').innerHTML = STORY_INTRO.text.map(p => `<p>${p}</p>`).join('');
  },
  renderHeroSelect(selectedId, onSelect) {
    const box = $('heroSelect');
    box.innerHTML = '';
    for (const h of Object.values(HEROES)) {
      const card = document.createElement('div');
      card.className = 'heroCard' + (h.id === selectedId ? ' active' : '') + (h.unlocked ? '' : ' locked');
      card.innerHTML = `<b>${h.name}</b><small>${h.role}</small><p>${h.desc}</p>`;
      if (h.unlocked) card.onclick = () => { onSelect(h.id); ui.renderHeroSelect(h.id, onSelect); };
      box.appendChild(card);
    }
  },
  bindActions({ onCast, onDash, onJump, onAttack, onOpenShop, onCloseShop, onEnterGate, onBuy, onCloseIntro, onChooseDialog, onOpenJournal, onCloseJournal, onJournalTab, onToggleHud }) {
    $('ability').addEventListener('pointerdown', e => { e.stopPropagation(); onCast(); });
    $('dashBtn').addEventListener('pointerdown', e => { e.stopPropagation(); onDash(); });
    $('jumpBtn').addEventListener('pointerdown', e => { e.stopPropagation(); onJump(); });
    $('attackBtn').addEventListener('pointerdown', e => { e.stopPropagation(); onAttack(); });
    $('openShop').onclick = () => onOpenShop();
    $('hudBtn').onclick = () => onToggleHud && onToggleHud();
    $('shopClose').onclick = () => onCloseShop();
    $('shopEnter').onclick = () => onEnterGate();
    $('introGo').onclick = () => onCloseIntro();
    $('journalBtn').onclick = () => onOpenJournal();
    $('journalClose').onclick = () => onCloseJournal();
    for (const b of document.querySelectorAll('#jTabs button')) b.onclick = () => onJournalTab(b.dataset.tab);
    this._onBuy = onBuy;
    this._onChoose = onChooseDialog;
  },
  renderShop(G) {
    $('shopGems').textContent = G.save.gems;
    const list = $('shopList');
    list.innerHTML = '';
    for (const u of Object.values(UPGRADES)) {
      const lvl = G.save.upg[u.id] || 0;
      const max = lvl >= u.maxLvl;
      const cost = upgradeCost(u.id);
      const row = document.createElement('div');
      row.className = 'upgRow';
      row.innerHTML = `<div><b>${u.name} (${lvl}/${u.maxLvl})</b><small>${u.desc}</small></div>`;
      const btn = document.createElement('button');
      btn.className = 'btn';
      btn.textContent = max ? 'МАКС' : `${cost} ◆`;
      btn.disabled = max || G.save.gems < cost;
      btn.onclick = () => { if (this._onBuy && this._onBuy(u.id)) this.renderShop(G); };
      row.appendChild(btn);
      list.appendChild(row);
    }
  },
  renderDialog(dlg) {
    $('dlgName').textContent = dlg.speaker;
    $('dlgRole').textContent = dlg.role;
    $('dlgText').textContent = dlg.text;
    const box = $('dlgChoices');
    box.innerHTML = '';
    dlg.choices.forEach((c, idx) => {
      const b = document.createElement('button');
      b.className = 'btn' + (idx > 0 ? ' ghost' : '');
      b.textContent = c.label;
      b.onclick = () => this._onChoose && this._onChoose(idx);
      box.appendChild(b);
    });
  },
  mute(isOn, onToggle) {
    $('mute').classList.toggle('off', !isOn);
    if (onToggle) $('mute').onclick = onToggle;
  },
  error(msg) {
    const b = $('errBanner');
    b.textContent = 'Ошибка: ' + msg;
    b.classList.remove('hidden');
  },
  update(G) {
    put('title', 'hid', G.mode !== 'title', (el, v) => el.classList.toggle('hidden', v));
    put('hud', 'hid', G.mode === 'title' || G.mode === 'won' || G.mode === 'over', (el, v) => el.classList.toggle('hidden', v));
    put('end', 'hid', G.mode !== 'won' && G.mode !== 'over', (el, v) => el.classList.toggle('hidden', v));
    put('introModal', 'hid', !G.introOpen || G.mode !== 'play', (el, v) => el.classList.toggle('hidden', v));
    put('shop', 'hid', !G.shopOpen || G.mode !== 'play', (el, v) => {
      el.classList.toggle('hidden', v);
      if (!v) ui.renderShop(G);
    });
    put('journal', 'key', G.journalOpen ? 'open|' + G.journalTab + '|' + G.save.gems + '|' + (G.save.story?.idx ?? 0) + '|' + (G.save.story?.done ? 1 : 0) + '|' + Object.keys(G.save.story?.steps || {}).length : 'closed', (el, v) => {
      const open = v !== 'closed';
      el.classList.toggle('hidden', !open);
      if (open) {
        for (const b of document.querySelectorAll('#jTabs button')) b.classList.toggle('active', b.dataset.tab === G.journalTab);
        $('jBody').innerHTML = journalBody(G);
      }
    });
    put('toast', 'hid', !G.toast, (el, v) => el.classList.toggle('hidden', v));
    if (G.toast) {
      put('toast', 't', G.toast.text, (el, v) => { el.textContent = v; });
      $('toast').style.opacity = Math.min(1, G.toast.t * 2.2).toFixed(2);
    }
    put('danger', 'hid', !G.danger, (el, v) => el.classList.toggle('hidden', v));
    put('zoneSplash', 'hid', !G.zoneSplash, (el, v) => el.classList.toggle('hidden', v));
    if (G.zoneSplash) {
      put('splashTitle', 't', G.zoneSplash.title, (el, v) => { el.textContent = v; });
      put('splashSub', 't', G.zoneSplash.sub, (el, v) => { el.textContent = v; });
      const t = G.zoneSplash.t;
      $('zoneSplash').style.opacity = Math.max(0, Math.min(1, (3.8 - t) / 0.35, t / 0.7)).toFixed(2);
    }
    put('minimapWrap', 'hid', G.mode !== 'play', (el, v) => el.classList.toggle('hidden', v));
    put('bottomHud', 'hid', !G.hudOpen || !!G.dialog, (el, v) => el.classList.toggle('hidden', v));
    put('hudBtn', 'off', !G.hudOpen, (el, v) => el.classList.toggle('off', v));
    const meat = Number(G.save.flags.meat) || 0;
    put('meatHud', 'hid', meat <= 0, (el, v) => el.classList.toggle('hidden', v));
    put('meatCount', 't', String(meat), (el, v) => { el.textContent = v; });

    const dlgKey = G.dialog ? (G.dialog.npcId + '|' + G.dialog.role + '|' + G.dialog.text + '|' + G.dialog.choices.map(c => c.label).join('~')) : '';
    put('dialogBox', 'key', dlgKey, (el, v) => {
      el.classList.toggle('hidden', !v);
      if (v && G.dialog) ui.renderDialog(G.dialog);
    });
    if (G.mode === 'title') return;

    const h = G.hero, z = zone();
    drawMinimap(G);
    put('miniZone', 't', z.short, (el, v) => { el.textContent = v; });
    const aliveFoes = G.foes.filter(f => f.alive).length;
    const sc = storyScene();
    const sdone = sc ? storyStepDone(sc) : false;
    const hint = z.id === 'berezhki'
      ? (sc
        ? (sdone
          ? `Сцена ${storyProgress().done + 1}/14: дело сделано — вернись к ${sc.whoName} за решением`
          : `Сцена ${storyProgress().done + 1}/14: ${sc.step ? sc.step.goal : `поговори с ${sc.whoName}`}`)
        : (G.save.story?.done ? 'Глава «Первым в дом» пройдена. Обелиск ведёт в Белоград' : 'Найди Агафью у её избы на юге Бережков'))
      : z.safe
        ? (zoneUnlocked(4)
          ? (G.save.story?.started && !G.save.story?.done ? 'Древний обелиск ждёт: оттуда дорога в Бережки' : 'Иди к Старосте или к древнему обелиску на севере')
          : (G.save.flags.clearedAmber ? 'Бережки откроются после победы над Лешим' : 'Иди к Старосте или к древнему обелиску на севере'))
        : (G.zoneCleared ? 'Путь чист! Обелиск ждёт у дороги' : `Проказников в зоне: ${aliveFoes}`);

    put('heroName', 't', HEROES[h.name]?.name || 'Кот-Баюн', (el, v) => { el.textContent = v; });
    put('zoneBadge', 't', z.short, (el, v) => { el.textContent = v; });
    put('zoneHint', 't', hint, (el, v) => { el.textContent = v; });
    put('openShop', 'hid', !z.safe, (el, v) => el.classList.toggle('hidden', v));
    put('hpFill', 'w', Math.round(h.hp / h.maxHp * 100), (el, v) => { el.style.width = v + '%'; });
    put('hpText', 't', Math.ceil(h.hp) + ' / ' + h.maxHp, (el, v) => { el.textContent = v; });
    put('score', 't', String(G.save.gems), (el, v) => { el.textContent = v; });
    put('time', 't', fmt(G.run), (el, v) => { el.textContent = v; });
    put('abilityCd', 'h', Math.round(G.abilityCd / ABILITY.cd * 100), (el, v) => { el.style.height = v + '%'; });
    const dCd = HEROES[h.name]?.dash?.cd || 2.2;
    put('dashCd', 'h', Math.round(G.dashCd / dCd * 100), (el, v) => { el.style.height = v + '%'; });
    put('jumpCd', 'h', Math.round((G.jumpCd || 0) / 1.35 * 100), (el, v) => { el.style.height = v + '%'; });

    put('bubble', 'hid', !G.bubble || !!G.dialog, (el, v) => el.classList.toggle('hidden', v));
    if (G.bubble) {
      put('bubbleName', 't', G.bubble.who, (el, v) => { el.textContent = v; });
      put('bubbleText', 't', G.bubble.text, (el, v) => { el.textContent = v; });
    }
    if (G.mode === 'won' || G.mode === 'over') {
      put('endTitle', 't', G.mode === 'won' ? 'ПОБЕДА В ГЛАВЕ 1!' : 'ОТСТУПЛЕНИЕ В БЕЛОГРАД', (el, v) => { el.textContent = v; });
      put('endText', 't',
        (G.mode === 'won' ? 'Лунный Жёлудь возвращён, и Солнечная Явь спасена! ' : 'Самоцветы сохранены — усильтесь у Алтаря и попробуйте снова. ') +
        `Время: ${fmt(G.run)} • Добыто за вылазку: ${G.runGems} ◆`,
        (el, v) => { el.textContent = v; }
      );
    }
  },
};
