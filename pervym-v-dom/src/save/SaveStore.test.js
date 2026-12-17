import { beforeEach, describe, expect, it } from 'vitest';
import { SAVE_KEY, clearSave, defaultSave, loadSave, writeSave } from './SaveStore.js';

const memory = new Map();

beforeEach(() => {
  memory.clear();
  globalThis.window = {
    localStorage: {
      getItem: (key) => (memory.has(key) ? memory.get(key) : null),
      setItem: (key, value) => memory.set(key, String(value)),
      removeItem: (key) => memory.delete(key),
    },
  };
});

describe('SaveStore', () => {
  it('без сейва возвращает null', () => {
    expect(loadSave()).toBeNull();
  });

  it('пишет и читает позицию, форму и флаги', () => {
    const ok = writeSave({ scene: 's01', form: 'ember', x: 700, y: 650, flags: { s01_share: 'half' } });
    expect(ok).toBe(true);
    const save = loadSave();
    expect(save).toMatchObject({
      version: 1,
      scene: 's01',
      form: 'ember',
      x: 700,
      y: 650,
      flags: { s01_share: 'half' },
    });
    expect(save.updatedAt).toBeGreaterThan(0);
  });

  it('переживает битый JSON', () => {
    memory.set(SAVE_KEY, '{не json');
    expect(loadSave()).toBeNull();
  });

  it('игнорирует чужую версию', () => {
    memory.set(SAVE_KEY, JSON.stringify({ ...defaultSave(), version: 99 }));
    expect(loadSave()).toBeNull();
  });

  it('сбрасывает сейв', () => {
    writeSave({ x: 1, y: 2 });
    expect(clearSave()).toBe(true);
    expect(loadSave()).toBeNull();
  });
});
