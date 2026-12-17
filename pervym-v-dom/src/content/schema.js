/**
 * Схема сюжетной сцены. Один и тот же код работает в браузере и в Node,
 * чтобы валидатор и игра не разъезжались.
 */

export const SCENE_ID = /^s\d{2}$/;
export const ACTS = [1, 2, 3, 4, 5];
export const SIZES = ['S', 'M', 'L', 'XL'];
export const TIMES = ['dawn', 'morning', 'day', 'evening', 'night', 'rain'];
export const SYSTEMS = [
  'M1', 'M2', 'M3', 'M4', 'M5',
  'M6', 'M7', 'M8', 'M9', 'M10',
];
export const TASKS = ['D', 'B', 'C', 'P', 'Q'];
export const FLAG_NAME = /^[a-z0-9_]+$/i;

const TOP_LEVEL = new Set([
  'id', 'act', 'title', 'location', 'timeOfDay', 'durationMin', 'size',
  'systems', 'layout', 'beats', 'branches', 'flags', 'echo', 'assets', 'tasks', 'flow',
]);

const FLOW_STEPS = new Set([
  'line', 'lines', 'wait', 'title', 'objective', 'toast', 'set', 'counter',
  'cinematic', 'sub', 'choice', 'if', 'point', 'next', 'end',
]);

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

/**
 * Проверяет одну сцену. Возвращает { ok, errors, warnings }.
 * @param {unknown} doc
 * @param {{ file?: string }} [options]
 */
export function validateScene(doc, options = {}) {
  const errors = [];
  const warnings = [];
  const prefix = options.file ? `${options.file}: ` : '';
  const err = (message) => errors.push(prefix + message);
  const warn = (message) => warnings.push(prefix + message);

  if (!isObject(doc)) {
    err('сцена должна быть JSON-объектом');
    return { ok: false, errors, warnings };
  }

  for (const key of Object.keys(doc)) {
    if (!TOP_LEVEL.has(key)) warn(`неизвестное поле «${key}»`);
  }

  if (!isText(doc.id)) err('id обязателен');
  else if (!SCENE_ID.test(doc.id)) err(`id «${doc.id}» должен выглядеть как s01`);

  if (!Number.isInteger(doc.act) || !ACTS.includes(doc.act)) {
    err(`act должен быть одним из ${ACTS.join(', ')}`);
  }

  if (!isText(doc.title)) err('title обязателен');
  if (!isText(doc.location)) err('location обязателен');

  if (!TIMES.includes(doc.timeOfDay)) {
    err(`timeOfDay должен быть одним из ${TIMES.join(', ')}`);
  }

  if (!isNumber(doc.durationMin) || doc.durationMin <= 0 || doc.durationMin > 240) {
    err('durationMin должен быть числом от 1 до 240');
  }

  if (!SIZES.includes(doc.size)) {
    err(`size должен быть одним из ${SIZES.join(', ')}`);
  }

  if (!Array.isArray(doc.systems) || doc.systems.length === 0) {
    err('systems должен быть непустым массивом кодов M1–M10');
  } else {
    const seen = new Set();
    for (const code of doc.systems) {
      if (!SYSTEMS.includes(code)) err(`неизвестная система «${code}»`);
      if (seen.has(code)) warn(`система «${code}» указана дважды`);
      seen.add(code);
    }
  }

  validateLayout(doc.layout, err);
  validateBeats(doc.beats, err, warn);
  validateBranches(doc.branches, doc.flags, err, warn);
  validateFlags(doc.flags, err);
  validateEcho(doc.echo, err);
  validateAssets(doc.assets, err);
  validateTasks(doc.tasks, err, warn);
  validateFlow(doc.flow, err, warn);

  return { ok: errors.length === 0, errors, warnings };
}

function validateLayout(layout, err) {
  if (layout === undefined) return;
  if (!isObject(layout)) {
    err('layout должен быть объектом');
    return;
  }
  if (!isText(layout.room)) err('layout.room обязателен');
  if (layout.spawn !== undefined) {
    if (!isObject(layout.spawn) || !isNumber(layout.spawn.x) || !isNumber(layout.spawn.y)) {
      err('layout.spawn должен быть { x, y } с числами');
    }
  }
  if (layout.camera !== undefined) {
    if (!isObject(layout.camera) || !isNumber(layout.camera.zoom)) {
      err('layout.camera должен быть { zoom } с числом');
    } else if (layout.camera.zoom < 1 || layout.camera.zoom > 2.5) {
      err('layout.camera.zoom должен быть от 1 до 2.5');
    }
  }
}

function validateBeats(beats, err, warn) {
  if (!Array.isArray(beats) || beats.length === 0) {
    err('beats должен быть непустым массивом');
    return;
  }
  const seen = new Set();
  beats.forEach((beat, index) => {
    if (!isObject(beat)) {
      err(`beats[${index}] должен быть объектом`);
      return;
    }
    if (!isText(beat.id)) err(`beats[${index}].id обязателен`);
    else {
      if (seen.has(beat.id)) err(`повтор бита «${beat.id}»`);
      seen.add(beat.id);
    }
    if (!isText(beat.text)) err(`beats[${index}].text обязателен`);
    if (beat.system !== undefined && !SYSTEMS.includes(beat.system)) {
      warn(`beats[${index}].system «${beat.system}» неизвестен`);
    }
  });
}

function validateBranches(branches, flags, err, warn) {
  if (branches === undefined) return;
  if (!Array.isArray(branches)) {
    err('branches должен быть массивом');
    return;
  }

  const seenFlags = new Set();
  branches.forEach((branch, index) => {
    if (!isObject(branch)) {
      err(`branches[${index}] должен быть объектом`);
      return;
    }
    if (!isText(branch.flag)) err(`branches[${index}].flag обязателен`);
    else {
      if (!FLAG_NAME.test(branch.flag)) err(`branches[${index}].flag «${branch.flag}» содержит недопустимые символы`);
      if (seenFlags.has(branch.flag)) err(`ветка «${branch.flag}» объявлена дважды`);
      seenFlags.add(branch.flag);
      if (isObject(flags) && !(branch.flag in flags)) {
        warn(`флаг «${branch.flag}» не описан в flags`);
      }
    }

    if (!Array.isArray(branch.options) || branch.options.length < 2) {
      err(`branches[${index}].options должен содержать минимум два варианта`);
      return;
    }

    const values = new Set();
    branch.options.forEach((option, optionIndex) => {
      if (!isObject(option)) {
        err(`branches[${index}].options[${optionIndex}] должен быть объектом`);
        return;
      }
      if (!isText(option.value)) {
        err(`branches[${index}].options[${optionIndex}].value обязателен`);
      } else if (values.has(option.value)) {
        err(`значение «${option.value}» повторяется в ветке «${branch.flag}»`);
      } else {
        values.add(option.value);
      }
      if (option.label !== undefined && !isText(option.label)) {
        err(`branches[${index}].options[${optionIndex}].label должен быть строкой`);
      }
    });
  });
}

function validateFlags(flags, err) {
  if (flags === undefined) return;
  if (!isObject(flags)) {
    err('flags должен быть объектом');
    return;
  }
  for (const [name, value] of Object.entries(flags)) {
    if (!FLAG_NAME.test(name)) err(`флаг «${name}» содержит недопустимые символы`);
    if (!['string', 'number', 'boolean'].includes(typeof value)) {
      err(`флаг «${name}» должен быть строкой, числом или boolean`);
    }
  }
}

function validateEcho(echo, err) {
  if (echo === undefined) return;
  if (!Array.isArray(echo)) {
    err('echo должен быть массивом номеров сцен');
    return;
  }
  for (const id of echo) {
    if (typeof id !== 'string' || !/^\d{2}$/.test(id)) {
      err(`echo «${id}» должен быть номером сцены из двух цифр`);
    }
  }
}

function validateAssets(assets, err) {
  if (assets === undefined) return;
  if (!Array.isArray(assets)) {
    err('assets должен быть массивом строк');
    return;
  }
  for (const asset of assets) {
    if (!isText(asset)) err('assets содержит пустое имя');
  }
}

function validateTasks(tasks, err, warn) {
  if (tasks === undefined) return;
  if (!isObject(tasks)) {
    err('tasks должен быть объектом');
    return;
  }
  for (const [code, value] of Object.entries(tasks)) {
    if (!TASKS.includes(code)) warn(`неизвестный код задачи «${code}»`);
    if (typeof value !== 'boolean') err(`tasks.${code} должен быть boolean`);
  }
}

function validateFlow(flow, err, warn) {
  if (flow === undefined) return;
  if (!isObject(flow)) {
    err('flow должен быть объектом');
    return;
  }

  if (flow.intro !== undefined) validateSteps(flow.intro, err, warn, 'flow.intro');
  if (flow.after !== undefined) validateSteps(flow.after, err, warn, 'flow.after');

  if (flow.fragments !== undefined) {
    if (!isObject(flow.fragments)) err('flow.fragments должен быть объектом');
    else {
      for (const [name, steps] of Object.entries(flow.fragments)) {
        validateSteps(steps, err, warn, `flow.fragments.${name}`);
      }
    }
  }

  if (flow.interactions !== undefined) {
    if (!isObject(flow.interactions)) err('flow.interactions должен быть объектом');
    else {
      for (const [id, action] of Object.entries(flow.interactions)) {
        const at = `flow.interactions.${id}`;
        if (!isObject(action)) {
          err(`${at} должен быть объектом`);
          continue;
        }
        if (!isText(action.label)) warn(`${at}.label пуст`);
        validateSteps(action.steps ?? [], err, warn, `${at}.steps`);
        if (action.once !== undefined && typeof action.once !== 'boolean') {
          err(`${at}.once должен быть boolean`);
        }
      }
    }
  }

  if (flow.choice !== undefined) {
    validateChoice(flow.choice, err, warn, 'flow.choice');
  }
}

function validateSteps(steps, err, warn, path) {
  if (!Array.isArray(steps)) {
    err(`${path} должен быть массивом шагов`);
    return;
  }

  steps.forEach((step, index) => {
    const at = `${path}[${index}]`;
    if (!isObject(step)) {
      err(`${at} должен быть объектом`);
      return;
    }
    if (!FLOW_STEPS.has(step.do)) {
      err(`${at}.do «${step.do}» неизвестен`);
      return;
    }

    switch (step.do) {
      case 'line':
        if (!isText(step.text)) err(`${at}.text обязателен`);
        if (step.who !== undefined && typeof step.who !== 'string') err(`${at}.who должен быть строкой`);
        break;

      case 'lines':
        if (!Array.isArray(step.lines) || step.lines.length === 0) {
          err(`${at}.lines должен быть непустым массивом`);
        } else {
          step.lines.forEach((line, lineIndex) => {
            if (!isObject(line) || !isText(line.text)) {
              err(`${at}.lines[${lineIndex}].text обязателен`);
            }
          });
        }
        break;

      case 'wait':
        if (!isNumber(step.ms) || step.ms < 0 || step.ms > 20000) {
          err(`${at}.ms должен быть числом от 0 до 20000`);
        }
        break;

      case 'title':
        if (!isText(step.text)) err(`${at}.text обязателен`);
        if (step.sub !== undefined && typeof step.sub !== 'string') err(`${at}.sub должен быть строкой`);
        break;

      case 'objective':
      case 'toast':
        if (!isText(step.text)) err(`${at}.text обязателен`);
        break;

      case 'set':
        if (!isObject(step.flags)) err(`${at}.flags должен быть объектом`);
        else {
          for (const [name, value] of Object.entries(step.flags)) {
            if (!FLAG_NAME.test(name)) err(`${at}.flags: недопустимое имя «${name}»`);
            if (!['string', 'number', 'boolean'].includes(typeof value)) {
              err(`${at}.flags.${name} должен быть строкой, числом или boolean`);
            }
          }
        }
        break;

      case 'counter':
        if (!isText(step.name)) err(`${at}.name обязателен`);
        if (!isNumber(step.delta)) err(`${at}.delta должен быть числом`);
        break;

      case 'cinematic':
      case 'sub':
        if (!isText(step.name)) err(`${at}.name обязателен`);
        break;

      case 'point':
        if (step.enable !== undefined && !Array.isArray(step.enable)) {
          err(`${at}.enable должен быть массивом id`);
        }
        if (step.disable !== undefined && !Array.isArray(step.disable)) {
          err(`${at}.disable должен быть массивом id`);
        }
        break;

      case 'if': {
        if (!isText(step.flag)) err(`${at}.flag обязателен`);
        if (!Array.isArray(step.then)) err(`${at}.then должен быть массивом шагов`);
        else validateSteps(step.then, err, warn, `${at}.then`);
        if (step.else !== undefined) {
          if (!Array.isArray(step.else)) err(`${at}.else должен быть массивом шагов`);
          else validateSteps(step.else, err, warn, `${at}.else`);
        }
        break;
      }

      case 'choice':
        validateChoice(step, err, warn, at);
        break;

      case 'next':
        if (step.scene !== null && step.scene !== undefined && !SCENE_ID.test(step.scene)) {
          err(`${at}.scene должен выглядеть как s02 или быть null`);
        }
        break;

      case 'end':
        if (step.text !== undefined && !isText(step.text)) err(`${at}.text должен быть строкой`);
        break;

      default:
        warn(`шаг «${step.do}» в ${at} не проверяется`);
    }
  });
}

function validateChoice(choice, err, warn, path) {
  if (!isObject(choice)) {
    err(`${path} должен быть объектом`);
    return;
  }
  if (!isText(choice.id)) err(`${path}.id обязателен`);
  if (!isText(choice.prompt)) err(`${path}.prompt обязателен`);
  if (!Array.isArray(choice.options) || choice.options.length < 2) {
    err(`${path}.options должен содержать минимум два варианта`);
    return;
  }

  const values = new Set();
  choice.options.forEach((option, index) => {
    const at = `${path}.options[${index}]`;
    if (!isObject(option)) {
      err(`${at} должен быть объектом`);
      return;
    }
    if (!isText(option.value)) err(`${at}.value обязателен`);
    else if (values.has(option.value)) err(`${at}.value «${option.value}» повторяется`);
    else values.add(option.value);

    if (!isText(option.label)) err(`${at}.label обязателен`);
    if (!isText(option.point)) err(`${at}.point обязателен`);
    if (option.steps !== undefined) {
      validateSteps(option.steps, err, warn, `${at}.steps`);
    }
  });
}

/**
 * Проверки по всему набору сцен: дубли id, акт против папки, ссылки echo.
 * @param {Array<{ doc: any, file: string, actDir?: number }>} entries
 */
export function validateCatalog(entries) {
  const errors = [];
  const warnings = [];
  const byId = new Map();
  const branchOwners = new Map();

  for (const entry of entries) {
    const result = validateScene(entry.doc, { file: entry.file });
    errors.push(...result.errors);
    warnings.push(...result.warnings);

    const doc = entry.doc;
    if (!isObject(doc) || !isText(doc.id)) continue;

    if (byId.has(doc.id)) {
      errors.push(`${entry.file}: id «${doc.id}» уже занят в ${byId.get(doc.id)}`);
    } else {
      byId.set(doc.id, entry.file);
    }

    if (entry.actDir && Number.isInteger(doc.act) && doc.act !== entry.actDir) {
      errors.push(`${entry.file}: act ${doc.act} не совпадает с папкой act${entry.actDir}`);
    }

    if (Array.isArray(doc.branches)) {
      for (const branch of doc.branches) {
        if (!isObject(branch) || !isText(branch.flag)) continue;
        if (branchOwners.has(branch.flag)) {
          warnings.push(`${entry.file}: флаг ветки «${branch.flag}» уже встречался в ${branchOwners.get(branch.flag)}`);
        } else {
          branchOwners.set(branch.flag, entry.file);
        }
      }
    }
  }

  for (const entry of entries) {
    const doc = entry.doc;
    if (!isObject(doc) || !Array.isArray(doc.echo)) continue;
    for (const id of doc.echo) {
      if (typeof id !== 'string' || !/^\d{2}$/.test(id)) continue;
      if (!byId.has(`s${id}`)) {
        warnings.push(`${entry.file}: echo «${id}» пока не имеет сцены s${id}`);
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings, count: entries.length };
}
