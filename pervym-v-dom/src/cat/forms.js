// Описание форм и анимаций кота. Порядок направлений совпадает с листами прототипа.
export const FORMS = ['cat', 'ember', 'traveller', 'threshold'];
export const ANIMS = ['idle', 'walk', 'run', 'jump', 'swipe', 'sneak'];
export const DIRS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
export const CELL = 128;
export const ORIGIN = { x: 0.5, y: 0.75390625 };
export const DEFAULT_FORM = 'cat';
export const LOOPING = new Set(['idle', 'walk', 'run', 'sneak']);
export const FORM_LABEL = {
  cat: 'кот',
  ember: 'уголёк',
  traveller: 'странник',
  threshold: 'Первоход',
};

/**
 * Направление из вектора скорости. 0 — юг, 2 — восток, 4 — север, 6 — запад.
 * @param {number} x
 * @param {number} y
 */
export function dirFromVector(x, y) {
  if (!x && !y) return 'S';
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  const index = ((Math.round((90 - deg) / 45) % 8) + 8) % 8;
  return DIRS[index];
}
