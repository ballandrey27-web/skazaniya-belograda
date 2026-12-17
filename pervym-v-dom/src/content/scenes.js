/**
 * Все сюжетные сцены собираются из content/acts/**\/*.json во время сборки.
 * Здесь нет сетевых запросов: Vite превращает JSON в модули.
 */
const modules = import.meta.glob('../../content/acts/**/*.json', {
  eager: true,
  import: 'default',
});

export const SCENES = new Map();

for (const [path, doc] of Object.entries(modules)) {
  if (!doc || typeof doc !== 'object' || !doc.id) {
    console.warn('[Scenes] пропущен файл без id:', path);
    continue;
  }
  if (SCENES.has(doc.id)) {
    console.warn('[Scenes] дубль сцены:', doc.id, path);
    continue;
  }
  SCENES.set(doc.id, doc);
}

export const SCENE_IDS = [...SCENES.keys()].sort();

export function getScene(id) {
  return SCENES.get(id) ?? null;
}

export function nextSceneId(id) {
  const index = SCENE_IDS.indexOf(id);
  if (index < 0) return null;
  return SCENE_IDS[index + 1] ?? null;
}

export function sceneTitle(id) {
  const doc = getScene(id);
  return doc ? `${doc.id.toUpperCase()} · ${doc.title}` : id;
}
