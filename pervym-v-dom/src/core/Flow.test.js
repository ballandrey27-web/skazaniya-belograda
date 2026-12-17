import { describe, expect, it } from 'vitest';
import { Flow } from './Flow.js';

function makeCtx(overrides = {}) {
  const trace = [];
  const ctx = {
    trace,
    say: async (line) => trace.push(`say:${line.text}`),
    wait: async (ms) => trace.push(`wait:${ms}`),
    titleCard: async (text) => trace.push(`title:${text}`),
    toast: async (text) => trace.push(`toast:${text}`),
    objective: (text) => trace.push(`objective:${text}`),
    setFlags: (patch) => trace.push(`set:${JSON.stringify(patch)}`),
    addCounter: (name, delta) => trace.push(`counter:${name}:${delta}`),
    cinematic: async (name) => trace.push(`cine:${name}`),
    fragment: (name) => overrides.fragments?.[name] ?? [],
    resolveIf: (step) => (overrides.flags?.has(step.flag) ? step.then : step.else ?? []),
    choice: async (step) => trace.push(`choice:${step.id}`),
    points: (step) => trace.push(`points:${(step.enable ?? []).join(',')}|${(step.disable ?? []).join(',')}`),
    nextScene: async (id) => trace.push(`next:${id}`),
    endScene: async (text) => trace.push(`end:${text}`),
  };
  return ctx;
}

describe('Flow', () => {
  it('проходит шаги по порядку', async () => {
    const ctx = makeCtx();
    const flow = new Flow(ctx);

    await flow.run([
      { do: 'title', text: 'Белое в синем' },
      { do: 'line', who: 'Агафья', text: 'Ты весь в деда.' },
      { do: 'lines', lines: [{ text: 'Раз' }, { text: 'Два' }] },
      { do: 'wait', ms: 10 },
      { do: 'objective', text: 'Хочу' },
      { do: 'toast', text: 'Три пути' },
      { do: 'set', flags: { s01_share: 'half' } },
      { do: 'counter', name: 'milk', delta: 2 },
      { do: 'cinematic', name: 'bow' },
      { do: 'point', enable: ['shirts'], disable: ['trail'] },
      { do: 'next', scene: 's02' },
    ]);

    expect(ctx.trace).toEqual([
      'title:Белое в синем',
      'say:Ты весь в деда.',
      'say:Раз',
      'say:Два',
      'wait:10',
      'objective:Хочу',
      'toast:Три пути',
      'set:{"s01_share":"half"}',
      'counter:milk:2',
      'cine:bow',
      'points:shirts|trail',
      'next:s02',
    ]);
    expect(flow.state).toBe('idle');
  });

  it('разворачивает вложенные фрагменты и if', async () => {
    const ctx = makeCtx({
      fragments: { spill: [{ do: 'cinematic', name: 'jug_fall' }] },
      flags: new Set(['s01_wet']),
    });
    const flow = new Flow(ctx);

    await flow.run([
      { do: 'sub', name: 'spill' },
      {
        do: 'if',
        flag: 's01_wet',
        then: [{ do: 'line', text: 'мокрый' }],
        else: [{ do: 'line', text: 'сухой' }],
      },
    ]);

    expect(ctx.trace).toEqual(['cine:jug_fall', 'say:мокрый']);
  });

  it('передаёт выбор сцене и выполняет шаги выбранного варианта', async () => {
    const ctx = makeCtx();
    ctx.choice = async (step) => {
      ctx.trace.push(`choice:${step.id}`);
      return { value: 'half', steps: [{ do: 'line', text: 'выбрано' }] };
    };
    const flow = new Flow(ctx);
    const choice = { do: 'choice', id: 's01_share', options: [] };

    await flow.run([choice, { do: 'line', text: 'после' }]);

    expect(ctx.trace).toEqual(['choice:s01_share', 'say:выбрано', 'say:после']);
    expect(flow.state).toBe('idle');
  });

  it('не запускает второй поток поверх занятого', async () => {
    const ctx = makeCtx();
    const flow = new Flow(ctx);
    let release;
    ctx.wait = () => {
      ctx.trace.push('wait:500');
      return new Promise((resolve) => { release = resolve; });
    };

    const running = flow.run([{ do: 'wait', ms: 500 }]);
    await Promise.resolve();
    await flow.run([{ do: 'line', text: 'лишний' }]);
    release();
    await running;

    expect(ctx.trace).toEqual(['wait:500']);
  });

  it('отменяется на полуслове', async () => {
    const ctx = makeCtx();
    const flow = new Flow(ctx);
    const running = flow.run([
      { do: 'line', text: 'первая' },
      { do: 'line', text: 'вторая' },
    ]);
    flow.cancel();
    await running;
    expect(ctx.trace).toEqual(['say:первая']);
  });
});
