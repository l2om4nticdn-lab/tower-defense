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
    bg: '#236e29', bgDark: '#15471a', bgLight: '#36943b', dirt: '#5c4b32',
    grid: 'rgba(14, 46, 18, 0.22)',
    cliffHighlight: '#b8a87e', cliffTop: '#8f7f5c', cliffMoss: '#3d7a36',
    cliffFace: '#5c4f3d', cliffDark: '#2e261c',
    path: '#54504a', pathInner: '#70695f', pathBorder: '#34302b',
    accent: '#4cd137', label: 'Lordaeron Grasslands'
  },
  desert: {
    bg: '#c79a54', bgDark: '#9e7438', bgLight: '#e0b872', dirt: '#b07638',
    grid: 'rgba(92, 62, 24, 0.18)',
    cliffHighlight: '#f0cc8b', cliffTop: '#c98a4b', cliffMoss: '#a8652e',
    cliffFace: '#824c23', cliffDark: '#472710',
    path: '#8a6439', pathInner: '#ad824e', pathBorder: '#52381c',
    accent: '#f39c12', label: 'Barrens Desert'
  },
  snow: {
    bg: '#8ab0cf', bgDark: '#6389ad', bgLight: '#c4e0f5', dirt: '#547391',
    grid: 'rgba(35, 62, 92, 0.20)',
    cliffHighlight: '#e8f6ff', cliffTop: '#a3c6e0', cliffMoss: '#70d6ff',
    cliffFace: '#526e8a', cliffDark: '#26384d',
    path: '#4c5f75', pathInner: '#6e839c', pathBorder: '#2a3647',
    accent: '#00cec9', label: 'Northrend Tundra'
  },
  lava: {
    bg: '#2c1e1f', bgDark: '#1c1112', bgLight: '#422a2a', dirt: '#ff521b',
    grid: 'rgba(220, 70, 28, 0.18)',
    cliffHighlight: '#7a4538', cliffTop: '#542d26', cliffMoss: '#ff6b2b',
    cliffFace: '#361b18', cliffDark: '#170a09',
    path: '#2b2326', pathInner: '#403130', pathBorder: '#a63414',
    accent: '#ff5238', label: 'Blackrock Volcano'
  },
  void: {
    bg: '#201638', bgDark: '#120b24', bgLight: '#332259', dirt: '#8e54ff',
    grid: 'rgba(155, 110, 245, 0.18)',
    cliffHighlight: '#a584e8', cliffTop: '#6747a8', cliffMoss: '#38e8ff',
    cliffFace: '#3d286b', cliffDark: '#180d30',
    path: '#281f42', pathInner: '#3f3066', pathBorder: '#7c4dff',
    accent: '#a29bfe', label: 'Twisting Nether'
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

  static isDynamicDecoration(dec) {
    const props = (dec && dec.properties) || {};
    if (props.breakable || props.resource) return true;
    const t = (dec && dec.type) || 'tree';
    return t === 'lamp' || t === 'flag' || t === 'crystal' || t === 'crate' ||
      t === 'magma_vent' || t === 'void_portal' || t === 'void_obelisk';
  }

  getTerrainCanvas(mapId, theme, width = 1200, height = 800, path = null, decorations = null) {
    const key = `${mapId}_${theme}_wc3v2`;
    if (this.terrainCache.has(key)) return this.terrainCache.get(key);

    const off = document.createElement('canvas');
    off.width = width;
    off.height = height;
    const ctx = off.getContext('2d');
    const pal = THEME_PALETTES[theme] || THEME_PALETTES.grassland;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, width, height);

    // Deterministic seeded PRNG for consistent Warcraft III fantasy terrain texture
    let seed = 0;
    for (let i = 0; i < key.length; i++) seed = ((seed << 5) - seed + key.charCodeAt(i)) | 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // 1) Rich multi-tone organic painterly terrain patches (WC3 tile variation)
    for (let i = 0; i < 120; i++) {
      const rx = rand() * width;
      const ry = rand() * height;
      const rw = 52 + rand() * 125;
      const rh = 34 + rand() * 88;
      const roll = rand();
      ctx.fillStyle = roll < 0.44 ? pal.bgDark : (roll < 0.88 ? pal.bgLight : pal.dirt);
      ctx.globalAlpha = roll >= 0.88 ? (theme === 'lava' || theme === 'void' ? 0.14 : 0.22) : (0.20 + rand() * 0.20);
      ctx.beginPath();
      ctx.ellipse(rx, ry, rw * 0.5, rh * 0.5, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 2) Subtle RTS build grid
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = 0; y <= height; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }

    // 3) Theme-specific surface details (Lordaeron grass, Barrens dunes, Tundra ice glints, Volcano magma veins, Void arcane cracks)
    for (let i = 0; i < 210; i++) {
      const tx = 12 + rand() * (width - 24);
      const ty = 12 + rand() * (height - 24);
      if (theme === 'grassland') {
        ctx.strokeStyle = rand() < 0.48 ? '#15421a' : '#4ec455';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(tx, ty); ctx.lineTo(tx - 3, ty - 6);
        ctx.moveTo(tx, ty); ctx.lineTo(tx + 2.5, ty - 7);
        ctx.stroke();
      } else if (theme === 'desert') {
        ctx.strokeStyle = rand() < 0.5 ? '#8a5d29' : '#f0d296';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(tx, ty, 10 + rand() * 9, Math.PI * 1.08, -Math.PI * 0.08); ctx.stroke();
      } else if (theme === 'snow') {
        const spark = rand() < 0.3;
        ctx.fillStyle = spark ? '#ffffff' : '#d4ecff';
        ctx.beginPath(); ctx.arc(tx, ty, spark ? 2.1 : 1.4 + rand(), 0, Math.PI * 2); ctx.fill();
        if (spark) {
          ctx.strokeStyle = 'rgba(220, 248, 255, 0.7)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(tx - 4, ty); ctx.lineTo(tx + 4, ty); ctx.moveTo(tx, ty - 4); ctx.lineTo(tx, ty + 4); ctx.stroke();
        }
      } else if (theme === 'lava') {
        const glowing = rand() < 0.34;
        ctx.strokeStyle = glowing ? '#ff6224' : '#120808';
        ctx.lineWidth = glowing ? 2 : 1.4;
        const ex = tx + (rand() - 0.5) * 28, ey = ty + (rand() - 0.5) * 18;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(ex, ey); ctx.stroke();
        if (glowing) {
          ctx.strokeStyle = 'rgba(255, 210, 95, 0.65)'; ctx.lineWidth = 0.9;
          ctx.stroke();
        }
      } else if (theme === 'void') {
        const fissure = rand() < 0.25;
        if (fissure) {
          ctx.strokeStyle = rand() < 0.5 ? 'rgba(175, 110, 255, 0.55)' : 'rgba(70, 230, 255, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + (rand() - 0.5) * 26, ty + (rand() - 0.5) * 18); ctx.stroke();
        } else {
          ctx.fillStyle = rand() < 0.6 ? '#a78bfa' : '#74f0ff';
          ctx.beginPath(); ctx.arc(tx, ty, 1.3 + rand() * 1.4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // 4) Warcraft III 2.5D Sunken Creep Trench with Thick Rock Cliff Strata & Top-Left -> Bottom-Right Shadows!
    if (path && path.length >= 2) {
      const trace = (ox = 0, oy = 0) => {
        ctx.beginPath();
        ctx.moveTo(path[0][0] + ox, path[0][1] + oy);
        for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0] + ox, path[i][1] + oy);
      };
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Layer A: Outer cliff edge dark border & mossy rim
      trace(1, 2); ctx.strokeStyle = pal.cliffDark; ctx.lineWidth = 84; ctx.stroke();
      trace(-2, -3); ctx.strokeStyle = pal.cliffHighlight; ctx.lineWidth = 78; ctx.stroke();
      // Layer B: Extruded thick 2.5D rock cliff strata (visible vertical thickness on bottom/upper edges)
      trace(0, 1); ctx.strokeStyle = pal.cliffTop; ctx.lineWidth = 72; ctx.stroke();
      trace(0, 6); ctx.strokeStyle = pal.cliffFace; ctx.lineWidth = 64; ctx.stroke();
      // Layer C: Directional drop shadow cast from top-left raised cliff into the sunken lane
      trace(4, 7); ctx.strokeStyle = 'rgba(8, 10, 14, 0.62)'; ctx.lineWidth = 54; ctx.stroke();
      // Layer D: Sunken cobblestone / packed dirt creep road
      trace(0, 3); ctx.strokeStyle = pal.pathBorder; ctx.lineWidth = 48; ctx.stroke();
      trace(0, 3); ctx.strokeStyle = pal.path; ctx.lineWidth = 42; ctx.stroke();
      trace(-1, 2); ctx.strokeStyle = pal.pathInner; ctx.lineWidth = 24; ctx.stroke();

      // Layer E: Faceted cliff stone blocks, moss/lava/ice accents & cobblestone pavers along every segment
      for (let i = 0; i < path.length - 1; i++) {
        const [ax, ay] = path[i], [bx, by] = path[i + 1];
        const dx = bx - ax, dy = by - ay;
        const len = Math.hypot(dx, dy);
        if (len < 1) continue;
        const nx = -dy / len, ny = dx / len;
        const steps = Math.max(2, Math.floor(len / 13));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const px = ax + dx * t, py = ay + dy * t;
          for (const side of [-1, 1]) {
            const rx = px + nx * side * (31 + (rand() - 0.5) * 5);
            const ry = py + ny * side * (31 + (rand() - 0.5) * 5);
            // Faceted cliff boulder (lit top-left edge, dark bottom-right face)
            ctx.fillStyle = rand() < 0.45 ? pal.cliffHighlight : (rand() < 0.8 ? pal.cliffFace : pal.cliffDark);
            ctx.globalAlpha = 0.68;
            ctx.beginPath();
            ctx.ellipse(rx, ry, 5 + rand() * 3.5, 3.2 + rand() * 2.5, rand() * Math.PI, 0, Math.PI * 2);
            ctx.fill();
            // Theme accent on cliff rim (moss / ice glint / glowing magma / arcane rune)
            if (rand() < 0.38) {
              ctx.fillStyle = pal.cliffMoss;
              ctx.globalAlpha = (theme === 'lava' || theme === 'void') ? 0.55 : 0.48;
              ctx.beginPath();
              ctx.arc(rx + nx * side * 4, ry + ny * side * 4, 2.2 + rand() * 2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          // Cobblestone road pavers inside the sunken lane
          const cx = px + (rand() - 0.5) * 26;
          const cy = py + 3 + (rand() - 0.5) * 24;
          ctx.fillStyle = rand() < 0.5 ? pal.pathBorder : pal.pathInner;
          ctx.globalAlpha = 0.62;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 4 + rand() * 2.5, 2.6 + rand() * 2, rand() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    // 5) Pre-bake all static non-interactive decorations (Y-sorted) onto terrain cache for huge FPS boost!
    if (Array.isArray(decorations) && decorations.length) {
      const statics = decorations
        .filter(d => !WebRenderer.isDynamicDecoration(d))
        .sort((a, b) => (a.position?.[1] || 0) - (b.position?.[1] || 0));
      for (const dec of statics) {
        this.drawSingleDecoration(ctx, dec, 0, null);
      }
    }

    if (this.terrainCache.size > 16) this.terrainCache.clear();
    this.terrainCache.set(key, off);
    return off;
  }

  drawPath(ctx, path, pal, tick, vfx) {
    if (!path || path.length < 2) return;

    // Animated Glowing WC3 Waygate Spawn Portal & Castle Bastion Keep
    const [sx, sy] = path[0];
    const [ex, ey] = path[path.length - 1];
    if (vfx) {
      vfx.drawGlow(ctx, sx, sy, 62 + Math.sin(tick * 0.08) * 7, '#2ecc71', 0.58);
      vfx.drawGlow(ctx, ex, ey, 60 + Math.cos(tick * 0.08) * 6, '#ff5252', 0.52);
    }

    // Spawn Waygate Arch
    ctx.fillStyle = '#2c2f36'; ctx.beginPath(); ctx.arc(sx, sy, 28, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#9aa3b2'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#145232'; ctx.beginPath(); ctx.arc(sx, sy, 21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2ecc71'; ctx.beginPath(); ctx.arc(sx, sy, 15, 0, Math.PI * 2); ctx.fill();
    drawPolygon(ctx, getShapePoints('star', sx, sy, 17, tick * 0.045), null, '#b8ffd6', 2);

    // End Medieval Fortress Keep
    ctx.fillStyle = 'rgba(10, 12, 18, 0.55)';
    ctx.beginPath(); ctx.ellipse(ex + 3, ey + 10, 30, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#474c57'; ctx.fillRect(ex - 22, ey - 20, 44, 38);
    ctx.strokeStyle = '#23262e'; ctx.lineWidth = 2; ctx.strokeRect(ex - 22, ey - 20, 44, 38);
    ctx.fillStyle = '#b32828';
    drawPolygon(ctx, [[ex, ey - 32], [ex + 24, ey - 16], [ex - 24, ey - 16]], '#c0392b', '#ffd26a', 2);
    for (const [tx, ty] of [[ex - 20, ey - 18], [ex + 20, ey - 18], [ex - 20, ey + 16], [ex + 20, ey + 16]]) {
      ctx.fillStyle = '#7f8694'; ctx.beginPath(); ctx.arc(tx, ty, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#23262e'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  }

  drawTowerSpots(ctx, spots, towers, tick, placing = false) {
    const pulse = 0.68 + 0.32 * Math.sin(tick * 0.07);
    for (const [x, y] of spots) {
      if (towers.some(t => Math.hypot(t.x - x, t.y - y) < 20)) continue;
      const sz = 16;
      // Warcraft III carved stone build pad (glows emerald green when placing!)
      ctx.fillStyle = placing ? `rgba(46, 204, 113, ${(0.28 * pulse).toFixed(2)})` : 'rgba(28, 32, 38, 0.34)';
      ctx.fillRect(x - sz, y - sz, sz * 2, sz * 2);
      ctx.strokeStyle = placing ? `rgba(120, 255, 140, ${(0.92 * pulse).toFixed(2)})` : 'rgba(220, 210, 170, 0.42)';
      ctx.lineWidth = placing ? 2.2 : 1.4;
      ctx.strokeRect(x - sz, y - sz, sz * 2, sz * 2);
      // Corner rivets
      ctx.fillStyle = placing ? '#a8ffba' : 'rgba(235, 225, 185, 0.55)';
      for (const [dx, dy] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) {
        ctx.fillRect(x + dx - 1.5, y + dy - 1.5, 3, 3);
      }
    }
  }

  drawDecorations(ctx, decorations, obstacles, tick, vfx, dynamicOnly = true) {
    for (const dec of decorations) {
      if (dynamicOnly && !WebRenderer.isDynamicDecoration(dec)) continue;
      this.drawSingleDecoration(ctx, dec, tick, vfx);
    }

    ctx.fillStyle = '#c86464';
    for (const [ox, oy] of obstacles) {
      ctx.fillRect(ox - 15, oy - 15, 30, 30);
    }
  }

  drawSingleDecoration(ctx, dec, tick, vfx) {
    const type = dec.type || 'tree';
    const [x, y] = dec.position || [0, 0];

    // Directional Top-Left -> Bottom-Right drop shadow
    ctx.fillStyle = 'rgba(8, 12, 18, 0.52)';
    ctx.beginPath(); ctx.ellipse(x + 4, y + 10, 14, 5, 0, 0, Math.PI * 2); ctx.fill();

    if (type === 'tree') {
      ctx.fillStyle = '#5c3c24'; ctx.fillRect(x - 3, y - 2, 6, 14);
      ctx.fillStyle = '#1b6e2f'; ctx.beginPath(); ctx.arc(x + 6, y - 7, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#248c3c'; ctx.beginPath(); ctx.arc(x - 6, y - 8, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#34b44e'; ctx.beginPath(); ctx.arc(x - 1, y - 14, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6fe37e'; ctx.beginPath(); ctx.arc(x - 5, y - 18, 5, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'pine') {
      ctx.fillStyle = '#4f3422'; ctx.fillRect(x - 3, y + 2, 6, 10);
      for (const [ly, lw] of [[y - 4, 15], [y - 12, 12], [y - 19, 8]]) {
        drawPolygon(ctx, [[x, ly - 9], [x + lw, ly + 4], [x - lw, ly + 4]], '#1e6349');
        drawPolygon(ctx, [[x, ly - 9], [x, ly + 4], [x - lw, ly + 4]], '#2d8a67');
        drawPolygon(ctx, [[x, ly - 9], [x + lw * 0.45, ly - 3], [x - lw * 0.55, ly - 3]], '#e6f5ff');
      }
    } else if (type === 'bush') {
      ctx.fillStyle = '#217532'; ctx.beginPath(); ctx.arc(x + 6, y + 2, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2e9642'; ctx.beginPath(); ctx.arc(x - 6, y + 2, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#40bd56'; ctx.beginPath(); ctx.arc(x - 1, y - 2, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#eb4b5f';
      ctx.beginPath(); ctx.arc(x - 4, y - 2, 2, 0, Math.PI * 2); ctx.arc(x + 5, y + 1, 2, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'flower') {
      for (const [ox, oy, fc] of [[-6, -2, '#ff69b4'], [5, 3, '#ffdc50'], [2, -6, '#82c8ff']]) {
        ctx.fillStyle = fc; ctx.beginPath(); ctx.arc(x + ox, y + oy, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + ox, y + oy, 1.3, 0, Math.PI * 2); ctx.fill();
      }
    } else if (type === 'pond') {
      ctx.fillStyle = '#1f5e91'; ctx.beginPath(); ctx.ellipse(x, y, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#429cd9'; ctx.beginPath(); ctx.ellipse(x - 1, y - 1, 13, 7.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c4ecff'; ctx.beginPath(); ctx.ellipse(x - 5, y - 3, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'cactus') {
      ctx.fillStyle = '#27873e';
      ctx.fillRect(x - 4, y - 16, 8, 26);
      ctx.fillRect(x - 12, y - 8, 8, 5); ctx.fillRect(x - 12, y - 14, 5, 10);
      ctx.fillRect(x + 4, y - 11, 8, 5); ctx.fillRect(x + 7, y - 17, 5, 10);
      ctx.fillStyle = '#3dbd5b'; ctx.fillRect(x - 3, y - 15, 3, 22);
      ctx.fillStyle = '#ff78a0'; ctx.beginPath(); ctx.arc(x, y - 17, 3, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'oasis') {
      ctx.fillStyle = '#d7b978'; ctx.beginPath(); ctx.ellipse(x, y, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2da5d2'; ctx.beginPath(); ctx.ellipse(x, y, 16, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#78502d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 10, y + 4); ctx.lineTo(x + 14, y - 12); ctx.stroke();
      ctx.fillStyle = '#37af50'; ctx.beginPath(); ctx.arc(x + 14, y - 14, 7, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'snowman') {
      ctx.fillStyle = '#d8ebff'; ctx.beginPath(); ctx.arc(x, y + 3, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5faff'; ctx.beginPath(); ctx.arc(x - 1, y - 9, 7, 0, Math.PI * 2); ctx.fill();
      drawPolygon(ctx, [[x, y - 9], [x + 7, y - 8], [x, y - 7]], '#ff8c28');
      ctx.fillStyle = '#282d3c'; ctx.fillRect(x - 6, y - 18, 12, 3); ctx.fillRect(x - 4, y - 24, 8, 6);
    } else if (type === 'rock') {
      drawPolygon(ctx, [[x - 14, y + 8], [x - 10, y - 8], [x + 3, y - 12], [x + 14, y - 3], [x + 12, y + 8]], '#737a87');
      drawPolygon(ctx, [[x - 9, y - 7], [x + 2, y - 11], [x + 8, y - 2], [x - 3, y + 1]], '#9fa7b8');
    } else if (type === 'ruins') {
      ctx.fillStyle = '#6c7280'; ctx.fillRect(x - 12, y - 14, 8, 22);
      ctx.fillStyle = '#5a606d'; ctx.fillRect(x + 3, y - 7, 8, 15);
      ctx.fillStyle = '#9aa2b2'; ctx.fillRect(x - 12, y - 14, 4, 22);
      ctx.fillStyle = '#8b92a1'; ctx.fillRect(x - 14, y - 16, 12, 4);
    } else if (type === 'crystal' || type === 'ice_crystal') {
      const c = type === 'crystal' ? '#64dcff' : '#a5f0ff';
      if (vfx) vfx.drawGlow(ctx, x, y - 2, 24, c, 0.44);
      drawPolygon(ctx, [[x, y - 17], [x + 10, y - 2], [x + 6, y + 12], [x - 6, y + 12], [x - 10, y - 2]], c, '#ebfcff', 2);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x - 2, y - 7 + Math.sin(tick * 0.1 + x) * 2, 2.2, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'magma_vent') {
      drawPolygon(ctx, [[x - 14, y + 9], [x - 7, y - 8], [x + 7, y - 8], [x + 14, y + 9]], '#4b2d2a');
      const gr = 6 + Math.sin(tick * 0.12 + x) * 2;
      if (vfx) vfx.drawGlow(ctx, x, y - 5, 28, '#ff6e1e', 0.5);
      ctx.fillStyle = '#ff6e1e'; ctx.beginPath(); ctx.arc(x, y - 5, gr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffdc5a'; ctx.beginPath(); ctx.arc(x, y - 5, Math.max(2, gr - 3), 0, Math.PI * 2); ctx.fill();
    } else if (type === 'obsidian') {
      drawPolygon(ctx, [[x, y - 18], [x + 9, y - 4], [x + 5, y + 10], [x - 5, y + 10], [x - 9, y - 4]], '#2d2041', '#9b5fdc', 2);
    } else if (type === 'void_portal' || type === 'void_obelisk') {
      if (vfx) vfx.drawGlow(ctx, x, y - 3, 26, '#c382ff', 0.48);
      drawPolygon(ctx, getShapePoints('diamond', x, y - 3, 14, type === 'void_portal' ? tick * 0.03 : 0), '#552d8c', '#c382ff', 2);
      ctx.fillStyle = '#ffc8ff'; ctx.beginPath(); ctx.arc(x, y - 3, 4, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'lamp') {
      ctx.fillStyle = '#555a66'; ctx.fillRect(x - 2, y - 6, 4, 16);
      if (vfx) vfx.drawGlow(ctx, x, y - 10, 24, '#ffeb82', 0.46);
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

  drawTower(ctx, t, tick, vfx) {
    const colRgb = parseHexRgb(t.data.color, [60, 180, 75]);
    const secRgb = parseHexRgb(t.data.secondary_color, lightenRgb(colRgb, 0.45));
    const secStr = rgbStr(secRgb);
    const colStr = rgbStr(colRgb);
    const shape = t.data.shape || 'circle';
    const bstyle = t.data.barrel_style || 'single';
    const aura = t.data.aura_style || 'none';
    const els = (t.data.elements || []).filter(el => el && el !== 'neutral');
    const s = t.size;
    const isArrow = t.towerId === 'arrow_tower';
    const isCannon = t.towerId === 'cannon_tower';
    const topY = t.y - 10;

    // Precompute 3D depth-sorted Orbiting Elemental Orbs (back orbs behind spire, front orbs in front!)
    const orbList = [];
    if (els.length > 0 && t.buildAnim <= 4) {
      const orbCount = Math.max(els.length, Math.min(4, els.length + Math.floor((t.level - 1) / 2)));
      const orbitR = s + 11;
      for (let oi = 0; oi < orbCount; oi++) {
        const elKey = els[oi % els.length];
        const ocol = ELEMENT_COLORS[elKey] || secStr;
        const ang = tick * 0.055 + (oi * Math.PI * 2) / orbCount;
        const sn = Math.sin(ang);
        orbList.push({
          ox: t.x + Math.cos(ang) * orbitR,
          oy: topY + sn * orbitR * 0.56,
          front: sn >= 0,
          col: ocol,
          r: sn >= 0 ? 4.4 : 3.4
        });
      }
    }

    const drawOrb = (o) => {
      if (vfx) vfx.drawGlow(ctx, o.ox, o.oy, o.front ? 15 : 10, o.col, o.front ? 0.72 : 0.42);
      ctx.fillStyle = o.col;
      ctx.beginPath(); ctx.arc(o.ox, o.oy, o.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(o.ox - 0.8, o.oy - 0.8, o.r * 0.42, 0, Math.PI * 2); ctx.fill();
    };

    if (vfx && (aura !== 'none' || t.level >= 3 || els.length >= 2)) {
      vfx.drawGlow(ctx, t.x, t.y - 4, s * 2.35, colStr, els.length >= 2 ? 0.46 : 0.32);
    }

    // 1) Consistent Top-Left -> Bottom-Right Cast Drop Shadow
    ctx.fillStyle = 'rgba(8, 10, 14, 0.58)';
    ctx.beginPath();
    ctx.ellipse(t.x + 7, t.y + 10, s + 7, Math.max(10, s * 0.62), 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Back orbiting orbs (pass BEHIND tower spire for 3D depth!)
    for (const o of orbList) if (!o.front) drawOrb(o);

    // 2) Carved Stone Keep Pedestal with Top-Left Light / Bottom-Right Shadow + Battlements
    const pad = s + 3;
    const baseH = Math.round(pad * 1.25);
    const baseY = t.y - Math.round(pad * 0.62);
    // Extruded dark lower masonry wall
    ctx.fillStyle = '#333742';
    ctx.fillRect(t.x - pad, baseY + 6, pad * 2, baseH);
    // Lit top-left half + shaded bottom-right half of masonry terrace
    ctx.fillStyle = '#7c8494';
    ctx.fillRect(t.x - pad + 1, baseY, pad * 2 - 2, baseH - 2);
    ctx.fillStyle = '#565d6d';
    ctx.fillRect(t.x, baseY + 2, pad - 1, baseH - 4);
    ctx.strokeStyle = '#1b1e26';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(t.x - pad, baseY, pad * 2, baseH + 4);
    // Carved stone battlements (ช่องใบเสมา) around parapet
    for (const dx of [-pad + 2, -6, 3, pad - 7]) {
      ctx.fillStyle = dx < 0 ? '#9aa3b5' : '#6c7485';
      ctx.fillRect(t.x + dx, baseY - 2, 5, 4);
      ctx.fillRect(t.x + dx, baseY + baseH - 2, 5, 4);
    }

    drawAura(ctx, aura, t.x, t.y - 3, s, secStr, tick, false);

    // Progressive Construction Reveal (WC3 tower rises inside scaffolding!)
    const building = t.buildAnim > 0;
    const buildProg = building ? Math.max(0.12, 1 - t.buildAnim / 30) : 1;
    if (building) {
      ctx.save();
      const totalH = s * 2.8;
      const revealH = totalH * buildProg;
      ctx.beginPath();
      ctx.rect(t.x - s * 1.8, (t.y + s) - revealH, s * 3.6, revealH + 10);
      ctx.clip();
    }

    // 3) 2.5D Extruded Vertical Stone Keep Shaft (lit left face, shaded right face)
    const shaftW = s * 1.32;
    ctx.fillStyle = '#434957';
    ctx.fillRect(t.x - shaftW / 2, topY, shaftW, 15);
    ctx.fillStyle = '#7e8699';
    ctx.fillRect(t.x - shaftW / 2 + 1, topY, shaftW * 0.48, 14);
    // Stone arrow slit window
    ctx.fillStyle = '#181c24';
    ctx.fillRect(t.x - 1.5, topY + 4, 3, 7);
    ctx.strokeStyle = '#1f232c';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(t.x - shaftW / 2, topY, shaftW, 15);

    if (isArrow) {
      // Classic Warcraft III Guard Watchtower: wooden gallery + pointed blue shingled roof!
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(t.x - s * 0.88, topY - 1, s * 1.76, 5);
      const roofPts = [[t.x, topY - s * 1.08], [t.x + s * 0.98, topY + 3], [t.x - s * 0.98, topY + 3]];
      drawPolygon(ctx, roofPts, '#1a428c', '#0b1e45', 1.8);
      // Sunlit left roof slope
      drawPolygon(ctx, [[t.x, topY - s * 1.08], [t.x + s * 0.15, topY + 3], [t.x - s * 0.94, topY + 3]], '#3b7df0', null, 0);
      // Shingle tile tiers
      ctx.strokeStyle = 'rgba(10, 22, 48, 0.55)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(t.x - s * 0.48, topY - s * 0.36); ctx.lineTo(t.x + s * 0.48, topY - s * 0.36);
      ctx.moveTo(t.x - s * 0.74, topY - s * 0.04); ctx.lineTo(t.x + s * 0.74, topY - s * 0.04);
      ctx.stroke();
      // Gold finial spire
      ctx.fillStyle = '#ffd700'; ctx.beginPath(); ctx.arc(t.x, topY - s * 1.08, 3, 0, Math.PI * 2); ctx.fill();
    } else if (isCannon) {
      // Classic Warcraft III Heavy Iron-Reinforced Cannon Fortress
      drawShape(ctx, 'octagon', '#2c313b', t.x + 1, topY + 2, s * 0.94);
      drawShape(ctx, 'octagon', '#535b6b', t.x - 1, topY, s * 0.84);
      drawShape(ctx, 'octagon', '#768094', t.x - 2, topY - 1, s * 0.52);
      drawShape(ctx, 'octagon', '#b8915a', t.x, topY, s * 0.9, 1.8);
      // Stacked iron cannonballs at corner
      ctx.fillStyle = '#1b1f27';
      ctx.beginPath(); ctx.arc(t.x - s * 0.65, t.y + s * 0.35, 3, 0, Math.PI * 2);
      ctx.arc(t.x - s * 0.42, t.y + s * 0.35, 3, 0, Math.PI * 2);
      ctx.arc(t.x - s * 0.54, t.y + s * 0.15, 2.8, 0, Math.PI * 2); ctx.fill();
    } else {
      // Elemental & Dual-Element Fantasy Citadel with 2.5D lit/shaded shrine roof
      const darkStr = rgbStr(darkenRgb(colRgb, 0.36));
      const lightStr = rgbStr(lightenRgb(colRgb, 0.38));
      drawShape(ctx, shape, darkStr, t.x + 1.5, topY + 2, s * 0.94);
      drawShape(ctx, shape, colStr, t.x, topY, Math.max(4, s * 0.8));
      drawShape(ctx, shape, lightStr, t.x - 2.5, topY - 2.5, Math.max(2, s * 0.42));
      drawShape(ctx, shape, t.level >= t.maxLevel ? '#ffd700' : secStr, t.x, topY, s * 0.92, 2);
    }

    // 4) Weapon barrel / elemental focus mounted on tower top
    drawBarrelVisual(ctx, bstyle, t.x, topY, s * 0.92, t.angle, colStr, secStr, t.recoil, tick);

    if (building) {
      ctx.restore();
      // 5) Warcraft III Wooden Construction Scaffolding (poles, cross-braces & plank platform)
      const alpha = Math.min(1, t.buildAnim / 14);
      ctx.save();
      ctx.globalAlpha = alpha;
      const sw = s + 5;
      // Vertical timber corner posts
      ctx.fillStyle = '#7c4d25';
      ctx.fillRect(t.x - sw, t.y - sw - 6, 4, sw * 2 + 8);
      ctx.fillRect(t.x + sw - 4, t.y - sw - 6, 4, sw * 2 + 8);
      // Horizontal plank deck rising with buildProg
      const deckY = (t.y + s) - (s * 2.2) * buildProg;
      ctx.fillStyle = '#b57b42';
      ctx.fillRect(t.x - sw - 2, deckY, sw * 2 + 4, 5);
      // Cross braces
      ctx.strokeStyle = '#9c6633'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(t.x - sw + 2, t.y + sw); ctx.lineTo(t.x + sw - 2, deckY + 2);
      ctx.moveTo(t.x + sw - 2, t.y + sw); ctx.lineTo(t.x - sw + 2, deckY + 2);
      ctx.stroke();
      ctx.restore();
    }

    // Front orbiting orbs (pass IN FRONT of tower spire!)
    for (const o of orbList) if (o.front) drawOrb(o);

    // 6) WC3-style Green/Gold Rank Bar + Level badge
    const barW = s * 1.95;
    const barX = t.x - barW / 2;
    const barY = topY - s - 11;
    ctx.fillStyle = '#0e1116';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 5);
    ctx.fillStyle = t.level >= t.maxLevel ? '#ffd700' : '#2ecc71';
    ctx.fillRect(barX, barY, barW * (t.level / Math.max(1, t.maxLevel)), 3);

    ctx.fillStyle = 'rgba(14, 16, 22, 0.88)';
    ctx.beginPath(); ctx.arc(t.x + s * 0.78, t.y + s * 0.52, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = t.level >= t.maxLevel ? '#ffd700' : '#c9a65b';
    ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(t.level), t.x + s * 0.78, t.y + s * 0.52 + 0.5);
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
    const bob = e.canMove ? Math.abs(Math.sin(tick * 0.24 + e.x * 0.05)) * 2.4 : 0;
    const drawY = e.y - bob;

    // Shadow & boss/aura glow
    ctx.fillStyle = 'rgba(8, 12, 18, 0.68)';
    ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + s * 0.72, s * 1.05, Math.max(4.5, s * 0.36), 0, 0, Math.PI * 2); ctx.fill();
    if (vfx && (e.isBoss || aura !== 'none')) {
      vfx.drawGlow(ctx, e.x, drawY, s * (e.isBoss ? 2.5 : 1.7), secStr, e.isBoss ? 0.52 : 0.32);
    }

    drawAura(ctx, aura, e.x, drawY, s, secStr, tick, e.isBoss);

    if (feat === 'wings') {
      drawEnemyFeatureVisual(ctx, 'wings', e.x, drawY, s, e.facingAngle, colStr, secStr, tick);
    }

    if (e.hitFlash > 0) {
      drawShape(ctx, shape, '#ffffff', e.x, drawY, s + 1.5);
      drawShape(ctx, shape, rgbStr(lightenRgb(colRgb, 0.65)), e.x, drawY, Math.max(3, s * 0.72));
    } else {
      drawShape(ctx, shape, rgbStr(darkenRgb(colRgb, 0.3)), e.x, drawY, s);
      drawShape(ctx, shape, colStr, e.x, drawY, Math.max(3, s * 0.82));
      drawShape(ctx, shape, rgbStr(lightenRgb(colRgb, 0.35)), e.x, drawY, Math.max(2, s * 0.42));
      drawShape(ctx, shape, secStr, e.x, drawY, s, e.isBoss ? 2.2 : 1.2);
    }

    drawEnemyFeatureVisual(ctx, feat === 'wings' ? 'eyes' : feat, e.x, drawY, s, e.facingAngle, colStr, secStr, tick);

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
