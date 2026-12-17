import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ANIMS, DIRS, FORMS, dirFromVector } from './forms.js';

const manifestPath = fileURLToPath(new URL('../../assets/chars/manifest.json', import.meta.url));
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

describe('направления', () => {
  const cases = [
    [0, 1, 'S'],
    [1, 1, 'SE'],
    [1, 0, 'E'],
    [1, -1, 'NE'],
    [0, -1, 'N'],
    [-1, -1, 'NW'],
    [-1, 0, 'W'],
    [-1, 1, 'SW'],
  ];

  it.each(cases)('вектор (%i, %i) даёт %s', (x, y, expected) => {
    expect(dirFromVector(x, y)).toBe(expected);
  });

  it('без движения держит юг', () => {
    expect(dirFromVector(0, 0)).toBe('S');
  });

  it('все направления из манифеста достижимы', () => {
    const reached = new Set(cases.map(([x, y]) => dirFromVector(x, y)));
    expect([...reached]).toEqual(DIRS);
  });
});

describe('манифест рантайм-атласов', () => {
  it('содержит четыре формы и шесть анимаций', () => {
    expect(Object.keys(manifest.forms)).toEqual(FORMS);
    for (const form of FORMS) {
      expect(Object.keys(manifest.forms[form].anims)).toEqual(ANIMS);
    }
  });

  it('ячейка 128 px, восемь кадров на направление', () => {
    expect(manifest.cell).toBe(128);
    expect(manifest.cols).toBe(8);
    expect(manifest.rows).toBe(8);
    expect(manifest.framesPerDir).toBe(8);
    expect(manifest.directions).toEqual(DIRS);
  });

  it('все файлы листов существуют', () => {
    for (const form of FORMS) {
      for (const anim of ANIMS) {
        const sheet = manifest.forms[form].anims[anim];
        const path = fileURLToPath(new URL(`../../assets/${sheet.file}`, import.meta.url));
        expect(existsSync(path), `${form}/${anim}: ${path}`).toBe(true);
        expect(sheet.frames).toBe(64);
        expect(sheet.fps).toBeGreaterThan(0);
      }
    }
  });
});
