import { describe, expect, it } from 'vitest';
import { validateCatalog, validateScene } from './schema.js';

function scene(overrides = {}) {
  return {
    id: 's01',
    act: 1,
    title: 'Белое в синем',
    location: 'izba-agafyi',
    timeOfDay: 'morning',
    durationMin: 30,
    size: 'L',
    systems: ['M1', 'M8'],
    beats: [
      { id: 'b01', text: 'Первый запуск' },
      { id: 'b02', text: 'Крынка падает' },
    ],
    branches: [
      { flag: 's01_share', options: [{ value: 'none' }, { value: 'half' }] },
    ],
    flags: { s01_share: 'unset' },
    echo: ['05'],
    assets: ['krynka'],
    tasks: { D: true, B: true, C: false, P: false, Q: false },
    ...overrides,
  };
}

describe('validateScene', () => {
  it('принимает корректную сцену', () => {
    const result = validateScene(scene());
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('ловит неверный размер и время суток', () => {
    const result = validateScene(scene({ size: 'XXL', timeOfDay: 'noon' }));
    expect(result.ok).toBe(false);
    expect(result.errors.join('\n')).toContain('size');
    expect(result.errors.join('\n')).toContain('timeOfDay');
  });

  it('ловит повтор бита и пустой текст', () => {
    const result = validateScene(scene({
      beats: [
        { id: 'b01', text: 'раз' },
        { id: 'b01', text: '' },
      ],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join('\n')).toContain('повтор бита');
    expect(result.errors.join('\n')).toContain('text');
  });

  it('ловит ветку с одним вариантом', () => {
    const result = validateScene(scene({
      branches: [{ flag: 's01_share', options: [{ value: 'none' }] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join('\n')).toContain('минимум два');
  });

  it('предупреждает о флаге ветки, не описанном в flags', () => {
    const result = validateScene(scene({
      branches: [{ flag: 's01_other', options: [{ value: 'a' }, { value: 'b' }] }],
    }));
    expect(result.ok).toBe(true);
    expect(result.warnings.join('\n')).toContain('s01_other');
  });

  it('ловит неизвестную систему и поле', () => {
    const result = validateScene(scene({ systems: ['M11'], extra: true }));
    expect(result.ok).toBe(false);
    expect(result.errors.join('\n')).toContain('M11');
    expect(result.warnings.join('\n')).toContain('extra');
  });
});

describe('validateCatalog', () => {
  it('ловит дубли id и несовпадение акта с папкой', () => {
    const result = validateCatalog([
      { doc: scene(), file: 'act1/s01.json', actDir: 1 },
      { doc: scene({ act: 2 }), file: 'act2/s01.json', actDir: 2 },
    ]);
    expect(result.ok).toBe(false);
    expect(result.errors.join('\n')).toContain('уже занят');
  });

  it('предупреждает о ещё не существующей сцене из echo', () => {
    const result = validateCatalog([
      { doc: scene({ echo: ['05', '38'] }), file: 'act1/s01.json', actDir: 1 },
    ]);
    expect(result.ok).toBe(true);
    expect(result.warnings.filter((w) => w.includes('echo')).length).toBe(2);
  });
});
