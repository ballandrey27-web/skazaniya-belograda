/**
 * Исполнитель сценарных шагов. Сцена даёт контекст:
 *   say(line) -> Promise, wait(ms), titleCard(t), toast(t), objective(t),
 *   cinematic(name) -> Promise, choice(step) -> Promise<value>,
 *   nextScene(id) -> Promise.
 *
 * Шаги — обычные объекты из JSON, поэтому сценарий остаётся данными.
 */
export class Flow {
  constructor(ctx) {
    this.ctx = ctx;
    this.state = 'idle';
    this.cancelled = false;
    this.current = null;
  }

  cancel() {
    this.cancelled = true;
    this.state = 'idle';
  }

  resetCancel() {
    this.cancelled = false;
  }

  get busy() {
    return this.state === 'run' || this.state === 'choice';
  }

  async run(steps, label = 'scene') {
    if (!Array.isArray(steps) || steps.length === 0) return;
    if (this.busy) {
      console.warn('[Flow] попытка запустить шаги поверх занятого потока:', label);
      return;
    }

    this.resetCancel();
    this.state = 'run';
    this.label = label;

    try {
      await this.runSteps(steps);
    } catch (error) {
      if (!this.cancelled) console.error('[Flow]', label, error);
    } finally {
      if (!this.cancelled) this.state = 'idle';
    }
  }

  async runSteps(steps) {
    for (const step of steps) {
      if (this.cancelled) return;
      if (!step || typeof step !== 'object') continue;
      this.current = step;
      await this.step(step);
      if (this.cancelled) return;
    }
  }

  async step(step) {
    const ctx = this.ctx;

    switch (step.do) {
      case 'line':
        await ctx.say(step);
        return;

      case 'lines':
        for (const line of step.lines ?? []) {
          if (this.cancelled) return;
          await ctx.say(line);
        }
        return;

      case 'wait':
        await ctx.wait(step.ms ?? 400);
        return;

      case 'title':
        await ctx.titleCard(step.text ?? '', step.sub ?? '');
        return;

      case 'objective':
        ctx.objective(step.text ?? '');
        return;

      case 'toast':
        ctx.toast(step.text ?? '');
        return;

      case 'set':
        ctx.setFlags(step.flags ?? {});
        return;

      case 'counter':
        ctx.addCounter(step.name, step.delta ?? 1);
        return;

      case 'cinematic':
        await ctx.cinematic(step.name);
        return;

      case 'sub':
        await this.runSteps(ctx.fragment(step.name));
        return;

      case 'choice': {
        this.state = 'choice';
        const picked = await ctx.choice(step);
        if (this.cancelled) return;
        this.state = 'run';
        if (picked?.steps?.length) await this.runSteps(picked.steps);
        return;
      }

      case 'if':
        await this.runSteps(ctx.resolveIf(step));
        return;

      case 'point':
        ctx.points(step);
        return;

      case 'next':
        await ctx.nextScene(step.scene ?? null);
        return;

      case 'end':
        await ctx.endScene(step.text ?? null);
        return;

      default:
        console.warn('[Flow] неизвестный шаг', step.do);
    }
  }
}
