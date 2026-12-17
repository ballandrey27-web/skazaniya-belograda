/**
 * Состояние мира: флаги, счётчики, посещённые сцены.
 * Всё, что меняет сюжет, живёт здесь — сцены и UI только читают.
 */
export class WorldState {
  constructor(data = {}) {
    this.flags = { ...(data.flags ?? {}) };
    this.counters = { ...(data.counters ?? {}) };
    this.seen = Array.isArray(data.seen) ? [...data.seen] : [];
    this.scenes = { ...(data.scenes ?? {}) };
  }

  static fromSave(save) {
    if (!save) return new WorldState();
    const world = save.world ?? {};
    return new WorldState({
      flags: world.flags ?? save.flags ?? {},
      counters: world.counters ?? {},
      seen: world.seen ?? [],
      scenes: world.scenes ?? {},
    });
  }

  /** Заполняет значения по умолчанию, не перетирая уже поставленные. */
  seed(defaults = {}) {
    for (const [name, value] of Object.entries(defaults)) {
      if (!(name in this.flags)) this.flags[name] = value;
    }
  }

  has(name) {
    const value = this.flags[name];
    return value !== undefined && value !== null && value !== false && value !== 'unset';
  }

  get(name, fallback = null) {
    return name in this.flags ? this.flags[name] : fallback;
  }

  set(patch = {}) {
    for (const [name, value] of Object.entries(patch)) {
      if (value === null || value === undefined) delete this.flags[name];
      else this.flags[name] = value;
    }
  }

  add(name, delta = 1) {
    this.counters[name] = (this.counters[name] ?? 0) + delta;
    return this.counters[name];
  }

  markSeen(sceneId) {
    if (!this.seen.includes(sceneId)) this.seen.push(sceneId);
  }

  completeScene(sceneId, branch = null) {
    this.scenes[sceneId] = { branch, at: Date.now() };
    this.markSeen(sceneId);
  }

  isDone(sceneId) {
    return Boolean(this.scenes[sceneId]);
  }

  branchOf(sceneId) {
    return this.scenes[sceneId]?.branch ?? null;
  }

  snapshot() {
    return {
      flags: { ...this.flags },
      counters: { ...this.counters },
      seen: [...this.seen],
      scenes: { ...this.scenes },
    };
  }
}
