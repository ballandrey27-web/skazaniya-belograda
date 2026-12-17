// Все цифры игры, тексты и настройки вида лежат здесь. Баланс правится только в этом файле.

// Вид: '3d' — объёмный рендер (gfx3d.js, нужен three.js в папке lib), '2d' — плоский рисунок на холсте (gfx2d.js).
export const VIEW = {
  render: '3d',
  sky: 0xbfe3d2,                 // цвет неба и тумана
  ground: [0.36, 0.60, 0.27],    // цвет земли, пока нет нарисованной плитки
  groundTile: '',                // например 'assets/ground/grass.jpg' (делает tools/prep_ground.py)
  viewH: 22,                     // сколько единиц мира помещается на экране по высоте
};

// Рост персонажей и высота объектов в единицах мира (1 единица примерно метр)
export const CHARS = { hero: 1.9, slime: 1.2 };
export const PROPS = { 'world/tree': 5.5, 'world/rock': 1.4 };

export const HERO = { hp: 100, dmg: 12, cd: 0.6, windup: 0.18, speed: 7, reach: 1.8, r: 0.6 };
export const FOES = {
  slime: { hp: 30, dmg: 6, cd: 1.2, windup: 0.45, speed: 3.2, reach: 1.3, r: 0.55, sight: 11 },
};
// Забег: сколько звёзд собрать для победы, размер поля, как часто приходят враги
export const RUN = { goal: 12, mapR: 26, starsOnMap: 5, foesAtStart: 4, foeEvery: 5, maxFoes: 9 };
export const ABILITY = { name: 'Удар по кругу', cd: 6, r: 3.4, dmg: 30 };

// Реплики: ключ: ['кто говорит', 'текст']. Их же озвучивает tools/make_voice.py (голоса — в tools/voices.json).
export const LINES = {
  start: ['hero', 'Ну что, поехали!'],
  low: ['hero', 'Ой. Мне бы передохнуть!'],
  win: ['hero', 'Вот это я молодец!'],
};
export const NAMES = { hero: 'Герой' };
