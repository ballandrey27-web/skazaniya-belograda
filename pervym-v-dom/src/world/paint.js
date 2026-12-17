/**
 * Живописный слой «как в Коте-Баюне»: тёплое дерево, белёная печь,
 * половик с орнаментом, свет из окна и виньетка.
 *
 * Всё рисуется в CanvasTexture поверх сцены и не импортирует Phaser:
 * комнаты по-прежнему можно проверять в Node-тестах.
 */

import { label } from './decor.js';

const TAU = Math.PI * 2;

/** Детерминированный ПСЧ, чтобы текстуры не «дрожали» между перезапусками. */
export function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Создаёт canvas-текстуру один раз и возвращает её ключ. */
export function ensureTexture(scene, key, width, height, draw) {
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return key;
  const ctx = texture.context;
  ctx.clearRect(0, 0, width, height);
  draw(ctx, width, height);
  texture.refresh();
  return key;
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fillGradient(ctx, x, y, w, h, stops, vertical = true) {
  const gradient = vertical
    ? ctx.createLinearGradient(x, y, x, y + h)
    : ctx.createLinearGradient(x, y, x + w, y);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

function radial(ctx, x, y, r0, r1, stops) {
  const gradient = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

/** Тонкие прожилки по дереву. */
function woodGrain(ctx, rnd, x, y, w, h, horizontal = true, count = 16) {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i += 1) {
    const t = 0.12 + rnd() * 0.76;
    ctx.beginPath();
    ctx.strokeStyle = `rgba(52, 32, 16, ${0.04 + rnd() * 0.09})`;
    ctx.lineWidth = 0.6 + rnd() * 1.1;
    if (horizontal) {
      const yy = y + h * t;
      ctx.moveTo(x - 6, yy);
      ctx.bezierCurveTo(
        x + w * 0.3, yy + (rnd() * 6 - 3),
        x + w * 0.7, yy + (rnd() * 6 - 3),
        x + w + 6, yy,
      );
    } else {
      const xx = x + w * t;
      ctx.moveTo(xx, y - 6);
      ctx.bezierCurveTo(
        xx + (rnd() * 6 - 3), y + h * 0.3,
        xx + (rnd() * 6 - 3), y + h * 0.7,
        xx, y + h + 6,
      );
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Сучок с годовыми кольцами. */
function knot(ctx, x, y, r) {
  ctx.save();
  ctx.fillStyle = 'rgba(58, 36, 18, 0.5)';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.62, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(38, 22, 10, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.62, r * 0.4, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 226, 180, 0.14)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.22, y - r * 0.16, r * 0.3, r * 0.18, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ пол и стены

/** Дощатый пол: доски идут в глубину, с прожилками, стыками и сучками. */
export function woodFloorTexture(scene, key = 'pvd-floor') {
  return ensureTexture(scene, key, 512, 512, (ctx, w, h) => {
    const rnd = seeded(17);
    ctx.fillStyle = '#5f4028';
    ctx.fillRect(0, 0, w, h);

    let x = 0;
    let column = 0;
    while (x < w) {
      const width = 44 + Math.round(rnd() * 26);
      ctx.fillStyle = fillGradient(ctx, x, 0, width, h, [
        [0, '#7f5c3c'],
        [0.14, '#765336'],
        [0.55, '#6d4c31'],
        [0.86, '#64452c'],
        [1, '#5d3f28'],
      ], false);
      ctx.fillRect(x, 0, width, h);

      // лёгкая разница тона между досками, без «зебры»
      if (rnd() > 0.5) {
        ctx.fillStyle = `rgba(255, 222, 176, ${0.015 + rnd() * 0.03})`;
        ctx.fillRect(x + 1, 0, width - 2, h);
      } else {
        ctx.fillStyle = `rgba(26, 14, 6, ${0.02 + rnd() * 0.04})`;
        ctx.fillRect(x + 1, 0, width - 2, h);
      }

      woodGrain(ctx, rnd, x, 0, width, h, false, 10);

      // мягкий блик у левой кромки и тень у правой
      ctx.fillStyle = 'rgba(255, 226, 180, 0.05)';
      ctx.fillRect(x + 1, 0, 2, h);
      ctx.fillStyle = 'rgba(30, 17, 8, 0.3)';
      ctx.fillRect(x + width - 2, 0, 2, h);

      // торцевые стыки со сдвигом по колонкам
      const offset = column % 2 === 0 ? 90 : 250;
      for (let y = offset; y < h; y += 210) {
        ctx.fillStyle = 'rgba(32, 18, 9, 0.28)';
        ctx.fillRect(x + 1, y, width - 2, 2);
        ctx.fillStyle = 'rgba(255, 232, 190, 0.04)';
        ctx.fillRect(x + 1, y + 2, width - 2, 1);
      }

      if (rnd() > 0.62) {
        knot(ctx, x + width * (0.3 + rnd() * 0.4), 60 + rnd() * (h - 120), 2.2 + rnd() * 2.4);
      }

      x += width;
      column += 1;
    }

    // потёртости, масляные пятна и пыль
    ctx.save();
    for (let i = 0; i < 46; i += 1) {
      ctx.fillStyle = `rgba(255, 236, 198, ${0.008 + rnd() * 0.02})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 8 + rnd() * 40, 4 + rnd() * 26, rnd(), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  });
}

/** Бревенчатая стена: горизонтальные брёвна с паклей между венцами. */
export function logWallTexture(scene, key = 'pvd-logs') {
  return ensureTexture(scene, key, 512, 128, (ctx, w, h) => {
    const rnd = seeded(41);
    ctx.fillStyle = '#3a2716';
    ctx.fillRect(0, 0, w, h);

    const log = 32;
    for (let i = 0; i * log < h; i += 1) {
      const y = i * log;
      ctx.fillStyle = fillGradient(ctx, 0, y, w, log, [
        [0, '#8d5f39'],
        [0.2, '#a37448'],
        [0.55, '#8a5f3a'],
        [0.82, '#6f4726'],
        [1, '#55351c'],
      ]);
      ctx.fillRect(0, y + 1, w, log - 2);

      woodGrain(ctx, rnd, 0, y, w, log, true, 9);

      // пакля и тень между брёвнами
      ctx.fillStyle = 'rgba(30, 18, 9, 0.7)';
      ctx.fillRect(0, y + log - 2, w, 2);
      ctx.fillStyle = 'rgba(122, 116, 62, 0.5)';
      for (let x = 0; x < w; x += 22 + rnd() * 18) {
        ctx.fillRect(x, y + log - 3, 6 + rnd() * 10, 3);
      }
      ctx.fillStyle = 'rgba(255, 226, 180, 0.12)';
      ctx.fillRect(0, y + 3, w, 2);
    }
  });
}

/** Вертикальные доски для боковых стен и низа. */
export function plankWallTexture(scene, key = 'pvd-planks', base = '#4a3220') {
  return ensureTexture(scene, key, 512, 512, (ctx, w, h) => {
    const rnd = seeded(73);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    const plank = 64;
    for (let i = 0; i * plank < w; i += 1) {
      const x = i * plank;
      ctx.fillStyle = fillGradient(ctx, x, 0, plank, h, [
        [0, '#5a3d26'],
        [0.25, '#4c3220'],
        [0.75, '#402a1a'],
        [1, '#332012'],
      ], false);
      ctx.fillRect(x, 0, plank, h);
      woodGrain(ctx, rnd, x, 0, plank, h, false, 14);

      ctx.fillStyle = 'rgba(22, 13, 7, 0.6)';
      ctx.fillRect(x + plank - 2, 0, 2, h);
      ctx.fillStyle = 'rgba(255, 224, 176, 0.06)';
      ctx.fillRect(x + 1, 0, 1, h);
    }
  });
}

/** Горизонтальные доски: настилы, мостки, полати. */
export function planksHorizontalTexture(scene, key = 'pvd-planks-h', base = '#6b4a2d') {
  return ensureTexture(scene, key, 512, 512, (ctx, w, h) => {
    const rnd = seeded(79);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const plank = 52;
    for (let i = 0; i * plank < h; i += 1) {
      const y = i * plank;
      ctx.fillStyle = fillGradient(ctx, 0, y, w, plank, [
        [0, '#7c5735'],
        [0.2, '#6f4c2d'],
        [0.75, '#5f4026'],
        [1, '#533621'],
      ]);
      ctx.fillRect(0, y, w, plank);
      woodGrain(ctx, rnd, 0, y, w, plank, true, 12);
      ctx.fillStyle = 'rgba(22, 13, 7, 0.55)';
      ctx.fillRect(0, y + plank - 2, w, 2);
      ctx.fillStyle = 'rgba(255, 224, 176, 0.05)';
      ctx.fillRect(0, y + 1, w, 1);
      const offset = i % 2 === 0 ? 120 : 300;
      for (let x = offset; x < w; x += 250) {
        ctx.fillStyle = 'rgba(30, 18, 9, 0.35)';
        ctx.fillRect(x, y, 2, plank);
      }
    }
  });
}

/** Земляной пол двора: утоптанная земля, камешки, соломинки. */
export function earthTexture(scene, key = 'pvd-earth') {
  return ensureTexture(scene, key, 512, 512, (ctx, w, h) => {
    const rnd = seeded(83);
    ctx.fillStyle = fillGradient(ctx, 0, 0, 0, h, [
      [0, '#7b6040'],
      [0.45, '#715738'],
      [1, '#6a5033'],
    ]);
    ctx.fillRect(0, 0, w, h);

    // крупные мягкие пятна тона без резких краёв
    for (let i = 0; i < 14; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      const rx = 70 + rnd() * 140;
      const ry = 38 + rnd() * 76;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rnd() * Math.PI);
      ctx.scale(1, ry / rx);
      const dark = rnd() > 0.45;
      ctx.fillStyle = radial(ctx, 0, 0, 4, rx, [
        [0, dark ? 'rgba(58, 42, 24, 0.16)' : 'rgba(138, 114, 74, 0.13)'],
        [0.7, dark ? 'rgba(58, 42, 24, 0.08)' : 'rgba(138, 114, 74, 0.06)'],
        [1, 'rgba(0, 0, 0, 0)'],
      ]);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // мелкая земляная крупа
    for (let i = 0; i < 620; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      ctx.fillStyle = rnd() > 0.5
        ? `rgba(52, 38, 22, ${0.05 + rnd() * 0.12})`
        : `rgba(150, 128, 92, ${0.04 + rnd() * 0.1})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 0.6 + rnd() * 1.8, 0.5 + rnd() * 1.2, rnd() * TAU, 0, TAU);
      ctx.fill();
    }

    // камешки с бликом
    for (let i = 0; i < 46; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 1.6 + rnd() * 3.4;
      ctx.fillStyle = 'rgba(48, 36, 22, 0.3)';
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.5, r * 1.15, r * 0.7, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(132, 120, 98, 0.5)' : 'rgba(98, 84, 62, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.72, rnd() * TAU, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(230, 214, 180, 0.16)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.25, y - r * 0.25, r * 0.45, r * 0.3, 0, 0, TAU);
      ctx.fill();
    }

    // редкие соломинки и травинки
    for (let i = 0; i < 80; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      const len = 4 + rnd() * 7;
      ctx.strokeStyle = rnd() > 0.5 ? 'rgba(168, 144, 88, 0.26)' : 'rgba(86, 100, 54, 0.28)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rnd() * 4 - 2, y - len);
      ctx.stroke();
    }
  });
}

/** Трава: пятна, травинки, мелкие цветы. */
export function grassTexture(scene, key = 'pvd-grass') {
  return ensureTexture(scene, key, 512, 512, (ctx, w, h) => {
    const rnd = seeded(89);
    ctx.fillStyle = '#58713e';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i += 1) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(96, 122, 64, 0.24)' : 'rgba(62, 86, 42, 0.24)';
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 40, 6 + rnd() * 18, rnd() * TAU, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 360; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      const len = 4 + rnd() * 9;
      const lean = rnd() * 6 - 3;
      ctx.strokeStyle = rnd() > 0.5 ? 'rgba(132, 160, 86, 0.42)' : 'rgba(58, 80, 38, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + lean * 0.4, y - len * 0.6, x + lean, y - len);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(58, 44, 26, 0.3)';
    for (let i = 0; i < 40; i += 1) {
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 1 + rnd() * 2.4, 1 + rnd() * 1.6, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(240, 226, 172, 0.45)';
    for (let i = 0; i < 8; i += 1) {
      ctx.beginPath();
      ctx.arc(rnd() * w, rnd() * h, 1.2, 0, TAU);
      ctx.fill();
    }
  });
}

/** Мостовая: тёплые камни с мхом в швах. */
export function stoneFloorTexture(scene, key = 'pvd-stone') {
  return ensureTexture(scene, key, 512, 512, (ctx, w, h) => {
    const rnd = seeded(97);
    ctx.fillStyle = '#5a5348';
    ctx.fillRect(0, 0, w, h);
    let y = 0;
    let row = 0;
    while (y < h) {
      const hh = 34 + Math.round(rnd() * 18);
      let x = row % 2 === 0 ? -20 : 8;
      while (x < w) {
        const ww = 46 + Math.round(rnd() * 40);
        roundRect(ctx, x + 3, y + 3, ww - 6, hh - 6, 9);
        ctx.fillStyle = fillGradient(ctx, x, y, ww, hh, [
          [0, '#8b8274'],
          [0.45, '#766e61'],
          [1, '#5f584d'],
        ]);
        ctx.fill();
        ctx.strokeStyle = 'rgba(44, 40, 34, 0.55)';
        ctx.lineWidth = 1.6;
        roundRect(ctx, x + 3, y + 3, ww - 6, hh - 6, 9);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 246, 226, 0.09)';
        ctx.beginPath();
        ctx.ellipse(x + ww * 0.36, y + hh * 0.32, ww * 0.22, hh * 0.15, -0.4, 0, TAU);
        ctx.fill();
        x += ww;
      }
      // мох в швах
      ctx.fillStyle = 'rgba(76, 96, 48, 0.35)';
      for (let i = 0; i < 6; i += 1) ctx.fillRect(rnd() * w, y + hh - 2, 6 + rnd() * 16, 2);
      y += hh;
      row += 1;
    }
    // трещины
    ctx.strokeStyle = 'rgba(38, 34, 28, 0.4)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i += 1) {
      let x = rnd() * w;
      let yy = rnd() * h;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      for (let s = 0; s < 3; s += 1) {
        x += rnd() * 16 - 8;
        yy += 6 + rnd() * 12;
        ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  });
}

/** Вода: тёмная зелень с рябью и бликами. */
export function waterTexture(scene, key = 'pvd-water') {
  return ensureTexture(scene, key, 512, 512, (ctx, w, h) => {
    const rnd = seeded(103);
    ctx.fillStyle = fillGradient(ctx, 0, 0, 0, h, [
      [0, '#4a6663'],
      [0.5, '#42605d'],
      [1, '#395352'],
    ]);
    ctx.fillRect(0, 0, w, h);

    // широкие мягкие полосы течения
    for (let i = 0; i < 16; i += 1) {
      const y = rnd() * h;
      const x = rnd() * w;
      const len = 120 + rnd() * 260;
      ctx.fillStyle = rnd() > 0.5
        ? `rgba(150, 186, 178, ${0.03 + rnd() * 0.04})`
        : `rgba(24, 42, 42, ${0.04 + rnd() * 0.05})`;
      ctx.beginPath();
      ctx.ellipse(x, y, len, 5 + rnd() * 12, 0, 0, TAU);
      ctx.fill();
    }

    // тонкие блики ряби
    for (let i = 0; i < 55; i += 1) {
      const y = rnd() * h;
      const x = rnd() * w;
      const len = 26 + rnd() * 80;
      ctx.strokeStyle = rnd() > 0.5
        ? `rgba(198, 224, 214, ${0.05 + rnd() * 0.07})`
        : `rgba(26, 44, 44, ${0.05 + rnd() * 0.08})`;
      ctx.lineWidth = 0.8 + rnd() * 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + len * 0.35, y - 1.6, x + len * 0.7, y + 1.6, x + len, y);
      ctx.stroke();
    }

    // отдельные яркие искры на гребнях
    ctx.fillStyle = 'rgba(226, 240, 226, 0.1)';
    for (let i = 0; i < 10; i += 1) {
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 22, 1.2, 0, 0, TAU);
      ctx.fill();
    }
  });
}

/** Дранка/щепа для крыш и навесов. */
export function shingleTexture(scene, key = 'pvd-shingles') {
  return ensureTexture(scene, key, 512, 512, (ctx, w, h) => {
    const rnd = seeded(107);
    ctx.fillStyle = '#43301e';
    ctx.fillRect(0, 0, w, h);
    const rowH = 32;
    for (let row = 0; row * rowH < h + rowH; row += 1) {
      const y = row * rowH;
      let x = (row % 2) * 34 - 40;
      while (x < w + 46) {
        const ww = 60 + Math.round(rnd() * 32);
        const tone = 0.82 + rnd() * 0.34;
        roundRect(ctx, x, y, ww, rowH + 12, 3);
        ctx.fillStyle = fillGradient(ctx, x, y, ww, rowH + 12, [
          [0, shade('#a3835a', tone)],
          [0.42, shade('#87683f', tone)],
          [0.8, shade('#6b5030', tone)],
          [1, shade('#573f25', tone)],
        ]);
        ctx.fill();
        // мягкая тень под нижней кромкой
        ctx.fillStyle = 'rgba(30, 18, 8, 0.24)';
        ctx.fillRect(x + 2, y + rowH + 7, ww - 4, 4);
        // блик на верхней кромке
        ctx.fillStyle = 'rgba(255, 228, 180, 0.09)';
        ctx.fillRect(x + 4, y + 2, ww - 8, 2);
        // редкие продольные волокна
        ctx.strokeStyle = 'rgba(52, 34, 16, 0.17)';
        ctx.lineWidth = 1;
        for (let k = 0; k < 3; k += 1) {
          const gx = x + 8 + rnd() * (ww - 16);
          ctx.beginPath();
          ctx.moveTo(gx, y + 5);
          ctx.lineTo(gx + rnd() * 5 - 2.5, y + rowH + 3);
          ctx.stroke();
        }
        x += ww - 6;
      }
    }
    // мох и потёртости
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = `rgba(92, 104, 58, ${0.1 + rnd() * 0.14})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 24, 3 + rnd() * 8, rnd() * TAU, 0, TAU);
      ctx.fill();
    }
  });
}

/** Тонирует hex-цвет к заданной яркости. */
function shade(hex, factor) {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((value >> 16) & 0xff) * factor));
  const g = Math.min(255, Math.round(((value >> 8) & 0xff) * factor));
  const b = Math.min(255, Math.round((value & 0xff) * factor));
  return `rgb(${r}, ${g}, ${b})`;
}

/** Утоптанный снег с настом и следами. */
export function snowTexture(scene, key = 'pvd-snow') {
  return ensureTexture(scene, key, 512, 512, (ctx, w, h) => {
    const rnd = seeded(113);
    ctx.fillStyle = fillGradient(ctx, 0, 0, 0, h, [
      [0, '#d8dcd4'],
      [0.5, '#cfd4cc'],
      [1, '#c2c8c0'],
    ]);
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i += 1) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255, 252, 246, 0.35)' : 'rgba(160, 168, 164, 0.22)';
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 12 + rnd() * 50, 5 + rnd() * 20, rnd() * TAU, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(140, 148, 146, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 26; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 8, y + 2, x + 16 + rnd() * 14, y);
      ctx.stroke();
    }
    // тёмные следы и мусор
    for (let i = 0; i < 18; i += 1) {
      ctx.fillStyle = `rgba(90, 92, 88, ${0.08 + rnd() * 0.12})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 3 + rnd() * 8, 2 + rnd() * 4, rnd() * TAU, 0, TAU);
      ctx.fill();
    }
  });
}

/** Старая штукатурка: тёплая, в разводах и мелких трещинах. */
export function plasterTexture(scene, key = 'pvd-plaster', base = '#7a6a55') {
  return ensureTexture(scene, key, 512, 512, (ctx, w, h) => {
    const rnd = seeded(127);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i += 1) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(150, 132, 104, 0.2)' : 'rgba(92, 80, 62, 0.18)';
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 18 + rnd() * 70, 10 + rnd() * 36, rnd() * TAU, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(66, 56, 42, 0.32)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 16; i += 1) {
      let x = rnd() * w;
      let y = rnd() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s += 1) {
        x += rnd() * 18 - 9;
        y += 4 + rnd() * 14;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // потёки
    ctx.strokeStyle = 'rgba(120, 102, 78, 0.18)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 6; i += 1) {
      const x = rnd() * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + rnd() * 8 - 4, h);
      ctx.stroke();
    }
  });
}

/** Мятая глина и земля погреба. */
export function clayTexture(scene, key = 'pvd-clay', base = '#7a5a3d') {
  return ensureTexture(scene, key, 512, 512, (ctx, w, h) => {
    const rnd = seeded(131);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    // мягкие пятна влажной глины
    for (let i = 0; i < 16; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      const rx = 50 + rnd() * 110;
      const ry = 30 + rnd() * 60;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rnd() * Math.PI);
      ctx.scale(1, ry / rx);
      const light = rnd() > 0.5;
      ctx.fillStyle = radial(ctx, 0, 0, 4, rx, [
        [0, light ? 'rgba(168, 134, 94, 0.1)' : 'rgba(62, 44, 28, 0.12)'],
        [1, 'rgba(0, 0, 0, 0)'],
      ]);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // мелкая крупа и камешки в глине
    for (let i = 0; i < 380; i += 1) {
      ctx.fillStyle = rnd() > 0.5
        ? `rgba(52, 38, 24, ${0.05 + rnd() * 0.1})`
        : `rgba(180, 156, 120, ${0.04 + rnd() * 0.09})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 0.7 + rnd() * 2, 0.6 + rnd() * 1.4, rnd() * TAU, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 26; i += 1) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 2 + rnd() * 3.4;
      ctx.fillStyle = 'rgba(44, 32, 20, 0.2)';
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.5, r * 1.2, r * 0.7, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(146, 132, 108, 0.26)';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.7, rnd() * TAU, 0, TAU);
      ctx.fill();
    }
    // корни
    ctx.strokeStyle = 'rgba(96, 74, 44, 0.35)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; i += 1) {
      let x = rnd() * w;
      let y = rnd() * 40;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 6; s += 1) {
        x += rnd() * 14 - 7;
        y += 8 + rnd() * 18;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
}

/** Стол: тёплые доски, резная кромка, контактная тень. */
export function tableTexture(scene, key = 'pvd-table') {
  return ensureTexture(scene, key, 512, 256, (ctx, w, h) => {
    const rnd = seeded(137);
    ctx.fillStyle = 'rgba(18, 10, 5, 0.34)';
    ctx.beginPath();
    ctx.ellipse(256, 214, 214, 20, 0, 0, TAU);
    ctx.fill();
    // столешница
    roundRect(ctx, 24, 96, 464, 58, 10);
    ctx.fillStyle = fillGradient(ctx, 24, 96, 464, 58, [
      [0, '#a97a4d'],
      [0.4, '#91643d'],
      [1, '#744a2a'],
    ]);
    ctx.fill();
    woodGrain(ctx, rnd, 30, 100, 452, 50, true, 12);
    ctx.fillStyle = 'rgba(255, 232, 190, 0.16)';
    ctx.fillRect(30, 98, 452, 4);
    ctx.fillStyle = 'rgba(34, 19, 9, 0.4)';
    ctx.fillRect(30, 150, 452, 5);
    ctx.strokeStyle = 'rgba(46, 26, 12, 0.8)';
    ctx.lineWidth = 2.4;
    roundRect(ctx, 24, 96, 464, 58, 10);
    ctx.stroke();
    // ножки
    for (const x of [70, 404]) {
      ctx.fillStyle = fillGradient(ctx, x, 150, 38, 78, [
        [0, '#7c5130'],
        [1, '#4e2f17'],
      ]);
      ctx.fillRect(x, 150, 38, 78);
      ctx.fillStyle = 'rgba(255, 226, 180, 0.12)';
      ctx.fillRect(x + 5, 150, 6, 78);
      ctx.strokeStyle = 'rgba(44, 25, 11, 0.7)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 150, 38, 78);
    }
  });
}

/** Бочка: клёпки, обручи, тень. */
export function barrelTexture(scene, key = 'pvd-barrel') {
  return ensureTexture(scene, key, 256, 256, (ctx, w, h) => {
    const rnd = seeded(139);
    ctx.fillStyle = 'rgba(16, 9, 4, 0.34)';
    ctx.beginPath();
    ctx.ellipse(128, 226, 92, 16, 0, 0, TAU);
    ctx.fill();
    // корпус
    ctx.beginPath();
    ctx.moveTo(44, 52);
    ctx.quadraticCurveTo(20, 128, 44, 204);
    ctx.lineTo(212, 204);
    ctx.quadraticCurveTo(236, 128, 212, 52);
    ctx.closePath();
    ctx.fillStyle = fillGradient(ctx, 44, 52, 168, 152, [
      [0, '#9a7146'],
      [0.4, '#825c36'],
      [0.8, '#6a4828'],
      [1, '#56381f'],
    ]);
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let x = 52; x < 210; x += 18) {
      ctx.strokeStyle = 'rgba(58, 36, 18, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, 52);
      ctx.quadraticCurveTo(x + (x < 128 ? -4 : 4), 128, x, 204);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 226, 180, 0.1)';
    ctx.fillRect(56, 60, 22, 140);
    ctx.restore();
    ctx.strokeStyle = 'rgba(44, 25, 11, 0.8)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(44, 52);
    ctx.quadraticCurveTo(20, 128, 44, 204);
    ctx.lineTo(212, 204);
    ctx.quadraticCurveTo(236, 128, 212, 52);
    ctx.closePath();
    ctx.stroke();
    // обручи
    for (const [y, ww] of [[74, 168], [128, 180], [182, 170]]) {
      ctx.strokeStyle = '#4c4f52';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(128, y, ww / 2, 9, 0, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220, 224, 224, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(128, y - 2, ww / 2, 9, 0, 0, Math.PI);
      ctx.stroke();
    }
    // верх
    ctx.fillStyle = '#5a3c22';
    ctx.beginPath();
    ctx.ellipse(128, 52, 84, 18, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#3a2414';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

/** Мягкое зерно бумаги: накладывается поверх комнаты в режиме multiply. */
export function grainTexture(scene, key = 'pvd-grain') {
  return ensureTexture(scene, key, 256, 256, (ctx, w, h) => {
    const rnd = seeded(109);
    ctx.fillStyle = '#fbf3e2';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i += 1) {
      const v = 226 + Math.round(rnd() * 28);
      ctx.fillStyle = `rgba(${v}, ${v - 6}, ${v - 16}, ${0.18 + rnd() * 0.3})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    // лёгкие мазки
    ctx.globalAlpha = 0.12;
    for (let i = 0; i < 30; i += 1) {
      ctx.strokeStyle = rnd() > 0.5 ? '#ffffff' : '#b9a583';
      ctx.lineWidth = 2 + rnd() * 5;
      const x = rnd() * w;
      const y = rnd() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 18, y - 4, x + 34 + rnd() * 22, y + 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

/**
 * Единый живописный вечерний слой комнаты: зерно, тёплый грейд,
 * мягкие тени от стен, виньетка и пыль. Вызывается в конце build().
 */
export function paintMood(scene, options = {}) {
  const {
    x = 60, y = 120, width = 1280, height = 760,
    roomWidth = 1400, roomHeight = 960,
    warm = 0xffc078, warmAlpha = 0.12,
    grain = 0.16,
    vignette = 0.42,
    ao = 0.6,
    dustCount = 10,
  } = options;

  grainTexture(scene);
  scene.add
    .tileSprite(x + width / 2, y + height / 2, width, height, 'pvd-grain')
    .setAlpha(grain)
    .setBlendMode('MULTIPLY')
    .setDepth(8390);

  // тёплый грейд: multiply приглушает холодные тона, add даёт свет
  scene.add
    .rectangle(x + width / 2, y + height / 2, width, height, warm, warmAlpha)
    .setBlendMode('MULTIPLY')
    .setDepth(8391);
  scene.add
    .rectangle(x + width / 2, y + height / 2, width, height, 0xffe7bd, warmAlpha * 0.35)
    .setBlendMode('ADD')
    .setDepth(8392);

  if (ao > 0) {
    aoTexture(scene, 'pvd-ao-v', true);
    aoTexture(scene, 'pvd-ao-h', false);
    scene.add.image(x + width / 2, y, 'pvd-ao-v').setOrigin(0.5, 0).setDisplaySize(width, 130).setAlpha(ao).setDepth(8393);
    scene.add.image(x + width / 2, y + height, 'pvd-ao-v').setOrigin(0.5, 1).setFlipY(true).setDisplaySize(width, 90).setAlpha(ao * 0.8).setDepth(8393);
    scene.add.image(x, y + height / 2, 'pvd-ao-h').setOrigin(0, 0.5).setDisplaySize(110, height).setAlpha(ao).setDepth(8393);
    scene.add.image(x + width, y + height / 2, 'pvd-ao-h').setOrigin(1, 0.5).setFlipX(true).setDisplaySize(110, height).setAlpha(ao).setDepth(8393);
  }

  if (vignette > 0) {
    vignetteTexture(scene);
    scene.add
      .image(roomWidth / 2, roomHeight / 2, 'pvd-vignette')
      .setDisplaySize(roomWidth, roomHeight)
      .setAlpha(vignette)
      .setDepth(8500);
  }

  if (dustCount > 0) {
    for (let i = 0; i < dustCount; i += 1) {
      const dx = x + 30 + Math.random() * (width - 60);
      const dy = y + 30 + Math.random() * (height - 60);
      const mote = scene.add.circle(dx, dy, 1 + Math.random() * 1.4, 0xfff0c8, 0.14).setDepth(8394);
      scene.tweens.add({
        targets: mote,
        y: dy - (12 + Math.random() * 26),
        x: dx + (Math.random() * 34 - 17),
        alpha: { from: 0.04, to: 0.18 },
        duration: 4200 + Math.random() * 3800,
        delay: Math.random() * 2600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }
}

/** Половик: овальный, с каймой и ромбами. */
export function rugTexture(scene, key = 'pvd-rug') {
  return ensureTexture(scene, key, 512, 256, (ctx, w, h) => {
    const rnd = seeded(101);
    ctx.save();
    // тень
    ctx.fillStyle = 'rgba(24, 12, 6, 0.35)';
    ctx.beginPath();
    ctx.ellipse(w / 2 + 4, h / 2 + 10, w / 2 - 10, h / 2 - 10, 0, 0, TAU);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w / 2 - 16, h / 2 - 16, 0, 0, TAU);
    ctx.clip();

    ctx.fillStyle = fillGradient(ctx, 0, 0, 0, h, [
      [0, '#76453a'],
      [0.5, '#653a31'],
      [1, '#552e27'],
    ]);
    ctx.fillRect(0, 0, w, h);

    // тканая фактура
    ctx.strokeStyle = 'rgba(255, 226, 184, 0.04)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // кайма
    ctx.strokeStyle = '#b08a5c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w / 2 - 34, h / 2 - 34, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#3c211b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w / 2 - 46, h / 2 - 46, 0, 0, TAU);
    ctx.stroke();

    // ромбы в поле
    const colors = ['#d0a56d', '#8f5a48', '#c9b58a'];
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 7; col += 1) {
        const x = 94 + col * 54 + (row % 2) * 27;
        const y = 74 + row * 54;
        ctx.fillStyle = colors[(row + col) % colors.length];
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y - 10);
        ctx.lineTo(x + 10, y);
        ctx.lineTo(x, y + 10);
        ctx.lineTo(x - 10, y);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // бахрома
    ctx.strokeStyle = '#b98a5a';
    ctx.lineWidth = 2;
    for (let x = 26; x < w - 20; x += 8) {
      if (rnd() > 0.6) continue;
      ctx.beginPath();
      ctx.moveTo(x, h - 30);
      ctx.lineTo(x + (rnd() * 4 - 2), h - 18);
      ctx.stroke();
    }

    // мягкая тень по краю
    ctx.fillStyle = radial(ctx, w / 2, h / 2, w * 0.2, w * 0.62, [
      [0, 'rgba(0,0,0,0)'],
      [1, 'rgba(20,8,4,0.42)'],
    ]);
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  });
}

// ------------------------------------------------------------------ печь

/** Русская печь: белёная кладка, устье с огнём, изразцовая лента. */
export function stoveTexture(scene, key = 'pvd-stove') {
  return ensureTexture(scene, key, 400, 400, (ctx, w, h) => {
    const rnd = seeded(131);

    // контактная тень
    ctx.fillStyle = 'rgba(18, 10, 5, 0.42)';
    ctx.beginPath();
    ctx.ellipse(210, 356, 150, 22, 0, 0, TAU);
    ctx.fill();

    // труба за корпусом
    ctx.fillStyle = fillGradient(ctx, 146, 0, 76, 100, [
      [0, '#c9bba0'],
      [0.5, '#b3a488'],
      [1, '#91816a'],
    ]);
    ctx.fillRect(146, 6, 76, 96);
    ctx.strokeStyle = 'rgba(58, 38, 20, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(146, 6, 76, 96);
    ctx.fillStyle = 'rgba(40, 28, 18, 0.3)';
    ctx.fillRect(212, 6, 10, 96);
    ctx.fillStyle = 'rgba(28, 20, 14, 0.55)';
    ctx.fillRect(146, 6, 76, 10);
    // заслонка
    ctx.fillStyle = '#6f6152';
    ctx.fillRect(140, 2, 88, 10);
    ctx.fillStyle = '#8d8172';
    ctx.fillRect(140, 2, 88, 3);
    ctx.fillStyle = '#4a3f33';
    ctx.fillRect(180, 2, 8, 10);

    // верхняя лежанка (вид сверху-сбоку)
    ctx.beginPath();
    ctx.moveTo(48, 88);
    ctx.lineTo(318, 88);
    ctx.lineTo(364, 118);
    ctx.lineTo(92, 118);
    ctx.closePath();
    ctx.fillStyle = fillGradient(ctx, 48, 88, 316, 30, [
      [0, '#f1e8d2'],
      [0.55, '#e2d5b8'],
      [1, '#c8b795'],
    ]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 36, 18, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // правая боковая грань
    ctx.beginPath();
    ctx.moveTo(318, 88);
    ctx.lineTo(364, 118);
    ctx.lineTo(364, 340);
    ctx.lineTo(318, 350);
    ctx.closePath();
    ctx.fillStyle = fillGradient(ctx, 318, 88, 46, 262, [
      [0, '#b8a685'],
      [0.5, '#a3906f'],
      [1, '#877659'],
    ]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 32, 16, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // корпус (передняя грань)
    roundRect(ctx, 48, 96, 270, 254, 10);
    ctx.fillStyle = fillGradient(ctx, 48, 96, 270, 254, [
      [0, '#ece1c8'],
      [0.4, '#ded0b2'],
      [0.78, '#c3b08d'],
      [1, '#a99270'],
    ]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 36, 18, 0.6)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // кладка
    ctx.save();
    roundRect(ctx, 48, 96, 270, 254, 10);
    ctx.clip();
    ctx.strokeStyle = 'rgba(124, 102, 74, 0.2)';
    ctx.lineWidth = 1.4;
    for (let y = 112; y < 350; y += 24) {
      ctx.beginPath();
      ctx.moveTo(48, y);
      ctx.lineTo(318, y);
      ctx.stroke();
      const off = (y / 24) % 2 === 0 ? 0 : 26;
      for (let x = 58 + off; x < 318; x += 52) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 24);
        ctx.stroke();
      }
    }

    // копоть у устья
    ctx.fillStyle = radial(ctx, 140, 286, 24, 168, [
      [0, 'rgba(54, 36, 22, 0.45)'],
      [1, 'rgba(54, 36, 22, 0)'],
    ]);
    ctx.fillRect(48, 96, 270, 254);

    // трещины
    ctx.strokeStyle = 'rgba(96, 78, 56, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) {
      let x = 240 + rnd() * 60;
      let y = 150 + rnd() * 120;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s += 1) {
        x += rnd() * 14 - 6;
        y += 6 + rnd() * 12;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // изразцовая лента
    ctx.fillStyle = '#ddd2b8';
    ctx.fillRect(60, 126, 246, 24);
    ctx.fillStyle = 'rgba(56, 36, 18, 0.25)';
    ctx.fillRect(60, 146, 246, 4);
    for (let x = 76; x < 300; x += 30) {
      ctx.fillStyle = '#a8c0c1';
      ctx.beginPath();
      ctx.arc(x, 137, 7.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#c9a35f';
      ctx.beginPath();
      ctx.arc(x, 137, 3.2, 0, TAU);
      ctx.fill();
    }

    // устье печи: глубокая арка
    ctx.beginPath();
    ctx.moveTo(98, 320);
    ctx.lineTo(98, 268);
    ctx.quadraticCurveTo(98, 232, 140, 232);
    ctx.quadraticCurveTo(182, 232, 182, 268);
    ctx.lineTo(182, 320);
    ctx.closePath();
    ctx.fillStyle = '#2a1a11';
    ctx.fill();
    ctx.strokeStyle = '#8a6d4e';
    ctx.lineWidth = 5;
    ctx.stroke();

    // внутренняя глубина
    ctx.beginPath();
    ctx.moveTo(110, 318);
    ctx.lineTo(110, 270);
    ctx.quadraticCurveTo(110, 246, 140, 246);
    ctx.quadraticCurveTo(170, 246, 170, 270);
    ctx.lineTo(170, 318);
    ctx.closePath();
    ctx.fillStyle = '#150d08';
    ctx.fill();

    // огонь и поленья
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(110, 318);
    ctx.lineTo(110, 270);
    ctx.quadraticCurveTo(110, 246, 140, 246);
    ctx.quadraticCurveTo(170, 246, 170, 270);
    ctx.lineTo(170, 318);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = radial(ctx, 140, 308, 2, 40, [
      [0, 'rgba(255, 248, 206, 0.98)'],
      [0.35, 'rgba(255, 184, 82, 0.85)'],
      [0.7, 'rgba(226, 106, 32, 0.5)'],
      [1, 'rgba(180, 62, 18, 0)'],
    ]);
    ctx.fillRect(100, 262, 80, 60);
    ctx.fillStyle = '#3a1f12';
    ctx.beginPath();
    ctx.ellipse(140, 312, 26, 6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#5a2f18';
    ctx.beginPath();
    ctx.ellipse(128, 306, 14, 5, 0.3, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(152, 308, 13, 5, -0.25, 0, TAU);
    ctx.fill();
    ctx.restore();

    // шесток
    ctx.fillStyle = '#9a7c56';
    ctx.fillRect(76, 320, 244, 12);
    ctx.fillStyle = 'rgba(255, 232, 190, 0.22)';
    ctx.fillRect(76, 320, 244, 3);
    ctx.fillStyle = 'rgba(42, 26, 12, 0.35)';
    ctx.fillRect(76, 330, 244, 2);

    // чугунок на шестке
    ctx.fillStyle = 'rgba(24, 14, 8, 0.35)';
    ctx.beginPath();
    ctx.ellipse(268, 326, 34, 9, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#33383a';
    ctx.beginPath();
    ctx.ellipse(268, 318, 32, 18, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#454c4f';
    ctx.beginPath();
    ctx.ellipse(268, 308, 28, 14, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#22282b';
    ctx.beginPath();
    ctx.ellipse(268, 306, 22, 10, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(210, 220, 220, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(262, 312, 20, 12, 0, Math.PI * 1.1, Math.PI * 1.7);
    ctx.stroke();

    // рушник на боку
    ctx.fillStyle = '#e0d4bb';
    roundRect(ctx, 274, 170, 34, 120, 3);
    ctx.fill();
    ctx.fillStyle = '#a4463c';
    for (let y = 190; y < 280; y += 16) {
      ctx.fillRect(280, y, 22, 4);
      ctx.fillRect(286, y + 6, 10, 4);
    }
    ctx.fillStyle = 'rgba(46, 28, 14, 0.4)';
    ctx.fillRect(270, 286, 42, 3);

    // лёгкий блик по верху
    ctx.strokeStyle = 'rgba(255, 248, 226, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(58, 102);
    ctx.quadraticCurveTo(180, 92, 312, 102);
    ctx.stroke();
  });
}

// ------------------------------------------------------------------ реквизит

/** Лавка: спинка, сиденье, точёные ножки. */
export function benchTexture(scene, key = 'pvd-bench') {
  return ensureTexture(scene, key, 512, 256, (ctx, w, h) => {
    const rnd = seeded(151);
    ctx.fillStyle = 'rgba(18, 10, 5, 0.35)';
    ctx.beginPath();
    ctx.ellipse(256, 224, 190, 20, 0, 0, TAU);
    ctx.fill();

    // спинка
    roundRect(ctx, 66, 44, 380, 58, 8);
    ctx.fillStyle = fillGradient(ctx, 70, 44, 372, 58, [
      [0, '#a97a4d'],
      [0.4, '#93643d'],
      [1, '#744a2a'],
    ]);
    ctx.fill();
    woodGrain(ctx, rnd, 70, 46, 372, 54, true, 16);
    // мягкая тень под спинкой и контур «как тушью»
    ctx.fillStyle = 'rgba(38, 21, 10, 0.28)';
    ctx.fillRect(72, 94, 368, 8);
    ctx.strokeStyle = 'rgba(46, 26, 12, 0.78)';
    ctx.lineWidth = 2.4;
    roundRect(ctx, 66, 44, 380, 58, 8);
    ctx.stroke();

    // столбики спинки
    ctx.fillStyle = '#7c5130';
    ctx.fillRect(86, 96, 18, 54);
    ctx.fillRect(408, 96, 18, 54);
    ctx.fillStyle = 'rgba(255, 226, 180, 0.18)';
    ctx.fillRect(89, 96, 5, 54);
    ctx.fillRect(411, 96, 5, 54);

    // верх сиденья (вид сверху-сбоку)
    ctx.beginPath();
    ctx.moveTo(60, 124);
    ctx.lineTo(452, 124);
    ctx.lineTo(468, 146);
    ctx.lineTo(46, 146);
    ctx.closePath();
    ctx.fillStyle = fillGradient(ctx, 60, 124, 392, 22, [
      [0, '#c39468'],
      [0.55, '#a97a4d'],
      [1, '#8a5f38'],
    ]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(46, 26, 12, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    woodGrain(ctx, rnd, 64, 126, 384, 18, true, 10);

    // сиденье
    roundRect(ctx, 52, 142, 408, 46, 10);
    ctx.fillStyle = fillGradient(ctx, 52, 142, 408, 46, [
      [0, '#b3855a'],
      [0.5, '#95683f'],
      [1, '#6f4728'],
    ]);
    ctx.fill();
    woodGrain(ctx, rnd, 56, 146, 400, 38, true, 14);
    // передняя кромка сиденья светлее, тень снизу
    ctx.fillStyle = 'rgba(255, 232, 190, 0.16)';
    ctx.fillRect(60, 144, 392, 4);
    ctx.fillStyle = 'rgba(34, 19, 9, 0.4)';
    ctx.fillRect(56, 182, 400, 8);
    ctx.strokeStyle = 'rgba(46, 26, 12, 0.82)';
    ctx.lineWidth = 2.6;
    roundRect(ctx, 52, 142, 408, 46, 10);
    ctx.stroke();

    // ножки
    for (const x of [92, 392]) {
      ctx.fillStyle = fillGradient(ctx, x, 180, 28, 56, [
        [0, '#7c5130'],
        [1, '#563519'],
      ]);
      ctx.fillRect(x, 180, 28, 56);
      ctx.fillStyle = 'rgba(255, 226, 180, 0.14)';
      ctx.fillRect(x + 4, 180, 6, 56);
      ctx.strokeStyle = 'rgba(44, 25, 11, 0.7)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 180, 28, 56);
    }

    // гвозди
    ctx.fillStyle = 'rgba(52, 40, 30, 0.8)';
    for (const x of [118, 394]) {
      ctx.beginPath();
      ctx.arc(x, 72, 2.4, 0, TAU);
      ctx.fill();
    }
  });
}

/** Сундук: доски, железные полосы, замок. */
export function chestTexture(scene, key = 'pvd-chest') {
  return ensureTexture(scene, key, 256, 160, (ctx, w, h) => {
    const rnd = seeded(173);
    ctx.fillStyle = 'rgba(18, 10, 5, 0.35)';
    ctx.beginPath();
    ctx.ellipse(128, 142, 92, 12, 0, 0, TAU);
    ctx.fill();

    // корпус
    roundRect(ctx, 26, 58, 204, 78, 6);
    ctx.fillStyle = fillGradient(ctx, 30, 58, 196, 78, [
      [0, '#8a5630'],
      [0.5, '#744424'],
      [1, '#5a3118'],
    ]);
    ctx.fill();
    woodGrain(ctx, rnd, 32, 62, 192, 70, true, 10);

    // крышка
    roundRect(ctx, 22, 38, 212, 30, 10);
    ctx.fillStyle = fillGradient(ctx, 22, 38, 212, 30, [
      [0, '#9a6438'],
      [0.6, '#7e4c29'],
      [1, '#63381c'],
    ]);
    ctx.fill();
    woodGrain(ctx, rnd, 26, 42, 204, 22, true, 7);

    // железные полосы
    ctx.fillStyle = '#4a4038';
    ctx.fillRect(38, 38, 12, 98);
    ctx.fillRect(206, 38, 12, 98);
    ctx.fillStyle = 'rgba(255, 226, 180, 0.16)';
    ctx.fillRect(40, 40, 3, 94);
    ctx.fillRect(208, 40, 3, 94);

    // замок
    ctx.fillStyle = '#5b5146';
    roundRect(ctx, 110, 92, 36, 30, 4);
    ctx.fill();
    ctx.fillStyle = '#2c2620';
    ctx.beginPath();
    ctx.arc(128, 106, 5, 0, TAU);
    ctx.fill();
    ctx.fillRect(126, 106, 4, 9);

    // тень под крышкой и с правого бока
    ctx.fillStyle = 'rgba(34, 18, 8, 0.34)';
    ctx.fillRect(30, 68, 196, 9);
    ctx.fillStyle = 'rgba(32, 17, 8, 0.26)';
    ctx.fillRect(196, 70, 34, 66);

    // контуры «тушью»: корпус и крышка
    ctx.strokeStyle = 'rgba(42, 23, 10, 0.82)';
    ctx.lineWidth = 2.4;
    roundRect(ctx, 26, 58, 204, 78, 6);
    ctx.stroke();
    roundRect(ctx, 22, 38, 212, 30, 10);
    ctx.stroke();
    // блик по крышке
    ctx.fillStyle = 'rgba(255, 232, 190, 0.16)';
    ctx.fillRect(30, 40, 196, 4);
  });
}

/** Дверь: тёплые доски, железные петли, кольцо. */
export function doorTexture(scene, key = 'pvd-door') {
  return ensureTexture(scene, key, 256, 192, (ctx, w, h) => {
    const rnd = seeded(191);
    ctx.fillStyle = '#1b100a';
    ctx.fillRect(18, 10, 220, 176);

    // доски
    ctx.fillStyle = fillGradient(ctx, 28, 14, 200, 168, [
      [0, '#7d4a28'],
      [0.5, '#63381d'],
      [1, '#4c2914'],
    ]);
    ctx.fillRect(28, 14, 200, 168);
    ctx.strokeStyle = 'rgba(36, 20, 10, 0.6)';
    ctx.lineWidth = 2;
    for (let x = 68; x < 228; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 14);
      ctx.lineTo(x, 182);
      ctx.stroke();
    }
    woodGrain(ctx, rnd, 30, 18, 196, 160, false, 18);

    // петли
    ctx.fillStyle = '#3e352d';
    ctx.fillRect(36, 44, 80, 10);
    ctx.fillRect(36, 138, 80, 10);
    ctx.fillStyle = 'rgba(255, 226, 180, 0.14)';
    ctx.fillRect(38, 46, 76, 3);

    // кольцо
    ctx.strokeStyle = '#4a3f34';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(196, 100, 10, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#2c241d';
    ctx.beginPath();
    ctx.arc(196, 88, 4, 0, TAU);
    ctx.fill();

    // тёплый свет из-под двери
    ctx.fillStyle = 'rgba(255, 196, 116, 0.16)';
    ctx.fillRect(30, 178, 196, 6);
  });
}

/** Корзина с полотенцами. */
export function basketTexture(scene, key = 'pvd-basket') {
  return ensureTexture(scene, key, 128, 128, (ctx, w, h) => {
    const rnd = seeded(211);
    ctx.fillStyle = 'rgba(18, 10, 5, 0.3)';
    ctx.beginPath();
    ctx.ellipse(64, 106, 46, 9, 0, 0, TAU);
    ctx.fill();

    // полотенца внутри
    ctx.fillStyle = '#e2d6bd';
    roundRect(ctx, 34, 30, 60, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#cbbfa4';
    roundRect(ctx, 46, 40, 36, 24, 6);
    ctx.fill();
    ctx.strokeStyle = '#9a8a6c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(48, 48);
    ctx.lineTo(80, 48);
    ctx.stroke();

    // плетёный корпус
    ctx.beginPath();
    ctx.ellipse(64, 68, 42, 38, 0, 0, TAU);
    ctx.fillStyle = fillGradient(ctx, 22, 30, 84, 76, [
      [0, '#c39a5c'],
      [0.5, '#a97f45'],
      [1, '#7f5a2c'],
    ]);
    ctx.fill();

    // прутья
    ctx.strokeStyle = 'rgba(92, 62, 28, 0.55)';
    ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(64 + i * 12, 34);
      ctx.quadraticCurveTo(64 + i * 16, 68, 64 + i * 10, 102);
      ctx.stroke();
    }
    for (let y = 46; y < 102; y += 12) {
      ctx.beginPath();
      ctx.ellipse(64, y, 42 - Math.abs(y - 68) * 0.2, 6, 0, 0, TAU);
      ctx.stroke();
    }

    // тень на правом боку и контур корпуса
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(64, 68, 42, 38, 0, 0, TAU);
    ctx.clip();
    ctx.fillStyle = 'rgba(58, 36, 14, 0.3)';
    ctx.fillRect(78, 30, 30, 76);
    ctx.restore();
    ctx.strokeStyle = 'rgba(48, 28, 11, 0.78)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(64, 68, 42, 38, 0, 0, TAU);
    ctx.stroke();

    // обод
    ctx.strokeStyle = '#d9b478';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(64, 34, 38, 9, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(56, 32, 12, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(64, 34, 39.5, 10.5, 0, 0, TAU);
    ctx.stroke();

    // полотенца лежат в корзине: видно только верх
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(64, 39, 34, 9, 0, 0, TAU);
    ctx.clip();
    ctx.fillStyle = '#ece2ca';
    ctx.beginPath();
    ctx.ellipse(58, 39, 26, 8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ded2b6';
    ctx.beginPath();
    ctx.ellipse(74, 41, 20, 7, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(122, 102, 72, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(44, 38);
    ctx.quadraticCurveTo(62, 34, 82, 39);
    ctx.stroke();
    ctx.restore();
    // передний край обода поверх ткани
    ctx.strokeStyle = '#c99f60';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(64, 38, 34, 9, 0, 0, Math.PI);
    ctx.stroke();

    // ручки
    ctx.strokeStyle = 'rgba(96, 66, 30, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(22, 56, 16, Math.PI * 0.55, Math.PI * 1.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(106, 56, 16, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();

    if (rnd() > 0) {
      ctx.strokeStyle = 'rgba(255, 238, 200, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(60, 66, 30, 30, 0, Math.PI * 0.9, Math.PI * 1.5);
      ctx.stroke();
    }
  });
}

/** Таз: лужёный металл с молочной поверхностью. */
export function basinTexture(scene, key = 'pvd-basin') {
  return ensureTexture(scene, key, 256, 128, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(18, 10, 5, 0.3)';
    ctx.beginPath();
    ctx.ellipse(128, 104, 104, 14, 0, 0, TAU);
    ctx.fill();

    ctx.fillStyle = fillGradient(ctx, 24, 30, 208, 70, [
      [0, '#a8adb0'],
      [0.5, '#8b9298'],
      [1, '#666d73'],
    ]);
    ctx.beginPath();
    ctx.ellipse(128, 70, 104, 44, 0, 0, TAU);
    ctx.fill();

    ctx.fillStyle = fillGradient(ctx, 40, 40, 176, 50, [
      [0, '#6f7f86'],
      [1, '#465a63'],
    ]);
    ctx.beginPath();
    ctx.ellipse(128, 66, 88, 34, 0, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = 'rgba(235, 242, 240, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(128, 70, 104, 44, 0, 0, TAU);
    ctx.stroke();
    // тёмный контур и тень внутри
    ctx.strokeStyle = 'rgba(38, 40, 42, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(128, 70, 104, 44, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20, 26, 28, 0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(128, 72, 88, 34, 0, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();

    // блики
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(118, 60, 70, 26, 0, Math.PI * 1.05, Math.PI * 1.55);
    ctx.stroke();
  });
}

/** Крынка: синяя глазурь, белая завязка. */
export function jugTexture(scene, key = 'pvd-jug') {
  return ensureTexture(scene, key, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(18, 10, 5, 0.28)';
    ctx.beginPath();
    ctx.ellipse(66, 114, 28, 6, 0, 0, TAU);
    ctx.fill();

    // тело
    ctx.beginPath();
    ctx.ellipse(64, 78, 28, 32, 0, 0, TAU);
    ctx.fillStyle = fillGradient(ctx, 36, 46, 56, 64, [
      [0, '#7ea3cf'],
      [0.45, '#5a82b4'],
      [1, '#3c5f90'],
    ]);
    ctx.fill();
    // тень справа и контур
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(64, 78, 28, 32, 0, 0, TAU);
    ctx.clip();
    ctx.fillStyle = 'rgba(24, 40, 66, 0.3)';
    ctx.fillRect(76, 46, 20, 64);
    ctx.restore();
    ctx.strokeStyle = 'rgba(26, 40, 62, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(64, 78, 28, 32, 0, 0, TAU);
    ctx.stroke();

    // горло и венчик
    ctx.fillStyle = '#4a6f9f';
    ctx.fillRect(54, 40, 20, 18);
    ctx.beginPath();
    ctx.ellipse(64, 40, 13, 6, 0, 0, TAU);
    ctx.fillStyle = '#3c5f90';
    ctx.fill();

    // белая завязка
    ctx.fillStyle = '#eee9d8';
    ctx.beginPath();
    ctx.ellipse(64, 38, 16, 7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#d9d2bc';
    ctx.fillRect(50, 34, 8, 10);
    ctx.fillRect(70, 34, 8, 10);
    ctx.fillStyle = '#f8f5ea';
    ctx.beginPath();
    ctx.arc(64, 34, 4, 0, TAU);
    ctx.fill();

    // глазурь и блик
    ctx.fillStyle = 'rgba(214, 236, 255, 0.28)';
    for (const [x, y, r] of [[52, 62, 2.2], [58, 88, 1.6], [72, 74, 1.8], [66, 98, 1.4]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(240, 250, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(46, 74);
    ctx.quadraticCurveTo(50, 52, 62, 48);
    ctx.stroke();

    // растительный узор
    ctx.strokeStyle = 'rgba(235, 245, 255, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(58, 92);
    ctx.quadraticCurveTo(64, 84, 70, 92);
    ctx.moveTo(64, 92);
    ctx.lineTo(64, 100);
    ctx.stroke();
  });
}

/** Ведро у печи. */
export function bucketTexture(scene, key = 'pvd-bucket') {
  return ensureTexture(scene, key, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(18, 10, 5, 0.3)';
    ctx.beginPath();
    ctx.ellipse(64, 112, 30, 7, 0, 0, TAU);
    ctx.fill();

    ctx.fillStyle = fillGradient(ctx, 36, 36, 56, 70, [
      [0, '#a9afb2'],
      [0.5, '#868d90'],
      [1, '#5e6568'],
    ]);
    ctx.beginPath();
    ctx.moveTo(40, 42);
    ctx.lineTo(46, 104);
    ctx.quadraticCurveTo(64, 112, 82, 104);
    ctx.lineTo(88, 42);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#6a7478';
    ctx.beginPath();
    ctx.ellipse(64, 42, 24, 8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#41565e';
    ctx.beginPath();
    ctx.ellipse(64, 42, 18, 5.5, 0, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = 'rgba(240, 245, 245, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(44, 48);
    ctx.lineTo(49, 98);
    ctx.stroke();

    ctx.strokeStyle = '#4a5255';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(64, 40, 24, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  });
}

/** Рубаха: лён, складки, красная вышивка по подолу. */
export function clothTexture(scene, key, base, trim = '#a4463c') {
  return ensureTexture(scene, key, 128, 256, (ctx, w, h) => {
    const rnd = seeded(311);

    const body = () => {
      ctx.beginPath();
      ctx.moveTo(38, 34);
      ctx.lineTo(90, 34);
      ctx.quadraticCurveTo(100, 74, 98, 124);
      ctx.lineTo(96, 226);
      ctx.quadraticCurveTo(64, 244, 32, 226);
      ctx.lineTo(30, 124);
      ctx.quadraticCurveTo(28, 74, 38, 34);
      ctx.closePath();
    };
    const sleeveL = () => {
      ctx.beginPath();
      ctx.moveTo(40, 38);
      ctx.quadraticCurveTo(14, 42, 8, 62);
      ctx.lineTo(9, 96);
      ctx.quadraticCurveTo(12, 112, 24, 114);
      ctx.quadraticCurveTo(40, 108, 43, 86);
      ctx.lineTo(43, 52);
      ctx.closePath();
    };
    const sleeveR = () => {
      ctx.beginPath();
      ctx.moveTo(88, 38);
      ctx.quadraticCurveTo(114, 42, 120, 62);
      ctx.lineTo(119, 96);
      ctx.quadraticCurveTo(116, 112, 104, 114);
      ctx.quadraticCurveTo(88, 108, 85, 86);
      ctx.lineTo(85, 52);
      ctx.closePath();
    };

    // силуэт
    ctx.fillStyle = base;
    for (const shape of [sleeveL, sleeveR, body]) {
      shape();
      ctx.fill();
    }

    // лёгкая тканая фактура
    ctx.save();
    body();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 250, 234, 0.05)';
    ctx.lineWidth = 1;
    for (let y = 38; y < 240; y += 3) {
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(100, y + 1);
      ctx.stroke();
    }
    // тень справа и под рукавами
    ctx.fillStyle = 'rgba(72, 52, 30, 0.16)';
    ctx.fillRect(84, 34, 16, 210);
    ctx.fillStyle = 'rgba(72, 52, 30, 0.12)';
    ctx.fillRect(30, 204, 68, 40);
    // складки
    ctx.strokeStyle = 'rgba(70, 52, 32, 0.32)';
    ctx.lineWidth = 2;
    for (const x of [42, 56, 72, 86]) {
      ctx.beginPath();
      ctx.moveTo(x, 44);
      ctx.quadraticCurveTo(x + 3, 132, x - 2, 226);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 252, 236, 0.35)';
    ctx.lineWidth = 1.6;
    for (const x of [49, 65, 80]) {
      ctx.beginPath();
      ctx.moveTo(x, 46);
      ctx.quadraticCurveTo(x + 2, 132, x - 1, 222);
      ctx.stroke();
    }
    // подол с вышивкой
    ctx.fillStyle = trim;
    ctx.fillRect(28, 212, 72, 11);
    ctx.fillStyle = '#efe2c2';
    for (let x = 34; x < 98; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 217);
      ctx.lineTo(x + 5, 211);
      ctx.lineTo(x + 10, 217);
      ctx.lineTo(x + 5, 223);
      ctx.closePath();
      ctx.fill();
    }
    // заплатка
    ctx.fillStyle = 'rgba(120, 86, 48, 0.32)';
    roundRect(ctx, 62, 116, 22, 18, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 40, 22, 0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, 62, 116, 22, 18, 3);
    ctx.stroke();
    ctx.restore();

    // ворот
    ctx.fillStyle = 'rgba(62, 46, 28, 0.55)';
    ctx.beginPath();
    ctx.ellipse(64, 36, 12, 6, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 250, 232, 0.2)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(64, 37, 13, 6.5, 0, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();

    // контур силуэта
    ctx.strokeStyle = 'rgba(58, 40, 22, 0.6)';
    ctx.lineWidth = 2;
    for (const shape of [sleeveL, sleeveR, body]) {
      shape();
      ctx.stroke();
    }

    // редкие узелки ткани
    ctx.fillStyle = 'rgba(64, 46, 28, 0.2)';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(38 + rnd() * 50, 60 + rnd() * 150, 1.4, 0, TAU);
      ctx.fill();
    }
  });
}

// ------------------------------------------------------------------ окно и свет

/** Небо за окном: рассвет, дальний лес. */
export function windowSkyTexture(scene, key = 'pvd-window-sky') {
  return ensureTexture(scene, key, 256, 128, (ctx, w, h) => {
    const rnd = seeded(241);
    ctx.fillStyle = fillGradient(ctx, 0, 0, 0, h, [
      [0, '#a9c8dd'],
      [0.45, '#cfe0e4'],
      [0.72, '#f2dfb9'],
      [1, '#e8c790'],
    ]);
    ctx.fillRect(0, 0, w, h);

    // облака
    ctx.fillStyle = 'rgba(255, 250, 238, 0.5)';
    for (let i = 0; i < 5; i += 1) {
      const x = rnd() * w;
      const y = 12 + rnd() * 36;
      ctx.beginPath();
      ctx.ellipse(x, y, 26 + rnd() * 26, 7 + rnd() * 5, 0, 0, TAU);
      ctx.fill();
    }

    // дальний лес
    ctx.fillStyle = '#7e9a73';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    for (let x = 0; x <= w; x += 18) {
      ctx.lineTo(x, h * 0.62 - Math.sin(x * 0.08) * 8 - rnd() * 6);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#6f8765';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.74);
    for (let x = 0; x <= w; x += 14) {
      ctx.lineTo(x, h * 0.74 - Math.sin(x * 0.12 + 2) * 5);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // солнце
    ctx.fillStyle = radial(ctx, 198, 30, 2, 34, [
      [0, 'rgba(255, 250, 220, 0.95)'],
      [0.4, 'rgba(255, 226, 150, 0.5)'],
      [1, 'rgba(255, 210, 120, 0)'],
    ]);
    ctx.fillRect(160, 0, 80, 80);
  });
}

/** Мягкая тень у стен: линейный градиент от тёмного к прозрачному. */
export function aoTexture(scene, key = 'pvd-ao-v', vertical = true) {
  return ensureTexture(scene, key, 128, 128, (ctx) => {
    const gradient = vertical
      ? ctx.createLinearGradient(0, 0, 0, 128)
      : ctx.createLinearGradient(0, 0, 128, 0);
    gradient.addColorStop(0, 'rgba(14, 7, 2, 0.62)');
    gradient.addColorStop(0.35, 'rgba(14, 7, 2, 0.3)');
    gradient.addColorStop(1, 'rgba(14, 7, 2, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

/** Мягкое радиальное свечение. */
export function glowTexture(scene, key = 'pvd-glow', color = '255, 226, 160') {
  return ensureTexture(scene, key, 256, 256, (ctx) => {
    ctx.fillStyle = radial(ctx, 128, 128, 0, 128, [
      [0, `rgba(${color}, 0.9)`],
      [0.35, `rgba(${color}, 0.34)`],
      [0.7, `rgba(${color}, 0.08)`],
      [1, `rgba(${color}, 0)`],
    ]);
    ctx.fillRect(0, 0, 256, 256);
  });
}

/** Виньетка по краям комнаты. */
export function vignetteTexture(scene, key = 'pvd-vignette') {
  return ensureTexture(scene, key, 512, 512, (ctx) => {
    ctx.fillStyle = radial(ctx, 256, 256, 150, 360, [
      [0, 'rgba(16, 8, 3, 0)'],
      [0.65, 'rgba(16, 8, 3, 0.16)'],
      [1, 'rgba(16, 8, 3, 0.62)'],
    ]);
    ctx.fillRect(0, 0, 512, 512);
  });
}

/** Тканевая занавеска. */
export function curtainTexture(scene, key = 'pvd-curtain') {
  return ensureTexture(scene, key, 128, 256, (ctx, w, h) => {
    ctx.fillStyle = fillGradient(ctx, 0, 0, w, 0, [
      [0, '#c7b48e'],
      [0.35, '#b8a37c'],
      [0.7, '#a08a64'],
      [1, '#8a7452'],
    ], false);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(w - 4, 0);
    ctx.lineTo(w - 14, h);
    ctx.quadraticCurveTo(w / 2, h - 16, 14, h);
    ctx.closePath();
    ctx.fill();

    // складки
    ctx.strokeStyle = 'rgba(70, 52, 32, 0.3)';
    ctx.lineWidth = 3;
    for (let x = 24; x < w - 12; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 6);
      ctx.quadraticCurveTo(x + 4, h / 2, x - 4, h - 10);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 248, 226, 0.28)';
    ctx.lineWidth = 2;
    for (let x = 34; x < w - 12; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 6);
      ctx.quadraticCurveTo(x + 4, h / 2, x - 4, h - 10);
      ctx.stroke();
    }

    // орнамент
    ctx.strokeStyle = 'rgba(164, 70, 60, 0.55)';
    ctx.lineWidth = 2;
    for (let y = 42; y < h - 20; y += 40) {
      ctx.beginPath();
      ctx.moveTo(30, y);
      ctx.lineTo(44, y + 14);
      ctx.lineTo(30, y + 28);
      ctx.lineTo(16, y + 14);
      ctx.closePath();
      ctx.stroke();
    }
  });
}

// ------------------------------------------------------------------ сборка избы

/**
 * Рисует всю избу Агафьи в живописном стиле.
 * Возвращает refs, которые ожидают катсцены (`basin`, `jug`, `shirts`, …).
 */
export function paintIzba(scene, W, H) {
  const refs = {};

  // фон и пол
  scene.add.rectangle(W / 2, H / 2, W, H, 0x120b06).setDepth(-600);
  woodFloorTexture(scene);
  scene.add.tileSprite(700, 500, 1280, 760, 'pvd-floor').setTint(0xffe2c0).setDepth(-500);

  // тень у стен
  const shade = scene.add.graphics().setDepth(-499);
  shade.fillStyle(0x241407, 0.35);
  shade.fillRect(60, 120, 1280, 34);
  shade.fillRect(60, 828, 1280, 52);
  shade.fillStyle(0x180d05, 0.24);
  shade.fillRect(60, 120, 26, 760);
  shade.fillRect(1314, 120, 26, 760);
  shade.lineStyle(2, 0x2c1d12, 0.7);
  shade.strokeRect(60, 120, 1280, 760);

  // половик
  rugTexture(scene);
  scene.add.image(690, 700, 'pvd-rug').setDisplaySize(440, 230).setDepth(-300);

  // общий тёплый свет: из окна и от печи
  glowTexture(scene);
  const dayLight = scene.add
    .image(960, 540, 'pvd-glow')
    .setDisplaySize(1040, 780)
    .setTint(0xffcf8a)
    .setAlpha(0.1)
    .setBlendMode('ADD')
    .setDepth(-290);
  scene.tweens.add({
    targets: dayLight,
    alpha: { from: 0.07, to: 0.13 },
    duration: 4200,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  scene.add
    .image(300, 420, 'pvd-glow')
    .setDisplaySize(620, 520)
    .setTint(0xff9a4a)
    .setAlpha(0.07)
    .setBlendMode('ADD')
    .setDepth(-289);

  // плинтусы вдоль стен
  const base = scene.add.graphics().setDepth(-280);
  base.fillStyle(0x3a2414, 1);
  base.fillRect(60, 118, 1280, 12);
  base.fillStyle(0x74482a, 1);
  base.fillRect(60, 118, 1280, 3);
  base.fillStyle(0x2a180c, 0.7);
  base.fillRect(60, 128, 1280, 5);
  base.fillStyle(0x3a2414, 1);
  base.fillRect(60, 866, 1280, 14);
  base.fillStyle(0x6d4527, 1);
  base.fillRect(60, 866, 1280, 3);
  base.fillStyle(0x1c1008, 0.7);
  base.fillRect(60, 877, 1280, 3);

  // мягкие тени от стен на пол
  aoTexture(scene, 'pvd-ao-v', true);
  aoTexture(scene, 'pvd-ao-h', false);
  scene.add.image(700, 126, 'pvd-ao-v').setOrigin(0.5, 0).setDisplaySize(1280, 180).setAlpha(0.85).setDepth(-295);
  scene.add.image(700, 866, 'pvd-ao-v').setOrigin(0.5, 1).setFlipY(true).setDisplaySize(1280, 120).setAlpha(0.6).setDepth(-295);
  scene.add.image(64, 470, 'pvd-ao-h').setOrigin(0, 0.5).setDisplaySize(140, 760).setAlpha(0.8).setDepth(-295);
  scene.add.image(1336, 470, 'pvd-ao-h').setOrigin(1, 0.5).setFlipX(true).setDisplaySize(140, 760).setAlpha(0.8).setDepth(-295);

  // следы жизни на полу: пятна, царапины, соломинки
  drawFloorDetails(scene);

  // верхняя бревенчатая стена
  logWallTexture(scene);
  scene.add.tileSprite(W / 2, 62, W, 124, 'pvd-logs').setDepth(110);
  // балка
  const beam = scene.add.graphics().setDepth(112);
  beam.fillStyle(0x4d3019, 1);
  beam.fillRect(0, 112, W, 16);
  beam.fillStyle(0x74482a, 1);
  beam.fillRect(0, 112, W, 5);
  beam.fillStyle(0x2a180c, 0.6);
  beam.fillRect(0, 124, W, 4);

  // боковые и нижняя стены
  plankWallTexture(scene);
  scene.add.tileSprite(30, H / 2, 60, H, 'pvd-planks').setTint(0x8a7056).setDepth(112);
  scene.add.tileSprite(W - 30, H / 2, 60, H, 'pvd-planks').setTint(0x8a7056).setDepth(112);
  scene.add.tileSprite(700, 900, W, 120, 'pvd-planks').setTint(0x7d624a).setDepth(112);
  const baseShade = scene.add.rectangle(700, 900, W, 120, 0x140b05, 0.22).setDepth(113);

  // окно: небо и дальний двор из старых ассетов
  windowSkyTexture(scene);
  scene.add.image(1080, 64, 'pvd-window-sky').setDisplaySize(240, 92).setDepth(118);
  const maskShape = scene.make.graphics({ x: 0, y: 0, add: false });
  maskShape.fillStyle(0xffffff, 1).fillRect(960, 18, 240, 92);
  const mask = maskShape.createGeometryMask();
  const view = [
    { key: 'style-window-fence', x: 1092, y: 104, width: 196, height: 168, depth: 118.2 },
    { key: 'style-window-house', x: 1018, y: 56, width: 108, height: 84, depth: 118.3 },
    { key: 'style-window-tree', x: 1164, y: 58, width: 122, height: 84, depth: 118.4 },
    { key: 'style-bush', x: 984, y: 92, width: 62, height: 42, depth: 118.5 },
  ];
  for (const item of view) {
    if (!scene.textures.exists(item.key)) continue;
    scene.add
      .image(item.x, item.y, item.key)
      .setDisplaySize(item.width, item.height)
      .setDepth(item.depth)
      .setMask(mask);
  }
  scene.events.once('shutdown', () => maskShape.destroy());

  // стекло и рама
  const glass = scene.add.graphics().setDepth(120);
  glass.fillStyle(0xd8ecf2, 0.08);
  glass.fillRect(960, 18, 240, 92);
  glass.lineStyle(2, 0xffffff, 0.2);
  glass.lineBetween(1030, 18, 1000, 110);
  glass.lineBetween(1056, 18, 1026, 110);
  glass.lineBetween(1110, 18, 1090, 110);
  glass.lineStyle(1, 0xffffff, 0.14);
  glass.lineBetween(960, 70, 1200, 66);

  const frame = scene.add.graphics().setDepth(121);
  frame.fillStyle(0x5a3a20, 1);
  frame.fillRect(944, 8, 272, 12);
  frame.fillRect(944, 106, 272, 12);
  frame.fillRect(944, 8, 16, 110);
  frame.fillRect(1200, 8, 16, 110);
  frame.fillStyle(0x7d5330, 1);
  frame.fillRect(958, 16, 244, 4);
  frame.fillRect(958, 20, 4, 88);
  frame.fillRect(1198, 20, 4, 88);
  frame.fillStyle(0x3a2414, 1);
  frame.fillRect(1078, 20, 8, 88);
  frame.fillRect(959, 62, 242, 7);
  frame.fillStyle(0x9a6b40, 0.85);
  frame.fillRect(958, 16, 244, 2);

  // подоконник
  const sill = scene.add.graphics().setDepth(122);
  sill.fillStyle(0x6d4527, 1);
  sill.fillRect(934, 110, 292, 14);
  sill.fillStyle(0xa9784a, 1);
  sill.fillRect(934, 110, 292, 4);
  sill.fillStyle(0x3a2414, 0.55);
  sill.fillRect(934, 121, 292, 3);
  sill.fillStyle(0x2a180c, 0.35);
  sill.fillRect(934, 124, 292, 4);

  // занавески
  curtainTexture(scene);
  scene.add.image(952, 10, 'pvd-curtain').setDisplaySize(62, 150).setOrigin(0.5, 0).setDepth(123);
  scene.add.image(1210, 10, 'pvd-curtain').setDisplaySize(62, 150).setOrigin(0.5, 0).setFlipX(true).setDepth(123);

  // свет из окна
  const shaft = scene.add.graphics().setDepth(-280);
  shaft.fillStyle(0xffe3a8, 0.07);
  shaft.fillTriangle(962, 120, 1198, 120, 744, 660);
  shaft.fillStyle(0xffedc0, 0.05);
  shaft.fillTriangle(990, 120, 1170, 120, 840, 580);
  glowTexture(scene);
  const pool = scene.add
    .image(930, 520, 'pvd-glow')
    .setDisplaySize(560, 320)
    .setTint(0xffd79a)
    .setAlpha(0.16)
    .setBlendMode('ADD')
    .setDepth(-279);
  scene.tweens.add({
    targets: pool,
    alpha: { from: 0.1, to: 0.2 },
    duration: 3200,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });

  // печь
  stoveTexture(scene);
  scene.add.image(240, 265, 'pvd-stove').setDisplaySize(320, 320).setDepth(330);
  const fire = scene.add
    .image(186, 334, 'pvd-glow')
    .setDisplaySize(96, 72)
    .setTint(0xffa24a)
    .setAlpha(0.55)
    .setBlendMode('ADD')
    .setDepth(332);
  scene.tweens.add({
    targets: fire,
    alpha: { from: 0.34, to: 0.66 },
    scaleX: { from: 0.94, to: 1.05 },
    scaleY: { from: 0.9, to: 1.02 },
    duration: 900 + Math.random() * 500,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  label(scene, 240, 400, 'печь', { color: '#eadcc2', alpha: 0.34, depth: 340 });

  // лавка: живописный ассет из «Кота-Баюна», с мягкой тенью
  if (scene.textures.exists('style-bench')) {
    scene.add.ellipse(215, 662, 232, 36, 0x170d05, 0.34).setDepth(618);
    scene.add.image(215, 566, 'style-bench').setDisplaySize(240, 216).setDepth(625);
  } else {
    benchTexture(scene);
    scene.add.image(470, 600, 'pvd-bench').setDisplaySize(300, 150).setDepth(625);
  }
  label(scene, 215, 682, 'лавка', { color: '#eadcc2', alpha: 0.3, depth: 626 });

  // сундук
  chestTexture(scene);
  scene.add.ellipse(200, 862, 198, 34, 0x170d05, 0.34).setDepth(780);
  scene.add.image(200, 790, 'pvd-chest').setDisplaySize(190, 120).setDepth(790);
  label(scene, 200, 858, 'сундук', { color: '#eadcc2', alpha: 0.3, depth: 794 });

  // ящик яблок у стены
  if (scene.textures.exists('style-apples')) {
    scene.add.ellipse(980, 824, 104, 24, 0x170d05, 0.3).setDepth(798);
    scene.add.image(980, 776, 'style-apples').setDisplaySize(100, 83).setDepth(800);
  }

  // дверь
  doorTexture(scene);
  scene.add.image(1190, 878, 'pvd-door').setDisplaySize(172, 129).setDepth(4000);
  label(scene, 1190, 902, 'дверь', { color: '#f0e2cc', alpha: 0.45, size: 13, depth: 4004 });

  // полка
  drawShelf(scene);

  // рубахи
  buildShirts(scene, refs);

  // крынка на верёвке, над тазом
  buildJug(scene, refs);

  // таз
  basinTexture(scene);
  scene.add.ellipse(540, 736, 154, 36, 0x170d05, 0.34).setDepth(725);
  refs.basin = scene.add.container(540, 706).setDepth(730);
  refs.basin.add(scene.add.image(0, 0, 'pvd-basin').setDisplaySize(140, 70));
  refs.basinMilk = scene.add.ellipse(0, -4, 96, 40, 0xf4f1e4, 0).setVisible(false);
  refs.basin.add(refs.basinMilk);
  label(scene, 540, 754, 'таз', { color: '#eadcc2', alpha: 0.3, depth: 741 });

  // корзина
  basketTexture(scene);
  scene.add.ellipse(380, 564, 122, 32, 0x170d05, 0.34).setDepth(555);
  refs.basket = scene.add.container(380, 512).setDepth(558);
  refs.basket.add(scene.add.image(0, 0, 'pvd-basket').setDisplaySize(110, 110));
  label(scene, 380, 572, 'корзина', { color: '#eadcc2', alpha: 0.3, depth: 560 });

  // ведро у печи
  bucketTexture(scene);
  scene.add.image(420, 372, 'pvd-bucket').setDisplaySize(62, 62).setDepth(370);

  // ветка ягод под балкой и букет на подоконнике
  if (scene.textures.exists('style-berries')) {
    const twine = scene.add.graphics().setDepth(125);
    twine.lineStyle(2, 0x6d5a3a, 0.9);
    twine.lineBetween(952, 126, 952, 136);
    scene.add.image(952, 156, 'style-berries').setDisplaySize(86, 56).setDepth(126);
  }
  if (scene.textures.exists('style-flowers')) {
    scene.add.image(1024, 118, 'style-flowers').setDisplaySize(42, 38).setDepth(132);
  }

  // сухие травы под балкой
  drawHerbs(scene);

  // пыль и виньетка
  vignetteTexture(scene);
  scene.add
    .image(700, 480, 'pvd-vignette')
    .setDisplaySize(W, H)
    .setAlpha(0.55)
    .setDepth(8500);

  return refs;
}

function drawFloorDetails(scene) {
  const rnd = seeded(401);
  const g = scene.add.graphics().setDepth(-494);

  // выцветшие и затёртые места
  g.fillStyle(0xffe3b8, 0.05);
  g.fillEllipse(840, 470, 380, 200);
  g.fillEllipse(360, 740, 300, 160);
  g.fillStyle(0x241305, 0.06);
  g.fillEllipse(560, 330, 320, 150);
  g.fillEllipse(1160, 760, 260, 120);

  // царапины и трещинки
  g.lineStyle(1, 0x2f1a0c, 0.16);
  for (let i = 0; i < 22; i += 1) {
    const x = 120 + rnd() * 1160;
    const y = 180 + rnd() * 650;
    const len = 10 + rnd() * 46;
    g.lineBetween(x, y, x + (rnd() * 8 - 4), y + len);
  }

  // мелкий сор у печи и у двери
  g.fillStyle(0xc9a55e, 0.18);
  for (let i = 0; i < 26; i += 1) {
    const x = 330 + rnd() * 120;
    const y = 430 + rnd() * 90;
    g.fillEllipse(x, y, 1.6 + rnd() * 2, 1.2);
  }
  g.fillStyle(0xb99a63, 0.14);
  for (let i = 0; i < 18; i += 1) {
    g.fillEllipse(1080 + rnd() * 120, 760 + rnd() * 70, 1.6 + rnd() * 2, 1.2);
  }
}

function drawShelf(scene) {
  const g = scene.add.graphics().setDepth(120);
  // кронштейны
  g.fillStyle(0x4a2e17, 1);
  g.fillRect(672, 194, 12, 26);
  g.fillRect(896, 194, 12, 26);
  // доска
  g.fillStyle(0x6d4527, 1);
  g.fillRect(665, 188, 250, 14);
  g.fillStyle(0x9a6b40, 1);
  g.fillRect(665, 188, 250, 4);
  g.fillStyle(0x3a2414, 0.7);
  g.fillRect(665, 200, 250, 4);

  // банки и крынки
  const jars = [
    { x: 700, y: 178, w: 22, h: 32, color: '#d8c9a8', lid: '#7a4a2a' },
    { x: 740, y: 180, w: 18, h: 28, color: '#9fb2a0', lid: '#5a4530' },
    { x: 846, y: 178, w: 20, h: 32, color: '#c08f6a', lid: '#6b4527' },
    { x: 878, y: 182, w: 16, h: 24, color: '#d9c9a0', lid: '#5a4530' },
  ];
  for (const jar of jars) {
    const x = jar.x;
    const y = jar.y;
    const w = jar.w;
    const h = jar.h;
    g.fillStyle(0x3a2a1c, 0.25);
    g.fillEllipse(x, y + h / 2 + 2, w + 4, 6);
    g.fillStyle(PhaserColor(jar.color), 1);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 5);
    g.fillStyle(0xffffff, 0.18);
    g.fillRect(x - w / 2 + 3, y - h / 2 + 3, 3, h - 8);
    g.fillStyle(PhaserColor(jar.lid), 1);
    g.fillRect(x - w / 2 - 1, y - h / 2 - 4, w + 2, 5);
    g.fillStyle(0x2c1c10, 0.35);
    g.fillRect(x - w / 2 + 2, y + h / 2 - 3, w - 4, 3);
  }
  label(scene, 790, 220, 'полка', { color: '#f0e2cc', alpha: 0.3, depth: 126 });
}

function drawHerbs(scene) {
  const g = scene.add.graphics().setDepth(114);
  for (const [x, sway] of [[560, 1], [612, -1], [1245, 1]]) {
    g.lineStyle(2, 0x6f5a34, 0.9);
    g.lineBetween(x, 118, x + sway * 8, 190);
    g.fillStyle(0x7d8a4d, 0.85);
    for (let i = 0; i < 5; i += 1) {
      const y = 140 + i * 11;
      g.fillEllipse(x + sway * 4 + (i % 2 ? 7 : -7), y, 16, 6);
    }
    g.fillStyle(0xc9a55e, 0.9);
    g.fillCircle(x + sway * 3, 192, 3);
  }
}

function buildShirts(scene, refs) {
  const rope = scene.add.graphics().setDepth(298);
  rope.lineStyle(3, 0x6d5a3a, 0.9);
  rope.lineBetween(930, 250, 1280, 236);
  rope.lineStyle(2, 0x5a462c, 0.85);
  for (const [x, end] of [[996, 286], [1074, 284], [1154, 282], [1240, 252]]) {
    const y = 250 - ((x - 930) / 350) * 14;
    rope.lineBetween(x, y, x, end);
  }

  refs.shirts = scene.add.container(1080, 250).setDepth(300);
  clothTexture(scene, 'pvd-cloth-cream', '#d7cbb4');
  clothTexture(scene, 'pvd-cloth-sage', '#bfd0cc');
  clothTexture(scene, 'pvd-cloth-warm', '#e0d2b4');
  for (const [x, key, h] of [
    [-84, 'pvd-cloth-cream', 142],
    [-6, 'pvd-cloth-sage', 158],
    [74, 'pvd-cloth-warm', 132],
  ]) {
    const back = scene.add.ellipse(x + 5, 18 + h / 2, 80, h + 12, 0x1c0f06, 0.2);
    const pin = scene.add.rectangle(x, 36, 9, 7, 0x8a6537).setStrokeStyle(1, 0x4a2e17, 0.7);
    const cloth = scene.add.image(x, 16, key).setOrigin(0.5, 0).setDisplaySize(74, h).setAlpha(0.97);
    refs.shirts.add([back, pin, cloth]);
  }
  label(scene, 1080, 452, 'рубахи', { color: '#f0e2cc', alpha: 0.3, depth: 302 });
}

function buildJug(scene, refs) {
  const rope = scene.add.graphics().setDepth(370);
  rope.lineStyle(2, 0x8a7550, 0.85);
  rope.lineBetween(700, 128, 700, 322);
  rope.lineStyle(3, 0x5a462c, 0.9);
  rope.strokeCircle(700, 330, 8);

  jugTexture(scene);
  refs.jug = scene.add.container(700, 372).setDepth(372);
  refs.jug.add(scene.add.image(0, 0, 'pvd-jug').setDisplaySize(82, 82));
  refs.jugGlow = scene.add
    .image(700, 372, 'pvd-glow')
    .setDisplaySize(96, 96)
    .setTint(0xffe7b0)
    .setAlpha(0.16)
    .setBlendMode('ADD')
    .setDepth(371);
  scene.tweens.add({
    targets: refs.jugGlow,
    alpha: { from: 0.1, to: 0.22 },
    duration: 1700,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  refs.jugLabel = label(scene, 752, 372, 'крынка', { color: '#cfe0f2', alpha: 0.75, size: 11, originX: 0, depth: 373 });
}

/** '#rrggbb' -> 0xrrggbb для Phaser Graphics. */
function PhaserColor(hex) {
  return parseInt(hex.replace('#', ''), 16);
}
