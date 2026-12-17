import { describe, expect, it } from 'vitest';
import { validateScene } from './schema.js';
import { getRoom } from '../world/rooms/index.js';
import s01 from '../../content/acts/act1/s01.json';
import s02 from '../../content/acts/act1/s02.json';
import s03 from '../../content/acts/act1/s03.json';
import s04 from '../../content/acts/act1/s04.json';
import s05 from '../../content/acts/act1/s05.json';
import s06 from '../../content/acts/act1/s06.json';
import s07 from '../../content/acts/act1/s07.json';
import s08 from '../../content/acts/act1/s08.json';
import s09 from '../../content/acts/act2/s09.json';
import s10 from '../../content/acts/act2/s10.json';
import s11 from '../../content/acts/act2/s11.json';
import s12 from '../../content/acts/act2/s12.json';
import s13 from '../../content/acts/act2/s13.json';
import s14 from '../../content/acts/act2/s14.json';

const DOCS = [s01, s02, s03, s04, s05, s06, s07, s08, s09, s10, s11, s12, s13, s14];

function eachStep(steps, visit) {
  for (const step of steps ?? []) {
    visit(step);
    if (step.do === 'choice') {
      for (const option of step.options ?? []) eachStep(option.steps, visit);
    }
    if (step.do === 'if') {
      eachStep(step.then, visit);
      eachStep(step.else, visit);
    }
  }
}

function collectSteps(doc) {
  const steps = [];
  eachStep(doc.flow?.intro, (step) => steps.push(step));
  eachStep(doc.flow?.after, (step) => steps.push(step));
  for (const fragment of Object.values(doc.flow?.fragments ?? {})) {
    eachStep(fragment, (step) => steps.push(step));
  }
  for (const action of Object.values(doc.flow?.interactions ?? {})) {
    eachStep(action.steps, (step) => steps.push(step));
  }
  return steps;
}

describe('срез 01–03 и акты I–II', () => {
  it('каждая сцена проходит схему', () => {
    for (const doc of DOCS) {
      const result = validateScene(doc, { file: doc.id });
      expect(result.errors).toEqual([]);
    }
  });

  it('сцены ссылаются на существующие комнаты', () => {
    for (const doc of DOCS) {
      const room = getRoom(doc.location, doc.layout?.room);
      expect(room.id).toBe(doc.location);
      expect(room.points).toBeTruthy();
      expect(room.cinematics).toBeTruthy();
    }
  });

  it('все точки и катсцены из сценария существуют в комнате', () => {
    for (const doc of DOCS) {
      const room = getRoom(doc.location, doc.layout?.room);
      for (const step of collectSteps(doc)) {
        if (step.do === 'point') {
          for (const id of step.enable ?? []) expect(room.points[id], `${doc.id}: point ${id}`).toBeDefined();
          for (const id of step.disable ?? []) expect(room.points[id], `${doc.id}: point ${id}`).toBeDefined();
        }
        if (step.do === 'choice') {
          for (const option of step.options ?? []) {
            expect(room.points[option.point], `${doc.id}: choice ${option.point}`).toBeDefined();
          }
        }
        if (step.do === 'cinematic') {
          expect(room.cinematics[step.name], `${doc.id}: cinematic ${step.name}`).toBeDefined();
        }
      }
    }
  });

  it('у каждой ветки есть выбор, который её ставит', () => {
    for (const doc of DOCS) {
      const steps = collectSteps(doc);
      for (const branch of doc.branches ?? []) {
        const choice = steps.find((step) => step.do === 'choice' && step.id === branch.flag);
        expect(choice, `${doc.id}: нет выбора ${branch.flag}`).toBeDefined();
        for (const option of branch.options) {
          expect(choice.options.some((item) => item.value === option.value)).toBe(true);
        }
      }
    }
  });

  it('точки комнат лежат внутри границ и не липнут друг к другу', () => {
    for (const doc of DOCS) {
      const room = getRoom(doc.location, doc.layout?.room);
      const bounds = room.bounds;
      for (const [id, point] of Object.entries(room.points)) {
        expect(point.x, `${room.id}.${id}.x`).toBeGreaterThanOrEqual(bounds.x);
        expect(point.x, `${room.id}.${id}.x`).toBeLessThanOrEqual(bounds.x + bounds.width);
        expect(point.y, `${room.id}.${id}.y`).toBeGreaterThanOrEqual(bounds.y);
        expect(point.y, `${room.id}.${id}.y`).toBeLessThanOrEqual(bounds.y + bounds.height);

        for (const [otherId, other] of Object.entries(room.points)) {
          if (otherId <= id) continue;
          const distance = Math.hypot(point.x - other.x, point.y - other.y);
          expect(distance, `${room.id}: ${id} ↔ ${otherId}`).toBeGreaterThan(32);
        }
      }
    }
  });
});
