/**
 * WebVFX — GPU-Accelerated HTML5 Canvas Ultra-VFX Suite
 * Features:
 *  - Additive Bloom Lighting (globalCompositeOperation = 'lighter')
 *  - Multi-layer Shockwave Rings & Supernova Boss Explosions
 *  - Procedural Jagged Chain Lightning, Railgun Sonic Beams, Arcane Prism Beams, Fusion Pillar
 *  - Ground Decals (Scorch Marks, Frozen Crystal Rings, Bubbling Acid Pools)
 *  - 5 Living Biome Weather Systems (Grassland, Desert, Snow, Lava, Void)
 *  - Screen Shake & Fullscreen Impact Flash
 *  - Physics-Driven Floating Combat Text
 */
class WebVFX {
  constructor(width = 1200, height = 800) {
    this.width = width;
    this.height = height;
    this.quality = 'high'; // 'low' | 'medium' | 'high'
    this.shakeEnabled = true;

    this.particles = [];
    this.shockwaves = [];
    this.beams = [];
    this.decals = [];
    this.ambient = [];
    this.texts = [];

    this.shake = 0;
    this.flashAlpha = 0;
    this.flashColor = '#ffffff';
    this.theme = 'grassland';
    this._glowCache = new Map();
    this._decalCache = new Map();
    this.setTheme('grassland');
  }

  _getGlowSprite(color) {
    const key = String(color || '#ffffff');
    let spr = this._glowCache.get(key);
    if (spr) return spr;
    if (this._glowCache.size > 48) this._glowCache.clear();
    const sz = 64;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const gctx = c.getContext('2d');
    const grad = gctx.createRadialGradient(sz / 2, sz / 2, 0, sz / 2, sz / 2, sz / 2);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.28, key);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, sz, sz);
    this._glowCache.set(key, c);
    return c;
  }

  _getDecalSprite(kind) {
    let spr = this._decalCache.get(kind);
    if (spr) return spr;
    const sz = 64;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const gctx = c.getContext('2d');
    const g = gctx.createRadialGradient(sz / 2, sz / 2, 2, sz / 2, sz / 2, sz / 2);
    if (kind === 'frost') {
      g.addColorStop(0, 'rgba(200, 250, 255, 0.48)');
      g.addColorStop(0.7, 'rgba(80, 210, 255, 0.25)');
      g.addColorStop(1, 'rgba(80, 210, 255, 0)');
    } else if (kind === 'acid') {
      g.addColorStop(0, 'rgba(180, 255, 90, 0.48)');
      g.addColorStop(0.75, 'rgba(70, 200, 50, 0.28)');
      g.addColorStop(1, 'rgba(40, 140, 20, 0)');
    } else {
      g.addColorStop(0, 'rgba(255, 110, 30, 0.34)');
      g.addColorStop(0.45, 'rgba(20, 14, 12, 0.48)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, sz, sz);
    this._decalCache.set(kind, c);
    return c;
  }

  clear() {
    this.particles.length = 0;
    this.shockwaves.length = 0;
    this.beams.length = 0;
    this.decals.length = 0;
    this.texts.length = 0;
    this.shake = 0;
    this.flashAlpha = 0;
  }

  setTheme(theme) {
    this.theme = theme || 'grassland';
    this.ambient = [];
    const count = 24;
    for (let i = 0; i < count; i++) {
      this.ambient.push(this._makeAmbient(true));
    }
  }

  _makeAmbient(randomPos) {
    const t = this.theme;
    const p = {
      x: Math.random() * this.width,
      y: randomPos ? (80 + Math.random() * (this.height - 210)) : 80,
      vx: 0,
      vy: 0,
      size: 2.2 + Math.random() * 2.5,
      phase: Math.random() * Math.PI * 2,
      color: '#b8ff9a',
      alpha: 0.75
    };
    if (t === 'snow') {
      p.vx = -0.45 + Math.random() * 0.9;
      p.vy = 0.8 + Math.random() * 1.9;
      p.color = '#e3f4ff';
      p.size = 1.8 + Math.random() * 3.0;
      if (!randomPos) p.y = 75;
    } else if (t === 'lava') {
      p.vx = -0.55 + Math.random() * 1.1;
      p.vy = -(0.75 + Math.random() * 1.75);
      p.color = ['#ff7b29', '#ffd166', '#ff4733'][Math.floor(Math.random() * 3)];
      p.size = 2 + Math.random() * 2.8;
      if (!randomPos) p.y = this.height - 130;
    } else if (t === 'desert') {
      p.vx = 1.8 + Math.random() * 2.4;
      p.vy = -0.25 + Math.random() * 0.5;
      p.color = '#f5d28c';
      p.size = 1.8 + Math.random() * 2.2;
      if (!randomPos) p.x = -8;
    } else if (t === 'void') {
      p.vx = -0.4 + Math.random() * 0.8;
      p.vy = -0.4 + Math.random() * 0.8;
      p.color = ['#c792ff', '#7ce7ff', '#ff8af5'][Math.floor(Math.random() * 3)];
      p.size = 2 + Math.random() * 3;
    } else {
      // Grassland fireflies & petals
      p.vx = -0.35 + Math.random() * 0.75;
      p.vy = -0.25 + Math.random() * 0.5;
      p.color = ['#a8ff8c', '#fff08a', '#70ffb8'][Math.floor(Math.random() * 3)];
      p.size = 2 + Math.random() * 2.5;
    }
    return p;
  }

  addShake(amount) {
    if (!this.shakeEnabled) return;
    this.shake = Math.min(18, Math.max(this.shake, amount));
  }

  addFlash(color = '#ffffff', alpha = 0.28) {
    if (this.quality === 'low') return;
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, Math.min(0.45, alpha));
  }

  getShakeOffset() {
    if (!this.shakeEnabled || this.shake < 0.35) return { x: 0, y: 0 };
    return {
      x: (Math.random() * 2 - 1) * this.shake,
      y: (Math.random() * 2 - 1) * this.shake
    };
  }

  spawnParticles(x, y, color, count = 12, speed = 3, opts = {}) {
    const mult = this.quality === 'high' ? 1.0 : (this.quality === 'medium' ? 0.6 : 0.3);
    const total = Math.max(1, Math.round(count * mult));
    for (let i = 0; i < total; i++) {
      const ang = opts.angle !== undefined
        ? opts.angle + (Math.random() - 0.5) * (opts.spread ?? 0.9)
        : Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 1.15);
      const life = Math.round((opts.life ?? 28) * (0.7 + Math.random() * 0.6));
      this.particles.push({
        x, y, px: x, py: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        size: (opts.size ?? 3.2) * (0.65 + Math.random() * 0.8),
        life,
        maxLife: life,
        drag: opts.drag ?? 0.93,
        gravity: opts.gravity ?? 0,
        spark: opts.spark !== false
      });
    }
    if (this.particles.length > 320) {
      this.particles.splice(0, this.particles.length - 320);
    }
  }

  spawnShockwave(x, y, maxRadius, color, duration = 22, thickness = 4, fillAlpha = 0.2) {
    this.shockwaves.push({
      x, y,
      maxRadius: Math.max(12, maxRadius),
      color,
      life: duration,
      maxLife: duration,
      thickness,
      fillAlpha
    });
  }

  spawnMuzzleFlash(x, y, angle, color, size = 24) {
    this.spawnShockwave(x, y, size, color, 8, 2.5, 0.38);
    this.spawnParticles(x, y, color, 5, 3.2, { angle, spread: 0.75, life: 12, size: 2.6 });
  }

  spawnBeam(x1, y1, x2, y2, color, style = 'laser', duration = 14, width = 4) {
    const beam = {
      x1, y1, x2, y2, color, style,
      life: duration,
      maxLife: duration,
      width,
      points: null
    };
    if (style === 'lightning') {
      beam.points = this._makeLightningPoints(x1, y1, x2, y2);
    }
    this.beams.push(beam);
  }

  _makeLightningPoints(x1, y1, x2, y2) {
    const pts = [{ x: x1, y: y1 }];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const segs = Math.max(4, Math.min(16, Math.floor(dist / 18)));
    const nx = -dy / dist;
    const ny = dx / dist;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const jitter = (Math.random() * 2 - 1) * 18 * (1 - Math.abs(t - 0.5) * 1.3);
      pts.push({
        x: x1 + dx * t + nx * jitter,
        y: y1 + dy * t + ny * jitter
      });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  spawnDecal(x, y, radius, kind = 'scorch', duration = 220) {
    if (this.quality === 'low') return;
    this.decals.push({ x, y, radius, kind, life: duration, maxLife: duration });
    if (this.decals.length > 34) this.decals.shift();
  }

  spawnExplosion(x, y, radius, color, kind = 'scorch') {
    this.spawnShockwave(x, y, Math.max(42, radius * 1.25), color, 22, 5.5, 0.28);
    this.spawnShockwave(x, y, Math.max(26, radius * 0.75), '#fff1a8', 14, 3.5, 0.34);
    this.spawnParticles(x, y, color, 24, 4.4, { life: 28, size: 4.2 });
    this.spawnParticles(x, y, '#ffe58f', 12, 3.0, { life: 20, size: 3.0 });
    this.spawnDecal(x, y, Math.max(18, radius * 0.55), kind, 240);
    this.addShake(5.5);
  }

  spawnFusionPillar(x, y, color = '#ff9ff3') {
    this.spawnBeam(x, y, x, 0, color, 'pillar', 34, 42);
    this.spawnShockwave(x, y, 145, color, 30, 6.5, 0.30);
    this.spawnShockwave(x, y, 90, '#ffeaa7', 22, 4.5, 0.32);
    this.spawnParticles(x, y, color, 38, 5.2, { life: 36, size: 4.2 });
    this.spawnParticles(x, y, '#ffeaa7', 24, 3.6, { life: 30, size: 3.4 });
    this.addShake(9.5);
    this.addFlash(color, 0.28);
  }

  spawnBossDeath(x, y, color = '#ffbe76') {
    this.spawnShockwave(x, y, 190, color, 38, 8, 0.34);
    this.spawnShockwave(x, y, 130, '#ffffff', 26, 6, 0.32);
    this.spawnShockwave(x, y, 75, '#ff5252', 18, 4.5, 0.30);
    this.spawnParticles(x, y, color, 55, 6.0, { life: 42, size: 4.8 });
    this.spawnParticles(x, y, '#fff3a1', 35, 4.5, { life: 36, size: 3.8 });
    this.addShake(14);
    this.addFlash('#ffd580', 0.36);
  }

  spawnText(x, y, text, color = '#ffe57f', life = 38, big = false) {
    this.texts.push({
      x: x + (Math.random() - 0.5) * 14,
      y,
      vx: (Math.random() - 0.5) * 0.85,
      vy: big ? -2.7 : -1.85,
      text,
      color,
      life,
      maxLife: life,
      big
    });
  }

  update() {
    if (this.shake > 0) {
      this.shake *= 0.84;
      if (this.shake < 0.3) this.shake = 0;
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - 0.022);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.px = p.x;
      p.py = p.y;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      if (--p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      if (--this.shockwaves[i].life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      if (b.style === 'lightning' && b.life % 2 === 0) {
        b.points = this._makeLightningPoints(b.x1, b.y1, b.x2, b.y2);
      }
      if (--b.life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.decals.length - 1; i >= 0; i--) {
      if (--this.decals[i].life <= 0) this.decals.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.x += t.vx;
      t.y += t.vy;
      t.vy *= 0.94;
      if (--t.life <= 0) this.texts.splice(i, 1);
    }

    for (const a of this.ambient) {
      a.phase += 0.065;
      a.x += a.vx + Math.sin(a.phase) * 0.28;
      a.y += a.vy;
      if (a.x < -20 || a.x > this.width + 20 || a.y < 60 || a.y > this.height - 110) {
        Object.assign(a, this._makeAmbient(false));
      }
    }
  }

  drawGlow(ctx, x, y, radius, color, alpha = 0.45) {
    if (this.quality === 'low' || radius <= 2) return;
    const spr = this._getGlowSprite(color);
    const prevComp = ctx.globalCompositeOperation;
    const prevAlpha = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.drawImage(spr, x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalCompositeOperation = prevComp;
    ctx.globalAlpha = prevAlpha;
  }

  drawDecals(ctx) {
    if (!this.decals.length) return;
    const prevAlpha = ctx.globalAlpha;
    for (const d of this.decals) {
      const fade = Math.min(1, d.life / 60);
      const spr = this._getDecalSprite(d.kind);
      ctx.globalAlpha = fade;
      ctx.drawImage(spr, d.x - d.radius, d.y - d.radius, d.radius * 2, d.radius * 2);
    }
    ctx.globalAlpha = prevAlpha;
  }

  drawForeground(ctx) {
    // 1) Living Biome Weather (using cached glow sprites for locked 60 FPS)
    const ambCount = this.quality === 'high' ? this.ambient.length : (this.quality === 'medium' ? 14 : 6);
    const useAmbGlow = this.quality !== 'low' && (this.theme === 'lava' || this.theme === 'void' || this.theme === 'grassland');
    ctx.save();
    for (let i = 0; i < ambCount; i++) {
      const a = this.ambient[i];
      const twinkle = 0.55 + 0.45 * Math.sin(a.phase * 1.8);
      if (useAmbGlow) {
        const spr = this._getGlowSprite(a.color);
        const r = a.size * 3.8;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.34 * twinkle;
        ctx.drawImage(spr, a.x - r, a.y - r, r * 2, r * 2);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = a.alpha * twinkle;
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2) Additive Beams, Railgun Lasers, Jagged Lightning, Fusion Pillars
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.beams) {
      const fade = b.life / b.maxLife;
      ctx.globalAlpha = fade;
      if (b.style === 'lightning' && b.points && b.points.length >= 2) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = b.color;
        ctx.lineWidth = (b.width + 5) * fade;
        ctx.beginPath();
        ctx.moveTo(b.points[0].x, b.points[0].y);
        for (let j = 1; j < b.points.length; j++) ctx.lineTo(b.points[j].x, b.points[j].y);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, 2.2 * fade);
        ctx.stroke();
        this.drawGlow(ctx, b.x2, b.y2, 34 * fade + 8, b.color, 0.65 * fade);
      } else if (b.style === 'pillar') {
        const w = b.width * fade;
        const grad = ctx.createLinearGradient(b.x1 - w, 0, b.x1 + w, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.3, b.color);
        grad.addColorStop(0.5, '#ffffff');
        grad.addColorStop(0.7, b.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(b.x1 - w, 0, w * 2, b.y1 + 12);
        this.drawGlow(ctx, b.x1, b.y1, 95 * fade + 16, b.color, 0.75 * fade);
      } else {
        ctx.lineCap = 'round';
        ctx.strokeStyle = b.color;
        ctx.lineWidth = (b.width + 6) * fade;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, b.width * 0.6 * fade);
        ctx.stroke();

        if (b.style === 'railgun') {
          for (const frac of [0.22, 0.52, 0.80]) {
            const rx = b.x1 + (b.x2 - b.x1) * frac;
            const ry = b.y1 + (b.y2 - b.y1) * frac;
            const rr = (16 - frac * 6) * (1.25 - fade * 0.5);
            ctx.strokeStyle = b.color;
            ctx.lineWidth = 2 * fade;
            ctx.beginPath();
            ctx.arc(rx, ry, Math.max(3, rr), 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        this.drawGlow(ctx, b.x2, b.y2, 30 * fade + 8, b.color, 0.65 * fade);
      }
    }

    // 3) Expanding Shockwave Rings
    for (const s of this.shockwaves) {
      const prog = 1 - s.life / s.maxLife;
      const eased = 1 - Math.pow(1 - prog, 3);
      const r = Math.max(4, s.maxRadius * eased);
      const fade = s.life / s.maxLife;

      if (s.fillAlpha > 0) {
        const spr = this._getGlowSprite(s.color);
        ctx.globalAlpha = s.fillAlpha * 0.7 * fade;
        ctx.drawImage(spr, s.x - r, s.y - r, r * 2, r * 2);
      }

      ctx.globalAlpha = 0.92 * fade;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1.5, s.thickness * fade);
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.72 * fade;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, s.thickness * 0.4 * fade);
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(2, r - 2), 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4) Luminous Particles & Sparks
    for (const p of this.particles) {
      const fade = p.life / p.maxLife;
      ctx.globalAlpha = fade;
      if (p.spark) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.4, p.size * fade);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1, p.size * 0.65 * fade), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5) Screen Flash Overlay
    if (this.flashAlpha > 0.005) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    // 6) Physics Floating Combat Text
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      const fade = Math.min(1, (t.life / t.maxLife) * 1.5);
      const pop = t.life > t.maxLife - 6 ? 1 + (t.life - (t.maxLife - 6)) * 0.07 : 1;
      ctx.globalAlpha = fade;
      ctx.font = `900 ${Math.round((t.big ? 21 : 15) * pop)}px system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(8, 10, 18, 0.9)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }
}

window.WebVFX = WebVFX;
