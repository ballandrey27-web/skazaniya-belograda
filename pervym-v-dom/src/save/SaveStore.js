const KEY = 'pvd.save.v1';
const VERSION = 1;

const FALLBACK = {
  x: 1180,
  y: 790,
  form: 'cat',
};

function worldOf(data) {
  const source = data?.world && typeof data.world === 'object' ? data.world : {};
  const worldFlags = source.flags && Object.keys(source.flags).length
    ? source.flags
    : (data?.flags && Object.keys(data.flags).length ? data.flags : source.flags);
  return {
    flags: worldFlags && typeof worldFlags === 'object' ? worldFlags : {},
    counters: source.counters && typeof source.counters === 'object' ? source.counters : {},
    seen: Array.isArray(source.seen) ? source.seen : [],
    scenes: source.scenes && typeof source.scenes === 'object' ? source.scenes : {},
  };
}

export function defaultSave() {
  return {
    version: VERSION,
    updatedAt: 0,
    scene: 's01',
    form: FALLBACK.form,
    x: FALLBACK.x,
    y: FALLBACK.y,
    flags: {},
    world: { flags: {}, counters: {}, seen: [], scenes: {} },
  };
}

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== VERSION) return null;
    if (typeof data.x !== 'number' || typeof data.y !== 'number') return null;
    const world = worldOf(data);
    return {
      ...defaultSave(),
      ...data,
      world,
      flags: world.flags,
    };
  } catch (error) {
    console.warn('[Save] не удалось прочитать сейв', error);
    return null;
  }
}

export function writeSave(data) {
  try {
    const merged = { ...defaultSave(), ...data };
    const world = worldOf(merged);
    const payload = {
      ...merged,
      version: VERSION,
      updatedAt: Date.now(),
      world,
      flags: world.flags,
    };
    window.localStorage.setItem(KEY, JSON.stringify(payload));
    return true;
  } catch (error) {
    console.warn('[Save] не удалось записать сейв', error);
    return false;
  }
}

export function clearSave() {
  try {
    window.localStorage.removeItem(KEY);
    return true;
  } catch (error) {
    console.warn('[Save] не удалось стереть сейв', error);
    return false;
  }
}

export function hasSave() {
  return Boolean(loadSave());
}

export const SAVE_KEY = KEY;
