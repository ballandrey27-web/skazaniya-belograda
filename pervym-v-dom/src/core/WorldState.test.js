import { describe, expect, it } from 'vitest';
import { WorldState } from './WorldState.js';

describe('WorldState', () => {
  it('ставит флаги, считает счётчики и запоминает сцены', () => {
    const world = new WorldState();
    world.set({ s01_share: 'half', s01_wet: false });
    world.set({ s01_wet: true });
    world.add('milk', 2);
    world.add('milk');

    expect(world.get('s01_share')).toBe('half');
    expect(world.has('s01_wet')).toBe(true);
    expect(world.counters.milk).toBe(3);

    world.completeScene('s01', 'half');
    expect(world.isDone('s01')).toBe(true);
    expect(world.branchOf('s01')).toBe('half');
    expect(world.seen).toEqual(['s01']);
  });

  it('не считает «unset» установленным флагом', () => {
    const world = new WorldState({ flags: { s01_share: 'unset' } });
    expect(world.has('s01_share')).toBe(false);

    world.set({ s01_share: 'none' });
    expect(world.has('s01_share')).toBe(true);
  });

  it('восстанавливается из сейва и переживает снимок', () => {
    const save = {
      world: {
        flags: { s02_mice: 'evicted' },
        counters: { pounces: 4 },
        seen: ['s01'],
        scenes: { s01: { branch: 'half', at: 1 } },
      },
    };
    const world = WorldState.fromSave(save);
    expect(world.get('s02_mice')).toBe('evicted');
    expect(world.counters.pounces).toBe(4);
    expect(world.branchOf('s01')).toBe('half');

    const copy = new WorldState(world.snapshot());
    expect(copy.snapshot()).toEqual(world.snapshot());
  });

  it('seed не перетирает уже поставленные значения', () => {
    const world = new WorldState({ flags: { s01_bow: false } });
    world.seed({ s01_bow: true, s01_wet: false });
    expect(world.get('s01_bow')).toBe(false);
    expect(world.get('s01_wet')).toBe(false);
  });
});
