#!/usr/bin/env node
/**
 * Валидатор контента: проходит по всем JSON в content/,
 * проверяет схему сцен и связи между ними. Запуск: npm run validate
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCatalog, validateScene } from '../src/content/schema.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CONTENT = join(ROOT, 'content');

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(path));
    else if (entry.isFile() && entry.name.endsWith('.json')) out.push(path);
  }
  return out;
}

function actFromPath(path) {
  const match = relative(ROOT, path).split(/[\\/]/).find((part) => /^act\d+$/.test(part));
  return match ? Number(match.slice(3)) : undefined;
}

let files;
try {
  files = walk(CONTENT).sort();
} catch (error) {
  console.error(`Не удалось прочитать ${CONTENT}: ${error.message}`);
  process.exit(1);
}

if (files.length === 0) {
  console.error('В content/ нет ни одной сцены.');
  process.exit(1);
}

const entries = [];
let parseFailed = false;

for (const file of files) {
  const rel = relative(ROOT, file);
  try {
    const doc = JSON.parse(readFileSync(file, 'utf8'));
    entries.push({ doc, file: rel, actDir: actFromPath(file) });
  } catch (error) {
    parseFailed = true;
    console.error(`  FAIL ${rel}: невалидный JSON — ${error.message}`);
  }
}

const result = validateCatalog(entries);

for (const entry of entries) {
  const single = validateScene(entry.doc, { file: entry.file });
  const beats = Array.isArray(entry.doc?.beats) ? entry.doc.beats.length : 0;
  const branches = Array.isArray(entry.doc?.branches) ? entry.doc.branches.length : 0;
  const status = single.ok ? 'ok  ' : 'FAIL';
  const title = entry.doc?.title ?? '?';
  const act = entry.doc?.act ?? '?';
  const size = entry.doc?.size ?? '?';
  console.log(`  ${status} ${entry.file.padEnd(28)} ${title} · акт ${act} · ${size} · ${beats} бита · ${branches} ветка`);
}

if (result.warnings.length) {
  console.log('\nПредупреждения:');
  for (const warning of result.warnings) console.log(`  ! ${warning}`);
}

if (result.errors.length) {
  console.log('\nОшибки:');
  for (const error of result.errors) console.log(`  x ${error}`);
}

console.log(
  `\nсцен: ${result.count} · ошибок: ${result.errors.length} · предупреждений: ${result.warnings.length}`,
);

process.exit(result.ok && !parseFailed ? 0 : 1);
