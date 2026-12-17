import { izbaAgafyi } from './izba.js';
import { ambarny } from './ambarny.js';
import { ogorody } from './ogorody.js';
import { dvor } from './dvor.js';
import { pristan } from './pristan.js';
import { kryshi } from './kryshi.js';
import { izbaVecher } from './izba-vecher.js';
import { iznanka } from './iznanka.js';
import { pogreb } from './pogreb.js';
import { yarmarka } from './yarmarka.js';
import { stena } from './stena.js';
import { most } from './most.js';
import { sny } from './sny.js';
import { pech } from './pech.js';

export const ROOMS = new Map([
  [izbaAgafyi.id, izbaAgafyi],
  [ambarny.id, ambarny],
  [ogorody.id, ogorody],
  [dvor.id, dvor],
  [pristan.id, pristan],
  [kryshi.id, kryshi],
  [izbaVecher.id, izbaVecher],
  [iznanka.id, iznanka],
  [pogreb.id, pogreb],
  [yarmarka.id, yarmarka],
  [stena.id, stena],
  [most.id, most],
  [sny.id, sny],
  [pech.id, pech],
]);

export function getRoom(id, fallback = 'izba-agafyi') {
  return ROOMS.get(id) ?? ROOMS.get(fallback) ?? izbaAgafyi;
}
