// Объёмный рендер на three.js. Логика (game.js) о нём не знает: каждый кадр сюда приходит состояние G.
// Персонаж рисуется лучшим из того, что для него есть:
//   1) модель со скелетом и анимациями (tools/blender/rig_character.py);
//   2) модель без скелета — двигается как фигурка: покачивается, наклоняется при ударе, падает (tools/glb_shrink.py);
//   3) плоская картинка с позами (tools/prep_assets.py);
//   4) цветная заглушка, пока нет ничего.
// Так игра работает с первого дня, а графика заменяется по одному персонажу. Объекты мира — так же.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { VIEW, PROPS } from './data.js';

THREE.ColorManagement.enabled = false;       // цвет «как есть»: нарисованные текстуры в игре выглядят так же, как на картинке

const LOW = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 560;    // телефон или маленькое окно
const PIN = new URLSearchParams(location.search).has('hq');      // адрес с ?hq — не снижать качество (для проверок)
export const Q = { low: LOW, shadow: LOW ? 1024 : 2048, pr: 2, lvl: 0 };
export const view = { w: 1280, h: 720, tx: 0, tz: 0, zoom: 1, shake: 0 };
const META = {}, MODELS = { chars: {}, props: {} }, TEX = {};
const PITCH = 52 * Math.PI / 180;            // наклон камеры: вид сверху под углом
const SUN_DIR = new THREE.Vector3(-0.5, 1, 0.48).normalize();
const QUAD = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
const FLOOR = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
let renderer, scene, camera, sun, ground, parts, glowParts, time = 0;
const hsh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

export function init(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(VIEW.sky);
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(VIEW.sky, 70, 240);              // туман цвета неба прячет край мира
  camera = new THREE.PerspectiveCamera(30, 1, 1, 500);
  scene.add(new THREE.HemisphereLight(0xfff6e6, 0x9db27a, 2.0));
  sun = new THREE.DirectionalLight(0xffe9bd, 1.5);           // одно солнце на всё: один свет — один мир
  sun.castShadow = true;
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -34; sc.right = sc.top = 34; sc.near = 5; sc.far = 190;
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  // земля: пока нет нарисованной плитки — пёстрая заливка
  const c = document.createElement('canvas'), g2 = c.getContext('2d'), [r, g, b] = VIEW.ground;
  c.width = c.height = 256;
  for (let y = 0; y < 256; y += 4) for (let x = 0; x < 256; x += 4) {
    const k = (0.86 + Math.random() * 0.28) * 255;
    g2.fillStyle = `rgb(${r * k | 0},${g * k | 0},${b * k | 0})`;
    g2.fillRect(x, y, 4, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(50, 50);
  ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t }));
  ground.receiveShadow = true;
  scene.add(ground);
  TEX.soft = softTex();
  parts = new Particles(500, false);
  glowParts = new Particles(500, true);
  resize();
  addEventListener('resize', resize);
}

export function resize() {
  // окно свёрнуто или спрятано (размер ноль): оставляем прежний размер, иначе в камеру попадёт деление на ноль
  if (innerWidth > 0) view.w = innerWidth;
  if (innerHeight > 0) view.h = innerHeight;
  const pr = Math.min(devicePixelRatio || 1, LOW ? 1.5 : 2, Q.pr);
  renderer.setPixelRatio(pr);
  renderer.setSize(view.w, view.h, false);
  camera.aspect = view.w / view.h;
  camera.updateProjectionMatrix();
}

// Если кадры идут медленно, игра сама по шагам упрощает картинку: чёткость -> тени леса -> все тени
let perfN = 0, perfT = 0;
export function perfTick(dt) {
  if (PIN || document.hidden || dt > 0.3 || Q.lvl >= 3) return;
  perfT += dt; perfN++;
  if (perfN < 90) return;
  const avg = perfT / perfN;
  perfN = 0; perfT = 0;
  if (avg < 0.0275) return;                 // быстрее 36 кадров в секунду — всё хорошо
  Q.lvl++;
  if (Q.lvl === 1) Q.pr = 1.25;
  else if (Q.lvl === 2) { for (const m of BATCHES) m.castShadow = false; Q.pr = 1; }
  else { renderer.shadowMap.enabled = false; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); Q.pr = 0.8; }
  resize();
}

export const zoomBy = k => { view.zoom = Math.min(1.35, Math.max(0.62, view.zoom * k)); };
export const shake = v => { view.shake = Math.min(1.6, Math.max(view.shake, v)); };

// ---------- загрузка ----------
const fixMap = m => { if (m && m.map) { m.map.colorSpace = THREE.NoColorSpace; m.map.anisotropy = 4; m.map.needsUpdate = true; } return m ? m.map : null; };

// Сетка модели, приведённая к росту 1: низ на нуле, середина по центру. Годится и для сырой модели с сайта.
function solid(g) {
  let mesh = null;
  g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
  const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  geo.computeBoundingBox();
  const b = geo.boundingBox, h = (b.max.y - b.min.y) || 1;
  geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2).scale(1 / h, 1 / h, 1 / h);
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return { geo, mat: new THREE.MeshLambertMaterial({ map: fixMap(mesh.material) }) };
}

export async function loadAssets(onProgress) {
  const getJson = async url => { try { const r = await fetch(url); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  Object.assign(META, await getJson('assets/meta.json') || {});              // плоские картинки: файла может ещё не быть
  let man = await getJson('assets/models/manifest.json') || {};             // объёмные модели: тоже может не быть
  if (new URLSearchParams(location.search).has('flat')) man = {};           // адрес с ?flat — игра на плоских картинках
  const mc = man.chars || {}, mp = man.props || {};
  const jobs = [], tl = new THREE.TextureLoader(), gl = new GLTFLoader();
  let done = 0;
  const tick = () => onProgress(++done / jobs.length);
  const pic = key => tl.loadAsync('assets/' + key + '.webp').then(t => { t.anisotropy = 4; TEX[key] = t; tick(); });
  for (const n in META.chars || {}) if (!mc[n]) jobs.push(pic('chars/' + n));
  for (const key in PROPS) {
    const [sheet, name] = key.split('/');
    if (!mp[key] && META[sheet] && META[sheet][name]) jobs.push(pic(key));
  }
  for (const key in mp) jobs.push(gl.loadAsync('assets/models/' + mp[key].file).then(g => { MODELS.props[key] = solid(g); tick(); }));
  for (const n in mc) jobs.push(gl.loadAsync('assets/models/' + mc[n].file).then(g => {
    if (g.animations.length) {
      const clips = {};
      for (const c of g.animations) clips[c.name] = c;
      let map = null;
      g.scene.traverse(o => { if (o.isMesh) map = fixMap(o.material) || map; });
      MODELS.chars[n] = { scene: g.scene, clips, map, hit: mc[n].hit ?? 0.5, stride: mc[n].stride || 0 };
    } else MODELS.chars[n] = solid(g);
    tick();
  }));
  if (VIEW.groundTile) jobs.push(tl.loadAsync(VIEW.groundTile).then(t => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(75, 75); t.anisotropy = 8;
    ground.material.map = t; ground.material.needsUpdate = true; tick();
  }));
  if (!jobs.length) onProgress(1);
  await Promise.all(jobs);
}

// ---------- камера ----------
let camReady = false;
function updateCamera(x, z, dt) {
  const k = camReady ? 1 - Math.exp(-dt * 6) : 1;             // камера догоняет героя плавно
  view.tx += (x - view.tx) * k;
  view.tz += (z - view.tz) * k;
  // на экране по высоте помещается viewH единиц мира; на узком экране (телефон стоя) камера отъезжает
  const vh = Math.max(VIEW.viewH * view.zoom, 27 / camera.aspect);
  const dist = vh / (2 * Math.tan(camera.fov * Math.PI / 360));
  const ey = Math.sin(PITCH) * dist, ez = view.tz + Math.cos(PITCH) * dist;
  // страховка: если в расчёт попало «не число», камеру не трогаем — иначе экран останется пустым до перезагрузки
  if (![view.tx, view.tz, ey, ez].every(Number.isFinite)) { view.tx = x || 0; view.tz = z || 0; return; }
  let sx = 0, sz = 0;
  if (view.shake > 0.001) { sx = (Math.random() - 0.5) * view.shake; sz = (Math.random() - 0.5) * view.shake; view.shake *= Math.exp(-dt * 9); }
  camera.position.set(view.tx + sx, ey, ez + sz);
  camera.lookAt(view.tx + sx, 0, view.tz + sz);
  camera.updateMatrixWorld();
  camReady = true;
  // солнце ездит за героем: тени чёткие рядом с ним, а карта теней остаётся небольшой
  sun.position.set(view.tx + SUN_DIR.x * 90, SUN_DIR.y * 90, view.tz + SUN_DIR.z * 90);
  sun.target.position.set(view.tx, 0, view.tz);
  sun.target.updateMatrixWorld();
}

// Точка на земле под курсором или пальцем
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
export function groundAt(px, py) {
  ndc.set(px / view.w * 2 - 1, -(py / view.h) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.ray.intersectPlane(plane, hitP) ? { x: hitP.x, z: hitP.z } : null;
}

// ---------- персонажи ----------
const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
const BLOB = () => new THREE.Mesh(FLOOR, new THREE.MeshBasicMaterial({ map: TEX.soft, color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));

class View {
  constructor(u) {
    this.root = new THREE.Group();
    this.yaw = u.fa || 0; this.t = Math.random() * 9; this.lean = 0; this.fall = 0;
    scene.add(this.root);
  }
  // «кукольные» движения фигурки без скелета: шаг-покачивание, отклон на замахе, выпад на ударе, падение
  puppet(obj, u, dt, h) {
    this.t += dt * (u.moving ? 11 : 2.2);
    let y = 0, lean = 0, sq = 0;
    if (!u.alive) this.fall = Math.min(1, this.fall + dt * 3.5);
    else {
      this.fall = 0;
      if (u.state === 'windup') { lean = -0.3; sq = 0.07; }
      else if (u.state === 'strike') lean = 0.5;
      else if (u.moving) { y = Math.abs(Math.sin(this.t)) * 0.07; lean = 0.1; }
      else sq = Math.sin(this.t) * 0.015;
    }
    this.lean += (lean - this.lean) * Math.min(1, dt * 20);
    this.yaw += wrap((u.fa || 0) - this.yaw) * Math.min(1, dt * 13);
    this.root.position.set(u.x, u.alive ? 0 : -Math.max(0, u.deadT - 1.2) * h * 0.5, u.z);     // убитый уходит в землю
    this.root.rotation.y = this.yaw;
    obj.position.y = y * h;
    obj.rotation.set(this.lean, 0, this.fall * Math.PI / 2);
    obj.scale.set(h * (1 + sq), h * (1 - sq), h * (1 + sq));
  }
  flash(mat, u) { const f = Math.min(0.6, u.flash * 0.5); mat.emissive.setRGB(f, f, f); }
  dispose() { scene.remove(this.root); }
}

// 1) модель со скелетом: клипы idle, walk, attack, death; время клипа ведёт логика, а не часы
class Skinned extends View {
  constructor(u, M) {
    super(u);
    this.M = M; this.obj = cloneSkinned(M.scene);
    this.mat = new THREE.MeshLambertMaterial({ map: M.map });
    this.obj.traverse(o => { if (o.isMesh) { o.material = this.mat; o.castShadow = true; o.frustumCulled = false; } });
    this.root.add(this.obj);
    this.mixer = new THREE.AnimationMixer(this.obj);
    this.act = {}; this.w = {}; this.tm = {};
    for (const k in M.clips) {
      const a = this.mixer.clipAction(M.clips[k]);
      a.play(); a.paused = true; a.setEffectiveWeight(k === 'idle' ? 1 : 0);
      this.act[k] = a; this.w[k] = k === 'idle' ? 1 : 0; this.tm[k] = 0;
    }
    this.px = u.x; this.pz = u.z; this.v = 0;
  }
  sync(u, dt) {
    const M = this.M, s = u.h * u.scale, dur = k => this.act[k] ? this.act[k].getClip().duration : 1;
    let clip = 'idle';
    if (!u.alive) { clip = 'death'; this.tm.death = Math.min((this.tm.death || 0) + dt, dur('death') - 0.001); }
    else {
      this.tm.death = 0;
      const hitT = M.hit * dur('attack');                      // момент удара внутри клипа
      if (u.state === 'windup') { clip = 'attack'; this.tm.attack = hitT * (1 - Math.max(0, u.st) / Math.max(0.05, u.st0)); }
      else if (u.state === 'strike') { clip = 'attack'; this.tm.attack = Math.min(dur('attack') - 0.001, Math.max(hitT, (this.tm.attack || 0) + dt * 1.5)); }
      else if (u.moving) {
        clip = 'walk';
        if (dt > 0) this.v += (Math.min(40, Math.hypot(u.x - this.px, u.z - this.pz) / dt) - this.v) * Math.min(1, dt * 9);
        // шаг подгоняется под настоящую скорость (ноги не скользят), но не быстрее 1.7 — иначе ноги мельтешат
        const rate = M.stride > 0 ? this.v / (M.stride * s) * dur('walk') : 1;
        this.tm.walk = ((this.tm.walk || 0) + dt * Math.min(1.7, Math.max(0.55, rate))) % dur('walk');
      }
      this.tm.idle = ((this.tm.idle || 0) + dt) % dur('idle');
    }
    this.px = u.x; this.pz = u.z;
    if (!this.act[clip]) clip = 'idle';
    const k = Math.min(1, dt / 0.11);                          // плавный переход между клипами
    for (const n in this.act) {
      this.w[n] += ((n === clip ? 1 : 0) - this.w[n]) * k;
      this.act[n].setEffectiveWeight(this.w[n]);
      this.act[n].time = this.tm[n] || 0;
    }
    this.mixer.update(0);
    this.yaw += wrap((u.fa || 0) - this.yaw) * Math.min(1, dt * 13);
    this.root.position.set(u.x, u.alive ? 0 : -Math.max(0, u.deadT - 1.2) * s * 0.5, u.z);
    this.root.rotation.y = this.yaw;
    this.root.scale.setScalar(s);
    this.flash(this.mat, u);
  }
  dispose() { super.dispose(); this.mixer.stopAllAction(); this.mat.dispose(); }
}

// 2) модель без скелета и 4) заглушка: одна сетка, движения «кукольные»
class Rigid extends View {
  constructor(u, P, color) {
    super(u);
    this.mat = P ? P.mat.clone() : new THREE.MeshLambertMaterial({ color });
    this.obj = new THREE.Group();
    const body = new THREE.Mesh(P ? P.geo : DUMMY, this.mat);
    body.castShadow = true;
    this.obj.add(body);
    if (!P) {                                                   // у заглушки «нос», чтобы было видно, куда она смотрит
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.22), this.mat);
      nose.position.set(0, 0.72, 0.3);
      this.obj.add(nose);
    }
    this.root.add(this.obj);
  }
  sync(u, dt) { this.puppet(this.obj, u, dt, u.h * u.scale); this.flash(this.mat, u); }
  dispose() { super.dispose(); this.mat.dispose(); }
}
const DUMMY = new THREE.CapsuleGeometry(0.3, 0.4, 4, 10).translate(0, 0.5, 0);

// 3) плоская картинка: лист поз 3x2 (стоит, шаг A, шаг B, замах, удар, повержен), нарисована лицом вправо
const FACING = new Set();                    // всё плоское каждый кадр поворачивается к камере
class Flat extends View {
  constructor(u, name) {
    super(u);
    const m = META.chars[name];
    this.m = m; this.cols = m.cols || 3; this.rows = m.rows || 2;
    this.tex = TEX['chars/' + name].clone();                    // у каждой копии свой кадр
    this.tex.repeat.set(1 / this.cols, 1 / this.rows); this.tex.needsUpdate = true;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(QUAD, this.mat);
    this.blob = BLOB();
    this.root.add(this.mesh, this.blob);
    FACING.add(this.mesh);
    this.frame = -1; this.walk = 0; this.flip = 1;
  }
  sync(u, dt) {
    let f = 0;
    if (!u.alive) f = 5;
    else if (u.state === 'strike') f = 4;
    else if (u.state === 'windup') f = 3;
    else if (u.moving) { this.walk += dt * 2.1; const ph = Math.floor(this.walk * 4) % 4; f = ph === 0 ? 1 : ph === 2 ? 2 : 0; }
    if (f !== this.frame) { this.frame = f; this.tex.offset.set((f % this.cols) / this.cols, 1 - (Math.floor(f / this.cols) + 1) / this.rows); }
    const sx = Math.sin(u.fa || 0);
    if (Math.abs(sx) > 0.15) this.flip = sx < 0 ? -1 : 1;       // идёт влево по экрану — картинка отражается
    const k = u.h * u.scale / this.m.idle;                      // единиц мира на пиксель картинки
    this.mesh.scale.set(this.m.cw * k * this.flip, this.m.ch * k, 1);
    this.mesh.position.y = -this.m.pad * k;
    const r = u.h * u.scale * 0.5;
    this.blob.scale.set(r * 2, 1, r * 1.3); this.blob.position.y = 0.03; this.blob.visible = u.alive;
    this.root.position.set(u.x, 0, u.z);
    this.mat.color.setScalar(1 + Math.min(1, u.flash));         // вспышка при попадании
  }
  dispose() { super.dispose(); FACING.delete(this.mesh); this.mat.dispose(); this.tex.dispose(); this.blob.material.dispose(); }
}

function makeView(u) {
  const M = MODELS.chars[u.name];
  if (M && M.clips) return new Skinned(u, M);
  if (M) return new Rigid(u, M);
  if (META.chars && META.chars[u.name] && TEX['chars/' + u.name]) return new Flat(u, u.name);
  return new Rigid(u, null, u.kind === 'hero' ? 0x4a90e2 : 0xd0583a);
}

// полоска здоровья над раненым врагом
class Bar {
  constructor() {
    this.g = new THREE.Group();
    this.fill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: 0xe23b2e, depthTest: false }));
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x1a1410, depthTest: false }));
    bg.scale.set(1.3, 0.2, 1); this.fill.position.x = -0.6; this.fill.scale.y = 0.12;
    bg.renderOrder = 20; this.fill.renderOrder = 21;
    this.g.add(bg, this.fill);
    scene.add(this.g); FACING.add(this.g);
  }
  set(u) {
    this.g.visible = u.alive && u.hp < u.maxHp;
    this.g.position.set(u.x, u.h * u.scale + 0.5, u.z);
    this.fill.scale.x = Math.max(0.001, 1.2 * u.hp / u.maxHp);
  }
  dispose() { scene.remove(this.g); FACING.delete(this.g); }
}

// ---------- объекты мира: одна модель рисуется сразу много раз (InstancedMesh) ----------
const STATICS = [], BATCHES = [];
export function addStatic(key, x, z, o = {}) {
  STATICS.push({ key, x, z, h: o.h || PROPS[key] || 2, yaw: o.yaw || 0, vary: !!o.vary });
}
function propModel(key, h) {
  if (MODELS.props[key]) return MODELS.props[key];
  const [sheet, name] = key.split('/'), m = META[sheet] && META[sheet][name];
  if (m && TEX[key]) {                       // плоская картинка стоит на земле, отклонившись к камере
    return MODELS.props[key] = { flat: true, geo: new THREE.PlaneGeometry(m.w / m.h, 1).translate(0, 0.5, 0).rotateX(-PITCH),
      mat: new THREE.MeshBasicMaterial({ map: TEX[key], alphaTest: 0.5 }) };
  }
  const rock = h < 2.2;                      // заглушки: низкое — камень, высокое — ёлка
  return MODELS.props[key] = { geo: rock ? new THREE.IcosahedronGeometry(0.6, 0).translate(0, 0.42, 0) : new THREE.ConeGeometry(0.26, 1, 7).translate(0, 0.5, 0),
    mat: new THREE.MeshLambertMaterial({ color: rock ? 0x9a9488 : 0x3f8a3a, flatShading: true }) };
}
export function finishStatics() {
  const CELL = 26, groups = new Map();       // пачки по клеткам: за кадром целая клетка не рисуется
  for (const s of STATICS) {
    const id = s.key + '|' + Math.floor(s.x / CELL) + '|' + Math.floor(s.z / CELL);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(s);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  for (const arr of groups.values()) {
    const P = propModel(arr[0].key, arr[0].h);
    const im = new THREE.InstancedMesh(P.geo, P.mat, arr.length);
    im.castShadow = !P.flat;
    arr.forEach((s, i) => {
      let wide = 1, tall = 1;
      col.setRGB(1, 1, 1);
      if (s.vary) {                           // у каждой копии свой рост, толщина и оттенок — лес не выглядит штампованным
        wide = 0.86 + hsh(s.x * 1.31, s.z * 0.77) * 0.32; tall = 0.9 + hsh(s.z * 2.11, s.x * 1.93) * 0.24;
        const br = 0.84 + hsh(s.x * 0.53 + 9, s.z * 1.7) * 0.3;
        col.setRGB(br, br, br);
      }
      q.setFromAxisAngle(up, P.flat ? 0 : s.yaw);
      m4.compose(p.set(s.x, 0, s.z), q, sc.set(s.h * wide, s.h * tall, s.h * wide));
      im.setMatrixAt(i, m4);
      im.setColorAt(i, col);
    });
    im.instanceMatrix.needsUpdate = true;
    im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    scene.add(im);
    BATCHES.push(im);
  }
  STATICS.length = 0;
}

// ---------- частицы и свет на земле ----------
function softTex() {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 64;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
// светлое пятно на земле (костёр, фонарь, волшебный камень)
export function makeGlow(x, z, r, color, opacity = 0.4) {
  const m = new THREE.Mesh(FLOOR, new THREE.MeshBasicMaterial({ map: TEX.soft, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.position.set(x, 0.06, z); m.scale.set(r * 2, 1, r * 2); m.renderOrder = 1;
  scene.add(m);
  return m;
}
export class Particles {
  constructor(max, additive) {
    this.max = max; this.p = [];
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 1 } },
      vertexShader: `attribute vec4 aColor; attribute float aSize; uniform float uScale; varying vec4 vC;
        void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.35, d) * vC.a; if (a < 0.01) discard; gl_FragColor = vec4(vC.rgb, a); }`,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = additive ? 11 : 10;
    scene.add(this.points);
  }
  // o: x,y,z, vx,vy,vz, life, size, size2 (размер в конце), color [r,g,b], a, grav, drag, wob (покачивание), fadeIn
  add(o) {
    if (this.p.length >= this.max) this.p.shift();
    o.t = 0; o.a = o.a ?? 1; o.grav = o.grav ?? 0; o.drag = o.drag ?? 0; o.size2 = o.size2 ?? 0;
    this.p.push(o);
  }
  burst(n, x, y, z, o) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, sp = (o.speed || 3) * (0.4 + Math.random() * 0.8);
      this.add({ x, y, z, vx: Math.cos(a) * sp, vy: (o.up ?? 2) * (0.5 + Math.random()), vz: Math.sin(a) * sp,
        life: (o.life || 0.5) * (0.6 + Math.random() * 0.7), size: (o.size || 0.3) * (0.6 + Math.random() * 0.8), size2: o.size2 ?? 0,
        color: o.color, a: o.a ?? 1, grav: o.grav ?? 6, drag: o.drag ?? 1.5 });
    }
  }
  update(dt) {
    this.mat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
    const p = this.p;
    let n = 0;
    for (let i = 0; i < p.length; i++) {
      const o = p[i];
      o.t += dt;
      if (o.t >= o.life) continue;
      o.vy -= o.grav * dt;
      const dr = Math.exp(-o.drag * dt);
      o.vx *= dr; o.vz *= dr;
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      if (o.wob) { o.x += Math.sin(o.t * o.wob + o.life * 7) * dt * 0.9; o.z += Math.cos(o.t * o.wob * 0.8 + o.life * 3) * dt * 0.9; }
      if (o.y < 0.05 && o.grav > 0) { o.y = 0.05; o.vy *= -0.3; }
      const k = o.t / o.life;
      this.pos[n * 3] = o.x; this.pos[n * 3 + 1] = o.y; this.pos[n * 3 + 2] = o.z;
      this.col[n * 4] = o.color[0]; this.col[n * 4 + 1] = o.color[1]; this.col[n * 4 + 2] = o.color[2];
      this.col[n * 4 + 3] = o.a * (1 - k * k) * (o.fadeIn ? Math.min(1, o.t / o.fadeIn) : 1);
      this.size[n] = o.size + (o.size2 - o.size) * k;
      p[n++] = o;
    }
    p.length = n;
    const g = this.points.geometry;
    g.setDrawRange(0, n);
    g.attributes.position.needsUpdate = g.attributes.aColor.needsUpdate = g.attributes.aSize.needsUpdate = true;
  }
}
export const fx = { get dust() { return parts; }, get glow() { return glowParts; } };

// ---------- кадр ----------
const VIEWS = new Map(), BARS = new Map(), ITEMS = new Map(), RINGS = [];
const STAR = new THREE.OctahedronGeometry(0.42), STAR_MAT = new THREE.MeshLambertMaterial({ color: 0xffd23c, emissive: 0x8a5a00 });
const RING = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);

export function render(G, dt) {
  time += dt;
  const h = G.hero;
  updateCamera(h ? h.x : 0, h ? h.z : 0, dt);
  // персонажи: для новых создаётся вид, у исчезнувших удаляется
  for (const u of G.units) {
    let v = VIEWS.get(u);
    if (!v) { v = makeView(u); VIEWS.set(u, v); if (u.kind !== 'hero') BARS.set(u, new Bar()); }
    v.sync(u, dt);
    if (BARS.has(u)) BARS.get(u).set(u);
  }
  for (const [u, v] of VIEWS) if (!G.units.includes(u)) { v.dispose(); VIEWS.delete(u); if (BARS.has(u)) { BARS.get(u).dispose(); BARS.delete(u); } }
  // предметы на земле
  for (const p of G.picks) {
    let m = ITEMS.get(p);
    if (!m) { m = new THREE.Mesh(STAR, STAR_MAT); m.castShadow = true; scene.add(m); ITEMS.set(p, m); }
    m.position.set(p.x, 0.9 + Math.sin(time * 3 + p.x) * 0.12, p.z);
    m.rotation.y = time * 2;
  }
  for (const [p, m] of ITEMS) if (!G.picks.includes(p)) { scene.remove(m); ITEMS.delete(p); }
  // события из логики превращаются в искры, кольца и тряску
  for (const e of G.fx) {
    if (e.type === 'hit') { parts.burst(8, e.x, (e.h || 1) * 0.6, e.z, { color: [1, 0.92, 0.6], speed: 3.5, size: 0.3, life: 0.35 }); shake(0.12); }
    else if (e.type === 'pick') glowParts.burst(14, e.x, 0.9, e.z, { color: [1, 0.85, 0.3], speed: 2.4, up: 3, size: 0.32, life: 0.6, grav: 3 });
    else if (e.type === 'die') parts.burst(14, e.x, 0.5, e.z, { color: [0.75, 0.75, 0.7], speed: 2.4, size: 0.5, size2: 1.3, life: 0.7, grav: 0, a: 0.5 });
    else if (e.type === 'ring') {
      const m = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, depthWrite: false }));
      m.position.set(e.x, 0.08, e.z); scene.add(m); RINGS.push({ m, r: e.r, t: 0 }); shake(0.35);
    }
  }
  G.fx.length = 0;
  for (let i = RINGS.length - 1; i >= 0; i--) {
    const r = RINGS[i];
    r.t += dt / 0.35;
    r.m.scale.setScalar(r.r * Math.min(1, r.t)); r.m.material.opacity = 1 - r.t;
    if (r.t >= 1) { scene.remove(r.m); r.m.material.dispose(); RINGS.splice(i, 1); }
  }
  for (const o of FACING) o.quaternion.copy(camera.quaternion);
  parts.update(dt); glowParts.update(dt);
  renderer.render(scene, camera);
}
