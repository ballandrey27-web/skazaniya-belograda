// Объёмный рендер на three.js: дороги и площади на земле, 3D-метки над NPC и древним обелиском,
// предупреждающий круг босса и поддержка будущих 3D-моделей из manifest.json.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VIEW, PROPS, ZONES, CHARMS } from './data.js';
import { npcBadge, zone } from './game.js';

THREE.ColorManagement.enabled = false;

const LOW = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 560;
const PIN = new URLSearchParams(location.search).has('hq');
export const Q = { low: LOW, shadow: LOW ? 1024 : 2048, pr: 2, lvl: 0 };
export const view = { w: 1280, h: 720, tx: 0, tz: 0, zoom: 1, shake: 0 };
const META = {}, MODELS = { chars: {}, props: {} }, TEX = {};
const PITCH = 46 * Math.PI / 180;
const SUN_DIR = new THREE.Vector3(-0.5, 1, 0.48).normalize();
const QUAD = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
const FLOOR = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
let renderer, scene, camera, sun, ground, groundTex, parts, glowParts, waterRoot, waterMats = [], time = 0;
const hsh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

// Рисует землю под конкретную зону: тёплую траву, мощёную площадь в Белограде или тропинку через лес
function paintZoneGround(z) {
  const c = document.createElement('canvas'), g2 = c.getContext('2d');
  const S = 512, W = 140; // 140x140 метров в центре мира
  c.width = c.height = S;
  const [r, g, b] = z.ground || VIEW.ground;
  const toPx = m => (m / W + 0.5) * S;

  // Базовая трава: ровный тон, а пестрота — мягкими пятнами, без клеток
  g2.fillStyle = `rgb(${r * 255 | 0},${g * 255 | 0},${b * 255 | 0})`;
  g2.fillRect(0, 0, S, S);
  for (let i = 0; i < 220; i++) {
    const px = Math.random() * S, py = Math.random() * S, rad = 6 + Math.random() * 26;
    const light = Math.random() < 0.55;
    const grd = g2.createRadialGradient(px, py, 0, px, py, rad);
    grd.addColorStop(0, light ? 'rgba(214,232,150,0.04)' : 'rgba(34,58,26,0.12)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g2.fillStyle = grd;
    g2.beginPath(); g2.arc(px, py, rad, 0, 6.283); g2.fill();
  }

  // Крупные мягкие пятна света и тени — трава перестаёт быть ровной
  for (let i = 0; i < 18; i++) {
    const px = Math.random() * S, py = Math.random() * S, rad = 24 + Math.random() * 64;
    const light = i % 3 !== 0;
    const grd = g2.createRadialGradient(px, py, 0, px, py, rad);
    grd.addColorStop(0, light ? 'rgba(226,240,170,0.03)' : 'rgba(30,52,24,0.13)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g2.fillStyle = grd;
    g2.beginPath(); g2.arc(px, py, rad, 0, 6.283); g2.fill();
  }

  g2.lineCap = 'round'; g2.lineJoin = 'round';
  const road = z.roadColor || '#c5ad7e';

  // Пруды: тёплая вода, песчаная кромка и блики
  for (const p of (z.ponds || [])) {
    const cx = toPx(p.x), cy = toPx(p.z), pr = (p.r / W) * S;
    g2.fillStyle = 'rgba(196,178,120,0.55)';
    g2.beginPath(); g2.ellipse(cx, cy, pr + 5, pr + 3.5, 0, 0, 6.283); g2.fill();
    const wg = g2.createRadialGradient(cx - pr * 0.3, cy - pr * 0.3, pr * 0.1, cx, cy, pr);
    wg.addColorStop(0, '#78b4a6'); wg.addColorStop(0.6, '#4f8f86'); wg.addColorStop(1, '#3c746d');
    g2.fillStyle = wg;
    g2.beginPath(); g2.ellipse(cx, cy, pr, pr * 0.9, 0, 0, 6.283); g2.fill();
    g2.strokeStyle = 'rgba(220,238,220,0.28)'; g2.lineWidth = 1.5;
    g2.beginPath(); g2.ellipse(cx, cy, pr * 0.72, pr * 0.6, 0, 0, 6.283); g2.stroke();
  }

  const drawPoly = (pts, width, color, alpha = 1) => {
    if (!pts || pts.length < 2) return;
    g2.globalAlpha = alpha;
    g2.strokeStyle = color; g2.lineWidth = width;
    g2.beginPath();
    g2.moveTo(toPx(pts[0][0]), toPx(pts[0][1]));
    for (let i = 1; i < pts.length - 1; i++) {
      const xc = (pts[i][0] + pts[i + 1][0]) / 2, zc = (pts[i][1] + pts[i + 1][1]) / 2;
      g2.quadraticCurveTo(toPx(pts[i][0]), toPx(pts[i][1]), toPx(xc), toPx(zc));
    }
    const last = pts[pts.length - 1];
    g2.lineTo(toPx(last[0]), toPx(last[1]));
    g2.stroke();
    g2.globalAlpha = 1;
  };

  // Реки и озёра: песчаные берега, прохладная вода и светлые блики
  for (const l of (z.lakes || [])) {
    const cx = toPx(l.x), cy = toPx(l.z), pr = (l.r / W) * S;
    g2.fillStyle = 'rgba(196,178,120,0.52)';
    g2.beginPath(); g2.ellipse(cx, cy, pr + 7, pr + 5, 0, 0, 6.283); g2.fill();
    const wg = g2.createRadialGradient(cx - pr * 0.35, cy - pr * 0.3, pr * 0.08, cx, cy, pr);
    wg.addColorStop(0, '#8cc6bb'); wg.addColorStop(0.45, '#5b9b91'); wg.addColorStop(1, '#3c746d');
    g2.fillStyle = wg;
    g2.beginPath(); g2.ellipse(cx, cy, pr, pr * 0.92, 0, 0, 6.283); g2.fill();
    g2.strokeStyle = 'rgba(226,244,226,0.3)'; g2.lineWidth = 1.6;
    g2.beginPath(); g2.ellipse(cx, cy, pr * 0.7, pr * 0.58, 0, 0, 6.283); g2.stroke();
  }
  for (const rv of (z.rivers || [])) {
    const w = rv.w * (S / W);
    drawPoly(rv.pts, w + 9, 'rgba(196,178,120,0.5)');
    drawPoly(rv.pts, w + 3, '#3f7a72');
    drawPoly(rv.pts, w, '#5b9b91');
    drawPoly(rv.pts, w * 0.42, 'rgba(190,230,220,0.2)');
    // Светлые искры на перекатах
    const pts = rv.pts || [];
    for (let i = 1; i < pts.length; i++) {
      const steps = Math.round(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / 2.2);
      for (let s = 0; s < steps; s++) {
        const t = s / steps, px = toPx(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t + (Math.random() - 0.5) * rv.w * 0.5);
        const py = toPx(pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t + (Math.random() - 0.5) * rv.w * 0.5);
        g2.fillStyle = 'rgba(230,250,244,0.45)';
        g2.beginPath(); g2.arc(px, py, 1.1, 0, 6.283); g2.fill();
      }
    }
  }


  // Широкая площадь в центре Белограда и светлая поляна в капище
  if (z.roadType === 'plaza') {
    const cx = toPx(0), cy = toPx(0), pr = 40;
    g2.save();
    g2.beginPath(); g2.arc(cx, cy, pr, 0, 6.283); g2.clip();
    g2.fillStyle = road;
    g2.fillRect(cx - pr, cy - pr, pr * 2, pr * 2);
    // Мягкая утоптанная земля с камешками вместо ровного светлого блина
    for (let i = 0; i < 90; i++) {
      const a = i * 2.399, rr = Math.sqrt((i % 23) / 23) * pr * 0.92;
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.92;
      g2.fillStyle = i % 3 === 0 ? 'rgba(122,96,58,0.10)' : 'rgba(240,226,188,0.07)';
      g2.beginPath(); g2.ellipse(px, py, 1.4 + (i % 3) * 0.9, 1.1 + (i % 2) * 0.7, a, 0, 6.283); g2.fill();
    }
    // Кромка растворяется в траве — площадь не светится «клином»
    const eg = g2.createRadialGradient(cx, cy, pr * 0.66, cx, cy, pr);
    eg.addColorStop(0, 'rgba(0,0,0,0)');
    eg.addColorStop(0.55, 'rgba(' + (r * 255 | 0) + ',' + (g * 255 | 0) + ',' + (b * 255 | 0) + ',0.18)');
    eg.addColorStop(1, 'rgba(' + (r * 255 | 0) + ',' + (g * 255 | 0) + ',' + (b * 255 | 0) + ',1)');
    g2.fillStyle = eg;
    g2.fillRect(cx - pr, cy - pr, pr * 2, pr * 2);
    g2.restore();
  } else if (z.roadType === 'shrine') {
    g2.fillStyle = road;
    g2.beginPath(); g2.arc(toPx(0), toPx(-4), 46, 0, 6.283); g2.fill();
  }

  // Все тропы: мягкая земляная кромка, основная дорога и светлая середина
  const trailDefs = (z.trails || []).map(t => ({ pts: t.pts || t, w: t.w || 14, color: t.color }));
  for (const t of trailDefs) {
    const w = t.w * (S / W);
    drawPoly(t.pts, w + 7, 'rgba(92,72,40,0.26)');
    drawPoly(t.pts, w, t.color || road);
    drawPoly(t.pts, w * 0.42, 'rgba(255,240,200,0.06)');
  }

  // Камешки на дороге
  g2.fillStyle = 'rgba(110,92,62,0.28)';
  for (const t0 of trailDefs) {
    const pts = t0.pts;
    for (let i = 1; i < pts.length; i++) {
      const steps = Math.round(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / 1.6);
      for (let s = 0; s < steps; s++) {
        const k = s / steps;
        const x = toPx(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k + (Math.random() - 0.5) * 1.6);
        const y = toPx(pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k + (Math.random() - 0.5) * 1.6);
        g2.fillRect(x, y, 1.4, 1.4);
      }
    }
  }

  // Тёплые полевые цветочки и мелкая травяная крапинка
  for (let i = 0; i < 320; i++) {
    g2.fillStyle = i % 4 === 0 ? '#ffe77a' : (i % 4 === 1 ? '#ffffff' : (i % 4 === 2 ? '#ffb8d0' : '#cde39a'));
    const sz = i % 5 === 0 ? 2.4 : 1.6;
    g2.beginPath(); g2.arc(Math.random() * S, Math.random() * S, sz, 0, 6.283); g2.fill();
  }

  if (groundTex) groundTex.dispose();
  groundTex = new THREE.CanvasTexture(c);
  groundTex.anisotropy = 4;
  if (ground) { ground.material.map = groundTex; ground.material.needsUpdate = true; }
}

// ---------- реки, озёра и пруды: отдельные 3D-ленты с чёткой песчаной кромкой ----------
let waterTex = null;
function makeWaterTex() {
  if (waterTex) return waterTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#5b9b91'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = 'rgba(214,246,235,' + (0.1 + Math.random() * 0.18) + ')';
    g.lineWidth = 0.8 + Math.random() * 1.6;
    g.beginPath();
    const y = Math.random() * 128;
    g.moveTo(-6, y);
    g.bezierCurveTo(34, y + (Math.random() - 0.5) * 12, 92, y + (Math.random() - 0.5) * 12, 134, y + (Math.random() - 0.5) * 8);
    g.stroke();
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(232,252,246,' + (0.05 + Math.random() * 0.12) + ')';
    g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 0.7 + Math.random() * 1.6, 0, 6.283); g.fill();
  }
  waterTex = new THREE.CanvasTexture(c);
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
  waterTex.anisotropy = 4;
  return waterTex;
}

// Лента вдоль русла: песчаный берег, тёмная кромка, мелководье и глубина
function ribbonGeo(pts, halfW, y, extend, vScale) {
  if (!pts || pts.length < 2) return null;
  const line = [];
  const add = (x, z, v) => line.push([x, z, v]);
  let v = 0;
  const first = pts[0], second = pts[1];
  const dx0 = first[0] - second[0], dz0 = first[1] - second[1];
  const l0 = Math.hypot(dx0, dz0) || 1;
  add(first[0] + dx0 / l0 * extend, first[1] + dz0 / l0 * extend, -extend);
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) v += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    add(pts[i][0], pts[i][1], v);
  }
  const last = pts[pts.length - 1], prev = pts[pts.length - 2];
  const dxe = last[0] - prev[0], dze = last[1] - prev[1];
  const le = Math.hypot(dxe, dze) || 1;
  v += extend;
  add(last[0] + dxe / le * extend, last[1] + dze / le * extend, v);

  const pos = [], uv = [], idx = [];
  for (let i = 0; i < line.length; i++) {
    const [x, z, vv] = line[i];
    const p0 = line[Math.max(0, i - 1)], p1 = line[Math.min(line.length - 1, i + 1)];
    let dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    const nx = -dz, nz = dx;
    pos.push(x + nx * halfW, y, z + nz * halfW, x - nx * halfW, y, z - nz * halfW);
    uv.push(0, vv / vScale, 1, vv / vScale);
    if (i > 0) {
      const a = (i - 1) * 2, b = i * 2;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function addRibbon(pts, halfW, y, color, extend, vScale = 4, opacity = 1, tex = null) {
  const geo = ribbonGeo(pts, halfW, y, extend, vScale);
  if (!geo) return null;
  const mat = tex
    ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: true, side: THREE.DoubleSide })
    : new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = false;
  waterRoot.add(mesh);
  return mat;
}

function waterDisc(x, z, r) {
  const flat = (geo, y) => { geo.rotateX(-Math.PI / 2); geo.translate(x, y, z); return geo; };
  const bank = new THREE.Mesh(flat(new THREE.CircleGeometry(r + 1.9, 40), 0.012), new THREE.MeshBasicMaterial({ color: 0xc6b280 }));
  const bank2 = new THREE.Mesh(flat(new THREE.RingGeometry(r + 0.9, r + 2.2, 40), 0.014), new THREE.MeshBasicMaterial({ color: 0xb7a06e }));
  const rim = new THREE.Mesh(flat(new THREE.RingGeometry(r - 0.05, r + 0.55, 40), 0.02), new THREE.MeshBasicMaterial({ color: 0x2f6d64 }));
  const mat = new THREE.MeshBasicMaterial({ map: makeWaterTex(), transparent: true, opacity: 0.96, depthWrite: true });
  mat.map = mat.map.clone(); mat.map.needsUpdate = true; mat.map.repeat.set(2.2, 2.2); mat.map.wrapS = mat.map.wrapT = THREE.RepeatWrapping;
  const water = new THREE.Mesh(flat(new THREE.CircleGeometry(r + 0.1, 44), 0.026), mat);
  const foam = new THREE.Mesh(flat(new THREE.RingGeometry(r - 0.55, r - 0.15, 44), 0.03), new THREE.MeshBasicMaterial({ color: 0xdff4ea, transparent: true, opacity: 0.35 }));
  waterRoot.add(bank, bank2, rim, water, foam);
  waterMats.push(mat);
}

function buildWater(z) {  if (!scene) return;
  if (waterRoot) {
    scene.remove(waterRoot);
    waterRoot.traverse(o => {
      if (o.isMesh) {
        o.geometry.dispose();
        if (o.material) {
          if (o.material.map && o.material.map !== waterTex) o.material.map.dispose();
          o.material.dispose();
        }
      }
    });
  }
  waterRoot = new THREE.Group();
  scene.add(waterRoot);
  waterMats = [];

  for (const rv of (z.rivers || [])) {
    const w = rv.w || 4;
    const pts = rv.pts || [];
    if (pts.length < 2) continue;
    const ext = 12;
    addRibbon(pts, w * 0.5 + 2.6, 0.012, 0xb8a06c, ext, 5);
    addRibbon(pts, w * 0.5 + 1.7, 0.016, 0xc9b586, ext, 5);
    addRibbon(pts, w * 0.5 + 0.45, 0.021, 0x2f6d64, ext, 5);
    const waterMat = addRibbon(pts, w * 0.5 + 0.12, 0.026, 0xffffff, ext, 4.2, 0.97, makeWaterTex());
    if (waterMat) { waterMat.color.setHex(0x9fd8c9); waterMats.push(waterMat); }
    addRibbon(pts, w * 0.5 - 0.55, 0.031, 0xe6fbf3, ext, 4.2, 0.1);
    addRibbon(pts, 0.22, 0.035, 0xf2fffa, ext, 4.2, 0.18);
  }
  for (const p of (z.ponds || [])) waterDisc(p.x, p.z, p.r);
  for (const l of (z.lakes || [])) waterDisc(l.x, l.z, l.r);
}


export function setPalette(sky, groundRgb, zoneObj) {
  if (!scene || !renderer) return;
  if (sky) { renderer.setClearColor(sky); scene.fog.color.setHex(sky); }
  if (zoneObj && !VIEW.groundTile) paintZoneGround(zoneObj);
  if (zoneObj) buildWater(zoneObj);
}

export function init(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(VIEW.sky);
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(VIEW.sky, 75, 240);
  camera = new THREE.PerspectiveCamera(30, 1, 1, 500);
  scene.add(new THREE.HemisphereLight(0xfff6e6, 0x9db27a, 2.0));
  sun = new THREE.DirectionalLight(0xffe9bd, 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -38; sc.right = sc.top = 38; sc.near = 5; sc.far = 190;
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  paintZoneGround({ ground: VIEW.ground, roadType: 'plaza', spawn: { z: 8 }, waystone: { z: -12 } });
  ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: groundTex }));
  ground.receiveShadow = true;
  scene.add(ground);
  // Дальняя трава за краем основной карты
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x4b7438 }));
  outer.position.y = -0.03;
  scene.add(outer);

  TEX.soft = softTex();
  parts = new Particles(500, false);
  glowParts = new Particles(500, true);

  resize();
  addEventListener('resize', resize);
}

export function resize() {
  if (innerWidth > 0) view.w = innerWidth;
  if (innerHeight > 0) view.h = innerHeight;
  const pr = Math.min(devicePixelRatio || 1, LOW ? 1.5 : 2, Q.pr);
  renderer.setPixelRatio(pr);
  renderer.setSize(view.w, view.h, false);
  camera.aspect = view.w / view.h;
  camera.updateProjectionMatrix();
}

let perfN = 0, perfT = 0;
export function perfTick(dt) {
  if (PIN || document.hidden || dt > 0.3 || Q.lvl >= 3) return;
  perfT += dt; perfN++;
  if (perfN < 90) return;
  const avg = perfT / perfN;
  perfN = 0; perfT = 0;
  if (avg < 0.0275) return;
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
  // ?v=NN в адресе страницы сбрасывает кэш браузера для всех ассетов сразу.
  const AV = new URLSearchParams(location.search).get('v');
  const VQ = AV ? '?v=' + encodeURIComponent(AV) : '';
  const getJson = async url => { try { const r = await fetch(url); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  Object.assign(META, await getJson('assets/meta.json' + VQ) || {});
  let man = await getJson('assets/models/manifest.json' + VQ) || {};
  if (new URLSearchParams(location.search).has('flat')) man = {};
  const mc = man.chars || {}, mp = man.props || {};
  const jobs = [], tl = new THREE.TextureLoader(), gl = new GLTFLoader();
  let done = 0;
  const tick = () => onProgress(++done / jobs.length);
  const pic = (key, ext = 'webp') => tl.loadAsync('assets/' + key + '.' + ext + VQ).then(t => { t.anisotropy = 4; TEX[key] = t; tick(); });
  for (const n in META.chars || {}) if (!mc[n]) jobs.push(pic('chars/' + n, (META.chars[n] && META.chars[n].ext) || 'webp'));
  for (const key in PROPS) {
    const [sheet, name] = key.split('/');
    const sm = META[sheet] && META[sheet][name];
    if (!mp[key] && sm) jobs.push(pic(key, sm.ext || 'webp'));
  }
  for (const key in mp) jobs.push(gl.loadAsync('assets/models/' + mp[key].file + VQ).then(g => { MODELS.props[key] = solid(g); tick(); }));
  for (const n in mc) jobs.push(gl.loadAsync('assets/models/' + mc[n].file + VQ).then(g => {
    if (g.animations.length) {
      const clips = {};
      for (const c of g.animations) clips[c.name] = c;
      let map = null;
      g.scene.traverse(o => { if (o.isMesh) map = fixMap(o.material) || map; });
      MODELS.chars[n] = { scene: g.scene, clips, map, hit: mc[n].hit ?? 0.5, stride: mc[n].stride || 0 };
    } else MODELS.chars[n] = solid(g);
    tick();
  }));
  if (VIEW.groundTile) jobs.push(tl.loadAsync(VIEW.groundTile + VQ).then(t => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(75, 75); t.anisotropy = 8;
    ground.material.map = t; ground.material.needsUpdate = true; tick();
  }));
  if (!jobs.length) onProgress(1);
  await Promise.all(jobs);
}

// ---------- таблички и значки в 3D-мире ----------
const LABELS = [];
function makeSignTexture(text, badge = '', bg = 'rgba(22,18,12,0.84)', fg = '#fff7e0') {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 512; c.height = 128;
  g.clearRect(0, 0, 512, 128);
  if (badge) {
    g.fillStyle = badge === '?' ? '#64e68b' : '#ffd35a';
    g.beginPath(); g.arc(256, 30, 26, 0, 6.283); g.fill();
    g.fillStyle = '#241604'; g.font = 'bold 38px Trebuchet MS, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(badge, 256, 32);
  }
  if (text) {
    g.font = 'bold 28px Trebuchet MS, sans-serif';
    const w = Math.min(480, g.measureText(text).width + 36);
    g.fillStyle = bg;
    g.beginPath(); g.roundRect(256 - w / 2, 68, w, 46, 12); g.fill();
    g.strokeStyle = 'rgba(255,211,90,0.65)'; g.lineWidth = 3; g.stroke();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 92);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function addWorldSign(x, y, z, text, badge = '', scale = 4.6, tag = '') {
  const mat = new THREE.SpriteMaterial({ map: makeSignTexture(text, badge), transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.position.set(x, y, z);
  sp.scale.set(scale, scale * 0.25, 1);
  sp.renderOrder = 30;
  scene.add(sp);
  LABELS.push({ sp, tag, text, badge });
  return sp;
}

export function refreshSigns(G) {
  const lit = !!G.zoneCleared;
  for (const w of WAYSTONES) {
    const pulse = lit ? 0.62 + Math.sin(time * 2.4) * 0.2 : 0.18 + Math.sin(time * 1.3) * 0.05;
    const col = lit ? 0xb6f07a : 0x7fa4b4;
    w.userData.haloMat.opacity = pulse * 0.5;
    w.userData.topMat.opacity = pulse;
    w.userData.haloMat.color.setHex(col);
    w.userData.topMat.color.setHex(col);
  }
  for (const l of LABELS) {
    if (l.tag === 'waystone') {
      const cleared = !!G.zoneCleared;
      const last = G.zoneIdx >= ZONES.length - 1;
      // Обелиск не должен читаться как дорожный указатель: вместо стрелки —
      // руна навершия, а подпись говорит о состоянии камня.
      const want = cleared ? (last ? 'ОБЕЛИСК · В ЛАГЕРЬ' : 'ОБЕЛИСК · В ПУТЬ') : 'ОБЕЛИСК · РУНЫ СПЯТ';
      if (l.text !== want) {
        l.text = want;
        l.sp.material.map.dispose();
        l.sp.material.map = makeSignTexture(want, '✦', 'rgba(16,26,14,0.9)', cleared ? '#b6f07a' : '#a9b6b2');
      }
    } else if (l.tag && l.tag.startsWith('npc:')) {
      const id = l.tag.slice(4), b = npcBadge(id);
      const u = G.npcs && G.npcs.find(k => k.npcId === id);
      if (u) l.sp.position.set(u.x, (u.h || 1.8) + 1.0, u.z);
      if (l.badge !== b) {
        l.badge = b;
        l.sp.material.map.dispose();
        l.sp.material.map = makeSignTexture(l.text, b);
      }
    }
  }
}

// ---------- камера ----------
let camReady = false;
function updateCamera(x, z, dt) {
  const k = camReady ? 1 - Math.exp(-dt * 6) : 1;
  view.tx += (x - view.tx) * k;
  view.tz += (z - view.tz) * k;
  const vh = Math.max(VIEW.viewH * view.zoom, 20 / camera.aspect);
  const dist = vh / (2 * Math.tan(camera.fov * Math.PI / 360));
  const ey = Math.sin(PITCH) * dist, ez = view.tz + Math.cos(PITCH) * dist;
  if (![view.tx, view.tz, ey, ez].every(Number.isFinite)) { view.tx = x || 0; view.tz = z || 0; return; }
  let sx = 0, sz = 0;
  if (view.shake > 0.001) { sx = (Math.random() - 0.5) * view.shake; sz = (Math.random() - 0.5) * view.shake; view.shake *= Math.exp(-dt * 9); }
  camera.position.set(view.tx + sx, ey, ez + sz);
  camera.lookAt(view.tx + sx, 0, view.tz + sz);
  camera.updateMatrixWorld();
  camReady = true;
  sun.position.set(view.tx + SUN_DIR.x * 90, SUN_DIR.y * 90, view.tz + SUN_DIR.z * 90);
  sun.target.position.set(view.tx, 0, view.tz);
  sun.target.updateMatrixWorld();
}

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
    this.root.position.set(u.x, u.alive ? 0 : -Math.max(0, u.deadT - 1.2) * h * 0.5, u.z);
    this.root.rotation.y = this.yaw;
    obj.position.y = y * h;
    obj.rotation.set(this.lean, 0, this.fall * Math.PI / 2);
    obj.scale.set(h * (1 + sq), h * (1 - sq), h * (1 + sq));
  }
  flash(mat, u) {
    const f = Math.min(0.6, u.flash * 0.5);
    if (u.invulnT > 0 && f < 0.1) mat.emissive.setRGB(0.4, 0.32, 0.05);
    else if (u.slowT > 0 && f < 0.1) mat.emissive.setRGB(0.12, 0.25, 0.45);
    else mat.emissive.setRGB(f, f, f);
  }
  dispose() { scene.remove(this.root); }
}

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
      const hitT = M.hit * dur('attack');
      if (u.state === 'windup') { clip = 'attack'; this.tm.attack = hitT * (1 - Math.max(0, u.st) / Math.max(0.05, u.st0)); }
      else if (u.state === 'strike') { clip = 'attack'; this.tm.attack = Math.min(dur('attack') - 0.001, Math.max(hitT, (this.tm.attack || 0) + dt * 1.5)); }
      else if (u.moving) {
        clip = 'walk';
        if (dt > 0) this.v += (Math.min(40, Math.hypot(u.x - this.px, u.z - this.pz) / dt) - this.v) * Math.min(1, dt * 9);
        const rate = M.stride > 0 ? this.v / (M.stride * s) * dur('walk') : 1;
        this.tm.walk = ((this.tm.walk || 0) + dt * Math.min(1.7, Math.max(0.55, rate))) % dur('walk');
      }
      this.tm.idle = ((this.tm.idle || 0) + dt) % dur('idle');
    }
    this.px = u.x; this.pz = u.z;
    if (!this.act[clip]) clip = 'idle';
    const k = Math.min(1, dt / 0.11);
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

class Rigid extends View {
  constructor(u, P, color) {
    super(u);
    this.mat = P ? P.mat.clone() : new THREE.MeshLambertMaterial({ color });
    this.obj = new THREE.Group();
    const body = new THREE.Mesh(P ? P.geo : (u.ranged ? SPIRIT_GEO : DUMMY), this.mat);
    body.castShadow = true;
    this.obj.add(body);
    if (!P) {
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.22), this.mat);
      nose.position.set(0, 0.72, 0.3);
      this.obj.add(nose);
      if (u.name === 'cat_bayun') {
        const ear = new THREE.ConeGeometry(0.11, 0.24, 4);
        const e1 = new THREE.Mesh(ear, this.mat); e1.position.set(-0.17, 0.98, 0.05);
        const e2 = new THREE.Mesh(ear, this.mat); e2.position.set(0.17, 0.98, 0.05);
        const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 6), this.mat);
        tail.position.set(0, 0.35, -0.32); tail.rotation.x = -0.8;
        this.obj.add(e1, e2, tail);
      } else if (u.boss) {
        const horn = new THREE.ConeGeometry(0.1, 0.35, 5);
        const h1 = new THREE.Mesh(horn, this.mat); h1.position.set(-0.22, 1.0, 0); h1.rotation.z = 0.35;
        const h2 = new THREE.Mesh(horn, this.mat); h2.position.set(0.22, 1.0, 0); h2.rotation.z = -0.35;
        this.obj.add(h1, h2);
      } else if (u.kind === 'npc') {
        const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.14, 8), this.mat);
        hat.position.set(0, 0.96, 0);
        this.obj.add(hat);
      }
    }
    this.root.add(this.obj);
  }
  sync(u, dt) { this.puppet(this.obj, u, dt, u.h * u.scale); this.flash(this.mat, u); }
  dispose() { super.dispose(); this.mat.dispose(); }
}
const DUMMY = new THREE.CapsuleGeometry(0.3, 0.4, 4, 10).translate(0, 0.5, 0);
const SPIRIT_GEO = new THREE.OctahedronGeometry(0.34, 1).translate(0, 0.65, 0);

const FACING = new Set();
class Flat extends View {
  constructor(u, name) {
    super(u);
    const m = META.chars[name];
    this.m = m; this.cols = m.cols || 3; this.rows = m.rows || 2;
    this.anims = m.anims || null;
    this.tex = TEX['chars/' + name].clone();
    this.tex.repeat.set(1 / this.cols, 1 / this.rows); this.tex.needsUpdate = true;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.45, transparent: true, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(QUAD, this.mat);
    this.blob = BLOB();
    this.root.add(this.mesh, this.blob);
    FACING.add(this.mesh);
    this.frame = -1; this.walk = 0; this.flip = 1;
    this.anim = ''; this.animT = 0;
  }
  chooseAnim(u) {
    if (!u.alive) return 'death';
    if (u.jumpT > 0) return 'jump';
    if (u.state === 'strike' || u.state === 'windup') return 'attack' + this.dirSuffix(u);
    if (u.castT > 0) return 'cast';
    if (u.dashT > 0) return 'run' + this.dirSuffix(u);
    if (u.moving) {
      const dx = Math.abs(Math.sin(u.fa || 0)), dz = Math.abs(Math.cos(u.fa || 0));
      // Гистерезис: на диагонали не дёргаемся между боковым и вертикальным рядом
      const side = dx > dz * (/Side$/.test(this.anim) ? 0.86 : 0.98);
      if (side) return 'walkSide';
      return Math.cos(u.fa || 0) > 0 ? 'walkDown' : 'walkUp';
    }
    return 'idle';
  }
  // Направление для анимаций, у которых нарисованы отдельные ряды (cat_bayun).
  dirSuffix(u) {
    const dx = Math.abs(Math.sin(u.fa || 0)), dz = Math.abs(Math.cos(u.fa || 0));
    if (dx > dz * (/Side$/.test(this.anim) ? 0.86 : 0.98)) return 'Side';
    return Math.cos(u.fa || 0) > 0 ? 'Down' : 'Up';
  }
  animDef(name) {
    const a = this.anims;
    if (a[name]) return a[name];
    const base = name.replace(/(Down|Up|Side)$/, '');
    if (a[base]) return a[base];
    return a.idle;
  }
  sync(u, dt) {
    let f = 0;
    if (this.anims) {
      const name = this.chooseAnim(u);
      const def = this.animDef(name);
      if (name !== this.anim) { this.anim = name; this.animT = 0; }
      this.animT += dt;
      const fps = (def.fps || 8) * (u.kind === 'npc' ? 0.62 : 1);
      let idx = Math.floor(this.animT * fps);
      idx = def.loop === false ? Math.min(def.count - 1, idx) : idx % def.count;
      f = (def.row || 0) * this.cols + idx;
    } else {
      if (!u.alive) f = 5;
      else if (u.state === 'strike') f = 4;
      else if (u.state === 'windup') f = 3;
      else if (u.castT > 0) f = 3;
      else if (u.moving) { this.walk += dt * 2.1; const ph = Math.floor(this.walk * 4) % 4; f = ph === 0 ? 1 : ph === 2 ? 2 : 0; }
    }
    if (f !== this.frame) { this.frame = f; this.tex.offset.set((f % this.cols) / this.cols, 1 - (Math.floor(f / this.cols) + 1) / this.rows); }
    const sx = Math.sin(u.fa || 0);
    // Ряды walkSide/run нарисованы смотрящими ВЛЕВО — для движения вправо зеркалим.
    // Знак меняем только при заметном боковом уклоне, чтобы не мигать на диагонали.
    // Спереди и со спины зеркало не нужно: иначе корзина/посох перескакивают
    // из руки в руку после того, как персонаж прошёл боком.
    const sideAnim = /Side$/.test(this.anim);
    const useFlip = !this.anims || sideAnim;
    if (useFlip && Math.abs(sx) > 0.3) this.flip = sx > 0 ? -1 : 1;
    const k = u.h * u.scale / this.m.idle;
    const lift = u.jumpT > 0 ? Math.sin(Math.min(1, 1 - u.jumpT / (u.jumpDur || 0.42)) * Math.PI) * (u.jumpLift || 0.9) : 0;
    // Духи и призраки парят над землёй — лёгкое покачивание вместо твёрдой походки
    const bob = u.ranged ? (0.16 + Math.sin((this.animT || 0) * 2.4) * 0.07)
      : u.kind === 'critter' ? Math.abs(Math.sin((this.animT || 0) * (u.moving ? 9 : 2.2))) * (u.moving ? 0.045 : 0.012) * u.h
        : 0;
    this.mesh.scale.set(this.m.cw * k * (useFlip ? this.flip : 1), this.m.ch * k, 1);
    this.mesh.position.y = -this.m.pad * k + lift + bob;
    const r = u.h * u.scale * 0.5;
    this.blob.scale.set(r * 2 * (1 - lift * 0.25), 1, r * 1.3 * (1 - lift * 0.25));
    this.blob.position.y = 0.03; this.blob.visible = u.alive;
    this.blob.material.opacity = Math.max(0.12, 0.42 - lift * 0.25) * (u.ranged ? 0.45 : 1);
    this.root.position.set(u.x, 0, u.z);
    this.mat.color.setScalar(1 + Math.min(1, u.flash));
  }
  dispose() { super.dispose(); FACING.delete(this.mesh); this.mat.dispose(); this.tex.dispose(); this.blob.material.dispose(); }
}

// ---------- Процедурные враги: шишиги, пни, духи и Леший ----------
const FG = {
  ball: new THREE.SphereGeometry(0.5, 9, 7),
  head: new THREE.SphereGeometry(0.34, 9, 7),
  cone: new THREE.ConeGeometry(0.17, 0.38, 5),
  trunk: new THREE.CylinderGeometry(0.5, 0.62, 1, 7).translate(0, 0.5, 0),
  limb: new THREE.CylinderGeometry(0.07, 0.1, 0.7, 5).translate(0, -0.35, 0),
  leg: new THREE.CylinderGeometry(0.09, 0.12, 0.45, 5).translate(0, -0.22, 0),
  oct: new THREE.OctahedronGeometry(0.4, 0),
  smallOct: new THREE.OctahedronGeometry(0.12, 0),
  eye: new THREE.SphereGeometry(0.07, 6, 5),
};
class Foe extends View {
  constructor(u) {
    super(u);
    this.u = u;
    this.base = new THREE.Group(); this.root.add(this.base);
    this.mats = []; this.legs = []; this.arms = []; this.armOut = 0.9; this.size = 0.95;
    const M = (c, e = 0x000000, op = 1) => {
      const m = new THREE.MeshLambertMaterial({ color: c, emissive: e, flatShading: true, transparent: op < 1, opacity: op });
      m.userData.be = e; this.mats.push(m); return m;
    };
    const put = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = true;
      this.base.add(m); return m;
    };
    if (u.name === 'shishiga') this.buildShishiga(M, put);
    else if (u.name === 'stump') this.buildStump(M, put);
    else if (u.name === 'spirit') this.buildSpirit(M, put);
    else this.buildLeshy(M, put);
    this.blob = BLOB(); this.blob.scale.set(u.r * 2, 1, u.r * 1.6); this.root.add(this.blob);
    this.base.scale.setScalar(u.h * u.scale * this.size);
  }
  buildShishiga(M, put) {
    const fur = M(this.u.color), dark = M(0x5f3f93), belly = M(0xc2a4e6), eye = M(0xffe36a, 0x6b5a00), mouth = M(0x2a1430);
    put(FG.ball, fur, 0, 0.55, 0, 0.57, 0.62, 0.5);
    put(FG.ball, belly, 0, 0.52, 0.18, 0.36, 0.4, 0.3);
    put(FG.head, fur, 0, 1.0, 0.02, 1.05, 0.95, 0.95);
    put(FG.cone, dark, -0.22, 1.32, 0, 0.9, 1.1, 0.9, 0, 0, 0.5);
    put(FG.cone, dark, 0.22, 1.32, 0, 0.9, 1.1, 0.9, 0, 0, -0.5);
    put(FG.eye, eye, -0.12, 1.04, 0.3, 1, 1.2, 0.8);
    put(FG.eye, eye, 0.12, 1.04, 0.3, 1, 1.2, 0.8);
    put(new THREE.BoxGeometry(0.16, 0.05, 0.04), mouth, 0, 0.89, 0.31);
    for (const s of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(s * 0.36, 0.65, 0.05);
      const arm = new THREE.Mesh(FG.limb, fur); arm.scale.set(0.7, 0.6, 0.7); a.add(arm);
      this.base.add(a); this.arms.push(a);
    }
    for (const s of [-1, 1]) {
      const l = new THREE.Group(); l.position.set(s * 0.18, 0.45, 0);
      const leg = new THREE.Mesh(FG.leg, fur); leg.scale.set(0.9, 0.7, 0.9); l.add(leg);
      const foot = new THREE.Mesh(FG.ball, dark); foot.position.set(0, -0.38, 0.06); foot.scale.set(0.22, 0.12, 0.28); l.add(foot);
      this.base.add(l); this.legs.push(l);
    }
  }
  buildStump(M, put) {
    const bark = M(0x8a5e34), wood = M(0xc9a05c), moss = M(0x4f8a3c), eye = M(0xffd35a, 0x6b4a00), dark = M(0x3a2412);
    put(FG.trunk, bark, 0, 0, 0, 0.95, 0.95, 0.95);
    put(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 8), wood, 0, 0.92, 0, 0.92, 1, 0.92, 0, 0.3, 0);
    put(new THREE.IcosahedronGeometry(0.5, 0), moss, 0.12, 0.96, -0.05, 0.8, 0.28, 0.8);
    put(FG.eye, eye, -0.17, 0.7, 0.45, 1, 1.2, 0.7);
    put(FG.eye, eye, 0.17, 0.7, 0.45, 1, 1.2, 0.7);
    put(new THREE.BoxGeometry(0.24, 0.06, 0.05), dark, 0, 0.55, 0.47);
    put(new THREE.BoxGeometry(0.17, 0.05, 0.05), dark, -0.17, 0.8, 0.47, 1, 1, 1, 0, 0, 0.28);
    put(new THREE.BoxGeometry(0.17, 0.05, 0.05), dark, 0.17, 0.8, 0.47, 1, 1, 1, 0, 0, -0.28);
    for (const s of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(s * 0.5, 0.66, 0);
      const arm = new THREE.Mesh(FG.limb, bark); arm.scale.set(1.1, 0.85, 1.1); arm.rotation.z = s * 0.4; a.add(arm);
      const claw = new THREE.Mesh(FG.cone, dark); claw.position.set(0, -0.62, 0); claw.rotation.x = Math.PI; claw.scale.set(0.7, 0.9, 0.7); a.add(claw);
      this.base.add(a); this.arms.push(a);
    }
    for (const [sx, sz] of [[-0.35, 0.2], [0.35, 0.2], [0, -0.4]]) {
      put(FG.cone, bark, sx, 0.06, sz, 1.2, 0.5, 1.2, sz * 0.5, 0, sx * 0.5);
    }
  }
  buildSpirit(M, put) {
    // Лесной дух — мягкий светлячок-огонёк: купол, струящийся хвост и тёплый ореол
    const body = M(0x5fc7e8, 0x247a96, 0.78), core = M(0xe8feff, 0x5ad0ea, 0.92), wisp = M(0x9feaff, 0x3aa8c4, 0.7);
    const eye = M(0xffffff, 0xbfefff, 0.95);
    put(FG.head, body, 0, 0.78, 0, 1.05, 1.08, 1.0);
    put(FG.cone, body, 0, 0.36, 0, 0.95, 1.25, 0.95, Math.PI, 0, 0);
    put(FG.ball, core, 0, 0.78, 0.02, 0.5, 0.56, 0.5);
    put(FG.eye, eye, -0.11, 0.85, 0.3, 0.9, 1.1, 0.7);
    put(FG.eye, eye, 0.11, 0.85, 0.3, 0.9, 1.1, 0.7);
    const haloMat = new THREE.SpriteMaterial({ map: TEX.soft, color: 0x8fe8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
    const halo = new THREE.Sprite(haloMat);
    halo.position.y = 0.78; halo.scale.setScalar(1.5);
    this.base.add(halo);
    this.sprites = [haloMat];
    this.orbit = new THREE.Group(); this.orbit.position.y = 0.75; this.base.add(this.orbit);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(FG.ball, wisp);
      const a = (i / 4) * 6.283;
      m.position.set(Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52);
      m.scale.setScalar(0.1);
      this.orbit.add(m);
    }
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(FG.ball, wisp);
      m.position.set(0, 0.4 - i * 0.16, 0);
      m.scale.set(0.15 - i * 0.03, 0.3 - i * 0.06, 0.15 - i * 0.03);
      this.base.add(m);
    }
    this.size = 0.9;
  }
  buildLeshy(M, put) {
    const bark = M(0x4b3520), moss = M(0x3b7a35), leaf = M(0x5fa34a), eye = M(0xffd35a, 0x7a5200), rune = M(0x9fe86a, 0x4a8a1e), dark = M(0x241708);
    put(new THREE.CylinderGeometry(0.42, 0.6, 1.1, 8).translate(0, 0.55, 0), bark, 0, 0, 0);
    put(FG.head, bark, 0, 1.28, 0.04, 1.15, 1.05, 0.95);
    put(new THREE.IcosahedronGeometry(0.5, 0), moss, 0, 1.42, -0.12, 1.0, 0.42, 0.85);
    put(new THREE.IcosahedronGeometry(0.3, 0), leaf, 0, 1.5, -0.28, 1.1, 0.5, 0.8);
    put(FG.eye, eye, -0.14, 1.32, 0.34, 1.2, 1.3, 0.8);
    put(FG.eye, eye, 0.14, 1.32, 0.34, 1.2, 1.3, 0.8);
    put(new THREE.IcosahedronGeometry(0.3, 0), moss, 0, 1.08, 0.32, 0.55, 0.42, 0.32);
    put(new THREE.OctahedronGeometry(0.16), rune, 0, 0.72, 0.46, 1, 1.4, 0.7);
    for (const s of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(s * 0.48, 1.08, 0);
      const arm = new THREE.Mesh(FG.limb, bark); arm.scale.set(1.8, 1.7, 1.8); arm.position.y = -0.1; a.add(arm);
      const claw = new THREE.Mesh(FG.cone, dark); claw.position.set(0, -0.95, 0); claw.rotation.x = Math.PI; claw.scale.set(1.2, 1.4, 1.2); a.add(claw);
      a.rotation.z = s * 1.0;
      this.base.add(a); this.arms.push(a);
    }
    for (const s of [-1, 1]) {
      put(FG.cone, bark, s * 0.3, 0.62, 0, 2.4, 0.8, 2.4, 0, 0, s * 0.7);
      put(FG.cone, bark, s * 0.3, 0.62, 0.2, 2.4, 0.8, 2.4, 0, 0, s * 0.7);
    }
    put(FG.cone, bark, -0.32, 1.62, 0, 1.1, 1.4, 1.1, 0, 0, 0.5);
    put(FG.cone, bark, 0.32, 1.62, 0, 1.1, 1.4, 1.1, 0, 0, -0.5);
    this.size = 0.72; this.armOut = 1.0;
  }
  sync(u, dt) {
    this.t += dt * (u.moving ? 7 : 2);
    const t = this.t;
    this.yaw += wrap((u.fa || 0) - this.yaw) * Math.min(1, dt * 11);
    this.root.rotation.y = this.yaw;
    this.root.position.set(u.x, 0, u.z);
    this.blob.visible = u.alive;
    let lean = 0, crouch = 0;
    if (!u.alive) this.fall = Math.min(1, (this.fall || 0) + dt * 3);
    else {
      this.fall = 0;
      if (u.state === 'windup') { lean = -0.16; crouch = 0.04; }
      else if (u.state === 'strike') { lean = 0.3; crouch = -0.02; }
      else if (u.moving) lean = 0.06;
    }
    this.lastLean = (this.lastLean || 0) + (lean - (this.lastLean || 0)) * Math.min(1, dt * 14);
    const bob = u.alive ? (u.moving ? Math.abs(Math.sin(t * 1.8)) * 0.06 : Math.sin(t) * 0.02) : 0;
    this.base.rotation.x = this.lastLean;
    this.base.rotation.z = (this.fall || 0) * Math.PI / 2 * 0.85;
    this.base.position.y = bob + crouch;
    const g = u.moving ? Math.sin(t * 1.8) : 0;
    this.legs.forEach((l, i) => { l.rotation.x = (i % 2 ? -g : g) * 0.55; });
    this.arms.forEach((a, i) => {
      const s = i === 0 ? -1 : 1;
      if (u.state === 'windup') a.rotation.x = -0.85;
      else if (u.state === 'strike') a.rotation.x = 0.55;
      else a.rotation.x = g * 0.28;
      a.rotation.z = s * this.armOut;
    });
    if (this.orbit) {
      this.orbit.rotation.y = t * 1.4;
      this.orbit.children.forEach((m, i) => { m.position.y = Math.sin(t * 2.2 + i * 2) * 0.14; m.rotation.y = t * 2; });
    }
    const f = Math.min(0.6, (u.flash || 0) * 0.5), slow = u.slowT > 0 && f < 0.05;
    for (const m of this.mats) {
      if (f > 0.05) m.emissive.setRGB(f, f, f);
      else if (slow) m.emissive.setRGB(0.08, 0.18, 0.36);
      else m.emissive.setHex(m.userData.be || 0);
    }
  }
  dispose() {
    super.dispose();
    for (const m of this.mats) m.dispose();
    if (this.sprites) for (const m of this.sprites) m.dispose();
    this.blob.material.dispose();
  }
}

// ---------- Жители Белограда: тёплые процедурные фигурки ----------
class Villager extends View {
  constructor(u) {
    super(u);
    this.u = u;
    this.base = new THREE.Group(); this.root.add(this.base);
    this.mats = []; this.arms = [];
    const M = (c, e = 0x000000) => { const m = new THREE.MeshLambertMaterial({ color: c, emissive: e, flatShading: true }); m.userData.be = e; this.mats.push(m); return m; };
    const put = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = true;
      this.base.add(m); return m;
    };
    const robe = M(u.color || 0x5c7ec9), skin = M(0xf3c9a2), dark = M(0x2a1a12), boot = M(0x4a3220);
    const trim = M(0xffd35a, 0x4a3400), hair = M(u.npcId === 'elder' ? 0xe8e2d2 : u.npcId === 'guide' ? 0x6f8f3f : 0x5a3a22);
    // Тело-кафтан, голова, глаза
    put(FG.trunk, robe, 0, 0, 0, 0.66, 0.95, 0.66);
    put(FG.head, skin, 0, 1.06, 0.02, 0.95, 0.95, 0.9);
    put(FG.eye, dark, -0.1, 1.1, 0.28, 0.8, 1, 0.7);
    put(FG.eye, dark, 0.1, 1.1, 0.28, 0.8, 1, 0.7);
    put(FG.ball, skin, 0, 1.0, 0.2, 0.1, 0.08, 0.1);
    // Руки
    for (const s of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(s * 0.3, 0.72, 0.02);
      const arm = new THREE.Mesh(FG.limb, robe); arm.scale.set(0.7, 0.7, 0.7); a.add(arm);
      const hand = new THREE.Mesh(FG.ball, skin); hand.position.set(0, -0.55, 0); hand.scale.setScalar(0.14); a.add(hand);
      this.base.add(a); this.arms.push(a);
    }
    // Ноги (у русалки вместо них — рыбий хвост)
    if (u.npcId === 'mermaid') {
      const scale = M(0x4f9fa8), fin = M(0x7fd0c0);
      put(new THREE.ConeGeometry(0.3, 0.95, 7), scale, 0, 0.16, -0.08, 1, 1, 0.75, 0.35, 0, 0);
      put(FG.cone, fin, 0, 0.1, -0.55, 1.5, 0.35, 1.4, Math.PI / 2 - 0.35, 0, 0);
      put(FG.cone, fin, 0, 0.14, -0.44, 1.0, 0.3, 0.9, Math.PI / 2 - 0.35, 0, 0);
    } else {
      put(FG.leg, boot, -0.16, 0.3, 0, 0.9, 0.8, 0.9);
      put(FG.leg, boot, 0.16, 0.3, 0, 0.9, 0.8, 0.9);
    }
    // Пояс и обережная тесьма
    put(new THREE.CylinderGeometry(0.34, 0.36, 0.12, 8), trim, 0, 0.37, 0, 1, 1, 1);
    if (u.npcId === 'elder') {
      put(new THREE.IcosahedronGeometry(0.3, 0), hair, 0, 0.83, 0.24, 0.8, 0.9, 0.5);
      put(new THREE.CylinderGeometry(0.3, 0.34, 0.14, 8), hair, 0, 1.32, 0.01);
      put(FG.cone, hair, 0, 1.5, 0.01, 1.4, 1.1, 1.4);
      const staff = put(new THREE.CylinderGeometry(0.035, 0.045, 1.5, 5), boot, 0.42, 0.68, 0.12, 1, 1, 1, 0, 0, -0.12);
      put(FG.smallOct, trim, 0.52, 1.48, 0.12, 1.5, 1.5, 1.5);
    } else if (u.npcId === 'herbalist') {
      put(new THREE.TorusGeometry(0.28, 0.07, 6, 12), M(0xe8d8b0), 0, 1.2, 0.02, 1, 1, 1, Math.PI / 2, 0, 0);
      put(new THREE.ConeGeometry(0.22, 0.5, 6), M(0xe8d8b0), 0, 1.42, 0.02, 1, 1, 1, 0, 0, 0.12);
      put(new THREE.IcosahedronGeometry(0.22, 0), M(0x5a8a3a), 0.26, 0.62, 0.1, 0.7, 0.5, 0.7);
      put(new THREE.IcosahedronGeometry(0.22, 0), M(0xffd35a, 0x4a3400), 0.26, 0.72, 0.1, 0.6, 0.4, 0.6);
    } else if (u.npcId === 'merchant') {
      put(FG.ball, robe, 0, 0.62, 0.06, 0.85, 0.7, 0.85);
      put(new THREE.CylinderGeometry(0.38, 0.44, 0.16, 8), hair, 0, 1.32, 0.01);
      put(FG.cone, hair, 0, 1.5, 0.01, 1.5, 0.9, 1.5);
      put(new THREE.BoxGeometry(0.45, 0.55, 0.24), M(0x7d5a34), 0, 0.6, -0.4);
      const staff = put(new THREE.CylinderGeometry(0.03, 0.04, 1.2, 5), boot, -0.4, 0.6, 0.1, 1, 1, 1, 0, 0, 0.1);
    } else if (u.npcId === 'mermaid') {
      // Длинные волосы до пояса, жемчужная нить на шее
      const green = M(0x3f7f6a), pearl = M(0xdff6ff, 0x2a5a5a);
      put(new THREE.IcosahedronGeometry(0.32, 0), green, 0, 1.18, -0.08, 1.15, 1.1, 1.0);
      put(new THREE.CylinderGeometry(0.26, 0.19, 0.62, 7), green, 0, 0.82, -0.2, 1, 1, 0.85);
      put(new THREE.TorusGeometry(0.12, 0.03, 5, 10), pearl, 0, 1.28, 0.04, 1, 1, 1, Math.PI / 2, 0, 0);
      put(FG.smallOct, pearl, 0, 1.36, 0.0, 1.2, 1.2, 1.2, 0, 0, 0.3);
    } else {
      // Лесовичок Аука
      put(new THREE.IcosahedronGeometry(0.34, 0), hair, 0, 1.24, -0.02, 1.1, 0.6, 1.0);
      put(FG.cone, M(0x4f7a35), 0, 1.46, -0.02, 1.2, 1.2, 1.2, 0, 0, 0.15);
      put(FG.cone, M(0x4f7a35), -0.24, 1.18, -0.05, 0.7, 0.8, 0.7, 0, 0, 0.9);
      const staff = put(new THREE.CylinderGeometry(0.03, 0.04, 1.1, 5), boot, 0.38, 0.55, 0.08, 1, 1, 1, 0, 0, -0.1);
      put(FG.smallOct, M(0x9fe86a, 0x4a8a1e), 0.45, 1.12, 0.08, 1.6, 1.6, 1.6);
    }
    this.blob = BLOB(); this.blob.scale.set(0.7, 1, 0.7); this.root.add(this.blob);
    this.base.scale.setScalar(u.h * u.scale * 0.72);
  }
  sync(u, dt) {
    this.t += dt * 1.8;
    const t = this.t;
    this.yaw += wrap((u.fa || 0) - this.yaw) * Math.min(1, dt * 8);
    this.root.rotation.y = this.yaw;
    this.root.position.set(u.x, 0, u.z);
    const breathe = Math.sin(t) * 0.018;
    this.base.position.y = breathe;
    this.base.rotation.z = Math.sin(t * 0.7) * 0.012;
    this.arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 0.9 + i * 1.7) * 0.08; });
    const f = Math.min(0.5, (u.flash || 0) * 0.5);
    for (const m of this.mats) m.emissive.setRGB(f, f, f);
  }
  dispose() {
    super.dispose();
    for (const m of this.mats) m.dispose();
    this.blob.material.dispose();
  }
}

// ---------- Кот-Баюн: серый кот-обережник на двух лапах ----------
const CAT_GEO = {
  torso: new THREE.SphereGeometry(0.5, 10, 8),
  head: new THREE.SphereGeometry(0.5, 10, 8),
  muzzle: new THREE.SphereGeometry(0.13, 8, 6),
  ear: new THREE.ConeGeometry(0.15, 0.32, 4),
  upperArm: new THREE.CylinderGeometry(0.07, 0.085, 0.26, 6).translate(0, -0.13, 0),
  forearm: new THREE.CylinderGeometry(0.06, 0.07, 0.24, 6).translate(0, -0.12, 0),
  hand: new THREE.SphereGeometry(0.09, 6, 5),
  claw: new THREE.ConeGeometry(0.028, 0.085, 4),
  thigh: new THREE.CylinderGeometry(0.1, 0.115, 0.24, 6).translate(0, -0.12, 0),
  shin: new THREE.CylinderGeometry(0.08, 0.095, 0.22, 6).translate(0, -0.11, 0),
  foot: new THREE.BoxGeometry(0.15, 0.08, 0.24),
  tail: new THREE.SphereGeometry(0.075, 6, 5),
  eye: new THREE.SphereGeometry(0.055, 6, 5),
  nose: new THREE.BoxGeometry(0.07, 0.05, 0.05),
  collar: new THREE.TorusGeometry(0.16, 0.03, 6, 12),
  bell: new THREE.SphereGeometry(0.045, 6, 5),
  belt: new THREE.CylinderGeometry(0.25, 0.27, 0.09, 8),
  buckle: new THREE.BoxGeometry(0.09, 0.07, 0.03),
};
const catMat = (color, emissive = 0x000000) => new THREE.MeshLambertMaterial({ color, emissive, flatShading: true });

class Cat extends View {
  constructor(u) {
    super(u);
    const base = new THREE.Group();
    this.base = base;
    this.root.add(base);
    this.mats = [];
    const M = (color, em) => { const m = catMat(color, em); this.mats.push(m); return m; };
    const fur = M(u.color || 0x8d969e), dark = M(0x5c646c), cream = M(0xe6e0d4);
    const pink = M(0xc98f96), eye = M(0xb8f07a, 0x2f5e16), collar = M(0xa6382c), gold = M(0xffd35a, 0x6b4a00), leather = M(0x6b4526);

    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, parent = base) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true;
      parent.add(m); return m;
    };

    // Ноги: бедро-колено-стопа, как у прямоходящего лесного ведуна
    this.legs = []; this.knees = [];
    for (const sx of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(sx * 0.13, 0.5, 0);
      const thigh = new THREE.Mesh(CAT_GEO.thigh, fur); thigh.castShadow = true; hip.add(thigh);
      const knee = new THREE.Group(); knee.position.set(0, -0.24, 0); hip.add(knee);
      const shin = new THREE.Mesh(CAT_GEO.shin, fur); shin.castShadow = true; knee.add(shin);
      const foot = new THREE.Mesh(CAT_GEO.foot, dark);
      foot.position.set(0, -0.22, 0.055); foot.castShadow = true; knee.add(foot);
      for (let t = 0; t < 3; t++) {
        const toe = new THREE.Mesh(CAT_GEO.bell, cream);
        toe.position.set((t - 1) * 0.045, -0.245, 0.16); toe.scale.set(0.45, 0.3, 0.7); knee.add(toe);
      }
      base.add(hip); this.legs.push(hip); this.knees.push(knee);
    }

    // Торс, грудка и пояс обережника
    add(CAT_GEO.torso, fur, 0, 0.72, 0, 0.62, 0.6, 0.5);
    add(CAT_GEO.torso, cream, 0, 0.7, 0.16, 0.36, 0.42, 0.3);
    const belt = new THREE.Mesh(CAT_GEO.belt, leather); belt.position.set(0, 0.47, 0); belt.castShadow = true; base.add(belt);
    add(CAT_GEO.buckle, gold, 0, 0.47, 0.245);

    // Руки с кистями и когтями
    this.arms = []; this.forearms = [];
    for (const sx of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(sx * 0.3, 0.86, 0);
      const upper = new THREE.Mesh(CAT_GEO.upperArm, fur); upper.castShadow = true; shoulder.add(upper);
      const elbow = new THREE.Group(); elbow.position.set(0, -0.26, 0); shoulder.add(elbow);
      const fore = new THREE.Mesh(CAT_GEO.forearm, fur); fore.castShadow = true; elbow.add(fore);
      const hand = new THREE.Mesh(CAT_GEO.hand, dark);
      hand.position.set(0, -0.24, 0.015); hand.scale.set(1, 0.9, 1.1); hand.castShadow = true; elbow.add(hand);
      for (let c = 0; c < 3; c++) {
        const claw = new THREE.Mesh(CAT_GEO.claw, cream);
        claw.position.set((c - 1) * 0.045, -0.3, 0.05); claw.rotation.x = -0.9; elbow.add(claw);
      }
      shoulder.rotation.z = sx * 0.1;
      base.add(shoulder); this.arms.push(shoulder); this.forearms.push(elbow);
    }

    // Голова: серая кошачья морда с зелёными глазами и ушами
    this.head = new THREE.Group();
    this.head.position.set(0, 1.0, 0.02);
    base.add(this.head);
    add(CAT_GEO.head, fur, 0, 0, 0, 0.44, 0.4, 0.42, this.head);
    add(CAT_GEO.muzzle, cream, 0, -0.03, 0.2, 1, 0.7, 0.9, this.head);
    add(CAT_GEO.nose, pink, 0, 0.025, 0.3, 1, 1, 1, this.head);
    add(CAT_GEO.eye, eye, -0.09, 0.055, 0.19, 0.9, 1.1, 0.6, this.head);
    add(CAT_GEO.eye, eye, 0.09, 0.055, 0.19, 0.9, 1.1, 0.6, this.head);
    // Брови-кисточки
    add(CAT_GEO.nose, dark, -0.1, 0.14, 0.2, 1.4, 0.6, 0.6, this.head);
    add(CAT_GEO.nose, dark, 0.1, 0.14, 0.2, 1.4, 0.6, 0.6, this.head);

    this.ears = [];
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(CAT_GEO.ear, fur);
      ear.position.set(sx * 0.15, 0.26, 0); ear.rotation.z = sx * -0.14; ear.castShadow = true;
      this.head.add(ear);
      const inner = new THREE.Mesh(CAT_GEO.ear, pink);
      inner.position.set(sx * 0.15, 0.25, 0.035); inner.scale.set(0.55, 0.72, 0.55); inner.rotation.z = sx * -0.14;
      this.head.add(inner);
      this.ears.push(ear);
    }

    // Обережный ошейник с бубенцом
    const col = new THREE.Mesh(CAT_GEO.collar, collar);
    col.position.set(0, 0.93, 0.02); col.rotation.x = Math.PI / 2; base.add(col);
    add(CAT_GEO.bell, gold, 0, 0.86, 0.2);

    // Пушистый полосатый хвост
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.52, -0.24);
    for (let i = 0; i < 7; i++) {
      const seg = new THREE.Mesh(CAT_GEO.tail, i % 2 === 1 ? dark : fur);
      seg.position.set(0, i * 0.045, -i * 0.095);
      const k = 1 - i * 0.06;
      seg.scale.setScalar(k);
      seg.castShadow = true;
      this.tail.add(seg);
    }
    this.tail.rotation.x = -0.55;
    base.add(this.tail);

    // Мягкая тень под лапами
    this.blob = BLOB();
    this.blob.scale.set(0.85, 1, 0.85);
    this.root.add(this.blob);

    base.scale.setScalar(u.h * u.scale * 0.68);
  }
  sync(u, dt) {
    this.t += dt * (u.moving ? 8.4 : 2);
    const t = this.t;
    this.yaw += wrap((u.fa || 0) - this.yaw) * Math.min(1, dt * 13);
    this.root.rotation.y = this.yaw;
    this.root.position.set(u.x, 0, u.z);
    this.blob.visible = u.alive;

    const walk = u.moving && u.alive ? 1 : 0;
    const ph = Math.sin(t * 2.2);

    // Ноги: шаг с подгибанием колена
    this.legs[0].rotation.x = ph * 0.62 * walk;
    this.legs[1].rotation.x = -ph * 0.62 * walk;
    this.knees[0].rotation.x = Math.max(0, -ph) * 0.55 * walk;
    this.knees[1].rotation.x = Math.max(0, ph) * 0.55 * walk;

    // Руки: машут в противофазе с ногами, бьют и колдуют
    let armL = -ph * 0.5 * walk, armR = ph * 0.5 * walk, foreL = 0.12, foreR = 0.12;
    let lean = 0, crouch = 0;
    if (!u.alive) {
      this.fall = Math.min(1, (this.fall || 0) + dt * 3.0);
      armL = -0.4; armR = -0.4; foreL = 0.5; foreR = 0.5;
    } else {
      this.fall = 0;
      if (u.state === 'windup') { armR = 1.2; foreR = -0.35; lean = -0.1; }
      else if (u.state === 'strike') { armR = -1.75; foreR = -0.9; lean = 0.22; }
      else if (u.state === 'cast') { armL = -2.1; armR = -2.1; foreL = -0.4; foreR = -0.4; lean = -0.05; }
      else if (walk) lean = 0.07;
    }
    const k = Math.min(1, dt * (u.state === 'strike' || u.state === 'windup' ? 26 : 13));
    this.aL = (this.aL || 0) + (armL - (this.aL || 0)) * k;
    this.aR = (this.aR || 0) + (armR - (this.aR || 0)) * k;
    this.fL = (this.fL || 0.12) + (foreL - (this.fL || 0.12)) * k;
    this.fR = (this.fR || 0.12) + (foreR - (this.fR || 0.12)) * k;
    this.arms[0].rotation.x = this.aL;
    this.arms[1].rotation.x = this.aR;
    this.forearms[0].rotation.x = this.fL;
    this.forearms[1].rotation.x = this.fR;

    this.lastLean = (this.lastLean || 0) + (lean - (this.lastLean || 0)) * Math.min(1, dt * 14);
    const bob = u.alive ? (walk ? Math.abs(ph) * 0.045 : Math.sin(t * 1.3) * 0.014) : 0;
    this.base.rotation.x = this.lastLean - (this.fall || 0) * 1.3;
    this.base.rotation.z = 0;
    this.base.position.set(0, bob + crouch, this.lastLean * 0.22);

    // Голова слегка кивает в такт шагам и при ударе
    this.head.rotation.x = -this.lastLean * 0.55 + (walk ? Math.sin(t * 4.4) * 0.03 : Math.sin(t * 0.9) * 0.02);
    this.head.rotation.y = u.state === 'windup' ? -0.12 : u.state === 'strike' ? 0.1 : 0;

    // Хвост живёт своей жизнью
    this.tail.rotation.x = -0.55 + Math.sin(t * (walk ? 1.6 : 1.1)) * 0.18;
    this.tail.rotation.y = Math.sin(t * (walk ? 1.9 : 1.25) + 1) * (walk ? 0.5 : 0.26);
    this.ears[0].rotation.z = -0.14 + (walk ? Math.sin(t * 3.1) * 0.06 : Math.sin(t * 0.7) * 0.04);
    this.ears[1].rotation.z = 0.14 - (walk ? Math.sin(t * 3.1) * 0.06 : Math.sin(t * 0.7) * 0.04);

    if (this.blob) this.blob.material.opacity = 0.45 * (1 - (this.fall || 0) * 0.7);
    const f = Math.min(0.6, (u.flash || 0) * 0.5);
    const slow = u.slowT > 0 && f < 0.1;
    for (const m of this.mats) m.emissive.setRGB(slow ? 0.08 : f, slow ? 0.18 : f, slow ? 0.36 : f);
  }
  dispose() {
    super.dispose();
    for (const m of this.mats) m.dispose();
    this.blob.material.dispose();
  }
}

// Спрайтовые атласы злодеев: какие листы нарисовал художник для каждой роли.
const FOE_ATLAS = {
  shishiga: 'shishiga', stump: 'stump', spirit: 'spirit', leshy_boss: 'leshy', upyr: 'upyr',
  moroz_boss: 'moroz', dragon: 'dragon', baba_yaga: 'baba_yaga', demon: 'demon', knight: 'knight',
  mushroom: 'mushroom', volkolak: 'volkolak',
};
// NPC-юниты называются npc_*, а листы художника — по короткому имени
const NPC_ATLAS = {
  npc_elder: 'elder', npc_herbalist: 'herbalist', npc_smith: 'smith', npc_widow: 'widow',
  npc_girl: 'girl', npc_merchant: 'merchant',
  npc_miller: 'miller', npc_hunter: 'hunter', npc_beekeeper: 'beekeeper',
  npc_guide: 'auka', npc_mermaid: 'mermaid',
  npc_storyteller: 'storyteller', npc_bellringer: 'bellringer', npc_fisher: 'fisher',
  // Бережки: жители главы «Первым в дом» на собственных атласах.
  npc_agafya: 'agafya', npc_frosya: 'frosya', npc_travnitsa: 'travnitsa', npc_clerk: 'clerk',
  npc_gordey: 'gordey', npc_susedko: 'susedko', npc_krupinka: 'krupinka', npc_prokhor: 'prokhor',
  npc_barin: 'barin',
};

function makeView(u) {
  const M = MODELS.chars[u.name];
  if (M && M.clips) return new Skinned(u, M);
  if (M) return new Rigid(u, M);
  if (META.chars && META.chars[u.name] && TEX['chars/' + u.name]) return new Flat(u, u.name);
  const sprite = (u.kind === 'npc' && NPC_ATLAS[u.name]) || (u.kind === 'foe' && FOE_ATLAS[u.name]);
  if (sprite && META.chars[sprite] && TEX['chars/' + sprite]) return new Flat(u, sprite);
  if (u.name === 'cat_bayun') return new Cat(u);
  if (u.kind === 'npc') return new Villager(u);
  if (u.kind === 'foe') return new Foe(u);
  return new Rigid(u, null, u.color || (u.kind === 'hero' ? 0xe68b3a : 0xd0583a));
}

class Bar {
  constructor(boss) {
    this.g = new THREE.Group();
    const w = boss ? 2.6 : 1.3;
    this.w = w - 0.1;
    this.fill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: boss ? 0xffb32c : 0xe23b2e, depthTest: false }));
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x1a1410, depthTest: false }));
    bg.scale.set(w, boss ? 0.28 : 0.2, 1); this.fill.position.x = -this.w / 2; this.fill.scale.y = boss ? 0.17 : 0.12;
    bg.renderOrder = 20; this.fill.renderOrder = 21;
    this.g.add(bg, this.fill);
    scene.add(this.g); FACING.add(this.g);
  }
  set(u) {
    this.g.visible = u.alive && (u.boss || u.hp < u.maxHp);
    this.g.position.set(u.x, u.h * u.scale + 0.55, u.z);
    this.fill.scale.x = Math.max(0.001, this.w * u.hp / u.maxHp);
  }
  dispose() { scene.remove(this.g); FACING.delete(this.g); }
}

// ---------- объекты мира ----------
const STATICS = [], BATCHES = [], WAYSTONES = [];

// ---------- Прозрачность деревьев ----------
// Если между камерой и кем-то из героев/жителей стоит дерево, его спрайт тает,
// чтобы было видно, кто там. Альфа задаётся на каждый экземпляр отдельным
// атрибутом aFade, поэтому деревья остаются в общих InstancedMesh-партиях.
const TREE_BATCHES = [];
const TREE_RE = /^world\/(conifer|deciduous)_\d+$/;
const TREE_FADE = 0.3;

function treeFadeMaterial(base) {
  const mat = base.clone();
  mat.transparent = true;
  mat.depthWrite = true;
  mat.alphaTest = 0.04;
  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFade;\nvarying float vFade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFade = aFade;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n\tdiffuseColor.a *= vFade;');
  };
  mat.customProgramCacheKey = () => 'tree-fade';
  return mat;
}
// Прячем крону только у деревьев перед камерой: если за ними стоит кто-то
// из героев, жителей или врагов, дерево плавно тает до TREE_FADE.
function updateTreeFading(G, dt) {
  if (!TREE_BATCHES.length || !G.units) return;
  const units = G.units, k = Math.min(1, dt * 9);
  for (const tb of TREE_BATCHES) {
    const arr = tb.fade.array;
    let dirty = false;
    for (let i = 0; i < tb.inst.length; i++) {
      const t = tb.inst[i];
      let target = 1;
      for (let j = 0; j < units.length; j++) {
        const u = units[j];
        if (!u || !u.alive) continue;
        if (t.z <= u.z + 0.05) continue;
        const r = t.halfW * 0.62 + 0.75;
        const dx = u.x - t.x, dz = u.z - t.z;
        if (dx * dx + dz * dz < r * r) { target = TREE_FADE; break; }
      }
      const cur = arr[i];
      if (Math.abs(cur - target) < 0.01) {
        if (cur !== target) { arr[i] = target; dirty = true; }
      } else {
        arr[i] = cur + (target - cur) * k;
        dirty = true;
      }
    }
    if (dirty) tb.fade.needsUpdate = true;
  }
}
export function addStatic(key, x, z, o = {}) {
  STATICS.push({ key, x, z, h: o.h || PROPS[key] || 2, yaw: o.yaw || 0, vary: !!o.vary, label: o.label || '' });
}
export function clearStatics() {
  STATICS.length = 0;
  for (const m of BATCHES) scene.remove(m);
  BATCHES.length = 0;
  for (const t of TREE_BATCHES) t.geo.dispose();
  TREE_BATCHES.length = 0;
  for (const w of WAYSTONES) for (const m of w.userData.mats) m.dispose();
  WAYSTONES.length = 0;
  for (const l of LABELS) { scene.remove(l.sp); l.sp.material.map.dispose(); l.sp.material.dispose(); }
  LABELS.length = 0;
}
function tintGeo(geo, hex) {
  if (geo.index) geo = geo.toNonIndexed();
  const c = new THREE.Color(hex), n = geo.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
const VERTEX_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

function propModel(key, h) {
  if (MODELS.props[key]) return MODELS.props[key];
  h = h || PROPS[key] || 1;
  const [sheet, name] = key.split('/'), m = META[sheet] && META[sheet][name];
  if (m && TEX[key]) {
    return MODELS.props[key] = { flat: true, geo: new THREE.PlaneGeometry(m.w / m.h, 1).translate(0, 0.5, 0).rotateX(-PITCH),
      mat: new THREE.MeshBasicMaterial({ map: TEX[key], alphaTest: 0.5 }) };
  }
  if (key === 'world/waystone') {
    return MODELS.props[key] = { geo: new THREE.CylinderGeometry(0.34, 0.56, 1, 5).translate(0, 0.5, 0),
      mat: new THREE.MeshLambertMaterial({ color: 0x8f8b7e, flatShading: true }) };
  }
  if (key === 'world/altar') {
    return MODELS.props[key] = { geo: new THREE.CylinderGeometry(0.3, 0.44, 1, 6).translate(0, 0.5, 0),
      mat: new THREE.MeshLambertMaterial({ color: 0xffe07d, emissive: 0x6b4b00, flatShading: true }) };
  }
  if (key === 'world/house') {
    // Тёплая бревенчатая изба с двускатной крышей, дверью и светящимися окнами
    const g = mergeGeometries([
      tintGeo(new THREE.BoxGeometry(0.95, 0.7, 0.85).translate(0, 0.35, 0), 0xb9824a),
      tintGeo(new THREE.ConeGeometry(0.8, 0.36, 4).rotateY(Math.PI / 4).translate(0, 0.87, 0), 0x7c3a26),
      tintGeo(new THREE.BoxGeometry(0.22, 0.34, 0.05).translate(0, 0.17, 0.43), 0x4a2c16),
      tintGeo(new THREE.BoxGeometry(0.17, 0.15, 0.05).translate(-0.28, 0.45, 0.431), 0xffd76a),
      tintGeo(new THREE.BoxGeometry(0.17, 0.15, 0.05).translate(0.28, 0.45, 0.431), 0xffd76a),
      tintGeo(new THREE.BoxGeometry(0.1, 0.22, 0.1).translate(0.28, 0.98, -0.16), 0x8d897c),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/tree') {
    // Дерево: ствол и три яруса хвои/листвы — при масштабе h получается высокий раскидистый ствол
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.05, 0.08, 0.42, 5).translate(0, 0.21, 0), 0x6b4a2a),
      tintGeo(new THREE.ConeGeometry(0.3, 0.5, 7).translate(0, 0.55, 0), 0x3f8a3a),
      tintGeo(new THREE.ConeGeometry(0.24, 0.45, 7).translate(0, 0.78, 0), 0x4b9a42),
      tintGeo(new THREE.ConeGeometry(0.17, 0.4, 7).translate(0, 0.98, 0), 0x57a94a),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/birch') {
    // Берёза: белёный ствол с тёмными чёрточками и воздушная светлая крона
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.045, 0.07, 0.64, 5).translate(0, 0.32, 0), 0xe9e5d7),
      tintGeo(new THREE.BoxGeometry(0.085, 0.022, 0.018).translate(0.04, 0.34, 0.03), 0x4a463c),
      tintGeo(new THREE.BoxGeometry(0.065, 0.018, 0.018).translate(-0.035, 0.47, 0.028), 0x4a463c),
      tintGeo(new THREE.BoxGeometry(0.05, 0.016, 0.018).translate(0.03, 0.58, -0.02), 0x4a463c),
      tintGeo(new THREE.IcosahedronGeometry(0.3, 0).translate(0, 0.78, 0), 0x8fbf63),
      tintGeo(new THREE.IcosahedronGeometry(0.23, 0).translate(-0.18, 0.9, 0.06), 0xa6cf72),
      tintGeo(new THREE.IcosahedronGeometry(0.21, 0).translate(0.16, 0.98, -0.05), 0x7fb257),
      tintGeo(new THREE.IcosahedronGeometry(0.18, 0).translate(0, 1.06, 0.02), 0x9ac96d),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/oak') {
    // Дуб: толстый ствол, ветви и плотная тёмно-зелёная крона
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.11, 0.17, 0.55, 6).translate(0, 0.28, 0), 0x6a4526),
      tintGeo(new THREE.CylinderGeometry(0.05, 0.075, 0.3, 5).rotateZ(0.65).translate(-0.16, 0.6, 0.02), 0x6a4526),
      tintGeo(new THREE.CylinderGeometry(0.05, 0.07, 0.28, 5).rotateZ(-0.6).translate(0.15, 0.63, -0.02), 0x6a4526),
      tintGeo(new THREE.IcosahedronGeometry(0.36, 0).translate(0, 0.78, 0), 0x3d7f33),
      tintGeo(new THREE.IcosahedronGeometry(0.28, 0).translate(-0.2, 0.88, 0.05), 0x4a8f3b),
      tintGeo(new THREE.IcosahedronGeometry(0.27, 0).translate(0.2, 0.9, -0.04), 0x356f2c),
      tintGeo(new THREE.IcosahedronGeometry(0.23, 0).translate(0, 1.02, 0), 0x4d9440),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/pine') {
    // Сосна: высокий ствол и пять тёмных ярусов
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.055, 0.09, 0.4, 5).translate(0, 0.2, 0), 0x5c4026),
      tintGeo(new THREE.ConeGeometry(0.31, 0.44, 7).translate(0, 0.52, 0), 0x2f6b33),
      tintGeo(new THREE.ConeGeometry(0.27, 0.4, 7).translate(0, 0.68, 0), 0x39793a),
      tintGeo(new THREE.ConeGeometry(0.22, 0.36, 7).translate(0, 0.82, 0), 0x428641),
      tintGeo(new THREE.ConeGeometry(0.17, 0.32, 7).translate(0, 0.95, 0), 0x4d9448),
      tintGeo(new THREE.ConeGeometry(0.11, 0.26, 7).translate(0, 1.06, 0), 0x58a351),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/grass') {
    const blades = [];
    for (let i = 0; i < 5; i++) {
      const hgt = 0.36 + (i % 3) * 0.08;
      const b = new THREE.ConeGeometry(0.05, hgt, 3);
      b.rotateZ((i % 2 ? 1 : -1) * 0.3);
      b.rotateY(i * 1.27);
      b.translate(Math.cos(i * 1.27) * 0.08, hgt * 0.48, Math.sin(i * 1.27) * 0.08);
      blades.push(tintGeo(b, [0x4f8f3a, 0x5da244, 0x447d34][i % 3]));
    }
    return MODELS.props[key] = { geo: mergeGeometries(blades, false), mat: VERTEX_MAT };
  }
  if (key === 'world/fern') {
    const fronds = [];
    for (let i = 0; i < 6; i++) {
      const b = new THREE.BoxGeometry(0.035, 0.46, 0.016);
      b.rotateZ(0.72);
      b.rotateY(i * 1.05);
      b.translate(Math.cos(i * 1.05) * 0.12, 0.2, Math.sin(i * 1.05) * 0.12);
      fronds.push(tintGeo(b, [0x3f7f38, 0x4f9a42][i % 2]));
    }
    return MODELS.props[key] = { geo: mergeGeometries(fronds, false), mat: VERTEX_MAT };
  }
  if (key === 'world/log') {
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.92, 7).rotateZ(Math.PI / 2).translate(0, 0.17, 0), 0x6a4526),
      tintGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 7).rotateZ(Math.PI / 2).translate(0.46, 0.17, 0), 0xb08a58),
      tintGeo(new THREE.IcosahedronGeometry(0.12, 0).scale(1.4, 0.5, 0.8).translate(-0.14, 0.28, 0.03), 0x4c8f3e),
      tintGeo(new THREE.IcosahedronGeometry(0.1, 0).scale(1.2, 0.45, 0.7).translate(0.18, 0.27, -0.02), 0x3f7c35),
      tintGeo(new THREE.CylinderGeometry(0.035, 0.045, 0.2, 5).rotateZ(-0.5).translate(0.1, 0.36, 0), 0x5c3c22),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/stump') {
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.17, 0.21, 0.32, 7).translate(0, 0.16, 0), 0x6a4526),
      tintGeo(new THREE.CylinderGeometry(0.168, 0.168, 0.022, 7).translate(0, 0.325, 0), 0xc29a64),
      tintGeo(new THREE.IcosahedronGeometry(0.09, 0).scale(1, 0.55, 1).translate(0.06, 0.34, 0.04), 0x4c8f3e),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/reeds') {
    const parts = [];
    for (let i = 0; i < 5; i++) {
      const hgt = 0.55 + (i % 3) * 0.12;
      const b = new THREE.CylinderGeometry(0.012, 0.02, hgt, 4);
      b.rotateZ((i % 2 ? 1 : -1) * 0.14);
      b.rotateY(i * 1.2);
      b.translate(Math.cos(i * 1.2) * 0.09, hgt * 0.5, Math.sin(i * 1.2) * 0.09);
      parts.push(tintGeo(b, [0x6f8f42, 0x7da04b][i % 2]));
      if (i % 2 === 0) {
        const head = new THREE.CylinderGeometry(0.032, 0.032, 0.14, 5);
        head.translate(Math.cos(i * 1.2) * 0.11, hgt + 0.02, Math.sin(i * 1.2) * 0.11);
        parts.push(tintGeo(head, 0x7a5a30));
      }
    }
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/lilypad') {
    const g = mergeGeometries([
      tintGeo(new THREE.CircleGeometry(0.24, 7).rotateX(-Math.PI / 2).translate(0, 0.02, 0), 0x3f8a46),
      tintGeo(new THREE.CircleGeometry(0.12, 6).rotateX(-Math.PI / 2).translate(0.24, 0.02, 0.12), 0x4f9a52),
      tintGeo(new THREE.SphereGeometry(0.05, 5, 4).scale(1, 0.6, 1).translate(0.1, 0.06, -0.1), 0xffe6a0),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/berry') {
    const parts = [
      tintGeo(new THREE.IcosahedronGeometry(0.36, 0).translate(0, 0.34, 0), 0x3f7c35),
      tintGeo(new THREE.IcosahedronGeometry(0.25, 0).translate(-0.2, 0.44, 0.04), 0x4c8f3e),
      tintGeo(new THREE.IcosahedronGeometry(0.22, 0).translate(0.18, 0.47, -0.03), 0x356d2d),
    ];
    for (let i = 0; i < 7; i++) {
      const a = i * 1.7;
      parts.push(tintGeo(new THREE.SphereGeometry(0.04, 5, 4).translate(Math.cos(a) * 0.24, 0.42 + (i % 3) * 0.08, Math.sin(a) * 0.2), 0xd8453a));
    }
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/cart') {
    const g = mergeGeometries([
      tintGeo(new THREE.BoxGeometry(0.95, 0.35, 0.6).translate(0, 0.3, 0), 0x8f5d32),
      tintGeo(new THREE.BoxGeometry(0.9, 0.12, 0.05).translate(0, 0.48, 0.28), 0x6b4122),
      tintGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 8).rotateZ(Math.PI / 2).translate(-0.5, 0.18, 0.22), 0x543418),
      tintGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 8).rotateZ(Math.PI / 2).translate(-0.5, 0.18, -0.22), 0x543418),
      tintGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 8).rotateZ(Math.PI / 2).translate(0.5, 0.18, 0.22), 0x543418),
      tintGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 8).rotateZ(Math.PI / 2).translate(0.5, 0.18, -0.22), 0x543418),
      tintGeo(new THREE.BoxGeometry(0.5, 0.05, 0.05).rotateY(0.4).translate(0.56, 0.24, 0.52), 0x6b4a2a),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/well') {
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.45, 0.48, 0.45, 8).translate(0, 0.22, 0), 0x9c9689),
      tintGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 8).translate(0, 0.4, 0), 0x3f7a8c),
      tintGeo(new THREE.BoxGeometry(0.07, 0.5, 0.07).translate(-0.36, 0.5, 0), 0x6b4a2a),
      tintGeo(new THREE.BoxGeometry(0.07, 0.5, 0.07).translate(0.36, 0.5, 0), 0x6b4a2a),
      tintGeo(new THREE.ConeGeometry(0.5, 0.28, 4).rotateY(Math.PI / 4).translate(0, 0.82, 0), 0x7c3a26),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/campfire') {
    return MODELS.props[key] = { geo: new THREE.ConeGeometry(0.35, 0.9, 6).translate(0, 0.45, 0),
      mat: new THREE.MeshLambertMaterial({ color: 0xff8a2b, emissive: 0xa63a00, flatShading: true }) };
  }
  if (key === 'world/crystal') {
    return MODELS.props[key] = { geo: new THREE.OctahedronGeometry(0.32).translate(0, 0.5, 0),
      mat: new THREE.MeshLambertMaterial({ color: 0x6ad4ff, emissive: 0x1c698c, flatShading: true }) };
  }
  if (key === 'world/bush') {
    const g = mergeGeometries([
      tintGeo(new THREE.IcosahedronGeometry(0.48, 0).translate(0, 0.4, 0), 0x3f7c35),
      tintGeo(new THREE.IcosahedronGeometry(0.34, 0).translate(-0.26, 0.34, 0.06), 0x4c8f3e),
      tintGeo(new THREE.IcosahedronGeometry(0.3, 0).translate(0.24, 0.32, -0.05), 0x356d2d),
      tintGeo(new THREE.IcosahedronGeometry(0.22, 0).translate(0.05, 0.56, 0.02), 0x4f9a42),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/mushroom') {
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.055, 0.07, 0.16, 5).translate(0, 0.08, 0), 0xf0e4cc),
      tintGeo(new THREE.SphereGeometry(0.22, 7, 5).scale(1, 0.62, 1).translate(0, 0.22, 0), 0xc2453a),
      tintGeo(new THREE.SphereGeometry(0.035, 5, 4).translate(-0.08, 0.28, 0.08), 0xfff2dc),
      tintGeo(new THREE.SphereGeometry(0.028, 5, 4).translate(0.09, 0.25, -0.02), 0xfff2dc),
      tintGeo(new THREE.SphereGeometry(0.024, 5, 4).translate(0.02, 0.3, -0.11), 0xfff2dc),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  // ---- Вещи дел главы «Первым в дом»: постоянные предметы в Бережках ----
  if (key === 'world/story_krinka') {
    // Синяя крынка с молоком: тулово, горло, сливочная кромка и ручка
    const parts = [
      tintGeo(new THREE.CylinderGeometry(0.13, 0.19, 0.34, 10).translate(0, 0.17, 0), 0x6f93bd),
      tintGeo(new THREE.CylinderGeometry(0.085, 0.12, 0.1, 10).translate(0, 0.38, 0), 0x6f93bd),
      tintGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 10).translate(0, 0.435, 0), 0xe9e2cf),
      tintGeo(new THREE.CircleGeometry(0.088, 10).rotateX(-Math.PI / 2).translate(0, 0.418, 0), 0xf6edd6),
      tintGeo(new THREE.TorusGeometry(0.085, 0.022, 5, 10, Math.PI).rotateY(Math.PI / 2).translate(0.16, 0.3, 0), 0x5f83ad),
      tintGeo(new THREE.CylinderGeometry(0.166, 0.176, 0.05, 12, 1, true).translate(0, 0.24, 0), 0x4d6fa8),
    ];
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_barn_door') {
    // Распахнутая дверь амбара: доски, поперечины, железные петли и кольцо
    const parts = [
      tintGeo(new THREE.BoxGeometry(0.98, 1.3, 0.07).translate(0, 0.67, 0), 0x6b4526),
      tintGeo(new THREE.BoxGeometry(0.94, 0.11, 0.085).translate(0, 0.24, 0.01), 0x7d5732),
      tintGeo(new THREE.BoxGeometry(0.94, 0.11, 0.085).translate(0, 1.1, 0.01), 0x7d5732),
      tintGeo(new THREE.BoxGeometry(1.12, 0.09, 0.08).rotateZ(0.72).translate(0, 0.68, 0.02), 0x7d5732),
      tintGeo(new THREE.BoxGeometry(0.15, 0.05, 0.05).translate(-0.38, 0.72, 0.065), 0x3a2a18),
      tintGeo(new THREE.BoxGeometry(0.15, 0.05, 0.05).translate(-0.38, 0.96, 0.065), 0x3a2a18),
      tintGeo(new THREE.TorusGeometry(0.07, 0.018, 5, 9).translate(0.33, 0.66, 0.065), 0x9a9a94),
      tintGeo(new THREE.CylinderGeometry(0.06, 0.075, 1.55, 6).translate(0.58, 0.78, -0.14), 0x543418),
    ];
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_mint') {
    // Кошачья мята: пять стеблей, резные листья и сиреневые соцветия
    const parts = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3, rr = 0.11 + (i % 2) * 0.07, hh = 0.48 + (i % 3) * 0.09;
      parts.push(tintGeo(new THREE.CylinderGeometry(0.013, 0.02, hh, 4).translate(Math.cos(a) * rr, hh * 0.5, Math.sin(a) * rr), 0x4d8a3c));
      const leaf = new THREE.IcosahedronGeometry(0.1, 0);
      leaf.scale(1.25, 0.42, 1);
      leaf.rotateY(a);
      leaf.translate(Math.cos(a) * rr, hh * 0.42, Math.sin(a) * rr);
      parts.push(tintGeo(leaf, i % 2 ? 0x5fa04a : 0x4f8f3a));
      const bloom = new THREE.SphereGeometry(0.052, 5, 4);
      bloom.scale(1, 2.4, 1);
      bloom.translate(Math.cos(a) * rr, hh + 0.06, Math.sin(a) * rr);
      parts.push(tintGeo(bloom, i % 2 ? 0xc79ae0 : 0xb384d0));
    }
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_yarn') {
    // Клубок с обмоткой и ниткой, уходящей в двор
    const parts = [
      tintGeo(new THREE.SphereGeometry(0.16, 8, 6).translate(0, 0.16, 0), 0xb85a4a),
      tintGeo(new THREE.TorusGeometry(0.155, 0.018, 5, 12).rotateX(Math.PI / 2).translate(0, 0.16, 0), 0xd98a6a),
      tintGeo(new THREE.TorusGeometry(0.15, 0.016, 5, 12).rotateY(0.8).translate(0, 0.16, 0), 0xd98a6a),
      tintGeo(new THREE.TorusGeometry(0.14, 0.015, 5, 12).rotateY(-0.7).translate(0, 0.16, 0), 0xd98a6a),
    ];
    for (let i = 0; i < 5; i++) {
      parts.push(tintGeo(new THREE.BoxGeometry(0.17, 0.012, 0.012)
        .rotateY(0.18 + i * 0.12)
        .translate(0.2 + i * 0.14, 0.02 + i * 0.004, 0.02 + i * 0.03), 0xd98a6a));
    }
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_boat') {
    // Перевёрнутая лодка: киль сверху, поперечины и верёвка
    const hull = new THREE.SphereGeometry(0.5, 12, 8);
    hull.scale(2.3, 0.55, 0.76);
    hull.translate(0, 0.2, 0);
    const parts = [
      tintGeo(hull, 0x6b4a2a),
      tintGeo(new THREE.BoxGeometry(3.05, 0.075, 0.11).translate(0, 0.47, 0), 0x543418),
      tintGeo(new THREE.BoxGeometry(0.1, 0.06, 1.18).translate(-0.82, 0.43, 0), 0x8a5f36),
      tintGeo(new THREE.BoxGeometry(0.1, 0.06, 1.18).translate(0.82, 0.43, 0), 0x8a5f36),
      tintGeo(new THREE.BoxGeometry(0.6, 0.05, 0.9).translate(0, 0.45, 0), 0x8a5f36),
      tintGeo(new THREE.TorusGeometry(0.15, 0.03, 5, 8).rotateX(Math.PI / 2).translate(1.12, 0.43, 0.2), 0xc9b58a),
      tintGeo(new THREE.TorusGeometry(0.13, 0.028, 5, 8).translate(-1.05, 0.47, -0.1), 0xc9b58a),
    ];
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_shard') {
    // Черепок от разбитого горшка и несколько осколков рядом
    const parts = [
      tintGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.3, 8, 1, true, 0, 2.1).rotateZ(Math.PI / 2).translate(0, 0.13, 0), 0xb56a45),
      tintGeo(new THREE.BoxGeometry(0.34, 0.03, 0.24).rotateY(0.5).translate(0.33, 0.02, 0.14), 0xa85e3d),
      tintGeo(new THREE.BoxGeometry(0.18, 0.025, 0.14).rotateY(-0.7).translate(-0.26, 0.015, 0.24), 0xc47a50),
      tintGeo(new THREE.ConeGeometry(0.1, 0.16, 3).rotateZ(1.2).translate(-0.12, 0.09, -0.1), 0xd08a60),
    ];
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_button') {
    // Медная пуговица на обрывке полотна: четыре дырки и нитка
    const parts = [
      tintGeo(new THREE.BoxGeometry(0.36, 0.012, 0.27).rotateY(0.4).translate(0, 0.012, 0), 0xcbbf9e),
      tintGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.028, 12).translate(0, 0.035, 0), 0xb87333),
      tintGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12).translate(0, 0.037, 0), 0xcf8a44),
      tintGeo(new THREE.BoxGeometry(0.4, 0.012, 0.012).rotateY(0.75).translate(0.26, 0.022, 0.1), 0x9a5a3a),
    ];
    for (let i = 0; i < 4; i++) {
      parts.push(tintGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 5)
        .translate(Math.cos(i * 1.57) * 0.038, 0.056, Math.sin(i * 1.57) * 0.038), 0x5a3a20));
    }
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_hatch') {
    // Дверца в изнанку: тёмный люк в земле, приподнятая крышка, тёплый свет из щели
    const lid = new THREE.BoxGeometry(1.05, 0.07, 0.85);
    lid.rotateX(-0.55);
    lid.translate(0, 0.42, -0.2);
    const parts = [
      tintGeo(new THREE.BoxGeometry(1.18, 0.08, 0.98).translate(0, 0.04, 0), 0x4a2c16),
      tintGeo(new THREE.CircleGeometry(0.42, 10).rotateX(-Math.PI / 2).translate(0, 0.088, 0), 0xffa04a),
      tintGeo(lid, 0x6b4526),
      tintGeo(new THREE.BoxGeometry(0.9, 0.03, 0.08).translate(0, 0.46, -0.42), 0x3a2a18),
      tintGeo(new THREE.TorusGeometry(0.08, 0.02, 5, 9).translate(0, 0.3, 0.22), 0x9a9a94),
      tintGeo(new THREE.IcosahedronGeometry(0.06, 0).translate(0.12, 0.1, 0.06), 0xffb04a),
    ];
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_sacks') {
    // Мешки с крупой у погреба: три мешка, завязки и заплатки
    const parts = [];
    const sack = (x, zz, yaw, tint) => {
      const body = new THREE.SphereGeometry(0.24, 7, 6);
      body.scale(1, 1.35, 1);
      body.translate(x, 0.32, zz);
      parts.push(tintGeo(body, tint));
      const top = new THREE.ConeGeometry(0.12, 0.16, 6).translate(x, 0.62, zz);
      parts.push(tintGeo(top, 0xb8a172));
      parts.push(tintGeo(new THREE.TorusGeometry(0.075, 0.024, 5, 8).rotateX(Math.PI / 2).translate(x, 0.55, zz), 0x8a7450));
      parts.push(tintGeo(new THREE.BoxGeometry(0.2, 0.06, 0.02).rotateY(yaw).translate(x, 0.3, zz + 0.23), 0xa89060));
    };
    sack(-0.58, 0.14, 0.3, 0xc9b58a);
    sack(0.52, 0.2, -0.5, 0xd2bf95);
    sack(0.24, -0.56, 0.9, 0xbfa97f);
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_pot') {
    // Горшок с тёплым угольком: глиняное тулово, угли и ручка
    const parts = [
      tintGeo(new THREE.CylinderGeometry(0.21, 0.15, 0.3, 10).translate(0, 0.15, 0), 0x8f5a3a),
      tintGeo(new THREE.TorusGeometry(0.185, 0.03, 5, 10).rotateX(Math.PI / 2).translate(0, 0.3, 0), 0xa46a44),
      tintGeo(new THREE.TorusGeometry(0.15, 0.022, 5, 8, Math.PI).rotateY(Math.PI / 2).translate(0.2, 0.2, 0), 0x6b4122),
    ];
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05, rr = 0.07 + (i % 2) * 0.04;
      parts.push(tintGeo(new THREE.IcosahedronGeometry(0.055, 0)
        .translate(Math.cos(a) * rr, 0.32 + (i % 3) * 0.015, Math.sin(a) * rr), i % 2 ? 0xff7a2a : 0xd94a1a));
    }
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_notches') {
    // Счётная доска с зарубками, прислонённая к стене лавки
    const board = new THREE.BoxGeometry(0.24, 1.28, 0.06);
    board.rotateZ(0.05);
    board.rotateY(-0.15);
    board.translate(0, 0.66, 0);
    const parts = [tintGeo(board, 0x7a5230)];
    for (let i = 0; i < 7; i++) {
      parts.push(tintGeo(new THREE.BoxGeometry(0.15, 0.022, 0.012)
        .rotateY(-0.15)
        .translate(-0.01, 0.24 + i * 0.13, 0.037), 0x3a2414));
    }
    parts.push(tintGeo(new THREE.BoxGeometry(0.21, 0.02, 0.012).rotateZ(0.5).rotateY(-0.15).translate(0.02, 0.14, 0.039), 0x8f3a2a));
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_bell') {
    // Колокольчик на столбе у старого моста: столб, кронштейн, бронзовый колокол
    const parts = [
      tintGeo(new THREE.CylinderGeometry(0.065, 0.085, 2.05, 7).translate(0, 1.02, 0), 0x543418),
      tintGeo(new THREE.BoxGeometry(0.72, 0.08, 0.08).translate(0.28, 1.93, 0), 0x6b4526),
      tintGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 5).translate(0.56, 1.84, 0), 0x3a2a18),
      tintGeo(new THREE.CylinderGeometry(0.11, 0.2, 0.26, 10).translate(0.56, 1.66, 0), 0xb8863a),
      tintGeo(new THREE.SphereGeometry(0.07, 8, 6).scale(1, 0.6, 1).translate(0.56, 1.8, 0), 0xc9963f),
      tintGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.07, 6).translate(0.56, 1.51, 0), 0x5a3a20),
      tintGeo(new THREE.BoxGeometry(0.4, 0.03, 0.03).rotateZ(-0.35).translate(0.12, 1.5, 0.02), 0x8a7450),
    ];
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_warmcorner') {
    // Тёплый угол из сна: соломенная подстилка, одеяло, уголь и детский башмак
    const parts = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * 6.283;
      const straw = new THREE.CylinderGeometry(0.03, 0.03, 0.52, 4);
      straw.rotateZ(Math.PI / 2);
      straw.rotateY(a);
      straw.translate(Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3);
      parts.push(tintGeo(straw, i % 2 ? 0xc9a86a : 0xb8985a));
    }
    parts.push(tintGeo(new THREE.BoxGeometry(0.56, 0.06, 0.36).rotateY(0.5).translate(0, 0.1, 0), 0x8f4a4a));
    parts.push(tintGeo(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 8).translate(0.26, 0.07, -0.16), 0x6f4a30));
    parts.push(tintGeo(new THREE.IcosahedronGeometry(0.055, 0).translate(0.26, 0.15, -0.16), 0xff8a2b));
    parts.push(tintGeo(new THREE.BoxGeometry(0.17, 0.1, 0.09).translate(-0.3, 0.05, 0.1), 0x5a3a24));
    parts.push(tintGeo(new THREE.BoxGeometry(0.08, 0.17, 0.09).translate(-0.35, 0.14, 0.1), 0x5a3a24));
    parts.push(tintGeo(new THREE.BoxGeometry(0.23, 0.015, 0.17).rotateY(0.3).translate(-0.22, 0.028, -0.22), 0xe8dfc2));
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/story_stove') {
    // Четвёртая печь: кирпичный бок, топка с углями, труба и трещина
    const parts = [
      tintGeo(new THREE.BoxGeometry(1.05, 0.95, 0.72).translate(0, 0.475, 0), 0x9a6a4a),
      tintGeo(new THREE.BoxGeometry(0.82, 0.54, 0.06).translate(0, 0.36, 0.37), 0x8a5c40),
      tintGeo(new THREE.BoxGeometry(0.36, 0.28, 0.04).translate(0, 0.32, 0.39), 0x241206),
      tintGeo(new THREE.BoxGeometry(0.25, 0.15, 0.03).translate(0, 0.29, 0.405), 0xff7a2a),
      tintGeo(new THREE.BoxGeometry(0.3, 0.85, 0.3).translate(0.26, 1.3, -0.16), 0x8a5c40),
      tintGeo(new THREE.BoxGeometry(0.035, 0.46, 0.025).rotateZ(0.16).translate(-0.3, 0.58, 0.375), 0x3a2416),
      tintGeo(new THREE.BoxGeometry(0.035, 0.3, 0.025).rotateZ(-0.42).translate(-0.32, 0.76, 0.375), 0x3a2416),
    ];
    for (let i = 0; i < 4; i++) {
      parts.push(tintGeo(new THREE.BoxGeometry(0.94, 0.02, 0.02).translate(0, 0.18 + i * 0.18, 0.375), 0xb98a62));
    }
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/flowerstem') {
    return MODELS.props[key] = { geo: new THREE.CylinderGeometry(0.035, 0.05, 0.4, 4).translate(0, 0.2, 0),
      mat: new THREE.MeshLambertMaterial({ color: 0x4d8a3c, flatShading: true }) };
  }
  if (key.startsWith('world/flower')) {
    const colors = { 'world/flower_y': 0xffd35a, 'world/flower_w': 0xfff3dc, 'world/flower_p': 0xe89ac0, 'world/flower_b': 0x9fc8ff, 'world/flower_o': 0xffa04a };
    const petal = colors[key] || 0xffd35a;
    const parts = [];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * 6.283;
      const p = new THREE.IcosahedronGeometry(0.075, 0);
      p.scale(1, 0.35, 1.5);
      p.rotateY(-a);
      p.translate(Math.cos(a) * 0.115, 0.44, Math.sin(a) * 0.115);
      parts.push(tintGeo(p, petal));
    }
    parts.push(tintGeo(new THREE.SphereGeometry(0.07, 6, 5).scale(1, 0.6, 1).translate(0, 0.47, 0), 0xffe08a));
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/house_big') {
    // Большая изба: просторный сруб, крыльцо, светящиеся окна и труба
    const g = mergeGeometries([
      tintGeo(new THREE.BoxGeometry(0.96, 0.62, 0.8).translate(0, 0.31, 0), 0xc79a5b),
      tintGeo(new THREE.BoxGeometry(1.0, 0.07, 0.84).translate(0, 0.64, 0), 0x7a4a26),
      tintGeo(new THREE.ConeGeometry(0.84, 0.46, 4).rotateY(Math.PI / 4).translate(0, 0.9, 0), 0x8a3c26),
      tintGeo(new THREE.BoxGeometry(0.24, 0.34, 0.05).translate(0, 0.17, 0.41), 0x4a2c16),
      tintGeo(new THREE.BoxGeometry(0.19, 0.16, 0.05).translate(-0.3, 0.46, 0.405), 0xffd76a),
      tintGeo(new THREE.BoxGeometry(0.19, 0.16, 0.05).translate(0.3, 0.46, 0.405), 0xffd76a),
      tintGeo(new THREE.BoxGeometry(0.05, 0.44, 0.05).translate(-0.42, 0.22, 0.52), 0x6b4a2a),
      tintGeo(new THREE.BoxGeometry(0.05, 0.44, 0.05).translate(0.42, 0.22, 0.52), 0x6b4a2a),
      tintGeo(new THREE.BoxGeometry(0.95, 0.06, 0.2).translate(0, 0.55, 0.52), 0x8a5a32),
      tintGeo(new THREE.BoxGeometry(0.09, 0.28, 0.09).translate(0.29, 0.99, -0.16), 0x9a9184),
      tintGeo(new THREE.BoxGeometry(0.12, 0.05, 0.12).translate(0.29, 1.14, -0.16), 0x7d756a),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/mill') {
    // Мельница: тёсаная башня, крыша и четыре лопасти на валу
    const blades = [];
    for (let i = 0; i < 4; i++) {
      const b = new THREE.BoxGeometry(0.07, 0.46, 0.025);
      b.translate(0, 0.25, 0);
      b.rotateZ(i * Math.PI / 2 + 0.14);
      b.translate(0, 0.78, 0.33);
      blades.push(tintGeo(b, i % 2 ? 0xdcc79a : 0xc9b07a));
    }
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.26, 0.35, 0.63, 8).translate(0, 0.315, 0), 0xcfb07a),
      tintGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 8).translate(0, 0.65, 0), 0x8a6a42),
      tintGeo(new THREE.ConeGeometry(0.37, 0.28, 8).translate(0, 0.79, 0), 0x7c3a26),
      tintGeo(new THREE.BoxGeometry(0.18, 0.3, 0.05).translate(0, 0.17, 0.35), 0x4a2c16),
      tintGeo(new THREE.BoxGeometry(0.1, 0.14, 0.04).translate(0, 0.45, 0.34), 0xffd76a),
      tintGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 6).rotateX(Math.PI / 2).translate(0, 0.78, 0.34), 0x5a3a22),
      ...blades,
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/barn') {
    // Амбар: длинный сруб с двускатной крышей и крестовиной на воротах
    const g = mergeGeometries([
      tintGeo(new THREE.BoxGeometry(1.0, 0.56, 0.84).translate(0, 0.28, 0), 0x9a4e38),
      tintGeo(new THREE.BoxGeometry(0.9, 0.05, 0.8).translate(0, 0.56, 0), 0x6f3424),
      tintGeo(new THREE.ConeGeometry(0.8, 0.4, 4).rotateY(Math.PI / 4).translate(0, 0.78, 0), 0x5f3324),
      tintGeo(new THREE.BoxGeometry(0.38, 0.36, 0.05).translate(0, 0.18, 0.43), 0x3a2214),
      tintGeo(new THREE.BoxGeometry(0.34, 0.05, 0.06).translate(0, 0.2, 0.44), 0xdcc79a),
      tintGeo(new THREE.BoxGeometry(0.05, 0.3, 0.06).translate(0, 0.2, 0.44), 0xdcc79a),
      tintGeo(new THREE.BoxGeometry(0.14, 0.12, 0.05).translate(-0.33, 0.44, 0.43), 0xffd76a),
      tintGeo(new THREE.BoxGeometry(0.14, 0.12, 0.05).translate(0.33, 0.44, 0.43), 0xffd76a),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/smithy') {
    // Кузница: каменный низ, тёмный сруб, горн и высокая труба
    const g = mergeGeometries([
      tintGeo(new THREE.BoxGeometry(0.92, 0.14, 0.8).translate(0, 0.07, 0), 0x8d897c),
      tintGeo(new THREE.BoxGeometry(0.86, 0.42, 0.74).translate(0, 0.35, 0), 0x6b5a48),
      tintGeo(new THREE.ConeGeometry(0.72, 0.32, 4).rotateY(Math.PI / 4).translate(0, 0.71, 0), 0x4a3a2c),
      tintGeo(new THREE.BoxGeometry(0.22, 0.22, 0.05).translate(0, 0.3, 0.39), 0xff8a2b),
      tintGeo(new THREE.BoxGeometry(0.26, 0.05, 0.08).translate(0, 0.42, 0.39), 0x3a2a1e),
      tintGeo(new THREE.BoxGeometry(0.1, 0.4, 0.1).translate(0.27, 0.78, -0.18), 0x8d897c),
      tintGeo(new THREE.BoxGeometry(0.13, 0.05, 0.13).translate(0.27, 1.0, -0.18), 0x77716a),
      tintGeo(new THREE.BoxGeometry(0.08, 0.12, 0.3).translate(-0.3, 0.2, 0.34), 0x5c4026),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/anvil') {
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.22, 0.28, 0.3, 6).translate(0, 0.15, 0), 0x4a4038),
      tintGeo(new THREE.BoxGeometry(0.42, 0.12, 0.2).translate(0, 0.36, 0), 0x3a3632),
      tintGeo(new THREE.ConeGeometry(0.1, 0.24, 5).rotateZ(-Math.PI / 2).translate(0.3, 0.36, 0), 0x3a3632),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/woodpile') {
    const logs = [];
    for (let i = 0; i < 9; i++) {
      const row = (i / 3) | 0, col = i % 3;
      const b = new THREE.CylinderGeometry(0.055, 0.06, 0.56, 6);
      b.rotateZ(Math.PI / 2);
      b.translate(0, 0.09 + row * 0.11, (col - 1) * 0.13 + (row % 2) * 0.06);
      logs.push(tintGeo(b, [0x8a5a32, 0x6b4526, 0xa07044][i % 3]));
    }
    return MODELS.props[key] = { geo: mergeGeometries(logs, false), mat: VERTEX_MAT };
  }
  if (key === 'world/fence') {
    const g = mergeGeometries([
      tintGeo(new THREE.BoxGeometry(0.07, 0.42, 0.07).translate(-0.45, 0.21, 0), 0x7a5230),
      tintGeo(new THREE.BoxGeometry(0.07, 0.42, 0.07).translate(0.45, 0.21, 0), 0x7a5230),
      tintGeo(new THREE.BoxGeometry(0.96, 0.05, 0.04).translate(0, 0.27, 0), 0x9a6a40),
      tintGeo(new THREE.BoxGeometry(0.96, 0.05, 0.04).translate(0, 0.39, 0), 0x9a6a40),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/gate') {
    const g = mergeGeometries([
      tintGeo(new THREE.BoxGeometry(0.1, 0.62, 0.1).translate(-0.44, 0.31, 0), 0x7a5230),
      tintGeo(new THREE.BoxGeometry(0.1, 0.62, 0.1).translate(0.44, 0.31, 0), 0x7a5230),
      tintGeo(new THREE.BoxGeometry(1.0, 0.09, 0.12).translate(0, 0.62, 0), 0x8a5a32),
      tintGeo(new THREE.ConeGeometry(0.13, 0.14, 4).rotateY(Math.PI / 4).translate(-0.44, 0.7, 0), 0x6f3424),
      tintGeo(new THREE.ConeGeometry(0.13, 0.14, 4).rotateY(Math.PI / 4).translate(0.44, 0.7, 0), 0x6f3424),
      tintGeo(new THREE.BoxGeometry(0.34, 0.08, 0.04).translate(0, 0.5, 0.07), 0xc9a05a),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/bench') {
    const g = mergeGeometries([
      tintGeo(new THREE.BoxGeometry(0.7, 0.05, 0.18).translate(0, 0.28, 0), 0x9a6a40),
      tintGeo(new THREE.BoxGeometry(0.06, 0.28, 0.06).translate(-0.28, 0.14, 0), 0x6b4526),
      tintGeo(new THREE.BoxGeometry(0.06, 0.28, 0.06).translate(0.28, 0.14, 0), 0x6b4526),
      tintGeo(new THREE.BoxGeometry(0.7, 0.16, 0.05).translate(0, 0.44, -0.09), 0x9a6a40),
      tintGeo(new THREE.BoxGeometry(0.05, 0.2, 0.05).translate(-0.28, 0.36, -0.09), 0x6b4526),
      tintGeo(new THREE.BoxGeometry(0.05, 0.2, 0.05).translate(0.28, 0.36, -0.09), 0x6b4526),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/lantern') {
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.03, 0.045, 0.92, 5).translate(0, 0.46, 0), 0x6b4a2a),
      tintGeo(new THREE.BoxGeometry(0.2, 0.03, 0.03).translate(0.1, 0.9, 0), 0x6b4a2a),
      tintGeo(new THREE.BoxGeometry(0.1, 0.14, 0.1).translate(0.19, 0.82, 0), 0xffd35a),
      tintGeo(new THREE.ConeGeometry(0.09, 0.06, 4).rotateY(Math.PI / 4).translate(0.19, 0.92, 0), 0x6f3424),
      tintGeo(new THREE.BoxGeometry(0.12, 0.03, 0.12).translate(0.19, 0.74, 0), 0x4a2c16),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/haystack') {
    const g = mergeGeometries([
      tintGeo(new THREE.ConeGeometry(0.5, 0.72, 9).translate(0, 0.36, 0), 0xd9b45a),
      tintGeo(new THREE.ConeGeometry(0.34, 0.4, 9).translate(0, 0.76, 0), 0xe2c070),
      tintGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 4).translate(0, 0.92, 0), 0x8a6a42),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/signpost') {
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.035, 0.05, 0.94, 5).translate(0, 0.47, 0), 0x7a5230),
      tintGeo(new THREE.BoxGeometry(0.42, 0.1, 0.04).rotateY(0.3).translate(0.1, 0.62, 0.05), 0xc9a05a),
      tintGeo(new THREE.BoxGeometry(0.36, 0.09, 0.04).rotateY(-0.5).translate(-0.08, 0.44, -0.04), 0xb08a4a),
      tintGeo(new THREE.ConeGeometry(0.09, 0.08, 4).rotateY(Math.PI / 4).translate(0, 0.96, 0), 0x6f3424),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/bridge') {
    // Мост: дощатый настил, перила и опоры — длина по оси Z
    const parts = [];
    for (let i = 0; i < 11; i++) {
      const b = new THREE.BoxGeometry(0.5, 0.035, 0.082);
      b.translate(0, 0.02, -0.46 + i * 0.092);
      parts.push(tintGeo(b, [0x9a6a40, 0x8a5a32, 0xa07044][i % 3]));
    }
    for (const s of [-1, 1]) {
      for (const zz of [-0.42, 0, 0.42]) {
        parts.push(tintGeo(new THREE.BoxGeometry(0.05, 0.22, 0.05).translate(s * 0.27, 0.1, zz), 0x6b4526));
      }
      parts.push(tintGeo(new THREE.BoxGeometry(0.045, 0.035, 0.96).translate(s * 0.27, 0.2, 0), 0x8a5a32));
    }
    parts.push(tintGeo(new THREE.BoxGeometry(0.62, 0.08, 0.1).translate(0, -0.02, -0.46), 0x6b4526));
    parts.push(tintGeo(new THREE.BoxGeometry(0.62, 0.08, 0.1).translate(0, -0.02, 0.46), 0x6b4526));
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/nest') {
    const g = mergeGeometries([
      tintGeo(new THREE.TorusGeometry(0.2, 0.065, 5, 9).rotateX(Math.PI / 2).translate(0, 0.09, 0), 0x8a6a3a),
      tintGeo(new THREE.CylinderGeometry(0.17, 0.15, 0.05, 8).translate(0, 0.06, 0), 0x5c4426),
      tintGeo(new THREE.SphereGeometry(0.06, 6, 5).scale(1, 0.8, 1).translate(-0.06, 0.12, 0.02), 0xf3ead2),
      tintGeo(new THREE.SphereGeometry(0.06, 6, 5).scale(1, 0.8, 1).translate(0.06, 0.12, -0.02), 0xf3ead2),
      tintGeo(new THREE.SphereGeometry(0.055, 6, 5).scale(1, 0.8, 1).translate(0, 0.13, 0.07), 0xe8dcc0),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/beehive') {
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.3, 0.34, 0.12, 8).translate(0, 0.06, 0), 0x6b4526),
      tintGeo(new THREE.CylinderGeometry(0.26, 0.3, 0.16, 8).translate(0, 0.18, 0), 0xd8b34a),
      tintGeo(new THREE.CylinderGeometry(0.28, 0.26, 0.16, 8).translate(0, 0.32, 0), 0xe2c070),
      tintGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.16, 8).translate(0, 0.46, 0), 0xd8b34a),
      tintGeo(new THREE.ConeGeometry(0.28, 0.18, 8).translate(0, 0.62, 0), 0xc9a05a),
      tintGeo(new THREE.BoxGeometry(0.1, 0.04, 0.03).translate(0, 0.1, 0.3), 0x2a1a12),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/deadtree') {
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.06, 0.11, 0.72, 5).translate(0, 0.36, 0), 0x6a5a48),
      tintGeo(new THREE.CylinderGeometry(0.035, 0.055, 0.34, 4).rotateZ(0.7).translate(-0.15, 0.58, 0.02), 0x6a5a48),
      tintGeo(new THREE.CylinderGeometry(0.03, 0.05, 0.3, 4).rotateZ(-0.8).translate(0.15, 0.64, -0.02), 0x5c4c3c),
      tintGeo(new THREE.CylinderGeometry(0.025, 0.04, 0.26, 4).rotateZ(0.4).rotateX(0.5).translate(0.05, 0.75, 0.08), 0x6a5a48),
      tintGeo(new THREE.CylinderGeometry(0.02, 0.035, 0.22, 4).rotateZ(-0.5).rotateX(-0.4).translate(-0.08, 0.8, -0.06), 0x5c4c3c),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/maple') {
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.06, 0.1, 0.5, 5).translate(0, 0.25, 0), 0x6b4a2a),
      tintGeo(new THREE.IcosahedronGeometry(0.3, 0).translate(0, 0.66, 0), 0xc45a32),
      tintGeo(new THREE.IcosahedronGeometry(0.24, 0).translate(-0.18, 0.76, 0.05), 0xd97a3a),
      tintGeo(new THREE.IcosahedronGeometry(0.23, 0).translate(0.17, 0.78, -0.04), 0xb84a2c),
      tintGeo(new THREE.IcosahedronGeometry(0.2, 0).translate(0, 0.9, 0.02), 0xe08a42),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/willow') {
    const parts = [
      tintGeo(new THREE.CylinderGeometry(0.07, 0.12, 0.48, 5).translate(0, 0.24, 0), 0x6b4a2a),
      tintGeo(new THREE.IcosahedronGeometry(0.28, 0).scale(1.15, 0.8, 1.15).translate(0, 0.62, 0), 0x7fa85a),
      tintGeo(new THREE.IcosahedronGeometry(0.2, 0).translate(-0.2, 0.72, 0.04), 0x8fbc68),
      tintGeo(new THREE.IcosahedronGeometry(0.19, 0).translate(0.19, 0.74, -0.04), 0x74a052),
    ];
    for (const [bx, bz, ang] of [[-0.24, 0.1, 0.2], [0.24, -0.08, -0.18], [-0.12, -0.2, 0.1], [0.14, 0.18, -0.12]]) {
      const b = new THREE.CylinderGeometry(0.015, 0.045, 0.5, 4);
      b.rotateZ(ang); b.translate(bx, 0.42, bz);
      parts.push(tintGeo(b, 0x8fbc68));
    }
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  if (key === 'world/apple') {
    const g = mergeGeometries([
      tintGeo(new THREE.CylinderGeometry(0.055, 0.09, 0.5, 5).translate(0, 0.25, 0), 0x6b4a2a),
      tintGeo(new THREE.IcosahedronGeometry(0.3, 0).translate(0, 0.62, 0), 0x4f8f3a),
      tintGeo(new THREE.IcosahedronGeometry(0.24, 0).translate(-0.18, 0.72, 0.05), 0x5da244),
      tintGeo(new THREE.IcosahedronGeometry(0.23, 0).translate(0.17, 0.74, -0.04), 0x447d34),
      tintGeo(new THREE.SphereGeometry(0.045, 5, 4).translate(-0.15, 0.58, 0.24), 0xc83c32),
      tintGeo(new THREE.SphereGeometry(0.045, 5, 4).translate(0.18, 0.64, 0.16), 0xd8453a),
      tintGeo(new THREE.SphereGeometry(0.04, 5, 4).translate(0.02, 0.5, -0.26), 0xc83c32),
      tintGeo(new THREE.SphereGeometry(0.04, 5, 4).translate(-0.22, 0.68, -0.1), 0xd8453a),
    ], false);
    return MODELS.props[key] = { geo: g, mat: VERTEX_MAT };
  }
  if (key === 'world/stepping') {
    const parts = [];
    for (let i = 0; i < 3; i++) {
      const b = new THREE.CylinderGeometry(0.16, 0.18, 0.04, 7);
      b.translate((i - 1) * 0.3, 0.02, (i % 2) * 0.16);
      parts.push(tintGeo(b, [0x9a9488, 0x8b857a, 0xa8a296][i % 3]));
    }
    return MODELS.props[key] = { geo: mergeGeometries(parts, false), mat: VERTEX_MAT };
  }
  const rock = h < 2.2;
  return MODELS.props[key] = { geo: rock ? new THREE.IcosahedronGeometry(0.6, 0).translate(0, 0.42, 0) : new THREE.ConeGeometry(0.28, 1, 7).translate(0, 0.5, 0),
    mat: new THREE.MeshLambertMaterial({ color: rock ? 0x9a9488 : 0x3f8a3a, flatShading: true }) };
}

// Камень-перехода: обелиск художника с рунным свечением и огоньком навершия
function makeWaystone(s, G) {
  const key = G.zoneIdx === 0 ? 'world/obelisk_intact'
    : G.zoneIdx === 3 ? 'world/obelisk_damaged'
      : 'world/obelisk_aged';
  const P = propModel(key, s.h), h = s.h || 3.8;
  const grp = new THREE.Group();
  const stone = new THREE.Mesh(P.geo, P.mat);
  stone.scale.set(h, h, h);
  grp.add(stone);
  const haloMat = new THREE.SpriteMaterial({
    map: TEX.soft, color: 0x9fe86a, transparent: true, opacity: 0.3,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(h * 0.36);
  halo.position.set(0, h * 0.52, 0.03);
  grp.add(halo);
  const topMat = new THREE.SpriteMaterial({
    map: TEX.soft, color: 0xb6f07a, transparent: true, opacity: 0.7,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const top = new THREE.Sprite(topMat);
  top.scale.setScalar(h * 0.3);
  top.position.set(0, h * 0.94, 0.03);
  grp.add(top);
  grp.position.set(s.x, 0, s.z);
  grp.userData = { mats: [haloMat, topMat], haloMat, topMat };
  scene.add(grp);
  BATCHES.push(grp);
  WAYSTONES.push(grp);
  return grp;
}
export function finishStatics(G) {
  const CELL = 26, groups = new Map(), stones = [];
  for (const s of STATICS) {
    if (s.key === 'world/waystone') { stones.push(s); continue; }
    if (s.key === 'world/altar') addWorldSign(s.x, 3.1, s.z, 'АЛТАРЬ', '✦', 4.4, 'altar');
    const id = s.key + '|' + Math.floor(s.x / CELL) + '|' + Math.floor(s.z / CELL);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(s);
  }
  for (const s of stones) { makeWaystone(s, G); addWorldSign(s.x, 4.45, s.z, 'ОБЕЛИСК · РУНЫ СПЯТ', '✦', 6.0, 'waystone'); }
  for (const s of STATICS) if (s.label) addWorldSign(s.x, (s.h || 3) + 2.3, s.z, s.label, '', 5.2, 'landmark');
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  for (const arr of groups.values()) {
    const P = propModel(arr[0].key, arr[0].h);
    const isTree = TREE_RE.test(arr[0].key);
    let geo = P.geo, mat = P.mat, fade = null;
    if (isTree) {
      // Клон геометрии на партию: у каждого экземпляра своя альфа затухания.
      geo = P.geo.clone();
      fade = new THREE.InstancedBufferAttribute(new Float32Array(arr.length).fill(1), 1);
      fade.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aFade', fade);
      mat = P.fadeMat || (P.fadeMat = treeFadeMaterial(P.mat));
    }
    const im = new THREE.InstancedMesh(geo, mat, arr.length);
    im.castShadow = !P.flat && !/world\/(grass|flower|fern|reeds|lilypad|mushroom|berry)/.test(arr[0].key);
    const bb = P.geo.boundingBox || (P.geo.computeBoundingBox(), P.geo.boundingBox);
    const baseHalfW = bb ? (bb.max.x - bb.min.x) * 0.5 : 1;
    const inst = [];
    arr.forEach((s, i) => {
      let wide = 1, tall = 1;
      col.setRGB(1, 1, 1);
      if (s.vary) {
        wide = 0.86 + hsh(s.x * 1.31, s.z * 0.77) * 0.32; tall = 0.9 + hsh(s.z * 2.11, s.x * 1.93) * 0.24;
        const br = 0.84 + hsh(s.x * 0.53 + 9, s.z * 1.7) * 0.3;
        col.setRGB(br, br, br);
      }
      q.setFromAxisAngle(up, P.flat ? 0 : s.yaw);
      m4.compose(p.set(s.x, 0, s.z), q, sc.set(s.h * wide, s.h * tall, s.h * wide));
      im.setMatrixAt(i, m4);
      im.setColorAt(i, col);
      if (isTree) inst.push({ x: s.x, z: s.z, halfW: baseHalfW * s.h * wide });
    });
    im.instanceMatrix.needsUpdate = true;
    im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    scene.add(im);
    BATCHES.push(im);
    if (isTree) TREE_BATCHES.push({ im, geo, fade, inst });
  }
  if (G && G.npcs) {
    for (const n of G.npcs) addWorldSign(n.x, n.h + 1.0, n.z, n.label, npcBadge(n.npcId), 4.6, 'npc:' + n.npcId);
  }
  STATICS.length = 0;
}

// ---------- частицы и свет ----------
function softTex() {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 64;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
export function makeGlow(x, z, r, color, opacity = 0.4) {
  const m = new THREE.Mesh(FLOOR, new THREE.MeshBasicMaterial({ map: TEX.soft, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.position.set(x, 0.06, z); m.scale.set(r * 2, 1, r * 2); m.renderOrder = 1;
  scene.add(m);
  return m;
}
export function removeGlow(m) { if (m) { scene.remove(m); m.material.dispose(); } }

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
const VIEWS = new Map(), BARS = new Map(), ITEMS = new Map(), PROJS = new Map(), RINGS = [];
const GEM_GEO = new THREE.OctahedronGeometry(0.42), GEM_MAT = new THREE.MeshLambertMaterial({ color: 0xffd23c, emissive: 0x8a5a00 });
const GEM_SMALL = new THREE.OctahedronGeometry(0.2), GEM_MAT2 = new THREE.MeshLambertMaterial({ color: 0xffe884, emissive: 0xa87a10 });
const HERB_GEO = new THREE.DodecahedronGeometry(0.36), HERB_MAT = new THREE.MeshLambertMaterial({ color: 0x56d879, emissive: 0x165928 });
const QUEST_GEO = new THREE.OctahedronGeometry(0.55), QUEST_MAT = new THREE.MeshLambertMaterial({ color: 0x7df7ff, emissive: 0x1a8ca8 });
// Снаряд духа: тёплый светлячок с мягким ореолом и хвостиком, без острых граней
const PROJ_GEO = new THREE.SphereGeometry(0.085, 8, 6);
const PROJ_MAT = new THREE.MeshBasicMaterial({ color: 0xf2ffff });
const PROJ_GLOW_MAT = () => new THREE.SpriteMaterial({ map: TEX.soft, color: 0x8fe9ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
const RING = new THREE.RingGeometry(0.84, 1, 48).rotateX(-Math.PI / 2);
const DISC = new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2);

// Сундуки: деревянные и золотые, с крышкой, полосами и замком
const WOOD_MAT = new THREE.MeshLambertMaterial({ color: 0x8f5a2e, flatShading: true });
const WOOD_DARK = new THREE.MeshLambertMaterial({ color: 0x5a3618, flatShading: true });
const GOLD_MAT = new THREE.MeshLambertMaterial({ color: 0xd9a63a, emissive: 0x4a3200, flatShading: true });
const GOLD_DARK = new THREE.MeshLambertMaterial({ color: 0x8a6418, emissive: 0x241800, flatShading: true });
const LOCK_MAT = new THREE.MeshLambertMaterial({ color: 0xd9b25a, flatShading: true });
function makeChest(tier) {
  const gold = tier === 'gold';
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.44, 0.58), gold ? GOLD_MAT : WOOD_MAT);
  base.position.y = 0.24;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.2, 0.62), gold ? GOLD_MAT : WOOD_MAT);
  lid.position.set(0, 0.54, -0.01); lid.rotation.x = -0.06;
  g.add(base, lid);
  for (const x of [-0.26, 0.26]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.7, 0.64), gold ? GOLD_DARK : WOOD_DARK);
    band.position.y = 0.34; g.add(band);
  }
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.05), gold ? GOLD_MAT : LOCK_MAT);
  lock.position.set(0, 0.41, 0.31); g.add(lock);
  for (const x of [-0.3, 0.3]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.12), gold ? GOLD_DARK : WOOD_DARK);
    foot.position.set(x, 0.05, 0.2); g.add(foot);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// Обереги-вещи: подвеска с кольцом и цветным камнем
const CHARM_RING_GEO = new THREE.TorusGeometry(0.2, 0.045, 6, 12);
const CHARM_GEM_GEO = new THREE.OctahedronGeometry(0.14);
const CHARM_RING_MAT = new THREE.MeshLambertMaterial({ color: 0xc79a4a, emissive: 0x2a1c00, flatShading: true });
const CHARM_MATS = new Map();
function makeCharm(id) {
  const def = CHARMS[id] || { color: 0xffd35a };
  let gm = CHARM_MATS.get(def.color);
  if (!gm) { gm = new THREE.MeshLambertMaterial({ color: def.color, emissive: 0x2a1c00, flatShading: true }); CHARM_MATS.set(def.color, gm); }
  const g = new THREE.Group();
  const ring = new THREE.Mesh(CHARM_RING_GEO, CHARM_RING_MAT);
  ring.position.y = 0.18;
  const gem = new THREE.Mesh(CHARM_GEM_GEO, gm);
  gem.position.y = 0.18;
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.018, 5, 8), CHARM_RING_MAT);
  bail.position.y = 0.41;
  g.add(ring, gem, bail);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// Рунный обелиск у россыпи самоцветов: каменный знак с тёплым огоньком-меткой
function makeWaymark(kind) {
  const key = 'world/' + (kind || 'obelisk_aged');
  const P = propModel(key), h = PROPS[key] || 2.2;
  const g = new THREE.Group();
  const m = new THREE.Mesh(P.geo, P.mat);
  m.scale.set(h, h, h);
  m.castShadow = true;
  g.add(m);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: TEX.soft, color: 0xffe0a0, transparent: true, opacity: 0.68,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.scale.setScalar(1.2);
  halo.position.y = h * 0.8;
  g.add(halo);
  g.userData.halo = halo;
  return g;
}

// Точка дела главы «Первым в дом»: тёплый знак на земле, луч и подпись предмета.
const STORY_MAT = new THREE.MeshLambertMaterial({ color: 0xffd35a, emissive: 0x8a5a00, flatShading: true });
const STORY_RING_MAT = new THREE.MeshBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
const STORY_BEAM_MAT = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
function makeStoryPoint(p) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.98, 28), STORY_RING_MAT);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.07;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.52, 4.2, 10, 1, true), STORY_BEAM_MAT);
  beam.position.y = 2.1;
  const core = new THREE.Mesh(QUEST_GEO, STORY_MAT);
  core.position.y = 1.1;
  core.scale.setScalar(0.85);
  core.castShadow = true;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: TEX.soft, color: 0xffe0a0, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.scale.setScalar(1.5);
  halo.position.y = 1.1;
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeSignTexture(p.label || 'ДЕЛО', '◆', 'rgba(40,26,8,0.9)', '#ffe9a8'),
    transparent: true, depthTest: false,
  }));
  sign.position.y = 2.7;
  sign.scale.set(4.4, 1.1, 1);
  sign.renderOrder = 30;
  g.add(ring, beam, core, halo, sign);
  g.userData.story = { ring, beam, core, halo };
  return g;
}

// Лечебная трава: узнаваемый пучок с мягким зелёным свечением
function makeHerbPickup() {
  const key = 'world/flowers_white_intact';
  const P = propModel(key), h = PROPS[key] || 0.65;
  const g = new THREE.Group();
  const m = new THREE.Mesh(P.geo, P.mat);
  m.scale.set(h, h, h);
  g.add(m);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: TEX.soft, color: 0x9cff8a, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.scale.setScalar(1.05);
  halo.position.y = h * 0.9;
  g.add(halo);
  g.userData.halo = halo;
  return g;
}

// Россыпь самоцветов: горка из нескольких кристаллов
function makeGemCache() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(GEM_SMALL, i % 2 ? GEM_MAT2 : GEM_MAT);
    m.position.set((i - 1.5) * 0.13, 0.12 + (i % 2) * 0.1, (i % 2 ? 0.12 : -0.1));
    m.rotation.set(i * 0.4, i * 0.7, i * 0.2);
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

// Сырое мясо: кусок на косточке — пригодится у костра
function makeMeat() {
  const g = new THREE.Group();
  const meatMat = new THREE.MeshLambertMaterial({ color: 0xa8433c, flatShading: true });
  const fatMat = new THREE.MeshLambertMaterial({ color: 0xe7c9a5, flatShading: true });
  const boneMat = new THREE.MeshLambertMaterial({ color: 0xf1e4c6, flatShading: true });
  const chunk = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), meatMat);
  chunk.scale.set(1, 0.72, 0.86); chunk.castShadow = true;
  const fat = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), fatMat);
  fat.scale.set(0.62, 0.3, 0.55); fat.position.set(0.05, 0.15, 0.02);
  const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.46, 5), boneMat);
  bone.position.set(-0.22, 0.02, -0.2); bone.rotation.set(0.4, 0, 1.1); bone.castShadow = true;
  g.add(chunk, fat, bone);
  return g;
}

export function render(G, dt) {
  time += dt;
  for (const m of waterMats) if (m.map) m.map.offset.y = -time * 0.055;
  const h = G.hero;
  updateCamera(h ? h.x : 0, h ? h.z : 0, dt);
  updateTreeFading(G, dt);
  refreshSigns(G);

  for (const u of G.units) {
    let v = VIEWS.get(u);
    if (!v) { v = makeView(u); VIEWS.set(u, v); if (u.kind === 'foe') BARS.set(u, new Bar(u.boss)); }
    v.sync(u, dt);
    if (BARS.has(u)) BARS.get(u).set(u);
  }
  for (const [u, v] of VIEWS) if (!G.units.includes(u)) { v.dispose(); VIEWS.delete(u); if (BARS.has(u)) { BARS.get(u).dispose(); BARS.delete(u); } }

  for (const p of G.picks) {
    let m = ITEMS.get(p);
    if (!m) {
      if (p.kind === 'chest') m = makeChest(p.tier);
      else if (p.kind === 'charm') m = makeCharm(p.charmId);
      else if (p.kind === 'gems') m = makeWaymark(p.mark);
      else if (p.kind === 'herb') m = makeHerbPickup();
      else if (p.kind === 'meat') m = makeMeat();
      else if (p.kind === 'story') m = makeStoryPoint(p);
      else {
        const isQ = p.kind && p.kind.startsWith('quest_');
        const geo = p.kind === 'herb' ? HERB_GEO : (isQ ? QUEST_GEO : GEM_GEO);
        const mat = p.kind === 'herb' ? HERB_MAT : (isQ ? QUEST_MAT : GEM_MAT);
        m = new THREE.Mesh(geo, mat);
        m.castShadow = true;
      }
      scene.add(m); ITEMS.set(p, m);
    }
    if (p.kind === 'chest') {
      m.position.set(p.x, 0, p.z);
    } else if (p.kind === 'gems') {
      m.position.set(p.x, 0, p.z);
      if (m.userData.halo) m.userData.halo.material.opacity = 0.45 + Math.sin(time * 2.1 + p.x) * 0.18;
    } else if (p.kind === 'herb') {
      m.position.set(p.x, 0, p.z);
      if (m.userData.halo) m.userData.halo.material.opacity = 0.35 + Math.sin(time * 2.6 + p.z) * 0.13;
    } else if (p.kind === 'meat') {
      m.position.set(p.x, 0.46 + Math.sin(time * 2.4 + p.x) * 0.05, p.z);
      m.rotation.y = time * 0.8;
    } else if (p.kind === 'story') {
      m.position.set(p.x, 0, p.z);
      const d = m.userData.story;
      if (d) {
        d.core.position.y = 1.08 + Math.sin(time * 2.4 + p.x) * 0.1;
        d.core.rotation.y = time * 1.5;
        d.ring.scale.setScalar(1 + Math.sin(time * 2.8 + p.z) * 0.07);
        d.halo.material.opacity = 0.45 + Math.sin(time * 2.2 + p.x) * 0.15;
        d.beam.material.opacity = 0.1 + Math.sin(time * 1.7 + p.z) * 0.04;
      }
    } else {
      m.position.set(p.x, 0.9 + Math.sin(time * 3 + p.x) * 0.12, p.z);
      m.rotation.y = time * 2.2;
    }
  }
  for (const [p, m] of ITEMS) if (!G.picks.includes(p)) { scene.remove(m); ITEMS.delete(p); }

  for (const pr of G.projectiles) {
    let m = PROJS.get(pr);
    if (!m) {
      m = new THREE.Group();
      const core = new THREE.Mesh(PROJ_GEO, PROJ_MAT);
      const halo = new THREE.Sprite(PROJ_GLOW_MAT());
      halo.scale.setScalar(1.15);
      const tail = new THREE.Sprite(PROJ_GLOW_MAT());
      tail.material.opacity = 0.45;
      tail.scale.setScalar(0.85);
      m.add(core, halo, tail);
      scene.add(m); PROJS.set(pr, m);
    }
    const pulse = 1 + Math.sin(time * 16 + pr.x * 1.7) * 0.1;
    m.position.set(pr.x, 0.92, pr.z);
    m.scale.setScalar(pulse);
    const sp = Math.hypot(pr.vx, pr.vz) || 1;
    m.children[2].position.set(-pr.vx / sp * 0.3, 0, -pr.vz / sp * 0.3);
    m.children[1].scale.setScalar(1.15 + Math.sin(time * 9 + pr.z) * 0.14);
  }
  for (const [pr, m] of PROJS) if (!G.projectiles.includes(pr)) { scene.remove(m); PROJS.delete(pr); }

  for (const e of G.fx) {
    if (e.type === 'hit') { parts.burst(8, e.x, (e.h || 1) * 0.6, e.z, { color: [1, 0.92, 0.6], speed: 3.5, size: 0.3, life: 0.35 }); shake(0.12); }
    else if (e.type === 'pick') glowParts.burst(14, e.x, 0.9, e.z, { color: [1, 0.85, 0.3], speed: 2.4, up: 3, size: 0.32, life: 0.6, grav: 3 });
    else if (e.type === 'die') parts.burst(14, e.x, 0.5, e.z, { color: [0.75, 0.75, 0.7], speed: 2.4, size: 0.5, size2: 1.3, life: 0.7, grav: 0, a: 0.5 });
    else if (e.type === 'waystone') glowParts.burst(26, e.x, 1.4, e.z, { color: [0.7, 1, 0.55], speed: 3.2, up: 4, size: 0.42, life: 0.9, grav: 1 });
    else if (e.type === 'ring') {
      const m = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, depthWrite: false }));
      m.position.set(e.x, 0.08, e.z); scene.add(m); RINGS.push({ m, r: e.r, t: 0, dur: 0.35, grow: true }); shake(0.3);
    } else if (e.type === 'warn') {
      const ring = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: 0xff3b1f, transparent: true, opacity: 0.95, depthWrite: false }));
      ring.position.set(e.x, 0.1, e.z); ring.scale.setScalar(e.r); scene.add(ring);
      const fill = new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.28, depthWrite: false }));
      fill.position.set(e.x, 0.08, e.z); fill.scale.setScalar(0.1); scene.add(fill);
      RINGS.push({ m: ring, fill, r: e.r, t: 0, dur: e.dur || 0.8, grow: false });
    }
  }
  G.fx.length = 0;

  for (let i = RINGS.length - 1; i >= 0; i--) {
    const r = RINGS[i];
    r.t += dt / (r.dur || 0.35);
    if (r.grow) { r.m.scale.setScalar(r.r * Math.min(1, r.t)); r.m.material.opacity = 1 - r.t; }
    else {
      r.m.material.opacity = 0.65 + 0.35 * Math.sin(r.t * 18);
      if (r.fill) r.fill.scale.setScalar(r.r * Math.min(1, r.t));
    }
    if (r.t >= 1) {
      scene.remove(r.m); r.m.material.dispose();
      if (r.fill) { scene.remove(r.fill); r.fill.material.dispose(); }
      RINGS.splice(i, 1);
    }
  }
  for (const o of FACING) o.quaternion.copy(camera.quaternion);
  parts.update(dt); glowParts.update(dt);
  renderer.render(scene, camera);
}
