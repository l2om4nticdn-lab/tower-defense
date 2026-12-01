/**
 * WebRenderer — Complete Procedural Canvas 2D Visual Renderer
 * Matches all 10 shapes, 10 weapon barrel styles, 6 auras, 9 enemy/boss features,
 * 19 biome decorations, offscreen cached terrain, glowing portals, and minimaps.
 */
const ELEMENT_COLORS = {
  fire: '#ff5a28',
  water: '#28c3ff',
  nature: '#32dc64',
  earth: '#c89146',
  light: '#fff06e',
  dark: '#aa50ff',
  neutral: '#b9c3d7'
};

const ELEMENT_STRONG_AGAINST = {
  water: 'fire',
  fire: 'nature',
  nature: 'earth',
  earth: 'dark',
  dark: 'light',
  light: 'water'
};

const ELEMENT_ICONS = {
  fire: '🔥',
  water: '💧',
  nature: '🌿',
  earth: '🪨',
  light: '☀️',
  dark: '🌑',
  neutral: '⚙️'
};

const THEME_PALETTES = {
  grassland: {
    bg: '#1c2e24', grid: '#243a2e', path: '#8a7254', pathBorder: '#624e36',
    accent: '#2ecc71', label: 'Emerald Grassland'
  },
  desert: {
    bg: '#3a2e1e', grid: '#483a26', path: '#c29e66', pathBorder: '#917042',
    accent: '#f39c12', label: 'Scorching Desert'
  },
  snow: {
    bg: '#223042', grid: '#2e4056', path: '#96b2cd', pathBorder: '#6684a2',
    accent: '#00cec9', label: 'Frozen Tundra'
  },
  lava: {
    bg: '#2e1818', grid: '#402020', path: '#73443a', pathBorder: '#d64c2a',
    accent: '#e74c3c', label: 'Molten Volcano'
  },
  void: {
    bg: '#18142a', grid: '#261e40', path: '#604c8a', pathBorder: '#9b59b6',
    accent: '#a29bfe', label: 'Void Dimension'
  }
};

function parseHexRgb(hex, fallback = [100, 180, 255]) {
  if (Array.isArray(hex) && hex.length >= 3) return [hex[0] | 0, hex[1] | 0, hex[2] | 0];
  if (typeof hex === 'string' && hex.startsWith('#') && hex.length >= 7) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  return fallback;
}

function rgbStr(rgb, alpha = 1) {
  return alpha < 1 ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})` : `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}

function lightenRgb(rgb, factor = 0.35) {
  return [
    Math.min(255, Math.round(rgb[0] + (255 - rgb[0]) * factor)),
    Math.min(255, Math.round(rgb[1] + (255 - rgb[1]) * factor)),
    Math.min(255, Math.round(rgb[2] + (255 - rgb[2]) * factor))
  ];
}

function darkenRgb(rgb, factor = 0.32) {
  return [
    Math.max(0, Math.round(rgb[0] * (1 - factor))),
    Math.max(0, Math.round(rgb[1] * (1 - factor))),
    Math.max(0, Math.round(rgb[2] * (1 - factor)))
  ];
}

function getShapePoints(shape, cx, cy, size, rotation = 0) {
  const s = Math.max(2, Number(size) || 10);
  const pts = [];
  if (shape === 'triangle') {
    for (const a of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) {
      pts.push([cx + s * Math.cos(a + rotation), cy + s * Math.sin(a + rotation)]);
    }
    return pts;
  }
  if (shape === 'diamond') {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + rotation;
      pts.push([cx + s * Math.cos(a), cy + s * Math.sin(a)]);
    }
    return pts;
  }
  if (shape === 'pentagon') {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5 + rotation;
      pts.push([cx + s * Math.cos(a), cy + s * Math.sin(a)]);
    }
    return pts;
  }
  if (shape === 'hexagon') {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + rotation;
      pts.push([cx + s * Math.cos(a), cy + s * Math.sin(a)]);
    }
    return pts;
  }
  if (shape === 'octagon') {
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (i * Math.PI) / 4 + rotation;
      pts.push([cx + s * Math.cos(a), cy + s * Math.sin(a)]);
    }
    return pts;
  }
  if (shape === 'star') {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s : s * 0.48;
      const a = -Math.PI / 2 + (i * Math.PI) / 5 + rotation;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return pts;
  }
  if (shape === 'crystal') {
    const raw = [
      [0, -s * 1.15], [s * 0.72, -s * 0.45], [s * 0.72, s * 0.45],
      [0, s * 1.15], [-s * 0.72, s * 0.45], [-s * 0.72, -s * 0.45]
    ];
    const c = Math.cos(rotation), si = Math.sin(rotation);
    return raw.map(([dx, dy]) => [cx + dx * c - dy * si, cy + dx * si + dy * c]);
  }
  if (shape === 'cross') {
    const w = s * 0.38;
    const raw = [
      [-w, -s], [w, -s], [w, -w], [s, -w], [s, w], [w, w],
      [w, s], [-w, s], [-w, w], [-s, w], [-s, -w], [-w, -w]
    ];
    const c = Math.cos(rotation), si = Math.sin(rotation);
    return raw.map(([dx, dy]) => [cx + dx * c - dy * si, cy + dx * si + dy * c]);
  }
  return null;
}

function drawPolygon(ctx, pts, fillStyle, strokeStyle = null, lineWidth = 1) {
  if (!pts || pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawShape(ctx, shape, color, cx, cy, size, strokeWidth = 0, rotation = 0) {
  const s = Math.max(2, Number(size) || 10);
  if (shape === 'square' && rotation === 0) {
    const r = Math.max(3, s * 0.25);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(cx - s, cy - s, s * 2, s * 2, r);
    else ctx.rect(cx - s, cy - s, s * 2, s * 2);
    if (strokeWidth > 0) {
      ctx.strokeStyle = color;
      ctx.lineWidth = strokeWidth;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
    return;
  }
  const pts = shape === 'square'
    ? getShapePoints('diamond', cx, cy, s * 1.25, rotation + Math.PI / 4)
    : getShapePoints(shape, cx, cy, s, rotation);
  if (pts) {
    drawPolygon(ctx, pts, strokeWidth > 0 ? null : color, strokeWidth > 0 ? color : null, strokeWidth);
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, s, 0, Math.PI * 2);
    if (strokeWidth > 0) {
      ctx.strokeStyle = color;
      ctx.lineWidth = strokeWidth;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
}

function drawBarrelVisual(ctx, style, cx, cy, size, angle, mainCol, secCol, recoil = 0, tick = 0) {
  if (style === 'none') return;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const px = -sin, py = cos;
  const reach = Math.max(4, size + 8 - recoil);
  const darkMetal = '#262c38';
  ctx.lineCap = 'round';

  if (style === 'dual') {
    const off = Math.max(4, size * 0.32);
    for (const sign of [-1, 1]) {
      const bx = cx + px * off * sign, by = cy + py * off * sign;
      const ex = bx + cos * reach, ey = by + sin * reach;
      ctx.strokeStyle = darkMetal; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = secCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
    }
  } else if (style === 'sniper') {
    const lr = size + 16 - recoil * 1.3;
    const ex = cx + cos * lr, ey = cy + sin * lr;
    ctx.strokeStyle = '#1c202a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = secCol; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    const mx = cx + cos * (lr - 3), my = cy + sin * (lr - 3);
    ctx.beginPath();
    ctx.moveTo(mx - px * 5, my - py * 5);
    ctx.lineTo(mx + px * 5, my + py * 5);
    ctx.stroke();
    ctx.fillStyle = '#ff4646';
    ctx.beginPath(); ctx.arc(ex, ey, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'cannon') {
    const cr = size + 9 - recoil;
    const wb = Math.max(5, size * 0.35), wt = Math.max(7, size * 0.48);
    const ex = cx + cos * cr, ey = cy + sin * cr;
    const poly = [
      [cx - px * wb, cy - py * wb], [cx + px * wb, cy + py * wb],
      [ex + px * wt, ey + py * wt], [ex - px * wt, ey - py * wt]
    ];
    drawPolygon(ctx, poly, '#2d303a', secCol, 2);
    ctx.fillStyle = '#19191e';
    ctx.beginPath(); ctx.arc(ex, ey, wt * 0.55, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'gatling') {
    const gr = size + 11 - recoil;
    for (const sign of [-1, 0, 1]) {
      const bx = cx + px * sign * 4.5, by = cy + py * sign * 4.5;
      ctx.strokeStyle = '#232832'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + cos * gr, by + sin * gr); ctx.stroke();
    }
    ctx.strokeStyle = secCol; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx + cos * gr * 0.72, cy + sin * gr * 0.72, 6, 0, Math.PI * 2); ctx.stroke();
  } else if (style === 'frost') {
    for (const [spread, lm] of [[-0.35, 0.85], [0, 1.25], [0.35, 0.85]]) {
      const a = angle + spread;
      const tx = cx + Math.cos(a) * (size + 10 * lm - recoil);
      const ty = cy + Math.sin(a) * (size + 10 * lm - recoil);
      const p1 = [cx + Math.cos(a + 0.5) * size * 0.45, cy + Math.sin(a + 0.5) * size * 0.45];
      const p2 = [cx + Math.cos(a - 0.5) * size * 0.45, cy + Math.sin(a - 0.5) * size * 0.45];
      drawPolygon(ctx, [p1, [tx, ty], p2], secCol, '#ffffff', 1);
    }
  } else if (style === 'tesla') {
    ctx.strokeStyle = secCol; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.68, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = angle + (i * Math.PI * 2) / 3 + tick * 0.05;
      const nx = cx + Math.cos(a) * size * 0.85, ny = cy + Math.sin(a) * size * 0.85;
      ctx.strokeStyle = secCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(nx, ny); ctx.stroke();
      ctx.fillStyle = '#ffffdc';
      ctx.beginPath(); ctx.arc(nx, ny, 3.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(4, size * 0.3), 0, Math.PI * 2); ctx.fill();
  } else if (style === 'cauldron') {
    ctx.fillStyle = '#1e162a';
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = secCol;
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.52, 0, Math.PI * 2); ctx.fill();
    for (const [i, ox, oy, br] of [[0, -4, -3, 3], [1, 4, 2, 2], [2, 0, -5, 2]]) {
      const pulse = Math.sin(tick * 0.12 + i) * 1.5;
      ctx.fillStyle = '#b4ff78';
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy + pulse, br, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = secCol; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cos * (size + 6 - recoil), cy + sin * (size + 6 - recoil)); ctx.stroke();
  } else if (style === 'prism') {
    const pts = getShapePoints('diamond', cx, cy, size * 0.62, tick * 0.04);
    drawPolygon(ctx, pts, secCol, '#ffffff', 2);
    const ex = cx + cos * (size + 10 - recoil), ey = cy + sin * (size + 10 - recoil);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = secCol;
    ctx.beginPath(); ctx.arc(ex, ey, 4, 0, Math.PI * 2); ctx.fill();
  } else {
    const ex = cx + cos * reach, ey = cy + sin * reach;
    const w1x = cx + cos * size * 0.4 + px * size * 0.55;
    const w1y = cy + sin * size * 0.4 + py * size * 0.55;
    const w2x = cx + cos * size * 0.4 - px * size * 0.55;
    const w2y = cy + sin * size * 0.4 - py * size * 0.55;
    ctx.strokeStyle = secCol; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(w1x, w1y); ctx.lineTo(w2x, w2y); ctx.stroke();
    ctx.strokeStyle = darkMetal; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = secCol; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
  }
}

function drawEnemyFeatureVisual(ctx, style, cx, cy, size, angle, mainCol, secCol, tick = 0) {
  if (style === 'none') return;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const px = -sin, py = cos;

  if (style === 'horns') {
    for (const sign of [-1, 1]) {
      const bx = cx + px * size * 0.55 * sign, by = cy + py * size * 0.55 * sign;
      const tx = bx + cos * size * 0.85 + px * size * 0.25 * sign;
      const ty = by + sin * size * 0.85 + py * size * 0.25 * sign;
      const ix2 = cx + cos * size * 0.35 + px * size * 0.25 * sign;
      const iy2 = cy + sin * size * 0.35 + py * size * 0.25 * sign;
      drawPolygon(ctx, [[bx, by], [tx, ty], [ix2, iy2]], secCol, '#ffffff', 1);
    }
  } else if (style === 'wings') {
    const flap = Math.sin(tick * 0.22) * size * 0.35;
    for (const sign of [-1, 1]) {
      const mx = cx + px * (size * 1.35 + flap) * sign - cos * size * 0.2;
      const my = cy + py * (size * 1.35 + flap) * sign - sin * size * 0.2;
      const tx = cx + px * size * 0.85 * sign - cos * size * 0.9;
      const ty = cy + py * size * 0.85 * sign - sin * size * 0.9;
      drawPolygon(ctx, [[cx, cy], [mx, my], [tx, ty]], secCol, '#ffffff', 1);
    }
  } else if (style === 'armor') {
    const pr = Math.max(3, size * 0.58);
    ctx.strokeStyle = secCol; ctx.lineWidth = 2;
    ctx.strokeRect(cx - pr, cy - pr, pr * 2, pr * 2);
    ctx.fillStyle = '#ebf0fa';
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      ctx.beginPath(); ctx.arc(cx + dx * size * 0.55, cy + dy * size * 0.55, 2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (style === 'spikes') {
    for (let i = 0; i < 8; i++) {
      const a = angle + (i * Math.PI * 2) / 8;
      const p1 = [cx + Math.cos(a - 0.2) * size * 0.85, cy + Math.sin(a - 0.2) * size * 0.85];
      const p2 = [cx + Math.cos(a + 0.2) * size * 0.85, cy + Math.sin(a + 0.2) * size * 0.85];
      const tip = [cx + Math.cos(a) * size * 1.35, cy + Math.sin(a) * size * 1.35];
      drawPolygon(ctx, [p1, tip, p2], secCol);
    }
  } else if (style === 'pincers') {
    const pinch = Math.sin(tick * 0.15) * 0.18;
    ctx.strokeStyle = secCol; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const sign of [-1, 1]) {
      const a = angle + (0.45 - pinch) * sign;
      const bx = cx + px * size * 0.45 * sign + cos * size * 0.4;
      const by = cy + py * size * 0.45 * sign + sin * size * 0.4;
      const mx = bx + Math.cos(a) * size * 0.65, my = by + Math.sin(a) * size * 0.65;
      const tx = mx + Math.cos(angle - 0.3 * sign) * size * 0.5;
      const ty = my + Math.sin(angle - 0.3 * sign) * size * 0.5;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(mx, my); ctx.lineTo(tx, ty); ctx.stroke();
    }
  } else if (style === 'crown') {
    const topY = cy - size * 0.65;
    const w = Math.max(8, size * 0.7), h = Math.max(6, size * 0.45);
    const pts = [
      [cx - w, topY], [cx - w, topY - h], [cx - w * 0.5, topY - h * 0.5],
      [cx, topY - h * 1.25], [cx + w * 0.5, topY - h * 0.5],
      [cx + w, topY - h], [cx + w, topY]
    ];
    drawPolygon(ctx, pts, '#ffd700', '#ffffff', 1);
    ctx.fillStyle = secCol;
    ctx.beginPath(); ctx.arc(cx, topY - h * 1.25, 3, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'halo') {
    const pts = getShapePoints('diamond', cx, cy, size * 0.72, tick * 0.04);
    drawPolygon(ctx, pts, null, secCol, 2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(3, size * 0.28), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = mainCol;
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, size * 0.14), 0, Math.PI * 2); ctx.fill();
  }

  if (style !== 'halo') {
    const fwd = size * 0.32, sep = size * 0.3, er = Math.max(2, size * 0.14);
    for (const sign of [-1, 1]) {
      const ex = cx + cos * fwd + px * sep * sign;
      const ey = cy + sin * fwd + py * sep * sign;
      ctx.fillStyle = style === 'eyes' ? secCol : '#fff5b4';
      ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#141419';
      ctx.beginPath(); ctx.arc(ex + cos, ey + sin, Math.max(1, er - 1), 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawAura(ctx, auraStyle, cx, cy, size, secCol, tick, isBoss = false) {
  if (auraStyle === 'ring' || (isBoss && auraStyle === 'none')) {
    ctx.strokeStyle = secCol; ctx.lineWidth = isBoss ? 2 : 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, size + 5, 0, Math.PI * 2); ctx.stroke();
  } else if (auraStyle === 'frost') {
    drawPolygon(ctx, getShapePoints('hexagon', cx, cy, size + 6, tick * 0.025), null, secCol, 1.5);
  } else if (auraStyle === 'electric') {
    const rp = size + 4 + Math.sin(tick * 0.22) * 2.2;
    ctx.strokeStyle = secCol; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(cx, cy, rp, 0, Math.PI * 2); ctx.stroke();
  } else if (auraStyle === 'flame') {
    drawPolygon(ctx, getShapePoints('star', cx, cy, size + 7, -tick * 0.035), null, secCol, 1.8);
  } else if (auraStyle === 'arcane') {
    drawPolygon(ctx, getShapePoints('triangle', cx, cy, size + 7, tick * 0.03), null, secCol, 1.5);
    drawPolygon(ctx, getShapePoints('triangle', cx, cy, size + 7, -tick * 0.03 + Math.PI), null, secCol, 1.5);
  }
}

class WebRenderer {
  constructor() {
    this.terrainCache = new Map();
  }

  getTerrainCanvas(mapId, theme, width = 1200, height = 800) {
    const key = `${mapId}_${theme}`;
    if (this.terrainCache.has(key)) return this.terrainCache.get(key);

    const off = document.createElement('canvas');
    off.width = width;
    off.height = height;
    const ctx = off.getContext('2d');
    const pal = THEME_PALETTES[theme] || THEME_PALETTES.grassland;
    const bgRgb = parseHexRgb(pal.bg);
    const patchDark = rgbStr(darkenRgb(bgRgb, 0.16));
    const patchLight = rgbStr(lightenRgb(bgRgb, 0.09));

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, width, height);

    // Deterministic seeded PRNG for consistent biome texture per stage
    let seed = 0;
    for (let i = 0; i < key.length; i++) seed = ((seed << 5) - seed + key.charCodeAt(i)) | 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Organic terrain patches
    for (let i = 0; i < 42; i++) {
      const rx = 20 + rand() * (width - 40);
      const ry = 20 + rand() * (height - 40);
      const rw = 45 + rand() * 95;
      const rh = 30 + rand() * 65;
      ctx.fillStyle = rand() < 0.5 ? patchDark : patchLight;
      ctx.beginPath();
      ctx.ellipse(rx, ry, rw * 0.5, rh * 0.5, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft grid
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.7;
    for (let x = 0; x <= width; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = 0; y <= height; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Biome micro-details
    for (let i = 0; i < 85; i++) {
      const tx = 15 + rand() * (width - 30);
      const ty = 15 + rand() * (height - 30);
      if (theme === 'grassland') {
        ctx.strokeStyle = '#347d47'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - 3, ty - 7); ctx.moveTo(tx, ty); ctx.lineTo(tx + 3, ty - 8); ctx.stroke();
      } else if (theme === 'desert') {
        ctx.strokeStyle = '#5c4a2e'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(tx, ty, 10, Math.PI, 0); ctx.stroke();
      } else if (theme === 'snow') {
        ctx.fillStyle = '#6285ad';
        ctx.beginPath(); ctx.arc(tx, ty, 1.5 + rand(), 0, Math.PI * 2); ctx.fill();
      } else if (theme === 'lava') {
        ctx.strokeStyle = '#992e1e'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + (rand() - 0.5) * 20, ty + (rand() - 0.5) * 14); ctx.stroke();
      } else if (theme === 'void') {
        ctx.fillStyle = rand() < 0.7 ? '#8872d8' : '#d2c2ff';
        ctx.beginPath(); ctx.arc(tx, ty, 1.4 + rand() * 1.3, 0, Math.PI * 2); ctx.fill();
      }
    }

    if (this.terrainCache.size > 16) this.terrainCache.clear();
    this.terrainCache.set(key, off);
    return off;
  }

  drawPath(ctx, path, pal, tick, vfx) {
    if (!path || path.length < 2) return;
    const borderRgb = parseHexRgb(pal.pathBorder);
    const pathRgb = parseHexRgb(pal.path);
    const shadowCol = rgbStr(darkenRgb(borderRgb, 0.4));
    const innerCol = rgbStr(lightenRgb(pathRgb, 0.16));
    const stoneCol = rgbStr(darkenRgb(pathRgb, 0.14));

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const tracePath = () => {
      ctx.beginPath();
      ctx.moveTo(path[0][0], path[0][1]);
      for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0], path[i][1]);
    };

    tracePath(); ctx.strokeStyle = shadowCol; ctx.lineWidth = 54; ctx.stroke();
    tracePath(); ctx.strokeStyle = pal.pathBorder; ctx.lineWidth = 46; ctx.stroke();
    tracePath(); ctx.strokeStyle = pal.path; ctx.lineWidth = 38; ctx.stroke();
    tracePath(); ctx.strokeStyle = innerCol; ctx.lineWidth = 22; ctx.stroke();

    // Cobblestone guide circles
    ctx.strokeStyle = stoneCol;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, ay] = path[i], [bx, by] = path[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      const steps = Math.max(1, Math.floor(len / 38));
      for (let s = 1; s <= steps; s++) {
        const t = s / (steps + 1);
        ctx.beginPath();
        ctx.arc(ax + (bx - ax) * t, ay + (by - ay) * t, 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Animated Glowing Spawn Portal
    const [sx, sy] = path[0];
    const [ex, ey] = path[path.length - 1];
    if (vfx) {
      vfx.drawGlow(ctx, sx, sy, 62 + Math.sin(tick * 0.08) * 7, '#2ecc71', 0.58);
      vfx.drawGlow(ctx, ex, ey, 60 + Math.cos(tick * 0.08) * 6, '#ff5252', 0.52);
    }

    ctx.fillStyle = '#195a37'; ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2ecc71'; ctx.beginPath(); ctx.arc(sx, sy, 20, 0, Math.PI * 2); ctx.fill();
    drawPolygon(ctx, getShapePoints('star', sx, sy, 18, tick * 0.045), null, '#a8ffcd', 2);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.stroke();

    // Castle Bastion Base
    ctx.fillStyle = '#5a191e'; ctx.beginPath(); ctx.arc(ex, ey, 28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d23232'; ctx.beginPath(); ctx.arc(ex, ey, 22, 0, Math.PI * 2); ctx.fill();
    drawPolygon(ctx, getShapePoints('octagon', ex, ey, 16, 0), null, '#ffc35a', 2);
    for (const ca of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
      const tx = ex + Math.cos(ca) * 22, ty = ey + Math.sin(ca) * 22;
      ctx.fillStyle = '#dcdce6'; ctx.beginPath(); ctx.arc(tx, ty, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3c4150'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }

  drawTowerSpots(ctx, spots, towers, tick) {
    const pulse = 0.72 + 0.28 * Math.sin(tick * 0.06);
    for (const [x, y] of spots) {
      if (towers.some(t => Math.hypot(t.x - x, t.y - y) < 20)) continue;
      ctx.fillStyle = 'rgba(30, 58, 96, 0.48)';
      ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(110, 195, 255, ${(0.58 * pulse).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(180, 230, 255, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.stroke();
    }
  }

  drawDecorations(ctx, decorations, obstacles, tick, vfx) {
    for (const dec of decorations) {
      const type = dec.type || 'tree';
      const [x, y] = dec.position || [0, 0];

      // Drop shadow
      ctx.fillStyle = 'rgba(10, 14, 22, 0.48)';
      ctx.beginPath(); ctx.ellipse(x, y + 10, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();

      if (type === 'tree') {
        ctx.fillStyle = '#694830'; ctx.fillRect(x - 3, y - 2, 6, 14);
        ctx.fillStyle = '#22873a'; ctx.beginPath(); ctx.arc(x - 6, y - 8, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#269640'; ctx.beginPath(); ctx.arc(x + 6, y - 8, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#34b44e'; ctx.beginPath(); ctx.arc(x, y - 14, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#64d773'; ctx.beginPath(); ctx.arc(x - 3, y - 17, 5, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'pine') {
        ctx.fillStyle = '#5a3c2a'; ctx.fillRect(x - 3, y + 2, 6, 10);
        for (const [ly, lw] of [[y - 4, 15], [y - 12, 12], [y - 19, 8]]) {
          drawPolygon(ctx, [[x, ly - 9], [x + lw, ly + 4], [x - lw, ly + 4]], '#237355');
          drawPolygon(ctx, [[x, ly - 9], [x + lw * 0.5, ly - 3], [x - lw * 0.5, ly - 3]], '#dcf0ff');
        }
      } else if (type === 'bush') {
        ctx.fillStyle = '#288c3c'; ctx.beginPath(); ctx.arc(x - 6, y + 2, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#30a046'; ctx.beginPath(); ctx.arc(x + 6, y + 2, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3eb452'; ctx.beginPath(); ctx.arc(x, y - 2, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#eb4b5f';
        ctx.beginPath(); ctx.arc(x - 4, y - 2, 2, 0, Math.PI * 2); ctx.arc(x + 5, y + 1, 2, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'flower') {
        for (const [ox, oy, fc] of [[-6, -2, '#ff69b4'], [5, 3, '#ffdc50'], [2, -6, '#82c8ff']]) {
          ctx.fillStyle = fc; ctx.beginPath(); ctx.arc(x + ox, y + oy, 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + ox, y + oy, 1.3, 0, Math.PI * 2); ctx.fill();
        }
      } else if (type === 'pond') {
        ctx.fillStyle = '#2673af'; ctx.beginPath(); ctx.ellipse(x, y, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4ba5e1'; ctx.beginPath(); ctx.ellipse(x - 1, y - 1, 13, 7.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#afe1ff'; ctx.beginPath(); ctx.ellipse(x - 4, y - 3, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'cactus') {
        ctx.fillStyle = '#2e9b48';
        ctx.fillRect(x - 4, y - 16, 8, 26);
        ctx.fillRect(x - 12, y - 8, 8, 5); ctx.fillRect(x - 12, y - 14, 5, 10);
        ctx.fillRect(x + 4, y - 11, 8, 5); ctx.fillRect(x + 7, y - 17, 5, 10);
        ctx.fillStyle = '#ff78a0'; ctx.beginPath(); ctx.arc(x, y - 17, 3, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'oasis') {
        ctx.fillStyle = '#d7b978'; ctx.beginPath(); ctx.ellipse(x, y, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2da5d2'; ctx.beginPath(); ctx.ellipse(x, y, 16, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#78502d'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 10, y + 4); ctx.lineTo(x + 14, y - 12); ctx.stroke();
        ctx.fillStyle = '#37af50'; ctx.beginPath(); ctx.arc(x + 14, y - 14, 7, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'snowman') {
        ctx.fillStyle = '#ebf5ff'; ctx.beginPath(); ctx.arc(x, y + 3, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f5faff'; ctx.beginPath(); ctx.arc(x, y - 9, 7, 0, Math.PI * 2); ctx.fill();
        drawPolygon(ctx, [[x, y - 9], [x + 7, y - 8], [x, y - 7]], '#ff8c28');
        ctx.fillStyle = '#282d3c'; ctx.fillRect(x - 6, y - 18, 12, 3); ctx.fillRect(x - 4, y - 24, 8, 6);
      } else if (type === 'rock') {
        drawPolygon(ctx, [[x - 14, y + 8], [x - 10, y - 8], [x + 3, y - 12], [x + 14, y - 3], [x + 12, y + 8]], '#787e8a');
        drawPolygon(ctx, [[x - 9, y - 7], [x + 2, y - 11], [x + 8, y - 2], [x - 3, y + 1]], '#9ba2af');
      } else if (type === 'ruins') {
        ctx.fillStyle = '#737884'; ctx.fillRect(x - 12, y - 14, 8, 22);
        ctx.fillStyle = '#5f6470'; ctx.fillRect(x + 3, y - 7, 8, 15);
        ctx.fillStyle = '#878c98'; ctx.fillRect(x - 14, y - 16, 12, 4);
      } else if (type === 'crystal' || type === 'ice_crystal') {
        const c = type === 'crystal' ? '#64dcff' : '#a5f0ff';
        if (vfx) vfx.drawGlow(ctx, x, y - 2, 26, c, 0.45);
        drawPolygon(ctx, [[x, y - 17], [x + 10, y - 2], [x + 6, y + 12], [x - 6, y + 12], [x - 10, y - 2]], c, '#ebfcff', 2);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(x - 2, y - 7 + Math.sin(tick * 0.1 + x) * 2, 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'magma_vent') {
        drawPolygon(ctx, [[x - 14, y + 9], [x - 7, y - 8], [x + 7, y - 8], [x + 14, y + 9]], '#4b2d2a');
        const gr = 6 + Math.sin(tick * 0.12 + x) * 2;
        if (vfx) vfx.drawGlow(ctx, x, y - 5, 30, '#ff6e1e', 0.55);
        ctx.fillStyle = '#ff6e1e'; ctx.beginPath(); ctx.arc(x, y - 5, gr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffdc5a'; ctx.beginPath(); ctx.arc(x, y - 5, Math.max(2, gr - 3), 0, Math.PI * 2); ctx.fill();
      } else if (type === 'obsidian') {
        drawPolygon(ctx, [[x, y - 18], [x + 9, y - 4], [x + 5, y + 10], [x - 5, y + 10], [x - 9, y - 4]], '#2d2041', '#9b5fdc', 2);
      } else if (type === 'void_portal' || type === 'void_obelisk') {
        if (vfx) vfx.drawGlow(ctx, x, y - 3, 28, '#c382ff', 0.5);
        drawPolygon(ctx, getShapePoints('diamond', x, y - 3, 14, type === 'void_portal' ? tick * 0.03 : 0), '#552d8c', '#c382ff', 2);
        ctx.fillStyle = '#ffc8ff'; ctx.beginPath(); ctx.arc(x, y - 3, 4, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'lamp') {
        ctx.fillStyle = '#555a66'; ctx.fillRect(x - 2, y - 6, 4, 16);
        if (vfx) vfx.drawGlow(ctx, x, y - 10, 26, '#ffeb82', 0.5);
        ctx.fillStyle = '#ffeb82'; ctx.beginPath(); ctx.arc(x, y - 10, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffdc'; ctx.beginPath(); ctx.arc(x, y - 10, 3.5, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'flag') {
        ctx.strokeStyle = '#dcdce6'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y - 19); ctx.lineTo(x, y + 9); ctx.stroke();
        const wave = Math.sin(tick * 0.12 + x) * 2.2;
        drawPolygon(ctx, [[x, y - 19], [x + 15, y - 14 + wave], [x, y - 9]], '#eb4141');
      } else if (type === 'skull') {
        ctx.fillStyle = '#e1e1d2'; ctx.beginPath(); ctx.arc(x, y - 4, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(x - 5, y + 2, 10, 6);
        ctx.fillStyle = '#282828';
        ctx.beginPath(); ctx.arc(x - 3, y - 5, 2, 0, Math.PI * 2); ctx.arc(x + 3, y - 5, 2, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'crate') {
        ctx.fillStyle = '#a5733c'; ctx.fillRect(x - 13, y - 13, 26, 26);
        ctx.strokeStyle = '#6e4b28'; ctx.lineWidth = 2; ctx.strokeRect(x - 13, y - 13, 26, 26);
        ctx.beginPath(); ctx.moveTo(x - 11, y - 11); ctx.lineTo(x + 11, y + 11); ctx.stroke();
      }
    }

    ctx.fillStyle = '#c86464';
    for (const [ox, oy] of obstacles) {
      ctx.fillRect(ox - 15, oy - 15, 30, 30);
    }
  }

  drawTower(ctx, t, tick, vfx) {
    const colRgb = parseHexRgb(t.data.color, [60, 180, 75]);
    const secRgb = parseHexRgb(t.data.secondary_color, lightenRgb(colRgb, 0.45));
    const secStr = rgbStr(secRgb);
    const shape = t.data.shape || 'circle';
    const bstyle = t.data.barrel_style || 'single';
    const aura = t.data.aura_style || 'none';

    if (vfx && (aura !== 'none' || t.level >= 3)) {
      vfx.drawGlow(ctx, t.x, t.y, t.size * 2.2, rgbStr(colRgb), 0.38);
    }

    // Shadow & pedestal
    ctx.fillStyle = '#121620'; ctx.beginPath(); ctx.arc(t.x, t.y + 2, t.size + 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#242a38'; ctx.beginPath(); ctx.arc(t.x, t.y, t.size + 3, 0, Math.PI * 2); ctx.fill();

    drawAura(ctx, aura, t.x, t.y, t.size, secStr, tick, false);

    // 3-layer shaded body
    drawShape(ctx, shape, rgbStr(darkenRgb(colRgb, 0.28)), t.x, t.y, t.size);
    drawShape(ctx, shape, rgbStr(colRgb), t.x, t.y, Math.max(3, t.size * 0.82));
    drawShape(ctx, shape, rgbStr(lightenRgb(colRgb, 0.35)), t.x, t.y, Math.max(2, t.size * 0.45));
    drawShape(ctx, shape, t.level >= t.maxLevel ? '#ffd700' : secStr, t.x, t.y, t.size, 2);

    // Weapon barrel
    drawBarrelVisual(ctx, bstyle, t.x, t.y, t.size, t.angle, rgbStr(colRgb), secStr, t.recoil, tick);

    // Orbiting Glowing Elemental Orbs (Dota Element TD signature visual)
    const els = (t.data.elements || []).filter(el => el && el !== 'neutral');
    if (els.length > 0) {
      const orbCount = Math.max(els.length, Math.min(4, els.length + Math.floor((t.level - 1) / 2)));
      const orbitR = t.size + 9;
      for (let oi = 0; oi < orbCount; oi++) {
        const elKey = els[oi % els.length];
        const ocol = ELEMENT_COLORS[elKey] || secStr;
        const ang = tick * 0.055 + (oi * Math.PI * 2) / orbCount;
        const ox = t.x + Math.cos(ang) * orbitR;
        const oy = t.y + Math.sin(ang) * orbitR;
        if (vfx) vfx.drawGlow(ctx, ox, oy, 15, ocol, 0.72);
        ctx.fillStyle = ocol;
        ctx.beginPath(); ctx.arc(ox, oy, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ox, oy, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Level stars + number
    if (t.level > 1) {
      ctx.fillStyle = '#ffe150';
      for (let lv = 0; lv < Math.min(5, t.level); lv++) {
        const sa = -Math.PI / 2 + (lv - (t.level - 1) / 2) * 0.35;
        ctx.beginPath();
        ctx.arc(t.x + Math.cos(sa) * (t.size + 4), t.y - Math.sin(sa) * (t.size + 4), 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(t.level), t.x, t.y + 1);
  }

  drawEnemy(ctx, e, tick, vfx) {
    if (!e.alive) return;
    const colRgb = parseHexRgb(e.data.color, [220, 60, 60]);
    const secRgb = parseHexRgb(e.data.secondary_color, lightenRgb(colRgb, 0.45));
    const colStr = rgbStr(colRgb);
    const secStr = rgbStr(secRgb);
    const shape = e.data.shape || 'circle';
    const feat = e.data.feature_style || 'eyes';
    const aura = e.data.aura_style || 'none';
    const s = e.size;

    // Shadow & boss/aura glow
    ctx.fillStyle = 'rgba(12, 16, 24, 0.65)';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + s * 0.72, s, Math.max(4, s * 0.32), 0, 0, Math.PI * 2); ctx.fill();
    if (vfx && (e.isBoss || aura !== 'none')) {
      vfx.drawGlow(ctx, e.x, e.y, s * (e.isBoss ? 2.5 : 1.7), secStr, e.isBoss ? 0.52 : 0.32);
    }

    drawAura(ctx, aura, e.x, e.y, s, secStr, tick, e.isBoss);

    if (feat === 'wings') {
      drawEnemyFeatureVisual(ctx, 'wings', e.x, e.y, s, e.facingAngle, colStr, secStr, tick);
    }

    if (e.hitFlash > 0) {
      drawShape(ctx, shape, '#ffffff', e.x, e.y, s + 1.5);
      drawShape(ctx, shape, rgbStr(lightenRgb(colRgb, 0.65)), e.x, e.y, Math.max(3, s * 0.72));
    } else {
      drawShape(ctx, shape, rgbStr(darkenRgb(colRgb, 0.3)), e.x, e.y, s);
      drawShape(ctx, shape, colStr, e.x, e.y, Math.max(3, s * 0.82));
      drawShape(ctx, shape, rgbStr(lightenRgb(colRgb, 0.35)), e.x, e.y, Math.max(2, s * 0.42));
      drawShape(ctx, shape, secStr, e.x, e.y, s, e.isBoss ? 2.2 : 1.2);
    }

    drawEnemyFeatureVisual(ctx, feat === 'wings' ? 'eyes' : feat, e.x, e.y, s, e.facingAngle, colStr, secStr, tick);

    // Frozen crystal prism
    if (e.effects.some(ef => ef.type === 'freeze')) {
      drawPolygon(ctx, getShapePoints('crystal', e.x, e.y, s + 4, 0), 'rgba(130, 235, 255, 0.28)', '#b4f6ff', 2);
    }

    // Magic Shield
    if (e.shieldCharges > 0) {
      ctx.strokeStyle = '#64dcff'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(e.x, e.y, s + 6, 0, Math.PI * 2); ctx.stroke();
    }

    // Health bar
    const bw = Math.max(34, s * 2.2);
    const bh = e.isBoss ? 6 : 4;
    const ratio = Math.max(0, Math.min(1, e.health / Math.max(1, e.maxHealth)));
    const bx = e.x - bw / 2, by = e.y - s - 13;
    ctx.fillStyle = '#232532';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = ratio > 0.5 ? '#00e676' : (ratio > 0.25 ? '#ffc800' : '#ff3d3d');
    ctx.fillRect(bx, by, bw * ratio, bh);

    // Elemental Crest dot beside HP bar (Dota Element TD)
    const enEl = e.data.element;
    if (enEl && enEl !== 'neutral' && ELEMENT_COLORS[enEl]) {
      const cx = bx - 7, cy = by + bh / 2;
      ctx.fillStyle = '#0f121c';
      ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ELEMENT_COLORS[enEl];
      ctx.beginPath(); ctx.arc(cx, cy, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(cx, cy, 1.3, 0, Math.PI * 2); ctx.fill();
    }

    // Status icons
    if (e.effects.length > 0) {
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const labels = e.effects.slice(0, 3).map(ef => ef.type.slice(0, 3).toUpperCase());
      ctx.fillStyle = '#fff5a0';
      ctx.fillText(labels.join(' '), e.x, by - 6);
    }
  }

  drawBullet(ctx, b, vfx) {
    if (!b.alive) return;
    if (b.trail.length >= 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.splashRadius > 0 ? 5 : 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.trail[0][0], b.trail[0][1]);
      for (let i = 1; i < b.trail.length; i++) ctx.lineTo(b.trail[i][0], b.trail[i][1]);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }
    const r = b.splashRadius > 0 ? 7 : 5;
    if (vfx) vfx.drawGlow(ctx, b.x, b.y, r * 4, b.color, 0.55);
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(2, r - 2.5), 0, Math.PI * 2); ctx.fill();
  }

  drawMinimap(canvas, mapData) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const pal = THEME_PALETTES[mapData.theme] || THEME_PALETTES.grassland;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    const pad = 16;
    const toMini = ([px, py]) => [
      pad + (px / 1200) * (w - pad * 2),
      pad + ((py - 60) / 620) * (h - pad * 2)
    ];

    // Tower spots
    ctx.fillStyle = '#5aa5f0';
    for (const sp of (mapData.tower_spots || [])) {
      const [mx, my] = toMini(sp);
      ctx.beginPath(); ctx.arc(mx, my, 3, 0, Math.PI * 2); ctx.fill();
    }

    // Path
    const path = mapData.path || [];
    if (path.length >= 2) {
      const pts = path.map(toMini);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.strokeStyle = pal.pathBorder; ctx.lineWidth = 10; ctx.stroke();
      ctx.strokeStyle = pal.path; ctx.lineWidth = 6; ctx.stroke();

      ctx.fillStyle = '#2ecc71'; ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(pts[pts.length - 1][0], pts[pts.length - 1][1], 6, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawMiniIcon(canvas, normData, isEnemy = false) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    const sz = Math.min(w, h) * 0.31;
    const colRgb = parseHexRgb(normData.color, [100, 200, 120]);
    const secRgb = parseHexRgb(normData.secondary_color, lightenRgb(colRgb, 0.45));
    const colStr = rgbStr(colRgb);
    const secStr = rgbStr(secRgb);

    drawShape(ctx, normData.shape || 'circle', rgbStr(darkenRgb(colRgb, 0.25)), cx, cy, sz);
    drawShape(ctx, normData.shape || 'circle', colStr, cx, cy, sz * 0.82);
    drawShape(ctx, normData.shape || 'circle', secStr, cx, cy, sz, 1.5);
    if (isEnemy) {
      drawEnemyFeatureVisual(ctx, normData.feature_style || 'eyes', cx, cy, sz, 0, colStr, secStr, 15);
      const enEl = normData.element;
      if (enEl && enEl !== 'neutral' && ELEMENT_COLORS[enEl]) {
        ctx.fillStyle = ELEMENT_COLORS[enEl];
        ctx.beginPath(); ctx.arc(8, 8, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(8, 8, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      drawBarrelVisual(ctx, normData.barrel_style || 'single', cx, cy, sz * 0.85, -Math.PI / 5, colStr, secStr, 0, 15);
      const els = (normData.elements || []).filter(el => el && el !== 'neutral');
      els.slice(0, 2).forEach((elKey, idx) => {
        const ocol = ELEMENT_COLORS[elKey] || secStr;
        const ox = 8 + idx * 10, oy = 8;
        ctx.fillStyle = ocol;
        ctx.beginPath(); ctx.arc(ox, oy, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ox, oy, 1.5, 0, Math.PI * 2); ctx.fill();
      });
    }
  }
}

window.ELEMENT_COLORS = ELEMENT_COLORS;
window.ELEMENT_STRONG_AGAINST = ELEMENT_STRONG_AGAINST;
window.ELEMENT_ICONS = ELEMENT_ICONS;
window.THEME_PALETTES = THEME_PALETTES;
window.WebRenderer = WebRenderer;
window.drawShape = drawShape;
window.drawBarrelVisual = drawBarrelVisual;
window.drawEnemyFeatureVisual = drawEnemyFeatureVisual;
window.getShapePoints = getShapePoints;
