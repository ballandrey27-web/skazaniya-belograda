// Маленький локальный сервер для игры (нужен, потому что браузер не открывает модули прямо с диска).
//   node tools/serve.mjs [папка с игрой] [порт] [--lan]
// Без параметров: папка game рядом со скриптом или уровнем выше, порт 5173 (или переменная PORT).
// --lan открывает игру для телефона в той же сети Wi-Fi (адреса напечатает сам).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const args = process.argv.slice(2);
const LAN = args.includes('--lan');
const dirArg = args.find(a => !a.startsWith('--') && !/^\d+$/.test(a));
const portArg = args.find(a => /^\d+$/.test(a));
const ROOT = resolve(dirArg || (existsSync(join(HERE, 'game')) ? join(HERE, 'game') : join(HERE, '..', 'game')));
const PORT = +(portArg || process.env.PORT || 5173);
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.webm': 'video/webm',
};

if (!existsSync(join(ROOT, 'index.html'))) console.log('Внимание: в папке ' + ROOT + ' нет index.html');

createServer(async (req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400); res.end(); return; }
  if (p.endsWith('/')) p += 'index.html';
  const file = normalize(join(ROOT, p));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403); res.end(); return; }
  try {
    const data = await readFile(file);
    // no-store: браузер не держит старые файлы, правка видна сразу после обновления страницы
    res.writeHead(200, { 'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch (e) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('not found');
  }
}).on('error', e => {
  if (e.code === 'EADDRINUSE') console.log('Порт ' + PORT + ' занят: игра, скорее всего, уже запущена. Открой http://localhost:' + PORT);
  else throw e;
}).listen(PORT, LAN ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('Игра: http://localhost:' + PORT + '   (папка ' + ROOT + ')');
  if (LAN) {
    for (const list of Object.values(networkInterfaces())) for (const n of list || []) {
      if (n.family === 'IPv4' && !n.internal) console.log('С телефона в той же сети: http://' + n.address + ':' + PORT);
    }
  }
});
