/**
 * Tower Defense Advanced — 50 Stages Ultra-VFX Web Engine
 * Reads directly from data/*.json (compatible with Game Manager & Map Editor exports)
 */
(() => {
  'use strict';

  const LOGICAL_W = 1200;
  const LOGICAL_H = 800;
  const PLAY_MIN_Y = 55;
  const PLAY_MAX_Y = 740;
  const GRID_SIZE = 40;
  const TARGET_MODES = ['first', 'strong', 'weak', 'close', 'undebuffed'];
  const ELEMENT_ORDER = ['fire', 'water', 'nature', 'earth', 'light', 'dark'];
  const TRIPLE_TOWER_IDS = ['polar_tower', 'impulse_tower', 'nova_tower', 'laser_tower'];
  const STORAGE_SETTINGS_KEY = 'td_advanced_web_settings_v1';
  const STORAGE_CLEARED_KEY = 'td_advanced_web_cleared_v1';
  const STORAGE_STARS_KEY = 'td_advanced_web_stars_v1';
  const STORAGE_PROFILES_KEY = 'td_advanced_email_profiles_v1';
  const STORAGE_ACTIVE_EMAIL_KEY = 'td_advanced_active_email_v1';
  const STORAGE_TUTORIAL_KEY = 'td_advanced_tutorial_done_v1';

  const ELEMENT_COUNTERED_BY = {
    nature: 'fire', fire: 'water', water: 'light',
    earth: 'nature', light: 'dark', dark: 'earth'
  };

  const WAVE_TRAIT_META = {
    haste:       { icon: '⚡', label: 'Haste',       tip: '+25% Move Speed' },
    armored:     { icon: '🛡️', label: 'Armored',     tip: '+40 Armor (Use Magic/DoT)' },
    splitting:   { icon: '🧬', label: 'Splitting',   tip: 'Splits into 2 mini-units on death' },
    spellshield: { icon: '✨', label: 'Spellshield', tip: '+45 Magic Resist (Use Physical)' },
    mechanical:  { icon: '⚙️', label: 'Mechanical',  tip: 'Immune to Slow/Stun/Freeze' },
    undead:      { icon: '💀', label: 'Undead',      tip: 'Revives once at 40% HP' }
  };

  const COMMANDER_SKILLS = {
    meteor:     { id: 'meteor',     name: 'Meteor Strike', icon: '☄️', cd: 28, radius: 120, color: '#ff6b35', key: 'q' },
    nova:       { id: 'nova',       name: 'Frost Nova',    icon: '❄️', cd: 24, radius: 145, color: '#5ce1ff', key: 'e' },
    overcharge: { id: 'overcharge', name: 'Overcharge',    icon: '⚡', cd: 32, radius: 185, color: '#ffe066', key: 'v' }
  };

  const BIOME_MODIFIERS = {
    grassland: { icon: '🌿', name: 'Fertile Ground', desc: '+5% Wave Clear Gold', waveGoldMult: 1.05 },
    desert:    { icon: '🏜️', name: 'Solar Heat',     desc: 'Fire Towers +12% DMG', fireDmgMult: 1.12 },
    snow:      { icon: '❄️', name: 'Glacial Winds',  desc: 'Enemies -6% Speed', enemySpeedMult: 0.94 },
    lava:      { icon: '🌋', name: 'Magma Forge',    desc: 'Fire & Earth +10% DMG', fireDmgMult: 1.10, earthDmgMult: 1.10 },
    void:      { icon: '🌌', name: 'Arcane Rift',    desc: 'Magic/Ultimate +12% DMG • Skills -12% CD', magicDmgMult: 1.12, skillCdMult: 0.88 }
  };

  const STAR_TALENTS = [
    { stars: 3,  name: 'Royal Treasury',   desc: '+$40 Start Gold' },
    { stars: 10, name: 'Merchant Guild',   desc: '4% Interest (Cap $200)' },
    { stars: 20, name: 'Arcane Mastery',   desc: '-15% Skill Cooldown' },
    { stars: 35, name: 'Master Architect', desc: '80% Tower Sell Refund' }
  ];

  const ELEMENT_INFUSION_SPECS = {
    fire:   { label: 'Fire',   effect: 'burn',       color: '#ff5a28', sec: '#ffa502', desc: '🔥 เสริมธาตุไฟ: ติดสถานะเผาไหม้ Burn และชนะทาง Nature 1.5×' },
    water:  { label: 'Frost',  effect: 'slow',       color: '#28c3ff', sec: '#a9e4ff', desc: '💧 เสริมธาตุน้ำ: ติดสถานะหน่วง Slow และชนะทาง Fire 1.5×' },
    nature: { label: 'Thorn',  effect: 'bleed',      color: '#32dc64', sec: '#b8f5c8', desc: '🌿 เสริมธาตุธรรมชาติ: ติดสถานะเลือดไหล Bleed และชนะทาง Earth 1.5×' },
    earth:  { label: 'Quake',  effect: 'stun',       color: '#d98a38', sec: '#f6d07a', desc: '🪨 เสริมธาตุดิน: ติดสถานะสตัน Stun และชนะทาง Dark 1.5×' },
    light:  { label: 'Solar',  effect: 'vulnerable', color: '#f9ca24', sec: '#fff6a9', desc: '☀️ เสริมธาตุแสง: ติดสถานะเปราะบาง Vulnerable (+35% DMG) และชนะทาง Water 1.5×' },
    dark:   { label: 'Shadow', effect: 'poison',     color: '#9b59b6', sec: '#e0aaff', desc: '🌑 เสริมธาตุมืด: ติดสถานะพิษ Poison และชนะทาง Light 1.5×' }
  };

  function escapeHtml(raw) {
    return String(raw ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeHexColor(col, fallback = '#74b9ff') {
    return /^#[0-9a-fA-F]{6}$/.test(String(col || '')) ? String(col) : fallback;
  }

  function canTowerHitEnemy(tower, enemy) {
    if (!tower || !enemy) return false;
    const tt = String((tower.data && tower.data.target_type) || 'both').toLowerCase();
    const mt = String(enemy.moveType || (enemy.data && enemy.data.move_type) || 'ground').toLowerCase();
    if (tt === 'ground') return mt !== 'air';
    if (tt === 'air') return mt === 'air';
    return true;
  }

  function getElementalMultiplier(attackElements, enemyElement) {
    const en = String(enemyElement || 'neutral').toLowerCase();
    const strongMap = window.ELEMENT_STRONG_AGAINST || {
      water: 'fire', fire: 'nature', nature: 'earth',
      earth: 'dark', dark: 'light', light: 'water'
    };
    if (!en || en === 'neutral' || !Array.isArray(attackElements) || !attackElements.length) {
      return 1.0;
    }
    let mult = 1.0;
    for (const rawEl of attackElements) {
      const el = String(rawEl || 'neutral').toLowerCase();
      if (strongMap[el] === en) return 1.5;
      if (strongMap[en] === el) mult = 0.75;
    }
    return mult;
  }

  // ==========================================
  // DATA NORMALIZERS (match Python engine)
  // ==========================================
  function normalizeTower(raw) {
    const stats = raw.stats || {};
    const app = raw.appearance || {};
    const type = raw.type || 'basic';
    const defaultSplash = type === 'cannon' ? 65 : 0;
    const defaultBarrels = {
      basic: 'single', sniper: 'sniper', cannon: 'cannon',
      magic: 'prism', ultimate: 'gatling', hybrid: 'dual'
    };
    let elements = raw.elements;
    if (!Array.isArray(elements)) {
      elements = typeof elements === 'string' && elements ? [elements] : ['neutral'];
    }
    return {
      name: String(raw.name || 'Tower').trim(),
      type,
      elements: elements.map(e => String(e).toLowerCase()),
      target_type: String(raw.target_type || (type === 'cannon' ? 'ground' : 'both')).toLowerCase(),
      aa_specialist: Boolean(raw.aa_specialist),
      kinetic_distance_bonus: Boolean(raw.kinetic_distance_bonus),
      tier: Number(raw.tier || 1),
      aura_buff: raw.aura_buff ? { ...raw.aura_buff } : null,
      cost: Math.round(Number(stats.cost ?? raw.cost ?? 200)),
      damage: Number(stats.damage ?? raw.damage ?? 15),
      range: Number(stats.range ?? raw.range ?? 120),
      attack_speed: Number(stats.attack_speed ?? raw.attack_speed ?? 1.0),
      proj_speed: Number(stats.proj_speed ?? raw.proj_speed ?? 9.0),
      splash_radius: Number(stats.splash_radius ?? raw.splash_radius ?? defaultSplash),
      effects: Array.isArray(raw.effects) ? [...raw.effects] : [],
      upgrades: raw.upgrades || { max_level: 5, cost_multiplier: 1.5, damage_bonus: 5 },
      color: app.color || raw.color || '#27ae60',
      secondary_color: app.secondary_color || raw.secondary_color || '#ffffff',
      shape: app.shape || raw.shape || 'circle',
      barrel_style: app.barrel_style || raw.barrel_style || defaultBarrels[type] || 'single',
      aura_style: app.aura_style || raw.aura_style || 'none',
      size: Math.round(Number(app.size ?? raw.size ?? 20)),
      description: raw.description || ''
    };
  }

  function normalizeEnemy(raw) {
    const stats = raw.stats || {};
    const app = raw.appearance || {};
    const isBoss = Boolean(raw.is_boss);
    const type = raw.type || 'normal';
    const defaultFeats = {
      normal: 'eyes', fast: 'horns', tank: 'armor', armored: 'armor',
      magic: 'spikes', flying: 'wings', boss: 'crown'
    };
    const baseSize = Number(app.size ?? raw.size ?? 15);
    return {
      name: String(raw.name || 'Enemy'),
      type,
      move_type: String(raw.move_type || (type === 'flying' ? 'air' : 'ground')).toLowerCase(),
      element: String(raw.element || 'neutral').toLowerCase(),
      health: Number(stats.health ?? raw.health ?? 50),
      speed: Number(stats.speed ?? raw.speed ?? 1.5),
      armor: Number(stats.armor ?? raw.armor ?? 0),
      magic_resist: Number(stats.magic_resist ?? raw.magic_resist ?? 0),
      reward: Number(stats.reward ?? raw.reward ?? 20),
      is_boss: isBoss,
      abilities: Array.isArray(raw.abilities) ? [...raw.abilities] : [],
      phases: Array.isArray(raw.phases) ? [...raw.phases] : [],
      special_attacks: Array.isArray(raw.special_attacks) ? [...raw.special_attacks] : [],
      color: app.color || raw.color || '#e74c3c',
      secondary_color: app.secondary_color || raw.secondary_color || (isBoss ? '#ffd700' : '#ffffff'),
      shape: app.shape || raw.shape || 'circle',
      feature_style: app.feature_style || raw.feature_style || (isBoss ? 'crown' : (defaultFeats[type] || 'eyes')),
      aura_style: app.aura_style || raw.aura_style || (isBoss ? 'flame' : 'none'),
      size: Math.min(38, baseSize * (isBoss && baseSize < 25 ? 1.35 : 1))
    };
  }

  function pointSegmentDist(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (dx === 0 && dy === 0) return Math.hypot(px - a[0], py - a[1]);
    const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
  }

  // ==========================================
  // ENTITIES: Enemy, Tower, Bullet
  // ==========================================
  class EnemyEntity {
    constructor(path, rawData, healthMult = 1, waveTrait = null) {
      this.data = normalizeEnemy(rawData);
      this.path = path;
      this.pathIndex = 0;
      this.x = path[0][0];
      this.y = path[0][1];
      this.alive = true;
      this.isBoss = this.data.is_boss;
      this.moveType = this.data.move_type || 'ground';
      this.name = this.data.name;
      this.trait = this.isBoss ? null : (waveTrait || null);
      this.revived = false;
      this.justRevived = false;
      this.isSplitChild = false;
      this.maxHealth = Math.max(1, this.data.health * healthMult);
      this.health = this.maxHealth;
      this.baseSpeed = this.data.speed * (this.trait === 'haste' ? 1.25 : 1.0);
      this.currentSpeed = this.baseSpeed;
      this.armor = this.data.armor + (this.trait === 'armored' ? 40 : 0);
      this.magicResist = (this.data.magic_resist || 0) + (this.trait === 'spellshield' ? 45 : 0);
      this.reward = this.data.reward;
      this.size = this.data.size;
      this.canMove = true;
      this.facingAngle = 0;
      this.effects = [];
      this.abilities = [...this.data.abilities];
      this.phases = [...this.data.phases];
      this.specialAttacks = [...(this.data.special_attacks || [])];
      this.triggeredPhases = new Set();
      this.shieldCharges = this.abilities.includes('Magic Shield') ? 2 : 0;
      this.speedBurstTimer = 0;
      this.damageTakenMult = 1.0;
      this.hitFlash = 0;
      this.ccImmunityTimer = 0;
      this.ccCount = 0;
      this.bossSkillCooldown = this.isBoss ? 220 : 0;
      this.pendingBossEvent = null;
    }

    getProgress() {
      if (!this.path || this.pathIndex >= this.path.length - 1) return this.path.length * 10000;
      const nxt = this.path[this.pathIndex + 1];
      return this.pathIndex * 1000 - Math.hypot(nxt[0] - this.x, nxt[1] - this.y);
    }

    applyEffect(name, effectsCatalog, opts = {}) {
      // Mechanical trait is immune to movement CC
      if (this.trait === 'mechanical' && (name === 'slow' || name === 'stun' || name === 'freeze' || name === 'confuse')) {
        return false;
      }
      const cfg = (effectsCatalog && effectsCatalog[name]) || {};
      const existing = this.effects.find(e => e.type === name);
      let duration = Number(cfg.duration ?? (name === 'stun' ? 1.1 : name === 'freeze' ? 2.0 : 3.2));
      const dpt = Number(cfg.damage_per_tick ?? (name === 'burn' ? 8 : name === 'bleed' ? 7 : name === 'poison' ? 6 : name === 'shock' ? 10 : 0));
      const tps = Number(cfg.ticks_per_second ?? 2.0);
      const slowPct = name === 'slow' ? Math.min(0.85, Number(cfg.strength ?? 45) / 100) : 0;

      // Hard CC (Stun / Freeze): Proc chance + Diminishing Returns + Boss Resistance (no perma-lock!)
      if (name === 'stun' || name === 'freeze') {
        if (!opts.force && this.ccImmunityTimer > 0) return false;
        if (!opts.force) {
          const chance = name === 'freeze' ? (opts.highProc ? 0.45 : 0.30) : (opts.highProc ? 0.52 : 0.38);
          if (Math.random() > chance) return false;
        }
        const dr = Math.pow(0.7, Math.min(3, this.ccCount));
        const bossMult = this.isBoss ? 0.36 : 1.0;
        duration = Math.max(0.28, duration * dr * bossMult);
        this.ccCount++;
        this.ccImmunityTimer = duration + (this.isBoss ? 3.2 : 1.3);
      }

      if (existing) {
        existing.remaining = Math.max(existing.remaining, duration);
        if (cfg.stackable && existing.stacks < 5) existing.stacks += 1;
      } else {
        this.effects.push({
          type: name,
          remaining: duration,
          dpt,
          tickInterval: tps > 0 ? 1 / tps : 0.5,
          tickTimer: 0,
          slowPct,
          stacks: 1
        });
      }
      return true;
    }

    takeDamage(dmg, damageType = 'physical') {
      if (!this.alive) return 0;
      const mode = damageType === true ? 'physical' : (damageType === false ? 'true' : String(damageType || 'physical'));
      let actual = dmg;
      if (mode !== 'true' && this.shieldCharges > 0) {
        this.shieldCharges -= 1;
        actual *= 0.25;
      }
      if (mode === 'physical') {
        actual *= 100 / (100 + Math.max(0, this.armor));
      } else if (mode === 'magic') {
        actual *= 100 / (100 + Math.max(0, this.magicResist));
      }
      actual *= this.damageTakenMult;
      const before = this.health;
      this.health -= actual;
      this.hitFlash = 4;
      if (this.health <= 0) {
        if (this.trait === 'undead' && !this.revived && !this.isBoss) {
          this.revived = true;
          this.justRevived = true;
          this.health = Math.max(1, this.maxHealth * 0.4);
          this.effects = [];
          return Math.max(0, before);
        }
        this.health = 0;
        this.alive = false;
      }
      return Math.max(0, before - this.health);
    }

    update() {
      if (!this.alive) return false;
      if (this.hitFlash > 0) this.hitFlash--;

      // Update status effects
      let speedMult = 1.0;
      this.canMove = true;
      this.damageTakenMult = 1.0;
      let dotDmg = 0;
      const dt = 1 / 60;
      if (this.ccImmunityTimer > 0) this.ccImmunityTimer = Math.max(0, this.ccImmunityTimer - dt);

      for (let i = this.effects.length - 1; i >= 0; i--) {
        const ef = this.effects[i];
        ef.remaining -= dt;
        if (ef.dpt > 0) {
          ef.tickTimer += dt;
          if (ef.tickTimer >= ef.tickInterval) {
            ef.tickTimer -= ef.tickInterval;
            dotDmg += ef.dpt * ef.stacks;
          }
        }
        if (ef.type === 'slow') speedMult *= (1 - ef.slowPct);
        else if (ef.type === 'stun' || ef.type === 'freeze') this.canMove = false;
        else if (ef.type === 'vulnerable') this.damageTakenMult = 1.35;
        if (ef.remaining <= 0) this.effects.splice(i, 1);
      }
      if (dotDmg > 0) this.takeDamage(dotDmg, 'true');
      if (!this.alive) return false;

      // Boss phases & abilities (fixed: Magic Shield actually grants +4 charges!)
      const hpPct = (this.health / this.maxHealth) * 100;
      this.phases.forEach((ph, idx) => {
        if (!this.triggeredPhases.has(idx) && hpPct > 0 && hpPct <= Number(ph.hp_threshold || 0)) {
          this.triggeredPhases.add(idx);
          if (ph.new_ability) {
            if (!this.abilities.includes(ph.new_ability)) this.abilities.push(ph.new_ability);
            if (ph.new_ability === 'Magic Shield') this.shieldCharges += 4;
          }
          this.baseSpeed *= 1.1;
          this.pendingBossEvent = { type: 'phase', label: ph.new_ability || 'Enrage', x: this.x, y: this.y };
        }
      });

      // Active Boss Special Attacks on cooldown
      if (this.isBoss && this.specialAttacks.length > 0 && this.canMove) {
        this.bossSkillCooldown--;
        if (this.bossSkillCooldown <= 0) {
          this.bossSkillCooldown = 340; // ~5.6s between special attacks
          const atk = this.specialAttacks[Math.floor(Math.random() * this.specialAttacks.length)];
          this.pendingBossEvent = { type: 'special', attack: atk, x: this.x, y: this.y };
        }
      }

      if (this.abilities.includes('Regeneration') && this.health < this.maxHealth) {
        this.health = Math.min(this.maxHealth, this.health + (this.maxHealth * 0.01) / 60);
      }

      this.currentSpeed = this.baseSpeed * speedMult * (this.isBoss ? 0.72 : 1.0);
      if (this.abilities.includes('Speed Burst')) {
        this.speedBurstTimer = (this.speedBurstTimer + 1) % 240;
        if (this.speedBurstTimer < 60) this.currentSpeed *= 1.35;
      }

      // Move along path
      if (this.canMove && this.pathIndex < this.path.length - 1) {
        const confused = this.effects.some(e => e.type === 'confuse');
        let rem = this.currentSpeed * (confused ? 0.45 : 1.0);
        while (rem > 0 && this.pathIndex < this.path.length - 1) {
          const [tx, ty] = this.path[this.pathIndex + 1];
          const dx = tx - this.x, dy = ty - this.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.001) this.facingAngle = Math.atan2(dy, dx);
          if (dist <= rem) {
            this.x = tx; this.y = ty;
            rem -= dist;
            this.pathIndex++;
          } else {
            this.x += (dx / dist) * rem;
            this.y += (dy / dist) * rem;
            rem = 0;
          }
        }
      }
      return true;
    }
  }

  class TowerEntity {
    constructor(x, y, id, rawData, refundRatio = 0.7) {
      this.x = x;
      this.y = y;
      this.towerId = id;
      this.data = normalizeTower(rawData);
      this.level = 1;
      this.maxLevel = Math.round(Number(this.data.upgrades.max_level ?? 5));
      this.target = null;
      this.targetMode = 'first';
      this.cooldown = 0;
      this.totalDamage = 0;
      this.kills = 0;
      this.size = this.data.size;
      this.angle = 0;
      this.recoil = 0;
      this.buildAnim = 30;
      this.refundRatio = refundRatio;
      this.investedCost = this.data.cost;
      this.spotBonus = null; // 'range' | 'damage' | null
      this.auraDmgMult = 1.0;
      this.auraSpdMult = 1.0;
      this.overchargeTimer = 0;
      this.disabledTimer = 0;
    }

    get damageType() {
      return ['magic', 'hybrid', 'ultimate'].includes(this.data.type) ? 'magic' : 'physical';
    }
    get damage() {
      const base = this.data.damage + (this.level - 1) * Number(this.data.upgrades.damage_bonus ?? 5);
      const spotMult = this.spotBonus === 'damage' ? 1.15 : 1.0;
      return base * spotMult * this.auraDmgMult;
    }
    get range() {
      const base = this.data.range + (this.level - 1) * 12;
      return base * (this.spotBonus === 'range' ? 1.15 : 1.0);
    }
    get attackSpeed() {
      const base = this.data.attack_speed * (1 + (this.level - 1) * 0.12);
      return base * this.auraSpdMult * (this.overchargeTimer > 0 ? 1.5 : 1.0);
    }
    get splashRadius() {
      return this.data.splash_radius > 0 ? this.data.splash_radius + (this.level - 1) * 5 : 0;
    }
    get upgradeCost() {
      const mult = Number(this.data.upgrades.cost_multiplier ?? 1.5);
      return Math.floor(this.data.cost * Math.pow(mult, this.level - 1) * 0.6);
    }
    get sellValue() {
      return Math.floor(Math.max(this.data.cost, this.investedCost) * this.refundRatio);
    }

    canUpgrade() { return this.level < this.maxLevel; }
    cycleTargetMode() {
      const idx = TARGET_MODES.indexOf(this.targetMode);
      this.targetMode = TARGET_MODES[(idx + 1) % TARGET_MODES.length];
      return this.targetMode;
    }

    findTarget(enemies) {
      const inRange = [];
      for (const e of enemies) {
        if (!e.alive || !canTowerHitEnemy(this, e)) continue;
        const d = Math.hypot(this.x - e.x, this.y - e.y);
        if (d <= this.range) inRange.push({ e, d });
      }
      if (!inRange.length) { this.target = null; return; }
      if (this.targetMode === 'strong') {
        inRange.sort((a, b) => (b.e.health - a.e.health) || (b.e.getProgress() - a.e.getProgress()));
      } else if (this.targetMode === 'weak') {
        inRange.sort((a, b) => (a.e.health - b.e.health) || (b.e.getProgress() - a.e.getProgress()));
      } else if (this.targetMode === 'close') {
        inRange.sort((a, b) => a.d - b.d);
      } else if (this.targetMode === 'undebuffed') {
        const myEffs = (this.data.effects || []).map(x => String(x).toLowerCase());
        const score = (en) => {
          const active = new Set((en.effects || []).map(ef => ef.type));
          if (myEffs.length) {
            let missing = 0;
            for (const me of myEffs) if (!active.has(me)) missing++;
            return missing;
          }
          return active.size === 0 ? 1 : 0;
        };
        inRange.sort((a, b) => (score(b.e) - score(a.e)) || (b.e.getProgress() - a.e.getProgress()));
      } else {
        inRange.sort((a, b) => b.e.getProgress() - a.e.getProgress());
      }
      this.target = inRange[0].e;
    }
  }

  class BulletEntity {
    constructor(x, y, target, damage, speed, color, sourceTower, splashRadius, effects) {
      this.x = x; this.y = y;
      this.target = target;
      this.damage = damage;
      this.speed = Math.max(2, Number(speed) || 9);
      this.color = color;
      this.sourceTower = sourceTower;
      this.splashRadius = splashRadius;
      this.effects = effects || [];
      this.alive = true;
      this.trail = [];
    }
  }

  // ==========================================
  // MAIN GAME ENGINE CONTROLLER
  // ==========================================
  class TowerDefenseWebApp {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.renderer = new window.WebRenderer();
      this.vfx = new window.WebVFX(LOGICAL_W, LOGICAL_H);
      this.sound = new window.WebSoundManager(true, 0.7);
      this.cloud = typeof window.WebCloudManager === 'function' ? new window.WebCloudManager() : null;
      this.tutorialDone = this._loadTutorialDone();
      this.tutorialStep = 0;

      this.data = {};
      this.clearedMaps = this._loadClearedMaps();
      this.stageStars = this._loadStageStars();
      this.userSettings = this._loadUserSettings();

      this.currentMapId = 'stage_01';
      this.currentMapName = 'Stage 01';
      this.stageNumber = 1;
      this.chapterNumber = 1;
      this.mapTheme = 'grassland';
      this.stageSelectPage = 0;
      this.hoveredMapId = 'stage_01';

      this.path = [];
      this.towerSpots = [];
      this.bonusSpots = [];
      this.decorations = [];
      this.obstacles = [];
      this.towers = [];
      this.enemies = [];
      this.bullets = [];

      this.money = 450;
      this.health = 100;
      this.maxHealthBase = 100;
      this.elementMode = 'classic'; // 'classic' | 'random' | 'free'
      this.elementBuildMode = true; // Derived from elementMode !== 'free'
      this.elementPoints = 0;
      this.elementLevels = { fire: 0, water: 0, nature: 0, earth: 0, light: 0, dark: 0 };
      this.bonusIncome = 0;
      this.earlyCallCount = 0;
      this.waveElapsedTicks = 0;
      this.skillCooldowns = { meteor: 0, nova: 0, overcharge: 0 };
      this.activeSkill = null;
      this.selectedSpot = null;
      this.unlockAllStages = false;
      this.talentsEnabled = true;
      this.dailyChallengeActive = false;
      this._dailyRngState = 1;
      this.bgmThemePref = 'auto'; // 'auto' | 'title' | 'grassland' | 'desert' | 'snow' | 'lava' | 'void' | 'boss'
      this.maxTowers = 20;
      this.camera = { zoom: 1.0, panX: 0, panY: 0 };
      this._activePointers = new Map();
      this._pinchStartDist = 0;
      this._pinchStartZoom = 1;
      this._dragState = null;
      this.spectatingPlayerId = null;
      this.activeEmail = this._loadActiveEmail();
      this.profiles = this._loadAllProfiles();
      if (this.activeEmail && this.profiles[this.activeEmail]) {
        for (const m of (this.profiles[this.activeEmail].clearedMaps || [])) this.clearedMaps.add(m);
      }
      this.mp = new window.WebMultiplayerManager({
        onRosterChange: (players) => this._onMpRosterChange(players),
        onChat: (entry) => this._onMpChat(entry),
        onStartMatch: (stageId, mode) => this._onMpStartMatch(stageId, mode),
        onWaveSync: (waveNum) => this._onMpWaveSync(waveNum),
        onGiftGold: (fromName, amount) => this._onMpGiftGold(fromName, amount),
        onSendCreep: (fromName, creepType) => this._onMpSendCreep(fromName, creepType),
        onStatus: (msg, isErr) => this._onMpStatus(msg, isErr)
      });
      this.allowSell = true;
      this.enableBoss = true;
      this.refundRatio = 0.7;
      this.difficulty = 'normal';
      this.enemyHealthMult = 1.0;
      this.rewardMult = 1.0;

      this.wave = 0;
      this.targetWaves = 10;
      this.kills = 0;
      this.score = 0;
      this.currentWave = null;
      this.waveComplete = true;
      this.bossSpawned = false;
      this.spawnTimer = 0;
      this.autoWave = false;
      this.autoWaveDelay = 0;
      this.timeScale = 1;
      this.paused = false;
      this.gameOver = false;
      this.victory = false;
      this.endlessMode = false;

      this.availableTowers = [];
      this.placingTower = false;
      this.selectedTowerId = null;
      this.selectedTowerData = null;
      this.selectedTowerObj = null;
      this.pointerPos = { x: 600, y: 400 };
      this.tick = 0;
      this.bannerTimer = 0;
      this.screenMode = 'title'; // 'title' | 'stages' | 'game'

      this._titleStars = Array.from({ length: 65 }, () => ({
        x: Math.random(), y: Math.random(),
        vx: (Math.random() - 0.5) * 0.0005,
        vy: -0.0002 - Math.random() * 0.0005,
        r: 1 + Math.random() * 2.5,
        c: ['#74b9ff', '#ffeaa7', '#a29bfe', '#55efc4'][Math.floor(Math.random() * 4)]
      }));

      this._bindDOM();
      this._setupDialogFallback();
      this._init();
    }

    async _init() {
      await this._loadAllData();
      this._applySavedSettings();
      this.availableTowers = Object.entries(this.data.towers || {}).slice(0, 8);
      this.availableTowersNorm = this.availableTowers.map(([tid, tdata]) => ({ tid, norm: normalizeTower(tdata) }));
      this._lastHudSig = '';
      this._lastShopSig = '';
      this._lastInspSig = '';
      this._renderQueue = [];

      // Always populate shared UI guides & stage selectors (fixes BUG-1 when entering via ?map=)
      this._populateTitleShowcases();
      this._populateComboGuide();
      this._buildStageSelector();
      this._populateMpStageSelect();

      const params = new URLSearchParams(window.location.search);
      const urlMap = params.get('map');
      const urlRoom = params.get('room');
      if (urlMap && this.data.maps && this.data.maps[urlMap] && this.isStageUnlocked(urlMap)) {
        this.currentMapId = urlMap;
        this.setupGame();
        this.showScreen('game');
      } else {
        this.currentMapId = Object.keys(this.data.maps || {})[0] || 'stage_01';
        this.setupGame();
        this.showScreen('title');
      }

      this._buildElementAltarDOM();
      this._buildShopDOM();
      this._syncElementAltar();
      this._syncAccountUI();
      this._syncHUD();

      // If opened via friend's ?room=CODE invite link, open Join Lobby automatically!
      if (urlRoom) {
        const inp = document.getElementById('mp-join-code');
        if (inp) inp.value = urlRoom.toUpperCase();
        this.openMpDialog();
      }

      // Smooth 60 FPS loop (capped catch-up steps to prevent micro-stutter hitches)
      let last = performance.now();
      let acc = 0;
      const step = 1000 / 60;
      const frame = (now) => {
        const delta = Math.min(50, Math.max(0, now - last));
        last = now;
        acc += delta;

        let subSteps = 0;
        while (acc >= step && subSteps < 2) {
          this.tick++;
          if (this.screenMode === 'game') {
            this.updateGame();
          }
          acc -= step;
          subSteps++;
        }
        if (acc > step * 2) acc = 0;

        if (this.screenMode === 'game') {
          this.drawGame();
        } else if (this.screenMode === 'title') {
          this._drawTitleBackground();
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }

    async _loadAllData() {
      const files = ['towers', 'enemies', 'maps', 'waves', 'effects', 'combinations', 'settings', 'bosses'];
      const results = await Promise.all(
        files.map(async (f) => {
          try {
            const resp = await fetch(`data/${f}.json`, { cache: 'no-cache' });
            if (!resp.ok) throw new Error(resp.statusText);
            return [f, await resp.json()];
          } catch (_) {
            return [f, {}];
          }
        })
      );
      for (const [k, v] of results) this.data[k] = v || {};
    }

    _loadUserSettings() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_SETTINGS_KEY) || '{}');
      } catch (_) { return {}; }
    }

    _saveUserSettings() {
      const payload = {
        sfx_enabled: this.sound.enabled,
        sfx_volume: Number(this.sound.volume.toFixed(2)),
        bgm_enabled: this.sound.bgmEnabled,
        bgm_volume: Number(this.sound.bgmVolume.toFixed(2)),
        bgm_theme: this.bgmThemePref || 'auto',
        difficulty: this.difficulty,
        vfx_quality: this.vfx.quality,
        shake_enabled: this.vfx.shakeEnabled,
        allow_sell: this.allowSell,
        enable_boss: this.enableBoss,
        auto_wave: this.autoWave,
        element_mode: this.elementMode,
        element_build_mode: this.elementBuildMode,
        unlock_all_stages: this.unlockAllStages,
        talents_enabled: this.talentsEnabled
      };
      try { localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(payload)); } catch (_) {}
      this._updateTitleStatusPill();
    }

    _loadClearedMaps() {
      try {
        return new Set(JSON.parse(localStorage.getItem(STORAGE_CLEARED_KEY) || '[]'));
      } catch (_) { return new Set(); }
    }

    _saveClearedMaps() {
      try { localStorage.setItem(STORAGE_CLEARED_KEY, JSON.stringify([...this.clearedMaps])); } catch (_) {}
    }

    _loadStageStars() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_STARS_KEY) || '{}') || {};
      } catch (_) { return {}; }
    }

    _saveStageStars() {
      try { localStorage.setItem(STORAGE_STARS_KEY, JSON.stringify(this.stageStars || {})); } catch (_) {}
    }

    _applySavedSettings() {
      const base = this.data.settings || {};
      const rules = base.rules || {};
      const saved = this.userSettings || {};

      this.sound.enabled = saved.sfx_enabled ?? (base.sfx_enabled ?? true);
      this.sound.setVolume(saved.sfx_volume ?? (base.sfx_volume ?? 0.7));
      this.sound.bgmEnabled = saved.bgm_enabled ?? (base.bgm_enabled ?? true);
      this.sound.setBgmVolume(saved.bgm_volume ?? (base.bgm_volume ?? 0.45));
      this.bgmThemePref = saved.bgm_theme ?? 'auto';
      this.vfx.quality = saved.vfx_quality ?? (base.particles || 'high');
      this.vfx.shakeEnabled = saved.shake_enabled ?? true;
      this.allowSell = saved.allow_sell ?? (rules.allow_sell ?? true);
      this.enableBoss = saved.enable_boss ?? (rules.enable_boss ?? true);
      this.autoWave = saved.auto_wave ?? false;
      const savedMode = saved.element_mode;
      if (['classic', 'random', 'free'].includes(savedMode)) {
        this.elementMode = savedMode;
      } else {
        this.elementMode = (saved.element_build_mode === false) ? 'free' : 'classic';
      }
      this.elementBuildMode = this.elementMode !== 'free';
      this.unlockAllStages = Boolean(saved.unlock_all_stages ?? false);
      this.talentsEnabled = Boolean(saved.talents_enabled ?? true);
      this.setDifficulty(saved.difficulty ?? (base.difficulty || 'normal'), false);
    }

    setDifficulty(diff, save = true) {
      const d = ['easy', 'normal', 'hard', 'insane'].includes(String(diff).toLowerCase())
        ? String(diff).toLowerCase() : 'normal';
      this.difficulty = d;
      this.enemyHealthMult = { easy: 0.85, normal: 1.0, hard: 1.35, insane: 1.75 }[d];
      this.rewardMult = { easy: 1.25, normal: 1.0, hard: 0.9, insane: 0.8 }[d];
      if (save) this._saveUserSettings();
      this._syncSettingsUI();
      this._syncHUD();
    }

    // ==========================================
    // GAME SETUP & WAVE LOGIC
    // ==========================================
    setupGame() {
      const base = this.data.settings || {};
      const rules = base.rules || {};
      const mapData = (this.data.maps && this.data.maps[this.currentMapId]) || Object.values(this.data.maps || {})[0] || {
        name: 'Default Stage', stage: 1, theme: 'grassland',
        path: [[80, 360], [420, 360], [420, 200], [820, 200], [820, 500], [1120, 500]],
        tower_spots: [[240, 280], [240, 440], [560, 280], [720, 360], [960, 420]],
        decorations: [], obstacles: []
      };

      const talents = this.getActiveStarTalents();
      this.money = Math.round(Number(rules.start_money ?? base.starting_money ?? 450)) + (talents.startGoldBonus || 0);
      this.health = Math.round(Number(rules.start_health ?? base.starting_health ?? 100));
      this.maxHealthBase = this.health;
      this.elementBuildMode = this.elementMode !== 'free';
      this.elementPoints = 0;
      this.elementLevels = {
        fire: this.elementBuildMode ? 0 : 1,
        water: this.elementBuildMode ? 0 : 1,
        nature: this.elementBuildMode ? 0 : 1,
        earth: this.elementBuildMode ? 0 : 1,
        light: this.elementBuildMode ? 0 : 1,
        dark: this.elementBuildMode ? 0 : 1
      };
      this.bonusIncome = 0;
      this.earlyCallCount = 0;
      this.waveElapsedTicks = 0;
      this.skillCooldowns = { meteor: 0, nova: 0, overcharge: 0 };
      this.activeSkill = null;
      this.maxTowers = Math.round(Number(rules.max_towers ?? 20));
      const baseRefund = Math.max(0.1, Math.min(1.0, Number(rules.refund_percent ?? 70) / 100));
      this.refundRatio = Math.min(0.9, baseRefund + (talents.refundBonus || 0));

      this.currentMapName = mapData.name || this.currentMapId;
      this.stageNumber = Math.round(Number(mapData.stage || 1));
      this.chapterNumber = Math.round(Number(mapData.chapter || (Math.floor((this.stageNumber - 1) / 10) + 1)));
      this.mapTheme = mapData.theme || 'grassland';
      this.targetWaves = Math.round(Number(mapData.waves_to_win || (8 + this.chapterNumber * 4)));

      this.path = (mapData.path || []).map(p => [Number(p[0]), Number(p[1])]);
      this.towerSpots = (mapData.tower_spots || []).map(p => [Number(p[0]), Number(p[1])]);
      this.bonusSpots = (mapData.bonus_spots || []).map(b => ({ x: Number(b.x), y: Number(b.y), type: b.type || 'range' }));
      this.decorations = JSON.parse(JSON.stringify(mapData.decorations || []));
      this.obstacles = (mapData.obstacles || []).map(p => [Number(p[0]), Number(p[1])]);

      this.towers = [];
      this.enemies = [];
      this.bullets = [];
      this.vfx.clear();
      this.vfx.setTheme(this.mapTheme);

      this.wave = 0;
      this.kills = 0;
      this.score = 0;
      this.currentWave = null;
      this.waveComplete = true;
      this.bossSpawned = false;
      this.spawnTimer = 0;
      this.autoWaveDelay = 0;
      this.paused = false;
      this.gameOver = false;
      this.victory = false;
      this.endlessMode = false;
      this.placingTower = false;
      this.selectedTowerId = null;
      this.selectedTowerData = null;
      this.selectedTowerObj = null;
      this._closeSpotBuildPopover();

      this._lastHudSig = '';
      this._lastShopSig = '';
      if (this.camera) this.setCameraZoom(1.0);
      this.stopSpectating();
      this._showBanner(this.currentMapName, 140);
      const qn = document.getElementById('quick-stage-name');
      if (qn) qn.textContent = this.currentMapName.split(':')[0];
      this._syncElementAltar();
      this._syncNextWavePreview();
      this._syncSkillBar();
      this._syncSettingsUI();
      this._updateActiveBgmTheme();
      this._syncHUD();
      this._syncInspector();
      this._updateShopAffordability();
      this._syncMpLeaderboardVisibility();
    }

    // ==========================================
    // ELEMENT COLLECTING & SPECIALIZATION SYSTEM
    // ==========================================
    hasRequiredElements(elements) {
      if (!this.elementBuildMode) return true;
      const req = (elements || []).filter(e => e && e !== 'neutral');
      if (!req.length) return true;
      return req.every(e => (this.elementLevels[e] || 0) >= 1);
    }

    getElementMasteryMult(elements) {
      const req = (elements || []).filter(e => e && e !== 'neutral');
      if (!req.length) return 1.0;
      const bonuses = req.map(e => {
        const lv = this.elementLevels[e] || 0;
        return lv >= 3 ? 0.55 : (lv === 2 ? 0.25 : 0.0);
      }).sort((a, b) => b - a);
      // Primary element full bonus + 50% of secondary element bonus (rewards dual mastery!)
      return 1.0 + bonuses[0] + (bonuses[1] || 0) * 0.5;
    }

    upgradeElement(elKey, isAutoRandom = false) {
      if (!ELEMENT_ORDER.includes(elKey)) return;
      if (this.elementMode === 'random' && !isAutoRandom) {
        this.vfx.spawnText(LOGICAL_W / 2, LOGICAL_H - 95, '🎲 Chaos Random Mode: Elements unlock automatically every 4 waves!', '#ffeaa7', 60);
        this.sound.play('error');
        return;
      }
      const curr = this.elementLevels[elKey] || 0;
      if (curr >= 3) {
        this.vfx.spawnText(LOGICAL_W / 2, LOGICAL_H - 95, `${elKey.toUpperCase()} is MAX Lv.3!`, '#ffd859', 45);
        this.sound.play('error');
        return;
      }
      if (!isAutoRandom && this.elementPoints <= 0) {
        this.vfx.spawnText(LOGICAL_W / 2, LOGICAL_H - 95, 'Need 🪵 Wood! (Earn +1 🪵 every 4 Waves)', '#ff7675', 55);
        this.sound.play('error');
        return;
      }
      if (!isAutoRandom) this.elementPoints -= 1;
      this.elementLevels[elKey] = curr + 1;
      const icon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[elKey]) || '✨';
      const col = (window.ELEMENT_COLORS && window.ELEMENT_COLORS[elKey]) || '#ffd859';
      const bonusNote = this.elementLevels[elKey] === 1 ? 'Tower & Combos Unlocked!'
        : (this.elementLevels[elKey] === 2 ? '+25% Element DMG!' : 'MASTERY +55% Element DMG!');
      this.vfx.spawnFusionPillar(LOGICAL_W / 2, LOGICAL_H / 2, col);
      const prefix = isAutoRandom ? '🎲 RANDOM ' : '';
      this._showBanner(`${prefix}${icon} ${elKey.toUpperCase()} Lv.${this.elementLevels[elKey]} — ${bonusNote}`, 150);
      this.sound.play('combine');
      this._syncElementAltar();
      this._updateShopAffordability();
      this._syncInspector();
      this._syncHUD();
      this._pushMpState(true);
      if (this.tutorialStep === 5) this._completeTutorial(true);
    }

    getTotalStars() {
      return Object.values(this.stageStars || {}).reduce((acc, v) => acc + Math.max(0, Math.min(3, Number(v) || 0)), 0);
    }

    getActiveStarTalents() {
      if (!this.talentsEnabled || this.dailyChallengeActive) {
        return { startGoldBonus: 0, interestRate: 0.03, interestCap: 150, skillCdMult: 1.0, refundBonus: 0, count: 0 };
      }
      const stars = this.getTotalStars();
      return {
        startGoldBonus: stars >= 3 ? 40 : 0,
        interestRate: stars >= 10 ? 0.04 : 0.03,
        interestCap: stars >= 10 ? 200 : 150,
        skillCdMult: stars >= 20 ? 0.85 : 1.0,
        refundBonus: stars >= 35 ? 0.10 : 0,
        count: STAR_TALENTS.filter(t => stars >= t.stars).length
      };
    }

    _getBiomeMod() {
      return BIOME_MODIFIERS[this.mapTheme] || BIOME_MODIFIERS.grassland;
    }

    _nextDailyRand() {
      // Deterministic LCG PRNG for Daily Challenge Same-Random sequence
      this._dailyRngState = (Math.imul(1664525, this._dailyRngState) + 1013904223) >>> 0;
      return this._dailyRngState / 4294967296;
    }

    startDailyChallenge() {
      const today = new Date().toISOString().slice(0, 10);
      let seed = 2166136261;
      for (let i = 0; i < today.length; i++) {
        seed ^= today.charCodeAt(i);
        seed = Math.imul(seed, 16777619);
      }
      this._dailyRngState = (seed >>> 0) || 1337;
      const mapIds = Object.keys(this.data.maps || {});
      const pickIdx = mapIds.length ? (Math.floor(this._nextDailyRand() * mapIds.length) % mapIds.length) : 0;
      this.dailyChallengeActive = true;
      this.currentMapId = mapIds[pickIdx] || 'stage_01';
      this.elementMode = 'random';
      this.elementBuildMode = true;
      this.setDifficulty('hard', false);
      this.setupGame();
      this.showScreen('game');
      this._showBanner(`📅 DAILY CHALLENGE (${today}) • ${this.currentMapName} • Hard Same-Random!`, 190);
      this.sound.play('wave_start');
    }

    _grantWaveCompletionRewards(completedWaveNum, waveObj) {
      const bMod = this._getBiomeMod();
      const talents = this.getActiveStarTalents();
      const baseReward = Math.floor(((waveObj && waveObj.reward) || 100) * this.rewardMult * (bMod.waveGoldMult || 1.0)) + this.bonusIncome;
      const interest = Math.min(talents.interestCap, Math.floor(this.money * talents.interestRate));
      const totalGold = baseReward + interest;
      this.money += totalGold;
      this.score += baseReward;
      let bonusTxt = interest > 0 ? ` (+$${interest} Interest)` : '';
      if (this.elementBuildMode && completedWaveNum > 0 && completedWaveNum % 4 === 0) {
        if (this.elementMode === 'random') {
          const candidates = ELEMENT_ORDER.filter(e => (this.elementLevels[e] || 0) < 3);
          if (candidates.length) {
            const rnd = this.dailyChallengeActive ? this._nextDailyRand() : Math.random();
            const pick = candidates[Math.floor(rnd * candidates.length)];
            this.upgradeElement(pick, true);
            bonusTxt += ` 🎲+1 ${pick.toUpperCase()}!`;
          }
        } else {
          this.elementPoints += 1;
          bonusTxt += '  +1 🪵 WOOD!';
          this._syncElementAltar();
          if (this.tutorialStep === 4) this._setTutorialStep(5);
        }
      }
      this.vfx.spawnText(LOGICAL_W / 2, 130, `Wave ${completedWaveNum} Clear! +$${baseReward}${bonusTxt}`, '#64ff9a', 80, true);
    }

    canCallWaveEarly() {
      if (this.waveComplete || this.gameOver || this.paused || !this.currentWave) return false;
      if (this.wave >= this.targetWaves && !this.endlessMode) return false;
      const rem = Object.values(this.currentWave.enemies || {}).reduce((a, b) => a + b, 0);
      const bossPending = Boolean(this.currentWave.boss && !this.bossSpawned);
      return (rem === 0 && !bossPending) || this.waveElapsedTicks >= 360;
    }

    startNextWave(fromSync = false) {
      if (this.gameOver || this.paused) return;
      const isEarlyCall = !this.waveComplete;
      if (isEarlyCall && !fromSync && !this.canCallWaveEarly()) return;

      let earlyBonus = 0;
      if (isEarlyCall) {
        // Award current wave completion bonus + Early Call Rush bonus!
        this._grantWaveCompletionRewards(this.wave, this.currentWave);
        earlyBonus = 30 + this.wave * 8;
        this.money += earlyBonus;
        this.score += earlyBonus * 2;
        this.earlyCallCount++;
        this.vfx.spawnText(LOGICAL_W / 2, 168, `⏩ EARLY CALL BONUS +$${earlyBonus}!`, '#ffe066', 65, true);
      }

      const prevQueue = (isEarlyCall && this.currentWave && this.currentWave.enemies) ? { ...this.currentWave.enemies } : null;
      this.wave++;
      this.waveComplete = false;
      this.bossSpawned = false;
      this.waveElapsedTicks = 0;
      this.sound.play('wave_start');

      const waveKey = `wave_${this.wave}`;
      if (this.data.waves && this.data.waves[waveKey]) {
        this.currentWave = JSON.parse(JSON.stringify(this.data.waves[waveKey]));
      } else {
        this.currentWave = this._generateRandomWave();
      }
      if (!this.enableBoss) this.currentWave.boss = null;
      if (prevQueue) {
        for (const [k, v] of Object.entries(prevQueue)) {
          if (v > 0) this.currentWave.enemies[k] = (this.currentWave.enemies[k] || 0) + v;
        }
      }

      const evs = this.currentWave.special_events || [];
      const wEl = String(this.currentWave.element || '').toLowerCase();
      const elIcon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[wEl]) || '';
      const elTag = (wEl && wEl !== 'neutral') ? ` • ${elIcon} ${wEl.toUpperCase()}` : '';
      this._showBanner(`WAVE ${this.wave}${elTag}${evs.length ? ` (${evs.join(', ')})` : ''}`, 145);
      if (!fromSync && this.mp && this.mp.active && this.mp.isHost) {
        this.mp.broadcastWaveStart(this.wave);
      }
      this._pushMpState(true);
      this._syncNextWavePreview();
      this._syncHUD();
      if (this.tutorialStep === 2) this._setTutorialStep(3);
    }

    _generateRandomWave() {
      const allEnemies = Object.entries(this.data.enemies || {});
      const regulars = allEnemies.filter(([, d]) => !d.is_boss).map(([k]) => k);
      const bosses = allEnemies.filter(([, d]) => d.is_boss).map(([k]) => k);
      const enemies = {};
      const total = Math.min(8 + this.wave * 2, 55);
      for (let i = 0; i < total; i++) {
        const pick = regulars[Math.floor(Math.random() * regulars.length)] || 'normal_enemy';
        enemies[pick] = (enemies[pick] || 0) + 1;
      }
      const boss = (this.enableBoss && this.wave % 5 === 0 && bosses.length)
        ? bosses[(Math.floor(this.wave / 5) - 1) % bosses.length] : null;
      const traits = Object.keys(WAVE_TRAIT_META);
      const trait = (!boss && this.wave % 2 === 1) ? traits[this.wave % traits.length] : null;
      return {
        number: this.wave,
        element: ELEMENT_ORDER[(this.wave - 1) % ELEMENT_ORDER.length],
        move_type: (this.wave % 4 === 0 && !boss) ? 'air' : 'ground',
        trait,
        enemies,
        boss,
        reward: (95 + this.wave * 42) * (boss ? 2 : 1),
        special_events: trait ? [`${WAVE_TRAIT_META[trait].icon} ${WAVE_TRAIT_META[trait].label}`] : []
      };
    }

    updateGame() {
      if (this.bannerTimer > 0) {
        this.bannerTimer--;
        if (this.bannerTimer === 0) document.getElementById('wave-banner').classList.add('hidden');
      }

      if (this.paused || this.gameOver || (this.victory && !this.endlessMode)) {
        this.vfx.update();
        return;
      }

      if (this.autoWave && this.waveComplete && this.towers.length > 0) {
        this.autoWaveDelay++;
        if (this.autoWaveDelay >= 90) {
          this.autoWaveDelay = 0;
          this.startNextWave();
        }
      } else {
        this.autoWaveDelay = 0;
      }

      for (let step = 0; step < this.timeScale; step++) {
        if (!this.waveComplete) this.waveElapsedTicks++;
        // Tick Commander Skill cooldowns
        for (const sk of Object.keys(this.skillCooldowns)) {
          if (this.skillCooldowns[sk] > 0) this.skillCooldowns[sk] = Math.max(0, this.skillCooldowns[sk] - 1 / 60);
        }
        this._spawnEnemies();
        this._updateEnemies();
        this._updateTowers();
        this._updateBullets();
        this.vfx.update();
      }

      if (this.tick % 4 === 0) {
        this._syncHUD();
        this._syncBossBar();
        this._syncSkillBar();
        this._syncInspector();
        this._updateShopAffordability();
      }
    }

    _getWaveHealthScale(waveNum) {
      const chapterMult = 1 + Math.max(0, (this.chapterNumber || 1) - 1) * 0.12;
      return Math.pow(1.108, Math.max(0, waveNum - 1)) * chapterMult * this.enemyHealthMult;
    }

    _spawnEnemies() {
      if (!this.currentWave || this.waveComplete) return;
      const evs = this.currentWave.special_events || [];
      let interval = this.currentWave.boss ? 44 : 54;
      if (evs.includes('Faster Spawn') || evs.includes('Swarm Attack')) interval = Math.floor(interval * 0.65);

      this.spawnTimer++;
      if (this.spawnTimer < Math.max(15, interval)) return;
      this.spawnTimer = 0;

      let waveScale = this._getWaveHealthScale(this.wave);
      if (evs.includes('Double Health')) waveScale *= 1.5;
      const waveTrait = this.currentWave.trait || null;

      const counts = this.currentWave.enemies || {};
      for (const [etype, cnt] of Object.entries(counts)) {
        if (cnt > 0) {
          counts[etype]--;
          const edata = (this.data.enemies || {})[etype];
          if (edata) {
            const en = new EnemyEntity(this.path, edata, waveScale, waveTrait);
            const bMod = this._getBiomeMod();
            if (bMod.enemySpeedMult) en.baseSpeed *= bMod.enemySpeedMult;
            this.enemies.push(en);
          }
          break;
        }
      }

      const remaining = Object.values(counts).reduce((a, b) => a + b, 0);
      const bossId = this.currentWave.boss;
      if (remaining === 0 && bossId && !this.bossSpawned) {
        const bdata = (this.data.enemies || {})[bossId] || (this.data.bosses || {})[bossId];
        if (bdata) {
          const boss = new EnemyEntity(this.path, bdata, waveScale, null);
          boss.isBoss = true;
          this.enemies.push(boss);
          this.bossSpawned = true;
          this._showBanner(`👑 BOSS: ${boss.name}!`, 190);
          this.sound.play('boss_spawn');
          this.vfx.addShake(9);
          this.vfx.addFlash('#ff5252', 0.25);
          this.vfx.spawnShockwave(boss.x, boss.y, 125, '#ff7675', 28, 6, 0.3);
        }
      }

      if (remaining === 0 && (!bossId || this.bossSpawned) && !this.enemies.some(e => e.alive)) {
        this.waveComplete = true;
        this._grantWaveCompletionRewards(this.wave, this.currentWave);
        this._autoSaveProfileRun();
        this._pushMpState(true);
        this._syncNextWavePreview();

        if (this.wave >= this.targetWaves && !this.endlessMode) {
          this.victory = true;
          this.clearedMaps.add(this.currentMapId);
          this._saveClearedMaps();
          const stars = this.health >= this.maxHealthBase ? 3 : (this.health >= this.maxHealthBase * 0.75 ? 2 : 1);
          this.stageStars[this.currentMapId] = Math.max(this.stageStars[this.currentMapId] || 0, stars);
          this._saveStageStars();
          this._autoSaveProfileRun();
          this.sound.play('victory');
          this.vfx.spawnShockwave(LOGICAL_W / 2, LOGICAL_H / 2, 320, '#ffd859', 36, 7, 0.2);
          this._openResultDialog(true, stars);
        } else {
          this.sound.play('wave_clear');
        }
      }
    }

    _handleBossEvent(boss, ev) {
      if (!ev) return;
      if (ev.type === 'phase') {
        this.vfx.spawnShockwave(boss.x, boss.y, 110, '#ffd859', 24, 5, 0.26);
        this.vfx.spawnText(boss.x, boss.y - 34, `🔥 PHASE: ${ev.label}!`, '#ffd859', 70, true);
        this.sound.play('boss_spawn');
        return;
      }
      const atk = String(ev.attack || '');
      if (atk === 'Earthquake' || atk === 'Area Smash') {
        // Stuns up to 2 nearest towers within 220px for 2.2s!
        const nearby = this.towers
          .map(t => ({ t, d: Math.hypot(t.x - boss.x, t.y - boss.y) }))
          .filter(x => x.d <= 220)
          .sort((a, b) => a.d - b.d)
          .slice(0, 2);
        for (const { t } of nearby) {
          t.disabledTimer = Math.max(t.disabledTimer, 130);
          this.vfx.spawnText(t.x, t.y - 24, '💫 STUNNED!', '#ffbe76', 50, true);
        }
        this.vfx.spawnShockwave(boss.x, boss.y, 210, '#e67e22', 26, 6, 0.25);
        this.vfx.addShake(6.5);
        this.vfx.spawnText(boss.x, boss.y - 34, `🌋 ${atk}!`, '#ff9f43', 65, true);
        this.sound.play('explosion');
      } else if (atk === 'Heal' || atk === 'Tidal Wave') {
        const healAmt = boss.maxHealth * 0.08;
        boss.health = Math.min(boss.maxHealth, boss.health + healAmt);
        boss.effects = boss.effects.filter(ef => ef.type === 'vulnerable');
        for (const ally of this.enemies) {
          if (ally !== boss && ally.alive && Math.hypot(ally.x - boss.x, ally.y - boss.y) <= 180) {
            ally.health = Math.min(ally.maxHealth, ally.health + ally.maxHealth * 0.2);
          }
        }
        this.vfx.spawnShockwave(boss.x, boss.y, 175, '#55efc4', 24, 5, 0.22);
        this.vfx.spawnText(boss.x, boss.y - 34, `💚 ${atk}!`, '#55efc4', 65, true);
        this.sound.play('upgrade');
      } else if (atk === 'Meteor Shower' || atk === 'Solar Nova') {
        boss.shieldCharges += 3;
        this.vfx.spawnShockwave(boss.x, boss.y, 140, '#ffeaa7', 22, 5, 0.28);
        this.vfx.spawnText(boss.x, boss.y - 34, `🛡️ ${atk} (+3 Shield)!`, '#ffeaa7', 65, true);
        this.sound.play('combine');
      } else if (atk === 'Void Rift') {
        boss.shieldCharges += 2;
        boss.speedBurstTimer = 0;
        if (!boss.abilities.includes('Speed Burst')) boss.abilities.push('Speed Burst');
        this.vfx.spawnShockwave(boss.x, boss.y, 150, '#c382ff', 24, 5, 0.3);
        this.vfx.spawnText(boss.x, boss.y - 34, '🌌 Void Rift!', '#d6a2e8', 65, true);
        this.sound.play('combine');
      }
    }

    _updateEnemies() {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e.update()) {
          this.enemies.splice(i, 1);
          const reward = Math.floor(e.reward * this.rewardMult);
          this.money += reward;
          this.kills++;
          this.score += reward * 10;
          this.vfx.spawnParticles(e.x, e.y, e.data.color, e.isBoss ? 44 : 18, e.isBoss ? 4.8 : 3.0);

          // Splitting trait: spawns 2 mini-units on death!
          if (e.trait === 'splitting' && !e.isSplitChild && !e.isBoss && e.pathIndex < this.path.length - 1) {
            for (const off of [-14, 14]) {
              const childRaw = {
                ...e.data,
                name: `Mini ${e.name}`,
                health: Math.max(12, e.maxHealth * 0.28),
                speed: e.baseSpeed * 1.15,
                reward: Math.max(5, Math.floor(e.reward * 0.35)),
                size: Math.max(10, Math.round(e.size * 0.72))
              };
              const child = new EnemyEntity(this.path, childRaw, 1, null);
              child.x = e.x + off * 0.6;
              child.y = e.y + off * 0.4;
              child.pathIndex = e.pathIndex;
              child.isSplitChild = true;
              this.enemies.push(child);
            }
            this.vfx.spawnText(e.x, e.y - 22, '🧬 SPLIT!', '#7bed9f', 36, false);
          }

          if (e.isBoss) {
            const bossBonus = Math.floor(reward * 0.5);
            this.money += bossBonus;
            this.vfx.spawnBossDeath(e.x, e.y, e.data.secondary_color);
            this.vfx.spawnText(e.x, e.y - 32, `👑 BOSS SLAIN! +$${reward + bossBonus}`, '#ffbe76', 78, true);
            this.sound.play('boss_death');
          } else {
            this.vfx.spawnText(e.x, e.y - 12, `+$${reward}`, '#ffe57f', 32, false);
            this.vfx.spawnShockwave(e.x, e.y, e.size * 2.2, e.data.color, 13, 3, 0.18);
            this.sound.play('enemy_death');
          }
        } else {
          if (e.justRevived) {
            e.justRevived = false;
            this.vfx.spawnShockwave(e.x, e.y, 48, '#a29bfe', 16, 3, 0.25);
            this.vfx.spawnText(e.x, e.y - 20, '💀 REVIVED!', '#d6a2e8', 42, true);
          }
          if (e.pendingBossEvent) {
            const ev = e.pendingBossEvent;
            e.pendingBossEvent = null;
            this._handleBossEvent(e, ev);
          }
          if (e.pathIndex >= this.path.length - 1) {
            const dmg = e.isBoss ? 20 : (e.isSplitChild ? 5 : 10);
            this.health = Math.max(0, this.health - dmg);
            this.enemies.splice(i, 1);
            const [ex, ey] = this.path[this.path.length - 1];
            this.vfx.spawnText(ex, ey - 22, `-${dmg} HP!`, '#ff5252', 52, true);
            this.vfx.addShake(e.isBoss ? 11 : 6.5);
            this.vfx.addFlash('#ff3b3b', 0.3);
            this.vfx.spawnShockwave(ex, ey, 95, '#ff5252', 20, 5, 0.25);

            if (this.health <= 0) {
              this.gameOver = true;
              this.sound.play('game_over');
              this._pushMpState(true);
              this._openResultDialog(false, 0);
            } else {
              this.sound.play('base_hit');
              this._pushMpState(true);
            }
          }
        }
      }
    }

    _updateTowers() {
      for (const t of this.towers) {
        if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - 0.6);
        if (t.buildAnim > 0) { t.buildAnim--; continue; } // Don't fire while under WC3 scaffolding!
        if (t.overchargeTimer > 0) t.overchargeTimer--;
        if (t.disabledTimer > 0) { t.disabledTimer--; continue; } // Stunned by Boss Earthquake!
        if (t.cooldown > 0) t.cooldown--;

        // Always re-evaluate target mode when ready to shoot (fixes First/Strong/Weak accuracy!)
        if (t.cooldown <= 0 || !t.target || !t.target.alive || !canTowerHitEnemy(t, t.target) || Math.hypot(t.x - t.target.x, t.y - t.target.y) > t.range) {
          t.findTarget(this.enemies);
        }
        if (t.target && t.target.alive) {
          t.angle = Math.atan2(t.target.y - t.y, t.target.x - t.x);
          if (t.cooldown <= 0 && Math.hypot(t.x - t.target.x, t.y - t.target.y) <= t.range) {
            this._towerShoot(t);
          }
        }
      }
    }

    _getAaSpecialistMult(tower, enemy) {
      if (!tower || !tower.data || !tower.data.aa_specialist) return 1.0;
      const isAir = enemy.moveType === 'air' || (enemy.data && enemy.data.move_type === 'air');
      return isAir ? 1.65 : 0.55;
    }

    _towerShoot(t) {
      const tipX = t.x + Math.cos(t.angle) * (t.size + 8);
      const tipY = t.y + Math.sin(t.angle) * (t.size + 8);
      const b = new BulletEntity(
        tipX, tipY, t.target, t.damage, t.data.proj_speed,
        t.data.color, t, t.splashRadius, t.data.effects
      );
      this.bullets.push(b);
      // Fixed B1: Status effects are applied strictly on bullet impact (no double-stacking on shoot!)

      // Weapon-specific Ultra-VFX!
      const bstyle = String(t.data.barrel_style || 'single').toLowerCase();
      this.vfx.spawnMuzzleFlash(tipX, tipY, t.angle, t.data.secondary_color, 24);
      if (bstyle === 'sniper') {
        this.vfx.spawnBeam(tipX, tipY, t.target.x, t.target.y, t.data.secondary_color, 'railgun', 15, 4.5);
        this.vfx.addShake(2.6);
      } else if (bstyle === 'tesla') {
        this.vfx.spawnBeam(t.x, t.y, t.target.x, t.target.y, t.data.secondary_color, 'lightning', 12, 3.5);
        // Chain lightning arc to a nearby enemy
        const mastery = this.getElementMasteryMult(t.data.elements);
        for (const other of this.enemies) {
          if (other !== t.target && other.alive && canTowerHitEnemy(t, other) && Math.hypot(other.x - t.target.x, other.y - t.target.y) <= 105) {
            this.vfx.spawnBeam(t.target.x, t.target.y, other.x, other.y, '#81ecec', 'lightning', 10, 2.4);
            const cMult = getElementalMultiplier(t.data.elements, other.data.element) * mastery * this._getAaSpecialistMult(t, other);
            const dealt = other.takeDamage(t.damage * 0.35 * cMult, t.damageType);
            t.totalDamage += dealt;
            if (!other.alive) t.kills++;
            break;
          }
        }
      } else if (bstyle === 'prism') {
        this.vfx.spawnBeam(tipX, tipY, t.target.x, t.target.y, t.data.secondary_color, 'laser', 11, 5.5);
      } else if (bstyle === 'frost') {
        this.vfx.spawnShockwave(t.target.x, t.target.y, 38, '#a5f0ff', 13, 3, 0.25);
      }

      this.sound.playTowerShoot(t.data);
      t.recoil = 5.0;
      t.cooldown = Math.max(1, Math.floor(60 / Math.max(0.1, t.attackSpeed)));
    }

    _updateBullets() {
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        if (!b.alive || !b.target || !b.target.alive) {
          this.bullets.splice(i, 1);
          continue;
        }
        b.trail.push([b.x, b.y]);
        if (b.trail.length > 5) b.trail.shift();

        const dx = b.target.x - b.x, dy = b.target.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= b.speed) {
          this._onBulletHit(b);
          this.bullets.splice(i, 1);
        } else {
          b.x += (dx / dist) * b.speed;
          b.y += (dy / dist) * b.speed;
        }
      }
    }

    _onBulletHit(b) {
      const wasAlive = b.target.alive;
      const atkEls = b.sourceTower ? (b.sourceTower.data.elements || []) : [];
      const dmgType = b.sourceTower ? b.sourceTower.damageType : 'physical';
      const highProc = Boolean(b.sourceTower && (b.sourceTower.data.type === 'hybrid' || b.sourceTower.data.type === 'ultimate'));
      const elMult = getElementalMultiplier(atkEls, b.target.data.element);
      const aaMult = this._getAaSpecialistMult(b.sourceTower, b.target);
      let kinMult = 1.0;
      if (b.sourceTower && b.sourceTower.data && b.sourceTower.data.kinetic_distance_bonus) {
        const dShot = Math.hypot(b.target.x - b.sourceTower.x, b.target.y - b.sourceTower.y);
        kinMult = 1.0 + 0.40 * Math.min(1.0, dShot / Math.max(1, b.sourceTower.range));
      }
      const mastery = this.getElementMasteryMult(atkEls);
      const bMod = this._getBiomeMod();
      let biomeDmgMult = 1.0;
      if (bMod.fireDmgMult && atkEls.includes('fire')) biomeDmgMult *= bMod.fireDmgMult;
      if (bMod.earthDmgMult && atkEls.includes('earth')) biomeDmgMult *= bMod.earthDmgMult;
      if (bMod.magicDmgMult && dmgType === 'magic') biomeDmgMult *= bMod.magicDmgMult;
      const dealt = b.target.takeDamage(b.damage * elMult * aaMult * kinMult * mastery * biomeDmgMult, dmgType);
      if (b.sourceTower) {
        b.sourceTower.totalDamage += dealt;
        if (wasAlive && !b.target.alive) b.sourceTower.kills++;
      }
      if (b.target.alive) {
        for (const ef of b.effects) b.target.applyEffect(ef, this.data.effects, { highProc });
      }

      const effs = b.effects.map(e => String(e).toLowerCase());
      if (b.splashRadius > 0) {
        for (const other of this.enemies) {
          if (other === b.target || !other.alive || (b.sourceTower && !canTowerHitEnemy(b.sourceTower, other))) continue;
          if (Math.hypot(other.x - b.target.x, other.y - b.target.y) <= b.splashRadius) {
            const oAlive = other.alive;
            const oMult = getElementalMultiplier(atkEls, other.data.element) * this._getAaSpecialistMult(b.sourceTower, other) * mastery;
            const sd = other.takeDamage(b.damage * 0.55 * oMult, dmgType);
            if (b.sourceTower) {
              b.sourceTower.totalDamage += sd;
              if (oAlive && !other.alive) b.sourceTower.kills++;
            }
            if (other.alive) for (const ef of b.effects) other.applyEffect(ef, this.data.effects, { highProc: false });
          }
        }
        const kind = (effs.includes('freeze') || effs.includes('slow')) ? 'frost'
          : (effs.includes('poison') ? 'acid' : 'scorch');
        this.vfx.spawnExplosion(b.target.x, b.target.y, b.splashRadius, b.color, kind);
        if (elMult > 1.05 || aaMult > 1.2) {
          this.vfx.spawnText(b.target.x, b.target.y - 18, `${Math.round(dealt)} (${aaMult > 1.2 ? 'AA!' : '1.5×!'})`, '#ffe875', 28, true);
        }
        this.sound.play('explosion');
      } else {
        this.vfx.spawnParticles(b.target.x, b.target.y, b.color, elMult > 1.05 ? 12 : 7, 2.6, { life: 16 });
        if (effs.includes('poison')) this.vfx.spawnDecal(b.target.x, b.target.y, 18, 'acid', 130);
        else if (effs.includes('freeze')) this.vfx.spawnDecal(b.target.x, b.target.y, 18, 'frost', 120);
        if (elMult > 1.05 || aaMult > 1.2) {
          this.vfx.spawnText(b.target.x, b.target.y - 16, `${Math.round(dealt)} (${aaMult > 1.2 ? 'AA!' : '1.5×!'})`, '#ffe875', 26, true);
        } else if (dealt >= 55) {
          this.vfx.spawnText(b.target.x, b.target.y - 14, `${Math.round(dealt)}!`, '#fff099', 24, true);
        }
        this.sound.play('hit');
      }
    }

    // ==========================================
    // SUPPORT AURAS, BONUS SPOTS & COMMANDER SKILLS
    // ==========================================
    _getSpotBonusAt(x, y) {
      for (const b of (this.bonusSpots || [])) {
        if (Math.hypot(b.x - x, b.y - y) <= 22) return b.type;
      }
      return null;
    }

    _recomputeTowerAuras() {
      for (const t of this.towers) {
        t.auraDmgMult = 1.0;
        t.auraSpdMult = 1.0;
      }
      for (const src of this.towers) {
        const ab = src.data && src.data.aura_buff;
        if (!ab) continue;
        const rad = Number(ab.radius || 175);
        const bonus = Number(ab.bonus || 0.18);
        for (const dst of this.towers) {
          if (dst === src) continue;
          if (Math.hypot(dst.x - src.x, dst.y - src.y) <= rad) {
            if (ab.stat === 'damage') dst.auraDmgMult = Math.min(1.36, dst.auraDmgMult + bonus);
            else if (ab.stat === 'speed') dst.auraSpdMult = Math.min(1.36, dst.auraSpdMult + bonus);
          }
        }
      }
    }

    selectCommanderSkill(skillId) {
      const sk = COMMANDER_SKILLS[skillId];
      if (!sk || this.gameOver || this.paused) return;
      if ((this.skillCooldowns[skillId] || 0) > 0) {
        this.vfx.spawnText(LOGICAL_W / 2, LOGICAL_H - 95, `${sk.icon} ${sk.name} recharging (${Math.ceil(this.skillCooldowns[skillId])}s)`, '#ffbe76', 45);
        this.sound.play('error');
        return;
      }
      this.activeSkill = this.activeSkill === skillId ? null : skillId;
      if (this.activeSkill) {
        this.placingTower = false;
        this.selectedTowerData = null;
      }
      this.sound.play('ui_click');
      this._syncSkillBar();
      this._syncHUD();
    }

    castCommanderSkill(x, y) {
      const sk = this.activeSkill && COMMANDER_SKILLS[this.activeSkill];
      if (!sk) return false;
      this.activeSkill = null;
      const cdMult = (this._getBiomeMod().skillCdMult || 1.0) * (this.getActiveStarTalents().skillCdMult || 1.0);
      this.skillCooldowns[sk.id] = Math.round(sk.cd * cdMult);

      if (sk.id === 'meteor') {
        const dmg = 160 + this.wave * 38;
        this.vfx.spawnExplosion(x, y, sk.radius, '#ff6b35', 'scorch');
        this.vfx.spawnShockwave(x, y, sk.radius * 1.15, '#ffd859', 26, 6, 0.25);
        this.vfx.addShake(8);
        this.vfx.spawnText(x, y - 24, `☄️ METEOR STRIKE!`, '#ff9f43', 60, true);
        for (const e of this.enemies) {
          if (e.alive && Math.hypot(e.x - x, e.y - y) <= sk.radius) {
            e.takeDamage(dmg, 'magic');
            if (e.alive) e.applyEffect('burn', this.data.effects, { force: true });
          }
        }
        this.sound.play('explosion');
      } else if (sk.id === 'nova') {
        const dmg = 45 + this.wave * 14;
        this.vfx.spawnExplosion(x, y, sk.radius, '#5ce1ff', 'frost');
        this.vfx.spawnShockwave(x, y, sk.radius * 1.1, '#a5f0ff', 26, 5, 0.26);
        this.vfx.spawnText(x, y - 24, `❄️ FROST NOVA!`, '#81ecec', 60, true);
        for (const e of this.enemies) {
          if (e.alive && Math.hypot(e.x - x, e.y - y) <= sk.radius) {
            e.takeDamage(dmg, 'magic');
            if (e.alive) {
              e.applyEffect('freeze', this.data.effects, { force: true });
              e.applyEffect('slow', this.data.effects, { force: true });
            }
          }
        }
        this.sound.play('combine');
      } else if (sk.id === 'overcharge') {
        this.vfx.spawnShockwave(x, y, sk.radius, '#ffe066', 28, 6, 0.24);
        this.vfx.spawnText(x, y - 24, `⚡ OVERCHARGE (+50% SPD)!`, '#ffe066', 65, true);
        for (const t of this.towers) {
          if (Math.hypot(t.x - x, t.y - y) <= sk.radius) {
            t.overchargeTimer = Math.max(t.overchargeTimer, 360); // 6 seconds
            this.vfx.spawnParticles(t.x, t.y, '#ffe066', 14, 2.5);
          }
        }
        this.sound.play('upgrade');
      }
      this._syncSkillBar();
      this._syncHUD();
      return true;
    }

    _syncSkillBar() {
      for (const sk of Object.values(COMMANDER_SKILLS)) {
        const btn = document.getElementById(`btn-skill-${sk.id}`);
        if (!btn) continue;
        const cd = Math.ceil(this.skillCooldowns[sk.id] || 0);
        btn.classList.toggle('active', this.activeSkill === sk.id);
        btn.classList.toggle('cooling', cd > 0);
        const cdEl = btn.querySelector('.skill-cd');
        if (cdEl) cdEl.textContent = cd > 0 ? `${cd}s` : sk.key.toUpperCase();
      }
    }

    _syncNextWavePreview() {
      const box = document.getElementById('next-wave-preview');
      if (!box) return;
      const nextNum = this.wave + 1;
      const wData = (this.data.waves && this.data.waves[`wave_${nextNum}`]) || null;
      if (!wData) {
        box.textContent = `Next W${nextNum}: Endless Random`;
        return;
      }
      const el = String(wData.element || 'neutral').toLowerCase();
      const elIcon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[el]) || '⚔️';
      const counter = ELEMENT_COUNTERED_BY[el];
      const cIcon = (counter && window.ELEMENT_ICONS && window.ELEMENT_ICONS[counter]) || '';
      const isAir = wData.move_type === 'air';
      const isBoss = Boolean(wData.boss && this.enableBoss);
      const traitInfo = wData.trait && WAVE_TRAIT_META[wData.trait];
      const woodTag = nextNum % 4 === 0 ? ' • +1🪵' : '';
      const parts = [
        `W${nextNum}: ${elIcon}${el.toUpperCase()}`,
        isAir ? '🦅AIR' : '🛡️GND',
        isBoss ? '👑BOSS' : '',
        traitInfo ? `${traitInfo.icon}${traitInfo.label}` : '',
        cIcon ? `Weak:${cIcon}` : ''
      ].filter(Boolean);
      box.textContent = `${parts.join(' • ')}${woodTag}`;
      box.title = traitInfo ? `${traitInfo.label}: ${traitInfo.tip}` : 'Upcoming wave intel — prepare counter elements!';
    }

    // ==========================================
    // TOWER PLACEMENT, UPGRADE, SELL, FUSION
    // ==========================================
    selectShopTower(index) {
      if (index < 0 || index >= this.availableTowers.length) return;
      const [tid, tdata] = this.availableTowers[index];
      const norm = normalizeTower(tdata);
      if (!this.hasRequiredElements(norm.elements)) {
        const reqEl = (norm.elements || []).find(e => e !== 'neutral') || 'fire';
        const icon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[reqEl]) || '✨';
        const tip = this.elementPoints > 0
          ? `🔒 Click ${icon} ${reqEl.toUpperCase()} on Element Altar (🪵 ${this.elementPoints}) to unlock!`
          : `🔒 Requires ${icon} ${reqEl.toUpperCase()} Lv.1 (Earn +1 🪵 every 4 Waves)`;
        this.vfx.spawnText(LOGICAL_W / 2, LOGICAL_H - 70, tip, '#ffbe76', 65, true);
        this.sound.play('error');
        return;
      }
      if (this.money >= norm.cost) {
        this._closeSpotBuildPopover();
        this.placingTower = true;
        this.selectedTowerId = tid;
        this.selectedTowerData = tdata;
        this.selectedTowerObj = null;
        this.sound.play('ui_click');
        this._syncInspector();
        this._updateShopAffordability();
        this._syncHUD();
      } else {
        this.vfx.spawnText(LOGICAL_W / 2, LOGICAL_H - 60, `Need $${norm.cost}!`, '#ff6b6b', 42, true);
        this.sound.play('error');
      }
    }

    getNearestSpot(x, y) {
      if (!this.towerSpots.length) return null;
      let best = null, bestD = GRID_SIZE;
      for (const sp of this.towerSpots) {
        const d = Math.hypot(sp[0] - x, sp[1] - y);
        if (d <= bestD) { best = sp; bestD = d; }
      }
      return best;
    }

    isValidTowerPos(x, y) {
      if (y < PLAY_MIN_Y || y > PLAY_MAX_Y) return false;
      let cx = x, cy = y;
      if (this.towerSpots.length) {
        const sp = this.getNearestSpot(x, y);
        if (!sp) return false;
        [cx, cy] = sp;
      }
      for (let i = 0; i < this.path.length - 1; i++) {
        if (pointSegmentDist(cx, cy, this.path[i], this.path[i + 1]) < 36) return false;
      }
      for (const t of this.towers) {
        if (Math.hypot(t.x - cx, t.y - cy) < 36) return false;
      }
      for (const d of this.decorations) {
        if (d.properties && d.properties.block_tower && Math.hypot(d.position[0] - cx, d.position[1] - cy) < 32) return false;
      }
      for (const o of this.obstacles) {
        if (Math.hypot(o[0] - cx, o[1] - cy) < 32) return false;
      }
      return true;
    }

    placeTower(x, y) {
      if (this.towers.length >= this.maxTowers) {
        this.vfx.spawnText(x, y, 'Max Towers!', '#ff6b6b', 40, true);
        this.sound.play('error');
        return;
      }
      const norm = normalizeTower(this.selectedTowerData);
      if (this.money < norm.cost) { this.sound.play('error'); return; }
      const sp = this.getNearestSpot(x, y);
      const [px, py] = sp || [x, y];
      const tower = new TowerEntity(px, py, this.selectedTowerId, this.selectedTowerData, this.refundRatio);
      tower.spotBonus = this._getSpotBonusAt(px, py);
      this.towers.push(tower);
      this._recomputeTowerAuras();
      this.money -= norm.cost;
      this.placingTower = false;
      this.selectedTowerData = null;
      this.selectedTowerObj = tower;

      this.vfx.spawnParticles(px, py, tower.data.color, 18, 2.8);
      this.vfx.spawnShockwave(px, py, 56, tower.data.secondary_color, 16, 3.5, 0.22);
      if (tower.spotBonus) {
        const bLbl = tower.spotBonus === 'range' ? '⛰️ HIGH GROUND (+15% RNG)' : '⚡ POWER RUNE (+15% DMG)';
        this.vfx.spawnText(px, py - 26, bLbl, '#ffd859', 55, true);
      }
      this.sound.play('build');
      this._syncHUD();
      this._syncInspector();
      this._updateShopAffordability();
      if (this.tutorialStep === 1) this._setTutorialStep(2);
    }

    upgradeSelectedTower() {
      const t = this.selectedTowerObj;
      if (!t) return;
      if (!t.canUpgrade()) {
        this.vfx.spawnText(t.x, t.y - 22, 'MAX LEVEL', '#ffd859', 36);
        this.sound.play('error');
        return;
      }
      const cost = t.upgradeCost;
      if (this.money >= cost) {
        this.money -= cost;
        t.investedCost += cost;
        t.level++;
        this.vfx.spawnParticles(t.x, t.y, '#ffd859', 22, 3.2);
        this.vfx.spawnShockwave(t.x, t.y, 70, '#ffeaa7', 18, 4, 0.25);
        this.vfx.spawnText(t.x, t.y - 24, `Lv.${t.level}!`, '#55efc4', 42, true);
        this.sound.play('upgrade');
        this._syncHUD();
        this._syncInspector();
        this._updateShopAffordability();
      } else {
        this.vfx.spawnText(t.x, t.y - 22, `Need $${cost}`, '#ff6b6b', 36);
        this.sound.play('error');
      }
    }

    sellSelectedTower() {
      const t = this.selectedTowerObj;
      if (!t || !this.allowSell) { this.sound.play('error'); return; }
      const val = t.sellValue;
      this.money += val;
      this.vfx.spawnParticles(t.x, t.y, '#ffd859', 14, 2.5);
      this.vfx.spawnText(t.x, t.y - 18, `+$${val}`, '#ffd859', 38, true);
      this.towers = this.towers.filter(item => item !== t);
      this._recomputeTowerAuras();
      this.selectedTowerObj = null;
      this.sound.play('sell');
      this._syncHUD();
      this._syncInspector();
      this._updateShopAffordability();
    }

    findCombinablePartners(tower) {
      const combos = this.data.combinations || {};
      if (!tower) return [];
      const matches = [];
      for (const other of this.towers) {
        if (other === tower) continue;
        const dist = Math.hypot(other.x - tower.x, other.y - tower.y);
        if (dist > 165) continue;
        for (const cdata of Object.values(combos)) {
          if ((tower.towerId === cdata.tower1 && other.towerId === cdata.tower2) ||
              (tower.towerId === cdata.tower2 && other.towerId === cdata.tower1)) {
            matches.push({ dist, other, cdata });
            break;
          }
        }
      }
      matches.sort((a, b) => a.dist - b.dist);
      return matches;
    }

    getRecipesForTower(towerId) {
      const combos = this.data.combinations || {};
      const towers = this.data.towers || {};
      const out = [];
      for (const cdata of Object.values(combos)) {
        if (towerId === cdata.tower1 || towerId === cdata.tower2) {
          const partnerId = towerId === cdata.tower1 ? cdata.tower2 : cdata.tower1;
          const pNorm = normalizeTower(towers[partnerId] || { name: partnerId, cost: 240 });
          const resName = cdata.result_name || (cdata.result_tower && cdata.result_tower.name) || cdata.result;
          const fuseCost = Number(cdata.fuse_cost ?? 150);
          const evolveCost = Math.floor(fuseCost + pNorm.cost * 0.85);
          out.push({
            partnerId,
            partnerName: pNorm.name,
            partnerElement: (pNorm.elements && pNorm.elements[0]) || 'neutral',
            resultId: cdata.result || 'hybrid_tower',
            resultName: resName,
            fuseCost,
            evolveCost,
            cdata
          });
        }
      }
      // Tier-3 Triple-Element Direct Evolution from matching Dual-Element towers!
      let dualEls = null;
      let dualCost = 680;
      for (const cdata of Object.values(combos)) {
        if (cdata.result === towerId && cdata.result_tower) {
          dualEls = (cdata.result_tower.elements || []).map(e => String(e).toLowerCase());
          dualCost = Number(cdata.result_tower.cost || 680);
          break;
        }
      }
      if (dualEls && dualEls.length === 2) {
        for (const tid of TRIPLE_TOWER_IDS) {
          const tRaw = towers[tid];
          if (!tRaw) continue;
          const tEls = (tRaw.elements || []).map(e => String(e).toLowerCase());
          if (dualEls.every(e => tEls.includes(e))) {
            const thirdEl = tEls.find(e => !dualEls.includes(e)) || tEls[0];
            const tCost = Number((tRaw.stats && tRaw.stats.cost) || tRaw.cost || 960);
            const evolveCost = Math.max(260, Math.round(tCost - dualCost));
            out.push({
              partnerId: `${thirdEl}_tower`,
              partnerName: `${thirdEl.toUpperCase()} Tier-3`,
              partnerElement: thirdEl,
              resultId: tid,
              resultName: tRaw.name || tid,
              fuseCost: evolveCost,
              evolveCost,
              cdata: { result: tid, result_name: tRaw.name, result_tower: tRaw, elements: tEls }
            });
          }
        }
      }
      return out;
    }

    evolveSelectedTower(recipeIdx = 0) {
      const t1 = this.selectedTowerObj;
      if (!t1) return;
      const recs = this.getRecipesForTower(t1.towerId);
      if (!recs.length || recipeIdx >= recs.length) return;
      const rec = recs[recipeIdx];
      const reqEls = (rec.cdata.result_tower && rec.cdata.result_tower.elements) || [rec.partnerElement];
      if (!this.hasRequiredElements(reqEls)) {
        const icon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[rec.partnerElement]) || '✨';
        this.vfx.spawnText(t1.x, t1.y - 26, `🔒 Unlock ${icon} ${rec.partnerElement.toUpperCase()} Lv.1 first!`, '#ffbe76', 55);
        this.sound.play('error');
        return;
      }
      if (this.money < rec.evolveCost) {
        this.vfx.spawnText(t1.x, t1.y - 26, `Evolve needs $${rec.evolveCost}!`, '#ff6b6b', 42);
        this.sound.play('error');
        return;
      }
      this.money -= rec.evolveCost;
      const resRaw = rec.cdata.result_tower || (this.data.towers && this.data.towers[rec.resultId]) || {
        name: rec.resultName, color: '#fd79a8', secondary_color: '#ffeaa7', shape: 'star', barrel_style: 'dual'
      };
      const fused = new TowerEntity(t1.x, t1.y, rec.resultId, resRaw, this.refundRatio);
      fused.level = t1.level;
      fused.kills = t1.kills;
      fused.totalDamage = t1.totalDamage;
      fused.spotBonus = t1.spotBonus;
      fused.investedCost = t1.investedCost + rec.evolveCost;
      fused.buildAnim = 0;
      const idx = this.towers.indexOf(t1);
      if (idx >= 0) this.towers[idx] = fused;
      this._recomputeTowerAuras();
      this.selectedTowerObj = fused;

      this.vfx.spawnFusionPillar(fused.x, fused.y, fused.data.secondary_color);
      this.vfx.spawnText(fused.x, fused.y - 28, `⚡ EVOLVED: ${fused.data.name}!`, '#ffe27a', 75, true);
      this.sound.play('combine');
      this._syncHUD();
      this._syncInspector();
      this._updateShopAffordability();
      this._pushMpState(true);
    }

    hasAllSixElements() {
      if (!this.elementBuildMode) return true;
      return ELEMENT_ORDER.every(e => (this.elementLevels[e] || 0) >= 1);
    }

    summonPeriodicTower() {
      const pdata = (this.data.towers || {}).periodic_tower;
      if (!pdata) return;
      if (!this.hasAllSixElements()) {
        this.vfx.spawnText(LOGICAL_W / 2, LOGICAL_H - 80, '🔒 Collect ALL 6 Elements Lv.1 to unlock Periodic Sanctuary!', '#ffeaa7', 65, true);
        this.sound.play('error');
        return;
      }
      const norm = normalizeTower(pdata);
      if (this.money < norm.cost) {
        this.vfx.spawnText(LOGICAL_W / 2, LOGICAL_H - 80, `Periodic Sanctuary needs $${norm.cost}!`, '#ff6b6b', 50, true);
        this.sound.play('error');
        return;
      }
      this.placingTower = true;
      this.selectedTowerId = 'periodic_tower';
      this.selectedTowerData = pdata;
      this.selectedTowerObj = null;
      this.sound.play('combine');
      this._syncInspector();
      this._syncHUD();
    }

    infuseStarterTower(elKey) {
      const t = this.selectedTowerObj;
      const spec = ELEMENT_INFUSION_SPECS[elKey];
      if (!t || !spec) return;
      const isArrow = t.towerId === 'arrow_tower';
      const isCannon = t.towerId === 'cannon_tower';
      if (!isArrow && !isCannon) return;
      if (!this.hasRequiredElements([elKey])) {
        const icon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[elKey]) || '✨';
        this.vfx.spawnText(t.x, t.y - 26, `🔒 Unlock ${icon} ${elKey.toUpperCase()} Lv.1 on Altar first!`, '#ffbe76', 55);
        this.sound.play('error');
        return;
      }
      const cost = isArrow ? 160 : 210;
      if (this.money < cost) {
        this.vfx.spawnText(t.x, t.y - 26, `Infuse needs $${cost}!`, '#ff6b6b', 45);
        this.sound.play('error');
        return;
      }
      this.money -= cost;
      const newId = `${elKey}_${t.towerId}`;
      const baseName = isArrow ? 'Arrow Tower' : 'Cannon Tower';
      const infusedRaw = {
        name: `${spec.label} ${baseName}`,
        type: t.data.type,
        elements: [elKey],
        target_type: isArrow ? 'both' : 'ground',
        description: `${spec.desc} (${isArrow ? 'โจมตีบกและอากาศ' : 'ระเบิดกลุ่มเฉพาะพื้นดิน'})`,
        stats: {
          cost: t.data.cost + cost,
          damage: t.data.damage + (isArrow ? 15 : 24),
          range: t.data.range + (isArrow ? 25 : 15),
          attack_speed: t.data.attack_speed + (isArrow ? 0.25 : 0.1),
          proj_speed: t.data.proj_speed + 2,
          splash_radius: isCannon ? (t.data.splash_radius + 16) : 0
        },
        effects: [spec.effect],
        upgrades: { max_level: 5, cost_multiplier: 1.5, damage_bonus: isArrow ? 11 : 15 },
        appearance: {
          shape: t.data.shape,
          barrel_style: t.data.barrel_style,
          aura_style: elKey === 'fire' ? 'flame' : (elKey === 'water' ? 'frost' : (elKey === 'light' ? 'electric' : 'ring')),
          color: spec.color,
          secondary_color: spec.sec,
          size: t.data.size + 2
        }
      };
      const infused = new TowerEntity(t.x, t.y, newId, infusedRaw, this.refundRatio);
      infused.level = t.level;
      infused.kills = t.kills;
      infused.totalDamage = t.totalDamage;
      infused.spotBonus = t.spotBonus;
      infused.investedCost = t.investedCost + cost;
      infused.buildAnim = 0;
      const idx = this.towers.indexOf(t);
      if (idx >= 0) this.towers[idx] = infused;
      this._recomputeTowerAuras();
      this.selectedTowerObj = infused;
      this.vfx.spawnFusionPillar(infused.x, infused.y, spec.color);
      this.vfx.spawnText(infused.x, infused.y - 28, `✨ ${infused.data.name}!`, '#ffe27a', 70, true);
      this.sound.play('combine');
      this._syncHUD();
      this._syncInspector();
      this._updateShopAffordability();
      this._pushMpState(true);
    }

    combineSelectedTower() {
      const t1 = this.selectedTowerObj;
      if (!t1) return;
      const matches = this.findCombinablePartners(t1);
      if (!matches.length) {
        const recs = this.getRecipesForTower(t1.towerId);
        const hint = recs.length ? `Place ${recs[0].partnerName} nearby!` : 'No combo partner nearby!';
        this.vfx.spawnText(t1.x, t1.y - 26, hint, '#ffbe76', 50);
        this.sound.play('error');
        return;
      }
      const { other: t2, cdata } = matches[0];
      const fuseCost = Number(cdata.fuse_cost ?? 150);
      if (this.money < fuseCost) {
        this.vfx.spawnText(t1.x, t1.y - 26, `Fuse needs $${fuseCost}!`, '#ff6b6b', 42);
        this.sound.play('error');
        return;
      }

      this.money -= fuseCost;
      const resId = cdata.result || 'hybrid_tower';
      const resRaw = (this.data.towers && this.data.towers[resId]) || cdata.result_tower || {
        name: cdata.result_name || resId.replace(/_/g, ' '),
        type: 'hybrid',
        cost: t1.data.cost + t2.data.cost,
        damage: (t1.damage + t2.damage) * 1.25,
        range: Math.max(t1.range, t2.range) * 1.15,
        attack_speed: Math.max(t1.attackSpeed, t2.attackSpeed) * 1.15,
        proj_speed: Math.max(t1.data.proj_speed, t2.data.proj_speed),
        splash_radius: Math.max(t1.splashRadius, t2.splashRadius),
        effects: [...new Set([...t1.data.effects, ...t2.data.effects, ...(cdata.effects || [])])],
        color: '#fd79a8', secondary_color: '#ffeaa7', shape: 'star', barrel_style: 'dual', aura_style: 'arcane', size: 26
      };

      const fused = new TowerEntity(t1.x, t1.y, resId, resRaw, this.refundRatio);
      fused.level = Math.max(t1.level, t2.level);
      fused.kills = t1.kills + t2.kills;
      fused.totalDamage = t1.totalDamage + t2.totalDamage;
      fused.spotBonus = t1.spotBonus;
      fused.investedCost = t1.investedCost + t2.investedCost + fuseCost;
      fused.buildAnim = 0;

      this.towers = this.towers.filter(item => item !== t2);
      const idx = this.towers.indexOf(t1);
      if (idx >= 0) this.towers[idx] = fused;
      this._recomputeTowerAuras();
      this.selectedTowerObj = fused;

      this.vfx.spawnFusionPillar(fused.x, fused.y, fused.data.secondary_color);
      this.vfx.spawnText(fused.x, fused.y - 28, `⚡ FUSED: ${fused.data.name}!`, '#ffe27a', 75, true);
      this.sound.play('combine');
      this._syncHUD();
      this._syncInspector();
      this._updateShopAffordability();
    }

    // ==========================================
    // RENDERING
    // ==========================================
    drawGame() {
      const ctx = this.ctx;
      const pal = window.THEME_PALETTES[this.mapTheme] || window.THEME_PALETTES.grassland;
      const shake = this.vfx.getShakeOffset();

      ctx.save();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Apply Camera Zoom & Pan + Screen Shake
      const z = this.camera.zoom;
      ctx.translate(LOGICAL_W / 2 + this.camera.panX + shake.x, LOGICAL_H / 2 + this.camera.panY + shake.y);
      ctx.scale(z, z);
      ctx.translate(-LOGICAL_W / 2, -LOGICAL_H / 2);

      // 1) Cached procedural Warcraft III 2.5D biome terrain + sculpted cliff trench + baked static props
      ctx.drawImage(this.renderer.getTerrainCanvas(this.currentMapId, this.mapTheme, LOGICAL_W, LOGICAL_H, this.path, this.decorations), 0, 0);

      // Spectating a Friend's Live Battlefield!
      if (this.spectatingPlayerId && this.mp && this.mp.active) {
        const friend = this.mp.getPlayerById(this.spectatingPlayerId);
        if (friend && friend.id !== this.mp.localId) {
          this.renderer.drawPath(ctx, this.path, pal, this.tick, this.vfx);
          this._drawSpectatedBoard(ctx, friend);
          ctx.restore();
          return;
        }
        this.stopSpectating();
      }

      // 2) Portal/Castle, Decals, Spots (+ Bonus Runes), Animated/Interactive Decorations
      this.renderer.drawPath(ctx, this.path, pal, this.tick, this.vfx);
      this.vfx.drawDecals(ctx);
      this.renderer.drawTowerSpots(ctx, this.towerSpots, this.towers, this.tick, this.placingTower, this.bonusSpots);
      if (this.selectedSpot) {
        const [sx, sy] = this.selectedSpot;
        const p = 0.72 + 0.28 * Math.sin(this.tick * 0.14);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 224, 102, ${p.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(sx - 20, sy - 20, 40, 40);
        ctx.fillStyle = 'rgba(255, 224, 102, 0.18)';
        ctx.fillRect(sx - 18, sy - 18, 36, 36);
        ctx.restore();
      }
      // Step 1 Tutorial animated target beacon on first open build spot
      if (this.tutorialStep === 1 && this.towerSpots.length && !this.towers.length) {
        const [tx, ty] = this.towerSpots[0];
        const pulse = 22 + Math.sin(this.tick * 0.16) * 6;
        ctx.save();
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(tx, ty, pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillStyle = '#fff5a0'; ctx.textAlign = 'center';
        ctx.fillText('👇 แตะที่นี่เพื่อสร้างป้อม!', tx, ty - pulse - 8);
        ctx.restore();
      }
      this.renderer.drawDecorations(ctx, this.decorations, this.obstacles, this.tick, this.vfx, true);

      // 3) Fusion Energy Links & Support Aura Rings
      this._drawFusionLinks(ctx);
      for (const src of this.towers) {
        const ab = src.data && src.data.aura_buff;
        if (!ab) continue;
        ctx.save();
        ctx.strokeStyle = ab.stat === 'damage' ? 'rgba(255, 130, 80, 0.25)' : 'rgba(80, 225, 255, 0.25)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(src.x, src.y, ab.radius || 175, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // 4) Selected Tower Range
      if (this.selectedTowerObj) {
        const t = this.selectedTowerObj;
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.strokeStyle = t.data.color;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(t.x, t.y, t.range, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // 5) True Y-Sorted 2.5D Entities (Towers, Scaffolding, and Monsters sorted by Y depth!)
      const rq = this._renderQueue || (this._renderQueue = []);
      rq.length = 0;
      for (let i = 0; i < this.enemies.length; i++) rq.push({ kind: 0, y: this.enemies[i].y, ref: this.enemies[i] });
      for (let i = 0; i < this.towers.length; i++) rq.push({ kind: 1, y: this.towers[i].y, ref: this.towers[i] });
      rq.sort((a, b) => a.y - b.y);
      for (let i = 0; i < rq.length; i++) {
        const item = rq[i];
        if (item.kind === 0) this.renderer.drawEnemy(ctx, item.ref, this.tick, this.vfx);
        else this.renderer.drawTower(ctx, item.ref, this.tick, this.vfx);
      }
      for (let i = 0; i < this.bullets.length; i++) this.renderer.drawBullet(ctx, this.bullets[i], this.vfx);

      // 6) Placement Preview or Commander Skill Target Reticle
      if (this.placingTower && this.selectedTowerData) {
        this._drawPlacementPreview(ctx);
      } else if (this.activeSkill && COMMANDER_SKILLS[this.activeSkill]) {
        const sk = COMMANDER_SKILLS[this.activeSkill];
        const { x, y } = this.pointerPos;
        ctx.save();
        ctx.fillStyle = 'rgba(255, 220, 120, 0.14)';
        ctx.strokeStyle = sk.color;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 5]);
        ctx.beginPath(); ctx.arc(x, y, sk.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
        ctx.fillText(`${sk.icon} Click to Cast ${sk.name}`, x, y - sk.radius - 8);
        ctx.restore();
      }

      // 7) Ultra-VFX Foreground (Weather, Beams, Lightning, Shockwaves, Sparks, Damage Text)
      this.vfx.drawForeground(ctx);

      ctx.restore();
    }

    _drawSpectatedBoard(ctx, friend) {
      const board = friend.board || { towers: [], enemies: [] };
      const towersData = this.data.towers || {};
      let specTowers = board.towers || [];
      let specEnemies = board.enemies || [];

      // For AI Bots (which don't send live WebRTC snapshots), synthesize a live visual board from their elements & wave!
      if (friend.isBot && !specTowers.length && this.towerSpots.length) {
        const elKeys = Object.keys(friend.elements || {}).filter(k => (friend.elements[k] || 0) > 0);
        const count = Math.min(this.towerSpots.length, 2 + Math.floor((friend.wave || 1) / 2));
        specTowers = [];
        for (let i = 0; i < count; i++) {
          const sp = this.towerSpots[i];
          const el = elKeys.length ? elKeys[i % elKeys.length] : 'neutral';
          const tid = el === 'neutral' ? 'arrow_tower' : `${el}_tower`;
          specTowers.push({ x: sp[0], y: sp[1], id: tid, lv: Math.min(5, 1 + Math.floor((friend.wave || 1) / 4)), els: el === 'neutral' ? [] : [el] });
        }
        specEnemies = [];
        if (friend.alive && this.path.length >= 2) {
          for (let i = 0; i < 4; i++) {
            const prog = ((this.tick * 0.004 + i * 0.22) % 0.92);
            const idx = Math.min(this.path.length - 2, Math.floor(prog * (this.path.length - 1)));
            const frac = prog * (this.path.length - 1) - idx;
            const a = this.path[idx], b = this.path[idx + 1];
            specEnemies.push({ x: a[0] + (b[0] - a[0]) * frac, y: a[1] + (b[1] - a[1]) * frac, col: friend.color, sz: 15, hpRatio: 0.72, air: (friend.wave % 4 === 0) });
          }
        }
      }

      this.renderer.drawTowerSpots(ctx, this.towerSpots, [], this.tick, false);
      for (const st of specTowers) {
        const raw = towersData[st.id] || towersData.arrow_tower || { name: st.id, color: friend.color };
        const fake = new TowerEntity(st.x, st.y, st.id, raw, 0.7);
        fake.level = st.lv || 1;
        fake.buildAnim = 0;
        if (st.els && st.els.length) fake.data.elements = st.els;
        this.renderer.drawTower(ctx, fake, this.tick, this.vfx);
      }
      for (const se of specEnemies) {
        const drawY = se.y - (se.air ? 16 : 0);
        ctx.fillStyle = 'rgba(8,12,18,0.5)';
        ctx.beginPath(); ctx.ellipse(se.x + 3, se.y + 8, se.sz || 14, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = se.col || '#ff6b6b';
        ctx.beginPath(); ctx.arc(se.x, drawY, se.sz || 14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
        const bw = 32;
        ctx.fillStyle = '#1b1d26'; ctx.fillRect(se.x - bw / 2, drawY - 22, bw, 4);
        ctx.fillStyle = '#00e676'; ctx.fillRect(se.x - bw / 2, drawY - 22, bw * (se.hpRatio ?? 0.8), 4);
      }
    }

    spectatePlayer(pid) {
      if (!this.mp || !this.mp.active) return;
      if (!pid || pid === this.mp.localId) {
        this.stopSpectating();
        return;
      }
      const p = this.mp.getPlayerById(pid);
      if (!p) return;
      this.spectatingPlayerId = pid;
      this.placingTower = false;
      this.selectedTowerObj = null;
      const b = document.getElementById('spectate-banner');
      const lbl = document.getElementById('spectate-label');
      if (lbl) lbl.textContent = `👁️ Spectating ${p.name} (❤️${p.hp} | Wave ${p.wave})`;
      if (b) b.classList.remove('hidden');
      this._renderLeaderboard(this.mp.getSortedPlayers());
      this._syncInspector();
      this.sound.play('ui_click');
    }

    stopSpectating() {
      this.spectatingPlayerId = null;
      const b = document.getElementById('spectate-banner');
      if (b) b.classList.add('hidden');
      if (this.mp && this.mp.active) this._renderLeaderboard(this.mp.getSortedPlayers());
    }

    _drawFusionLinks(ctx) {
      const pulse = Math.sin(this.tick * 0.14) * 35;
      if (this.selectedTowerObj && this.towers.includes(this.selectedTowerObj)) {
        const t1 = this.selectedTowerObj;
        const matches = this.findCombinablePartners(t1);
        matches.forEach(({ other: t2, cdata }, idx) => {
          const isPrimary = idx === 0;
          const col = isPrimary ? `rgb(255, ${Math.min(255, Math.round(195 + pulse))}, 90)` : '#b482f0';
          ctx.strokeStyle = col;
          ctx.lineWidth = isPrimary ? 3.5 : 2;
          ctx.beginPath(); ctx.moveTo(t1.x, t1.y); ctx.lineTo(t2.x, t2.y); ctx.stroke();

          // Flowing light orbs
          for (let k = 0; k < 3; k++) {
            const f = ((this.tick * 0.025) + k / 3) % 1;
            const ox = t1.x + (t2.x - t1.x) * f, oy = t1.y + (t2.y - t1.y) * f;
            this.vfx.drawGlow(ctx, ox, oy, 18, col, 0.7);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(ox, oy, 3, 0, Math.PI * 2); ctx.fill();
          }

          ctx.strokeStyle = col; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(t2.x, t2.y, t2.size + 8, 0, Math.PI * 2); ctx.stroke();

          if (isPrimary) {
            const mx = (t1.x + t2.x) / 2, my = (t1.y + t2.y) / 2;
            const resName = cdata.result_name || (cdata.result_tower && cdata.result_tower.name) || cdata.result;
            const lbl = `⚡ [C] ${resName} ($${cdata.fuse_cost ?? 150})`;
            ctx.font = 'bold 12px system-ui, sans-serif';
            const tw = ctx.measureText(lbl).width + 14;
            ctx.fillStyle = 'rgba(26, 18, 44, 0.92)';
            ctx.fillRect(mx - tw / 2, my - 11, tw, 22);
            ctx.strokeStyle = col; ctx.lineWidth = 1.5;
            ctx.strokeRect(mx - tw / 2, my - 11, tw, 22);
            ctx.fillStyle = '#fff5a0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(lbl, mx, my);
          }
        });
      } else if (this.placingTower && this.selectedTowerId) {
        const sp = this.getNearestSpot(this.pointerPos.x, this.pointerPos.y);
        const [px, py] = sp || [this.pointerPos.x, this.pointerPos.y];
        const combos = this.data.combinations || {};
        for (const other of this.towers) {
          if (Math.hypot(other.x - px, other.y - py) > 165) continue;
          for (const cdata of Object.values(combos)) {
            if ((this.selectedTowerId === cdata.tower1 && other.towerId === cdata.tower2) ||
                (this.selectedTowerId === cdata.tower2 && other.towerId === cdata.tower1)) {
              ctx.strokeStyle = '#9eeeff'; ctx.lineWidth = 2.2;
              ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(other.x, other.y); ctx.stroke();
              ctx.beginPath(); ctx.arc(other.x, other.y, other.size + 7, 0, Math.PI * 2); ctx.stroke();
              break;
            }
          }
        }
      }
    }

    _drawPlacementPreview(ctx) {
      const { x, y } = this.pointerPos;
      if (y < PLAY_MIN_Y - 10 || y > PLAY_MAX_Y + 10) return;
      const sp = this.getNearestSpot(x, y);
      const [px, py] = sp || [x, y];
      const valid = this.isValidTowerPos(x, y);
      const norm = normalizeTower(this.selectedTowerData);
      const col = this.money < norm.cost ? '#999999' : (valid ? '#64ff78' : '#ff5a5a');

      ctx.save();
      ctx.fillStyle = valid ? 'rgba(100,255,120,0.14)' : 'rgba(255,90,90,0.14)';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py, norm.range, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      window.drawShape(ctx, norm.shape, norm.color, px, py, norm.size);
      window.drawShape(ctx, norm.shape, col, px, py, norm.size + 2, 2);
      window.drawBarrelVisual(ctx, norm.barrel_style, px, py, norm.size, 0, norm.color, norm.secondary_color, 0, this.tick);
      ctx.restore();
    }

    _drawTitleBackground() {
      const c = document.getElementById('title-bg-canvas');
      if (!c) return;
      if (c.width !== window.innerWidth || c.height !== window.innerHeight) {
        c.width = window.innerWidth;
        c.height = window.innerHeight;
      }
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const s of this._titleStars) {
        s.x = (s.x + s.vx + 1) % 1;
        s.y = (s.y + s.vy + 1) % 1;
        const sx = s.x * c.width, sy = s.y * c.height;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, s.r * 5);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, s.c);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(sx, sy, s.r * 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // ==========================================
    // UI SYNC, SHOWCASES, STAGE SELECTOR, DIALOGS
    // ==========================================
    showScreen(mode) {
      this.screenMode = mode;
      document.getElementById('title-screen').classList.toggle('active', mode === 'title');
      document.getElementById('stage-select-screen').classList.toggle('active', mode === 'stages');
      if (mode === 'stages') {
        this._buildStageSelector();
      }
      if (mode === 'title') {
        this._updateTitleStatusPill();
      }
      if (mode === 'game') {
        requestAnimationFrame(() => this._syncViewportAndCanvas());
        if (!this.tutorialDone && this.wave === 0 && this.towers.length === 0 && this.tutorialStep === 0) {
          this._setTutorialStep(1);
        }
      } else {
        this._clearTutorialHighlights();
        const tc = document.getElementById('tutorial-coach');
        if (tc) tc.classList.add('hidden');
      }
      this._updateActiveBgmTheme();
    }

    _updateActiveBgmTheme() {
      if (!this.sound || !this.sound.setBgmTheme) return;
      if (this.bgmThemePref && this.bgmThemePref !== 'auto') {
        this.sound.setBgmTheme(this.bgmThemePref);
        return;
      }
      if (this.screenMode !== 'game') {
        this.sound.setBgmTheme('title');
        return;
      }
      const hasLiveBoss = this.enemies && this.enemies.some(e => e.alive && e.isBoss);
      this.sound.setBgmTheme(hasLiveBoss ? 'boss' : (this.mapTheme || 'grassland'));
    }

    _showBanner(text, frames = 130) {
      const el = document.getElementById('wave-banner');
      el.textContent = text;
      el.classList.remove('hidden');
      this.bannerTimer = frames;
    }

    _syncHUD() {
      const rem = (!this.waveComplete && this.currentWave)
        ? Object.values(this.currentWave.enemies || {}).reduce((a, b) => a + b, 0) + this.enemies.length + ((this.currentWave.boss && !this.bossSpawned) ? 1 : 0)
        : 0;
      const canEarly = this.canCallWaveEarly();
      const sig = `${this.health}|${this.money}|${this.elementPoints}|${this.elementMode}|${this.towers.length}|${this.wave}|${this.score}|${this.kills}|${this.placingTower}|${this.activeSkill || ''}|${this.paused}|${this.waveComplete}|${canEarly}|${rem}|${this.autoWave}|${this.timeScale}|${this.difficulty}|${this.currentMapId}`;
      if (sig === this._lastHudSig) return;
      this._lastHudSig = sig;

      document.getElementById('hud-hp').textContent = this.health;
      document.getElementById('hud-money').textContent = this.money;
      const lumEl = document.getElementById('hud-lumber');
      if (lumEl) lumEl.textContent = this.elementMode === 'free' ? '∞' : (this.elementMode === 'random' ? '🎲' : String(this.elementPoints));
      const lumChip = document.getElementById('hud-lumber-chip');
      if (lumChip) lumChip.classList.toggle('has-points', this.elementMode === 'classic' && this.elementPoints > 0);
      document.getElementById('hud-towers').textContent = `${this.towers.length}/${this.maxTowers}`;
      document.getElementById('hud-stage-title').textContent = `${this.currentMapName} (${this.difficulty[0].toUpperCase() + this.difficulty.slice(1)})`;
      document.getElementById('hud-wave').textContent = `Wave ${this.wave}/${this.targetWaves}`;
      document.getElementById('hud-kills').textContent = `Score: ${this.score} | Kills: ${this.kills}`;

      let status = 'Ready — Press W or click [▶ Wave] to start';
      if (this.activeSkill && COMMANDER_SKILLS[this.activeSkill]) {
        const sk = COMMANDER_SKILLS[this.activeSkill];
        status = `${sk.icon} Aiming ${sk.name}: Click on map to cast | Right-click to cancel`;
      } else if (this.placingTower) status = 'Placing tower: Click/Tap glowing spot (Gold spots = +15% Buff!) | Right-click to cancel';
      else if (this.paused) status = 'PAUSED — Press SPACE or ESC to resume';
      else if (!this.waveComplete && this.currentWave) {
        const rem = Object.values(this.currentWave.enemies || {}).reduce((a, b) => a + b, 0);
        const bossLeft = (this.currentWave.boss && !this.bossSpawned) ? 1 : 0;
        const wEl = String(this.currentWave.element || '').toLowerCase();
        const elIcon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[wEl]) || '';
        const elTxt = (wEl && wEl !== 'neutral') ? ` [${elIcon} ${wEl.toUpperCase()}]` : '';
        status = `Wave ${this.wave}/${this.targetWaves}${elTxt} — ${rem + this.enemies.length + bossLeft} enemies left`;
      }
      const statusEl = document.getElementById('hud-status');
      statusEl.textContent = status;
      const activeEl = (!this.waveComplete && this.currentWave) ? String(this.currentWave.element || '').toLowerCase() : '';
      statusEl.style.color = (activeEl && window.ELEMENT_COLORS && window.ELEMENT_COLORS[activeEl]) || '#f3e59a';

      const waveBtn = document.getElementById('btn-next-wave');
      if (this.waveComplete) {
        waveBtn.textContent = '▶ Wave';
        waveBtn.className = 'hud-btn btn-emerald';
        waveBtn.title = 'Start Next Wave (W)';
      } else if (canEarly) {
        const bonus = 30 + this.wave * 8;
        waveBtn.textContent = `⏩ +$${bonus}`;
        waveBtn.className = 'hud-btn btn-amber';
        waveBtn.title = `Call Next Wave Early for +$${bonus} Rush Bonus! (W)`;
      } else {
        waveBtn.textContent = '▶ Wave';
        waveBtn.className = 'hud-btn btn-dim';
        waveBtn.title = 'Wave in progress...';
      }

      const autoBtn = document.getElementById('btn-auto-wave');
      autoBtn.textContent = `Auto: ${this.autoWave ? 'ON' : 'OFF'}`;
      autoBtn.className = `hud-btn ${this.autoWave ? 'btn-blue' : 'btn-slate'}`;

      const spdBtn = document.getElementById('btn-speed');
      spdBtn.textContent = `x${this.timeScale} (F)`;
      spdBtn.className = `hud-btn ${this.timeScale > 1 ? 'btn-amber' : 'btn-slate'}`;

      const cancelPill = document.getElementById('btn-cancel-place');
      if (cancelPill) cancelPill.classList.toggle('hidden', !this.placingTower);
    }

    _syncBossBar() {
      const bar = document.getElementById('boss-hp-bar');
      const boss = this.enemies.find(e => e.alive && e.isBoss);
      this._updateActiveBgmTheme();
      if (!boss) {
        bar.classList.add('hidden');
        return;
      }
      bar.classList.remove('hidden');
      document.getElementById('boss-hp-name').textContent = `👑 BOSS: ${boss.name}`;
      document.getElementById('boss-hp-numbers').textContent = `${Math.ceil(boss.health)} / ${Math.ceil(boss.maxHealth)}`;
      document.getElementById('boss-hp-fill').style.width = `${Math.max(0, (boss.health / boss.maxHealth) * 100)}%`;
    }

    // ==========================================
    // CONTEXTUAL POPOVERS (BUILD ON SPOT & INSPECT ON TOWER) + STAGE UNLOCK
    // ==========================================
    _logicalToWrapPx(lx, ly) {
      const wrap = document.getElementById('canvas-wrap');
      if (!wrap || !this.canvas) return { px: 200, py: 200, wrapW: 600, wrapH: 400 };
      const wr = wrap.getBoundingClientRect();
      const cr = this.canvas.getBoundingClientRect();
      const z = this.camera.zoom || 1;
      const screenLx = (lx - LOGICAL_W / 2) * z + (LOGICAL_W / 2 + this.camera.panX);
      const screenLy = (ly - LOGICAL_H / 2) * z + (LOGICAL_H / 2 + this.camera.panY);
      const px = (cr.left - wr.left) + (screenLx / LOGICAL_W) * cr.width;
      const py = (cr.top - wr.top) + (screenLy / LOGICAL_H) * cr.height;
      return { px, py, wrapW: wr.width, wrapH: wr.height };
    }

    _positionPopoverAt(el, lx, ly) {
      if (!el || el.classList.contains('hidden')) return;
      const { px, py, wrapW, wrapH } = this._logicalToWrapPx(lx, ly);
      const w = el.offsetWidth || 300;
      const h = el.offsetHeight || 220;
      const pad = 6;
      const gap = 26;

      let left;
      let top;
      // Prefer placing beside the spot/tower so the tower itself stays visible; on narrow mobile screens place above/below
      if (px + gap + w + pad <= wrapW) {
        left = px + gap;
        top = py - h * 0.45;
      } else if (px - gap - w >= pad) {
        left = px - gap - w;
        top = py - h * 0.45;
      } else {
        left = px - w / 2;
        top = (py - gap - h >= pad) ? (py - gap - h) : (py + gap);
      }

      left = Math.max(pad, Math.min(Math.max(pad, wrapW - w - pad), left));
      top = Math.max(pad, Math.min(Math.max(pad, wrapH - h - pad), top));
      el.style.left = `${Math.round(left)}px`;
      el.style.top = `${Math.round(top)}px`;
    }

    _repositionActivePopovers() {
      const pop = document.getElementById('spot-build-popover');
      if (this.selectedSpot && pop && !pop.classList.contains('hidden')) {
        this._positionPopoverAt(pop, this.selectedSpot[0], this.selectedSpot[1]);
      }
      const insp = document.getElementById('tower-inspector');
      if (this.selectedTowerObj && insp && !insp.classList.contains('hidden')) {
        this._positionPopoverAt(insp, this.selectedTowerObj.x, this.selectedTowerObj.y);
      }
    }

    _closeSpotBuildPopover() {
      this.selectedSpot = null;
      const pop = document.getElementById('spot-build-popover');
      if (pop) pop.classList.add('hidden');
    }

    _openSpotBuildPopover(spot) {
      const pop = document.getElementById('spot-build-popover');
      const grid = document.getElementById('spot-build-grid');
      if (!pop || !grid || !spot) return;

      this.selectedSpot = spot;
      this.selectedTowerObj = null;
      this._syncInspector();

      const bonus = this._getSpotBonusAt(spot[0], spot[1]);
      const badge = document.getElementById('spot-bonus-badge');
      if (badge) {
        if (bonus) {
          badge.className = `spot-bonus-badge ${bonus === 'range' ? 'range' : ''}`;
          badge.textContent = bonus === 'range' ? '⛰️ +15% RNG' : '⚡ +15% DMG';
        } else {
          badge.className = 'spot-bonus-badge hidden';
        }
      }

      grid.innerHTML = '';
      const buildDirectly = (tid, tdata) => {
        const norm = normalizeTower(tdata);
        if (!this.hasRequiredElements(norm.elements)) {
          const reqEl = (norm.elements || []).find(e => e !== 'neutral') || 'fire';
          const icon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[reqEl]) || '✨';
          const tip = this.elementPoints > 0
            ? `🔒 Click ${icon} ${reqEl.toUpperCase()} on Element Altar (🪵 ${this.elementPoints}) to unlock!`
            : `🔒 Requires ${icon} ${reqEl.toUpperCase()} Lv.1 (Earn +1 🪵 every 4 Waves)`;
          this.vfx.spawnText(spot[0], spot[1] - 26, tip, '#ffbe76', 65, true);
          this.sound.play('error');
          return;
        }
        if (this.money < norm.cost) {
          this.vfx.spawnText(spot[0], spot[1] - 26, `Need $${norm.cost}!`, '#ff6b6b', 45, true);
          this.sound.play('error');
          return;
        }
        this.selectedTowerId = tid;
        this.selectedTowerData = tdata;
        this.placeTower(spot[0], spot[1]);
        this._closeSpotBuildPopover();
      };

      const iconMap = {
        arrow_tower: '🏹', cannon_tower: '💣', fire_tower: '🔥', water_tower: '💧',
        nature_tower: '🌿', earth_tower: '🪨', light_tower: '☀️', dark_tower: '🌑'
      };
      this.availableTowers.forEach(([tid, tdata]) => {
        const norm = normalizeTower(tdata);
        const unlocked = this.hasRequiredElements(norm.elements);
        const canAfford = unlocked && this.money >= norm.cost;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `spot-build-btn ${!unlocked ? 'locked' : (!canAfford ? 'unaffordable' : '')}`;
        btn.dataset.tid = tid;
        btn.dataset.cost = String(norm.cost);
        btn.dataset.unlocked = unlocked ? '1' : '0';
        btn.style.borderColor = unlocked ? norm.color : '#555c6e';
        const reqEl = (norm.elements || []).find(e => e !== 'neutral') || 'fire';
        const elIcon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[reqEl]) || '🔒';
        const shortName = norm.name.replace(' Tower', '').replace(' Spire', '').replace(' Monolith', '').replace(' Obelisk', '').replace(' Prism', '');
        btn.title = `${norm.name} ($${norm.cost}) — ${norm.description || ''}`;
        btn.innerHTML = `
          <span class="sb-icon">${iconMap[tid] || elIcon}</span>
          <span class="sb-name">${shortName}</span>
          <span class="sb-cost">${unlocked ? `$${norm.cost}` : `🔒${elIcon}1`}</span>
        `;
        btn.addEventListener('click', () => buildDirectly(tid, tdata));
        grid.appendChild(btn);
      });

      // Unlocked Tier-3 Triple-Element Towers (Polar / Impulse / Nova / Laser)
      const tripleIcons = { polar_tower: '❄️', impulse_tower: '🌊', nova_tower: '☀️', laser_tower: '⚡' };
      for (const tid of TRIPLE_TOWER_IDS) {
        const tRaw = this.data.towers && this.data.towers[tid];
        if (!tRaw) continue;
        const tNorm = normalizeTower(tRaw);
        if (!this.hasRequiredElements(tNorm.elements)) continue;
        const tbtn = document.createElement('button');
        tbtn.type = 'button';
        tbtn.className = `spot-build-btn tier3 ${this.money < tNorm.cost ? 'unaffordable' : ''}`;
        tbtn.dataset.cost = String(tNorm.cost);
        tbtn.dataset.unlocked = '1';
        tbtn.style.borderColor = tNorm.color;
        const elTxt = (tNorm.elements || []).map(e => (window.ELEMENT_ICONS && window.ELEMENT_ICONS[e]) || '').join('');
        tbtn.title = `${tNorm.name} ($${tNorm.cost}) — ${tNorm.description || ''}`;
        tbtn.innerHTML = `<span class="sb-icon">${tripleIcons[tid] || '💎'}</span><span class="sb-name">${elTxt} ${tNorm.name.split(' ')[0]}</span><span class="sb-cost">$${tNorm.cost}</span>`;
        tbtn.addEventListener('click', () => buildDirectly(tid, tRaw));
        grid.appendChild(tbtn);
      }

      if (this.hasAllSixElements() && this.data.towers && this.data.towers.periodic_tower) {
        const pdata = this.data.towers.periodic_tower;
        const pnorm = normalizeTower(pdata);
        const pbtn = document.createElement('button');
        pbtn.type = 'button';
        pbtn.className = `spot-build-btn periodic ${this.money < pnorm.cost ? 'unaffordable' : ''}`;
        pbtn.dataset.cost = String(pnorm.cost);
        pbtn.dataset.unlocked = '1';
        pbtn.innerHTML = `<span class="sb-icon">✨</span><span class="sb-name">Periodic Sanctuary (All-6)</span><span class="sb-cost">$${pnorm.cost}</span>`;
        pbtn.addEventListener('click', () => buildDirectly('periodic_tower', pdata));
        grid.appendChild(pbtn);
      }

      pop.classList.remove('hidden');
      this._positionPopoverAt(pop, spot[0], spot[1]);
      this.sound.play('ui_click');
    }

    isStageUnlocked(mapId) {
      if (this.unlockAllStages) return true;
      const mdata = (this.data.maps || {})[mapId];
      const stageNum = mdata ? Number(mdata.stage || 1) : Number(String(mapId || '').replace(/\D/g, '') || 1);
      if (stageNum <= 1) return true;
      if (this.clearedMaps.has(mapId)) return true;
      const prevId = `stage_${String(stageNum - 1).padStart(2, '0')}`;
      if (this.clearedMaps.has(prevId)) return true;
      // Also unlocked if any higher stage was already cleared
      for (const cid of this.clearedMaps) {
        const cn = Number(String(cid).replace(/\D/g, '') || 0);
        if (cn >= stageNum - 1) return true;
      }
      return false;
    }

    getHighestUnlockedStageId() {
      const ids = Object.keys(this.data.maps || {});
      let best = ids[0] || 'stage_01';
      for (const id of ids) {
        if (this.isStageUnlocked(id)) best = id;
      }
      return best;
    }

    _syncInspector() {
      const panel = document.getElementById('tower-inspector');
      const evolveRow = document.getElementById('insp-evolve-row');
      const t = this.selectedTowerObj;
      if (!t || !this.towers.includes(t)) {
        panel.classList.add('hidden');
        if (evolveRow) evolveRow.classList.add('hidden');
        this._lastEvolveKey = '';
        return;
      }
      const wasHidden = panel.classList.contains('hidden');
      panel.classList.remove('hidden');
      const elIcons = (t.data.elements || [])
        .filter(e => e && e !== 'neutral')
        .map(e => (window.ELEMENT_ICONS && window.ELEMENT_ICONS[e]) || '')
        .join('');
      document.getElementById('insp-name').textContent = `${elIcons ? `${elIcons} ` : ''}${t.data.name} Lv.${t.level}/${t.maxLevel}`;
      document.getElementById('insp-stats-mini').textContent = `K:${t.kills} | Dmg:${Math.round(t.totalDamage)}`;
      const buffs = [];
      if (t.spotBonus === 'range') buffs.push('⛰️+15%RNG');
      if (t.spotBonus === 'damage') buffs.push('⚡+15%DMG');
      if (t.auraDmgMult > 1.01) buffs.push(`🔥+${Math.round((t.auraDmgMult - 1) * 100)}%DMG`);
      if (t.auraSpdMult > 1.01) buffs.push(`💧+${Math.round((t.auraSpdMult - 1) * 100)}%SPD`);
      if (t.overchargeTimer > 0) buffs.push('⚡OVERCHARGE');
      const dTag = t.damageType === 'magic' ? '✨MAG' : '⚔️PHY';
      document.getElementById('insp-stats').textContent = `${dTag} | DMG ${Math.round(t.damage)} | RNG ${Math.round(t.range)} | SPD ${t.attackSpeed.toFixed(1)}${buffs.length ? ` • ${buffs.join(' ')}` : ''}`;

      // Target domain badge (Ground / AA Specialist / Air & Ground)
      const tt = String(t.data.target_type || 'both').toLowerCase();
      const tBadge = document.getElementById('insp-target-badge');
      if (tBadge) {
        tBadge.className = `target-badge ${t.data.aa_specialist ? 'air' : tt}`;
        tBadge.textContent = t.data.aa_specialist ? '🦅 AA 1.65×' : (tt === 'ground' ? '🛡️ GROUND' : (tt === 'air' ? '🦅 AIR ONLY' : '🌐 AIR+GND'));
      }

      // Detailed Tower Description & Status Effect Explanations
      const descEl = document.getElementById('insp-desc');
      if (descEl) {
        descEl.textContent = t.data.description || 'หอคอยป้องกันฐานทัพ';
      }
      const effBox = document.getElementById('insp-effects-detail');
      if (effBox) {
        const effKey = `${t.towerId}_${(t.data.effects || []).join(',')}`;
        if (this._lastEffKey !== effKey) {
          this._lastEffKey = effKey;
          const effs = t.data.effects || [];
          const catalog = this.data.effects || {};
          if (!effs.length) {
            effBox.innerHTML = `<div class="effect-pill">⚔️ โจมตีกายภาพมาตรฐาน (สามารถเสริมธาตุเพื่อเพิ่มสถานะพิเศษได้)</div>`;
          } else {
            effBox.innerHTML = effs.map(ef => {
              const info = catalog[ef];
              const txt = (info && info.description) || `✨ สถานะ ${ef.toUpperCase()}`;
              return `<div class="effect-pill">${txt}</div>`;
            }).join('');
          }
        }
      }

      const upBtn = document.getElementById('btn-upgrade');
      if (t.canUpgrade()) {
        upBtn.textContent = `Up $${t.upgradeCost} (U)`;
        upBtn.className = `insp-btn ${this.money >= t.upgradeCost ? 'btn-emerald' : 'btn-dim'}`;
      } else {
        upBtn.textContent = 'MAX LVL';
        upBtn.className = 'insp-btn btn-dim';
      }

      const sellBtn = document.getElementById('btn-sell');
      sellBtn.textContent = `Sell $${t.sellValue} (X)`;
      sellBtn.disabled = !this.allowSell;

      const aimLabel = t.targetMode === 'undebuffed' ? 'Debuff' : (t.targetMode[0].toUpperCase() + t.targetMode.slice(1));
      const aimBtn = document.getElementById('btn-target');
      aimBtn.textContent = `Aim: ${aimLabel} (T)`;
      aimBtn.title = t.targetMode === 'undebuffed'
        ? 'Un-debuffed: ยิงมอนสเตอร์ที่ยังไม่ติดสถานะของป้อมนี้ก่อน (เหมาะสำหรับป้อม Slow/Burn/Vulnerable!)'
        : 'Cycle Target Priority (First / Strong / Weak / Close / Un-debuffed)';

      const fuseBtn = document.getElementById('btn-fuse');
      const matches = this.findCombinablePartners(t);
      const recs = this.getRecipesForTower(t.towerId);
      const isStarter = t.towerId === 'arrow_tower' || t.towerId === 'cannon_tower';
      if (matches.length) {
        const { other, cdata } = matches[0];
        const cost = Number(cdata.fuse_cost ?? 150);
        const rName = cdata.result_name || (cdata.result_tower && cdata.result_tower.name) || cdata.result;
        fuseBtn.textContent = `⚡ Fuse + ${other.data.name} → ${rName} ($${cost}) [C]`;
        fuseBtn.className = `insp-fuse-btn ${this.money >= cost ? 'ready' : ''}`;
      } else if (isStarter) {
        fuseBtn.textContent = `✨ เลือกธาตุด้านล่างเพื่ออัปเกรด ${t.data.name} ให้ยิงธาตุ + สร้างสถานะ!`;
        fuseBtn.className = 'insp-fuse-btn';
      } else {
        fuseBtn.textContent = recs.length
          ? `Direct Evolve ด้านล่าง — หรือวาง ${recs[0].partnerName} ข้างๆ แล้วกด [C]`
          : 'ป้อมขั้นสูง / ธาตุคู่ — กด [G] ดูสูตรผสมทั้ง 15 ป้อม';
        fuseBtn.className = 'insp-fuse-btn';
      }

      // Elemental Infusion pills (for Arrow / Cannon) OR Direct Dual-Element Evolve pills!
      if (evolveRow) {
        const elSig = ELEMENT_ORDER.map(e => this.elementLevels[e] || 0).join('');
        if (isStarter) {
          evolveRow.classList.remove('hidden');
          const infCost = t.towerId === 'arrow_tower' ? 160 : 210;
          const key = `infuse_${t.towerId}_${this.elementBuildMode}_${elSig}`;
          if (this._lastEvolveKey !== key) {
            this._lastEvolveKey = key;
            evolveRow.innerHTML = '';
            ELEMENT_ORDER.forEach(elKey => {
              const spec = ELEMENT_INFUSION_SPECS[elKey];
              const unlocked = this.hasRequiredElements([elKey]);
              const pill = document.createElement('button');
              pill.type = 'button';
              pill.className = 'evolve-pill';
              pill.dataset.evolveCost = String(infCost);
              pill.dataset.unlocked = unlocked ? '1' : '0';
              const icon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[elKey]) || '✨';
              pill.style.borderColor = unlocked ? spec.color : '#555c6e';
              pill.title = unlocked ? `${spec.desc} ($${infCost})` : `ปลดล็อก ${elKey.toUpperCase()} Lv.1 ที่แท่นบูชาธาตุก่อน`;
              pill.innerHTML = unlocked
                ? `<strong>${icon}${spec.label}</strong><span>$${infCost}</span>`
                : `<strong>🔒${icon}${spec.label}</strong><span>${icon}1</span>`;
              pill.addEventListener('click', () => this.infuseStarterTower(elKey));
              evolveRow.appendChild(pill);
            });
          }
          evolveRow.querySelectorAll('.evolve-pill').forEach(p => {
            const locked = p.dataset.unlocked !== '1';
            p.classList.toggle('unaffordable', locked || this.money < Number(p.dataset.evolveCost || 99999));
          });
        } else if (recs.length > 0) {
          evolveRow.classList.remove('hidden');
          const key = `${t.towerId}_${recs.length}_${this.elementBuildMode}_${elSig}`;
          if (this._lastEvolveKey !== key) {
            this._lastEvolveKey = key;
            evolveRow.innerHTML = '';
            recs.slice(0, 5).forEach((rec, idx) => {
              const pill = document.createElement('button');
              pill.type = 'button';
              pill.className = 'evolve-pill';
              pill.dataset.evolveCost = String(rec.evolveCost);
              const reqEls = (rec.cdata.result_tower && rec.cdata.result_tower.elements) || [rec.partnerElement];
              const unlocked = this.hasRequiredElements(reqEls);
              pill.dataset.unlocked = unlocked ? '1' : '0';
              const elCol = (window.ELEMENT_COLORS && window.ELEMENT_COLORS[rec.partnerElement]) || '#88aaff';
              const elIcon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[rec.partnerElement]) || '⚡';
              pill.style.borderColor = unlocked ? elCol : '#555c6e';
              pill.title = unlocked
                ? `Evolve directly into ${rec.resultName} ($${rec.evolveCost})`
                : `Locked: Unlock ${rec.partnerElement.toUpperCase()} Lv.1 at Element Altar first`;
              const shortName = rec.resultName.replace(' Tower', '');
              pill.innerHTML = unlocked
                ? `<strong>${elIcon}${shortName}</strong><span>$${rec.evolveCost}</span>`
                : `<strong>🔒${elIcon}${shortName}</strong><span>Need ${elIcon}1</span>`;
              pill.addEventListener('click', () => this.evolveSelectedTower(idx));
              evolveRow.appendChild(pill);
            });
          }
          evolveRow.querySelectorAll('.evolve-pill').forEach(p => {
            const locked = p.dataset.unlocked !== '1';
            p.classList.toggle('unaffordable', locked || this.money < Number(p.dataset.evolveCost || 99999));
          });
        } else {
          evolveRow.classList.add('hidden');
          this._lastEvolveKey = '';
        }
      }
      if (wasHidden || this._lastInspTowerRef !== t) {
        this._lastInspTowerRef = t;
        this._positionPopoverAt(panel, t.x, t.y);
      }
    }

    _buildElementAltarDOM() {
      const bar = document.getElementById('element-altar-bar');
      if (!bar) return;
      bar.innerHTML = '';
      for (const elKey of ELEMENT_ORDER) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'altar-orb-btn';
        btn.dataset.element = elKey;
        const col = (window.ELEMENT_COLORS && window.ELEMENT_COLORS[elKey]) || '#fff';
        btn.style.borderColor = col;
        btn.addEventListener('click', () => this.upgradeElement(elKey));
        bar.appendChild(btn);
      }
      this._syncElementAltar();
    }

    _syncElementAltar() {
      const pill = document.getElementById('altar-points-pill');
      if (pill) {
        if (!this.elementBuildMode) {
          pill.textContent = '✨ FREE';
          pill.className = 'altar-points-pill ready';
        } else if (this.elementPoints > 0) {
          pill.textContent = `🪵 ${this.elementPoints} Pt!`;
          pill.className = 'altar-points-pill ready';
        } else {
          const nextW = (Math.floor(this.wave / 4) + 1) * 4;
          pill.textContent = `🪵 0 (W${nextW})`;
          pill.className = 'altar-points-pill';
        }
      }
      const perBtn = document.getElementById('btn-summon-periodic');
      if (perBtn) {
        perBtn.classList.toggle('hidden', !this.hasAllSixElements());
      }
      document.querySelectorAll('#element-altar-bar .altar-orb-btn').forEach(btn => {
        const elKey = btn.dataset.element;
        const lv = this.elementBuildMode ? (this.elementLevels[elKey] || 0) : Math.max(1, this.elementLevels[elKey] || 1);
        const icon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[elKey]) || '✨';
        const col = (window.ELEMENT_COLORS && window.ELEMENT_COLORS[elKey]) || '#fff';
        const label = elKey[0].toUpperCase() + elKey.slice(1);
        btn.textContent = `${icon} Lv.${lv}`;
        btn.classList.toggle('unlocked', lv >= 1);
        btn.classList.toggle('maxed', lv >= 3);
        btn.classList.toggle('can-upgrade', this.elementBuildMode && this.elementPoints > 0 && lv < 3);
        btn.style.borderColor = lv >= 1 ? col : 'rgba(120, 130, 150, 0.35)';
        btn.title = lv === 0
          ? `Spend 1 🪵 to Unlock ${label} Spire & Dual-Element Combos`
          : (lv === 1 ? `Spend 1 🪵 for ${label} Lv.2 (+25% DMG to all ${label} towers)`
            : (lv === 2 ? `Spend 1 🪵 for ${label} Mastery Lv.3 (+55% DMG!)` : `${label} Mastery MAX Lv.3 (+55% DMG)`));
      });
    }

    _buildShopDOM() {
      const wrap = document.getElementById('tower-shop');
      wrap.innerHTML = '';
      this.availableTowers.forEach(([tid, tdata], idx) => {
        const norm = normalizeTower(tdata);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shop-card';
        btn.dataset.index = String(idx);
        btn.style.borderColor = norm.color;
        const effStr = norm.effects.slice(0, 2).map(e => e.slice(0, 3).toUpperCase()).join(',') || norm.type.toUpperCase();
        const tIcon = norm.target_type === 'ground' ? '🛡️' : (norm.target_type === 'air' ? '🦅' : '🌐');
        const elIcon = (norm.elements || [])
          .filter(e => e && e !== 'neutral')
          .map(e => (window.ELEMENT_ICONS && window.ELEMENT_ICONS[e]) || '')
          .join('');
        btn.title = `${norm.name} — ${norm.description || ''}`;
        btn.innerHTML = `
          <div class="shop-card-top">
            <span class="shop-card-name">${elIcon ? `${elIcon}` : ''}${norm.name}</span>
            <span class="shop-card-key">${tIcon}</span>
          </div>
          <div class="shop-card-mid">
            <span class="shop-card-cost">$${norm.cost}</span>
            <canvas class="shop-card-icon" width="44" height="44"></canvas>
          </div>
          <div class="shop-card-meta">DMG:${Math.round(norm.damage)} RNG:${Math.round(norm.range)}</div>
          <div class="shop-card-eff">${effStr}</div>
        `;
        this.renderer.drawMiniIcon(btn.querySelector('canvas'), norm, false);
        btn.addEventListener('click', () => this.selectShopTower(idx));
        wrap.appendChild(btn);
      });
    }

    _updateShopAffordability() {
      const elSig = ELEMENT_ORDER.map(e => this.elementLevels[e] || 0).join('');
      const sig = `${this.money}|${this.placingTower}|${this.selectedTowerId}|${this.elementBuildMode}|${elSig}`;
      if (sig === this._lastShopSig) return;
      this._lastShopSig = sig;

      const cards = document.querySelectorAll('#tower-shop .shop-card');
      const list = this.availableTowersNorm || this.availableTowers.map(([tid, tdata]) => ({ tid, norm: normalizeTower(tdata) }));
      cards.forEach((card, idx) => {
        const entry = list[idx];
        if (!entry) return;
        const { tid, norm } = entry;
        const unlocked = this.hasRequiredElements(norm.elements);
        card.classList.toggle('locked', !unlocked);
        card.classList.toggle('unaffordable', unlocked && this.money < norm.cost);
        card.classList.toggle('selected', this.placingTower && this.selectedTowerId === tid);
        const costEl = card.querySelector('.shop-card-cost');
        if (costEl) {
          if (!unlocked) {
            const reqEl = (norm.elements || []).find(e => e !== 'neutral') || 'fire';
            const icon = (window.ELEMENT_ICONS && window.ELEMENT_ICONS[reqEl]) || '🔒';
            costEl.textContent = `🔒 ${icon}1`;
          } else {
            costEl.textContent = `$${norm.cost}`;
          }
        }
      });
      // Live-refresh open Spot Build Popover affordability (fixes BUG-3!)
      const pop = document.getElementById('spot-build-popover');
      if (pop && !pop.classList.contains('hidden')) {
        pop.querySelectorAll('.spot-build-btn').forEach(b => {
          const isUnl = b.dataset.unlocked === '1';
          const cost = Number(b.dataset.cost || 0);
          b.classList.toggle('unaffordable', isUnl && this.money < cost);
        });
      }
    }

    _populateTitleShowcases() {
      const tList = document.getElementById('showcase-towers-list');
      const bList = document.getElementById('showcase-bosses-list');
      tList.innerHTML = '';
      bList.innerHTML = '';

      Object.values(this.data.towers || {}).slice(0, 4).forEach(raw => {
        const norm = normalizeTower(raw);
        const row = document.createElement('div');
        row.className = 'showcase-item';
        row.innerHTML = `<canvas width="64" height="64"></canvas><div class="showcase-item-info"><strong>${norm.name}</strong><span>DMG ${Math.round(norm.damage)} • RNG ${Math.round(norm.range)} • $${norm.cost}</span></div>`;
        this.renderer.drawMiniIcon(row.querySelector('canvas'), norm, false);
        tList.appendChild(row);
      });

      const allEn = Object.values(this.data.enemies || {});
      const ordered = [...allEn.filter(e => e.is_boss), ...allEn.filter(e => !e.is_boss)].slice(0, 4);
      ordered.forEach(raw => {
        const norm = normalizeEnemy(raw);
        const row = document.createElement('div');
        row.className = 'showcase-item';
        row.innerHTML = `<canvas width="64" height="64"></canvas><div class="showcase-item-info"><strong style="color:${norm.is_boss ? '#ffd859' : '#fff'}">${norm.name}</strong><span>${norm.is_boss ? '👑 CHAPTER BOSS' : `HP ${Math.round(norm.health)} • SPD ${norm.speed.toFixed(1)}`}</span></div>`;
        this.renderer.drawMiniIcon(row.querySelector('canvas'), norm, true);
        bList.appendChild(row);
      });
    }

    _populateComboGuide() {
      const grid = document.getElementById('combo-grid');
      grid.innerHTML = '';
      const combos = Object.values(this.data.combinations || {});
      const towers = this.data.towers || {};

      for (const cdata of combos) {
        const t1 = normalizeTower(towers[cdata.tower1] || { name: cdata.tower1 });
        const t2 = normalizeTower(towers[cdata.tower2] || { name: cdata.tower2 });
        const res = normalizeTower(cdata.result_tower || towers[cdata.result] || {
          name: cdata.result_name || cdata.result, color: '#fd79a8', secondary_color: '#ffeaa7', shape: 'star', barrel_style: 'dual'
        });

        const card = document.createElement('div');
        card.className = 'combo-card';
        const i1 = (t1.elements || []).filter(e => e !== 'neutral').map(e => (window.ELEMENT_ICONS && window.ELEMENT_ICONS[e]) || '').join('');
        const i2 = (t2.elements || []).filter(e => e !== 'neutral').map(e => (window.ELEMENT_ICONS && window.ELEMENT_ICONS[e]) || '').join('');
        card.innerHTML = `
          <div class="combo-visual">
            <canvas class="c1" width="44" height="44"></canvas>
            <span class="combo-op">+</span>
            <canvas class="c2" width="44" height="44"></canvas>
            <span class="combo-op">&rarr;</span>
            <canvas class="c3" width="44" height="44"></canvas>
          </div>
          <div class="combo-info">
            <strong>${res.name} (Fuse $${cdata.fuse_cost ?? 150})</strong>
            <div class="combo-stats">DMG:${Math.round(res.damage)} RNG:${Math.round(res.range)} • ${res.effects.map(e => e.toUpperCase()).join(', ') || 'DUAL'}</div>
            <div class="combo-desc">${i1} ${t1.name} + ${i2} ${t2.name}</div>
          </div>
        `;
        this.renderer.drawMiniIcon(card.querySelector('.c1'), t1, false);
        this.renderer.drawMiniIcon(card.querySelector('.c2'), t2, false);
        this.renderer.drawMiniIcon(card.querySelector('.c3'), res, false);
        grid.appendChild(card);
      }

      // Append Tier-3 Triple-Element & 6-Element Ultimate recipes!
      for (const tid of [...TRIPLE_TOWER_IDS, 'periodic_tower']) {
        const raw = towers[tid];
        if (!raw) continue;
        const res = normalizeTower(raw);
        const card = document.createElement('div');
        card.className = 'combo-card';
        card.style.borderColor = tid === 'periodic_tower' ? '#ffeaa7' : res.color;
        const elIcons = (res.elements || []).map(e => (window.ELEMENT_ICONS && window.ELEMENT_ICONS[e]) || '').join('+');
        const tierLbl = tid === 'periodic_tower' ? 'ALL-6 ULTIMATE' : 'TIER-3 TRIPLE';
        card.innerHTML = `
          <div class="combo-visual">
            <canvas class="c3" width="44" height="44"></canvas>
          </div>
          <div class="combo-info">
            <strong>💎 ${res.name} ($${res.cost})</strong>
            <div class="combo-stats">${tierLbl} • DMG:${Math.round(res.damage)} RNG:${Math.round(res.range)} • ${res.effects.map(e => e.toUpperCase()).join(', ')}</div>
            <div class="combo-desc">Requires: ${elIcons} (Build directly on spot or Evolve from matching Dual Tower!)</div>
          </div>
        `;
        this.renderer.drawMiniIcon(card.querySelector('.c3'), res, false);
        grid.appendChild(card);
      }
    }

    _buildStageSelector() {
      const maps = Object.entries(this.data.maps || {});
      const totalPages = Math.max(1, Math.ceil(maps.length / 10));
      this.stageSelectPage = Math.max(0, Math.min(totalPages - 1, this.stageSelectPage));

      const chapters = [
        'Ch.1 Grassland (1–10)', 'Ch.2 Desert (11–20)',
        'Ch.3 Tundra (21–30)', 'Ch.4 Volcano (31–40)', 'Ch.5 Void (41–50)'
      ];
      const tabs = document.getElementById('chapter-tabs');
      tabs.innerHTML = '';
      for (let p = 0; p < totalPages; p++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chapter-tab ${p === this.stageSelectPage ? 'active' : ''}`;
        btn.textContent = chapters[p] || `Chapter ${p + 1}`;
        btn.addEventListener('click', () => {
          this.stageSelectPage = p;
          this.sound.play('ui_click');
          this._buildStageSelector();
        });
        tabs.appendChild(btn);
      }

      const grid = document.getElementById('stage-grid');
      grid.innerHTML = '';
      const slice = maps.slice(this.stageSelectPage * 10, this.stageSelectPage * 10 + 10);
      if (slice.length && !slice.some(([id]) => id === this.hoveredMapId)) {
        this.hoveredMapId = slice[0][0];
      }

      slice.forEach(([mapId, mdata]) => {
        const pal = window.THEME_PALETTES[mdata.theme] || window.THEME_PALETTES.grassland;
        const unlocked = this.isStageUnlocked(mapId);
        const cleared = this.clearedMaps.has(mapId);
        const stars = this.stageStars[mapId] || (cleared ? 1 : 0);
        const stageNum = Number(mdata.stage || 1);
        const pillText = !unlocked
          ? `🔒 Clear St.${stageNum - 1}`
          : (stars > 0 ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : `${mdata.waves_to_win || 12}W`);
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `stage-card ${mapId === this.hoveredMapId ? 'active' : ''} ${!unlocked ? 'locked' : ''}`;
        card.style.borderLeftColor = unlocked ? pal.accent : '#636e72';
        card.innerHTML = `
          <div class="stage-card-title">${!unlocked ? '🔒 ' : ''}${mdata.name || mapId}</div>
          <div class="stage-card-meta">
            <span>${pal.label} • ${String(mdata.difficulty || 'normal').toUpperCase()}</span>
            <span class="cleared-pill">${pillText}</span>
          </div>
        `;
        card.addEventListener('mouseenter', () => this._updateMinimapPreview(mapId));
        card.addEventListener('focus', () => this._updateMinimapPreview(mapId));
        card.addEventListener('click', () => {
          this._updateMinimapPreview(mapId);
          if (!unlocked) {
            this.sound.play('error');
            return;
          }
          this.sound.play('ui_click');
          this.dailyChallengeActive = false;
          this.currentMapId = mapId;
          this.setupGame();
          this.showScreen('game');
        });
        grid.appendChild(card);
      });

      if (this.hoveredMapId) this._updateMinimapPreview(this.hoveredMapId);
    }

    _updateMinimapPreview(mapId) {
      const mdata = (this.data.maps || {})[mapId];
      if (!mdata) return;
      this.hoveredMapId = mapId;
      const pal = window.THEME_PALETTES[mdata.theme] || window.THEME_PALETTES.grassland;
      const unlocked = this.isStageUnlocked(mapId);
      const stageNum = Number(mdata.stage || 1);
      document.getElementById('minimap-title').textContent = `${!unlocked ? '🔒 ' : ''}${mdata.name || mapId}`;
      const bMod = BIOME_MODIFIERS[mdata.theme] || BIOME_MODIFIERS.grassland;
      document.getElementById('minimap-meta').innerHTML = unlocked
        ? `<strong>Biome:</strong> ${pal.label} (${bMod.icon} ${bMod.desc})<br><strong>Waves:</strong> ${mdata.waves_to_win || 12} &bull; <strong>Difficulty:</strong> ${String(mdata.difficulty || 'normal').toUpperCase()} &bull; <strong>Spots:</strong> ${(mdata.tower_spots || []).length} (+${(mdata.bonus_spots || []).length} Runes)`
        : `<strong style="color:#ff9f43;">🔒 ด่านนี้ยังล็อกอยู่</strong> — กรุณาเล่นผ่าน <strong>Stage ${String(stageNum - 1).padStart(2, '0')}</strong> ก่อนเพื่อปลดล็อก!`;
      const launchBtn = document.getElementById('btn-launch-hovered');
      if (launchBtn) {
        launchBtn.disabled = !unlocked;
        launchBtn.textContent = unlocked ? '▶ Play Selected Stage' : `🔒 Clear Stage ${stageNum - 1} First`;
        launchBtn.className = `menu-btn ${unlocked ? 'btn-emerald' : 'btn-slate'}`;
      }
      this.renderer.drawMinimap(document.getElementById('minimap-canvas'), mdata);
    }

    _updateTitleStatusPill() {
      const el = document.getElementById('title-status-pill');
      if (el) {
        el.textContent = `BGM: ${this.sound.bgmEnabled ? 'ON' : 'OFF'} • SFX: ${this.sound.enabled ? 'ON' : 'MUTED'} • Difficulty: ${this.difficulty.toUpperCase()} • VFX: ${this.vfx.quality.toUpperCase()}`;
      }
      const sp = document.getElementById('title-stars-pill');
      if (sp) {
        const tot = this.getTotalStars();
        const nextT = STAR_TALENTS.find(t => tot < t.stars);
        const unlockedCount = STAR_TALENTS.filter(t => tot >= t.stars).length;
        sp.textContent = nextT
          ? `⭐ ${tot}/150 Stars (${unlockedCount}/4 Talents) • Next at ${nextT.stars}★: ${nextT.desc}`
          : `⭐ ${tot}/150 Stars • ALL 4 COMMANDER TALENTS ACTIVE!`;
      }
      const dl = document.getElementById('daily-date-label');
      if (dl) dl.textContent = new Date().toISOString().slice(0, 10);
    }

    _syncSettingsUI() {
      const sfxBtn = document.getElementById('set-sfx-toggle');
      sfxBtn.textContent = `SFX: ${this.sound.enabled ? 'ON' : 'MUTED'}`;
      sfxBtn.className = `hud-btn ${this.sound.enabled ? 'btn-emerald' : 'btn-crimson'}`;

      const pct = Math.round(this.sound.volume * 100);
      document.getElementById('set-volume').value = String(pct);
      document.getElementById('set-volume-val').textContent = `${pct}%`;

      const bgmBtn = document.getElementById('set-bgm-toggle');
      if (bgmBtn) {
        bgmBtn.textContent = `BGM: ${this.sound.bgmEnabled ? 'ON' : 'OFF'}`;
        bgmBtn.className = `hud-btn ${this.sound.bgmEnabled ? 'btn-emerald' : 'btn-crimson'}`;
      }
      const hudBgm = document.getElementById('btn-bgm-toggle');
      if (hudBgm) {
        hudBgm.textContent = this.sound.bgmEnabled ? '🎵' : '🔇';
        hudBgm.className = `hud-btn ${this.sound.bgmEnabled ? 'btn-emerald' : 'btn-slate'}`;
      }
      const bgmPct = Math.round(this.sound.bgmVolume * 100);
      const bgmSlider = document.getElementById('set-bgm-volume');
      const bgmVal = document.getElementById('set-bgm-volume-val');
      if (bgmSlider) bgmSlider.value = String(bgmPct);
      if (bgmVal) bgmVal.textContent = `${bgmPct}%`;
      const bgmSel = document.getElementById('set-bgm-theme');
      if (bgmSel) bgmSel.value = this.bgmThemePref || 'auto';

      document.querySelectorAll('#set-difficulty-group .seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.diff === this.difficulty);
      });
      document.querySelectorAll('#set-vfx-group .seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.vfx === this.vfx.quality);
      });

      const shk = document.getElementById('set-shake-toggle');
      shk.textContent = `Screen Shake: ${this.vfx.shakeEnabled ? 'ON' : 'OFF'}`;
      shk.className = `hud-btn ${this.vfx.shakeEnabled ? 'btn-emerald' : 'btn-slate'}`;

      const elBtn = document.getElementById('set-element-mode-toggle');
      if (elBtn) {
        const modeLbl = this.elementMode === 'random' ? '🎲 RANDOM' : (this.elementMode === 'free' ? '✨ FREE' : '🪵 CLASSIC');
        elBtn.textContent = `Element Mode: ${modeLbl}`;
        elBtn.className = `hud-btn ${this.elementMode === 'classic' ? 'btn-emerald' : (this.elementMode === 'random' ? 'btn-purple' : 'btn-amber')}`;
      }
      const ulkBtn = document.getElementById('set-unlock-all-toggle');
      if (ulkBtn) {
        ulkBtn.textContent = `Stages: ${this.unlockAllStages ? 'UNLOCK ALL' : 'PROGRESS'}`;
        ulkBtn.className = `hud-btn ${this.unlockAllStages ? 'btn-amber' : 'btn-emerald'}`;
      }
      const talBtn = document.getElementById('set-talents-toggle');
      if (talBtn) {
        talBtn.textContent = `Star Talents: ${this.talentsEnabled ? 'ON' : 'OFF'}`;
        talBtn.className = `hud-btn ${this.talentsEnabled ? 'btn-emerald' : 'btn-slate'}`;
      }

      const aw = document.getElementById('set-autowave-toggle');
      aw.textContent = `Auto-Wave: ${this.autoWave ? 'ON' : 'OFF'}`;
      aw.className = `hud-btn ${this.autoWave ? 'btn-blue' : 'btn-slate'}`;

      const sl = document.getElementById('set-sell-toggle');
      sl.textContent = `Sell Tower: ${this.allowSell ? 'ON' : 'OFF'}`;
      sl.className = `hud-btn ${this.allowSell ? 'btn-emerald' : 'btn-crimson'}`;

      const bs = document.getElementById('set-boss-toggle');
      bs.textContent = `Bosses: ${this.enableBoss ? 'ON' : 'OFF'}`;
      bs.className = `hud-btn ${this.enableBoss ? 'btn-emerald' : 'btn-crimson'}`;
    }

    openEscMenu() {
      if (this.screenMode !== 'game') return;
      this.paused = true;
      this.placingTower = false;
      this.selectedTowerData = null;
      document.getElementById('esc-dialog-sub').textContent =
        `${this.currentMapName} • Wave ${this.wave}/${this.targetWaves} • Difficulty: ${this.difficulty.toUpperCase()}`;
      const dlg = document.getElementById('esc-dialog');
      if (!dlg.open) dlg.showModal();
      this.sound.play('ui_click');
      this._syncHUD();
    }

    openSettingsDialog() {
      this._syncSettingsUI();
      const dlg = document.getElementById('settings-dialog');
      if (!dlg.open) dlg.showModal();
      this.sound.play('ui_click');
    }

    openComboDialog() {
      const dlg = document.getElementById('combo-dialog');
      if (!dlg.open) dlg.showModal();
      this.sound.play('ui_click');
    }

    // ==========================================
    // MULTIPLAYER LOBBY & WC3 MULTIBOARD HANDLERS
    // ==========================================
    openMpDialog() {
      this._populateMpStageSelect();
      this._syncMpLobbyUI();
      const dlg = document.getElementById('mp-dialog');
      if (!dlg.open) dlg.showModal();
      this.sound.play('ui_click');
    }

    _populateMpStageSelect() {
      const sel = document.getElementById('mp-stage-select');
      if (!sel || sel.options.length > 0) return;
      for (const [mid, mdata] of Object.entries(this.data.maps || {})) {
        const opt = document.createElement('option');
        opt.value = mid;
        opt.textContent = mdata.name || mid;
        sel.appendChild(opt);
      }
      sel.value = this.currentMapId || 'stage_01';
    }

    _syncMpLobbyUI() {
      const setup = document.getElementById('mp-setup-panel');
      const room = document.getElementById('mp-room-panel');
      if (!setup || !room) return;
      const inRoom = Boolean(this.mp && this.mp.active);
      setup.classList.toggle('hidden', inRoom);
      room.classList.toggle('hidden', !inRoom);
      if (inRoom) {
        document.getElementById('mp-room-code-display').textContent = this.mp.roomCode || '-----';
        document.getElementById('btn-mp-add-bot').classList.toggle('hidden', !this.mp.isHost);
        document.getElementById('btn-mp-start').classList.toggle('hidden', !this.mp.isHost);
      }
    }

    _onMpStatus(msg, isErr) {
      const el = document.getElementById('mp-status-text');
      if (!el) return;
      el.textContent = msg;
      el.classList.toggle('error', Boolean(isErr));
    }

    _onMpRosterChange(players) {
      this._syncMpLobbyUI();
      const list = document.getElementById('mp-roster-list');
      if (list) {
        list.innerHTML = '';
        for (const p of players) {
          const safeCol = sanitizeHexColor(p.color, '#74b9ff');
          const safeName = escapeHtml(p.name || 'Player');
          const item = document.createElement('div');
          item.className = 'mp-roster-item';
          item.style.borderLeftColor = safeCol;
          const badge = p.isHost ? '👑 HOST' : (p.isBot ? '🤖 BOT' : '🎮 FRIEND');
          item.innerHTML = `<span style="color:${safeCol}">${safeName}</span><span class="muted-text">${badge}</span>`;
          list.appendChild(item);
        }
      }
      this._renderLeaderboard(players);
    }

    _syncMpLeaderboardVisibility() {
      const board = document.getElementById('mp-leaderboard');
      const show = Boolean(this.mp && this.mp.active && this.mp.inMatch);
      if (board) board.classList.toggle('hidden', !show);
      if (!show) {
        const chat = document.getElementById('mp-chat-box');
        if (chat) chat.classList.add('hidden');
      } else {
        const actBtn = document.getElementById('btn-mp-action');
        if (actBtn) {
          actBtn.textContent = this.mp.mode === 'coop' ? '🤝 Gift $100' : '⚔️ Send Creep ($120)';
        }
        this._renderLeaderboard(this.mp.getSortedPlayers());
      }
    }

    _renderLeaderboard(players) {
      const rows = document.getElementById('mp-mb-rows');
      if (!rows || !this.mp || !this.mp.active) return;
      document.getElementById('mp-mb-title').textContent = `📊 Lv.${Math.max(1, this.wave)}`;
      document.getElementById('mp-mb-mode').textContent = this.mp.mode === 'coop' ? 'CO-OP' : 'VERSUS';
      rows.innerHTML = '';
      for (const p of players) {
        const r = document.createElement('div');
        const isMe = p.id === this.mp.localId;
        const isSpec = this.spectatingPlayerId === p.id;
        r.className = `wc3-mb-row clickable ${p.alive ? '' : 'dead'} ${isSpec ? 'spectating' : ''}`;
        r.title = isMe ? 'Return to your own lane' : `Click to 👁️ Spectate ${p.name}'s battlefield`;
        const elIcons = Object.entries(p.elements || {})
          .filter(([, lv]) => lv > 0)
          .map(([k, lv]) => `${(window.ELEMENT_ICONS && window.ELEMENT_ICONS[k]) || ''}${lv > 1 ? lv : ''}`)
          .join('');
        const safeCol = sanitizeHexColor(p.color, '#74b9ff');
        const safeName = escapeHtml(p.name || 'Player');
        r.innerHTML = `
          <span class="wc3-mb-name" style="color:${safeCol}">${isSpec ? '👁️ ' : ''}${safeName}</span>
          <span class="wc3-mb-els">${elIcons}</span>
          <span class="wc3-mb-hp">${p.alive ? Number(p.hp || 0) : '💀'}</span>
        `;
        r.addEventListener('click', () => this.spectatePlayer(p.id));
        rows.appendChild(r);
      }
    }

    _onMpChat(entry) {
      const box = document.getElementById('mp-chat-messages');
      if (!box) return;
      const safeCol = sanitizeHexColor(entry.color, '#74b9ff');
      const safeSender = escapeHtml(entry.sender || 'Friend');
      const safeText = escapeHtml(entry.text || '');
      const line = document.createElement('div');
      line.innerHTML = entry.isSystem
        ? `<span style="color:${safeCol}">[System] ${safeText}</span>`
        : `<strong style="color:${safeCol}">${safeSender}:</strong> <span>${safeText}</span>`;
      box.appendChild(line);
      box.scrollTop = box.scrollHeight;
    }

    _onMpStartMatch(stageId, mode) {
      const dlg = document.getElementById('mp-dialog');
      if (dlg && dlg.open) dlg.close();
      this.dailyChallengeActive = false;
      this.currentMapId = (this.data.maps && this.data.maps[stageId]) ? stageId : 'stage_01';
      this.setupGame();
      this.showScreen('game');
      this._syncMpLeaderboardVisibility();
      this._showBanner(`👥 ${mode === 'coop' ? 'CO-OP' : 'VERSUS'} MATCH — ${this.currentMapName}!`, 160);
      this.sound.play('wave_start');
      this._pushMpState(true);
    }

    _onMpWaveSync(waveNum) {
      if (this.screenMode === 'game' && this.waveComplete && waveNum > this.wave) {
        this.startNextWave(true);
      }
    }

    _onMpGiftGold(fromName, amount) {
      this.money += amount;
      this.vfx.spawnText(LOGICAL_W / 2, 160, `🤝 ${fromName} gifted +$${amount}!`, '#ffeaa7', 80, true);
      this.sound.play('sell');
      this._syncHUD();
      this._updateShopAffordability();
    }

    _onMpSendCreep(fromName, creepType) {
      if (this.screenMode !== 'game' || this.gameOver) return;
      const edata = (this.data.enemies && this.data.enemies[creepType]) || Object.values(this.data.enemies || {})[0];
      if (!edata) return;
      const scale = this._getWaveHealthScale(Math.max(1, this.wave));
      this.enemies.push(new EnemyEntity(this.path, edata, scale));
      this._showBanner(`⚔️ ${fromName} sent a ${edata.name} to your lane!`, 110);
      this.sound.play('boss_spawn');
    }

    _pushMpState(force = false) {
      if (!this.mp || !this.mp.active) return;
      const board = {
        towers: this.towers.slice(0, 24).map(t => ({
          x: Math.round(t.x), y: Math.round(t.y), id: t.towerId, lv: t.level, els: t.data.elements
        })),
        enemies: this.enemies.slice(0, 20).map(e => ({
          x: Math.round(e.x), y: Math.round(e.y), col: e.data.color, sz: Math.round(e.size),
          hpRatio: Number((e.health / Math.max(1, e.maxHealth)).toFixed(2)), air: e.moveType === 'air'
        }))
      };
      this.mp.syncLocalState({
        hp: this.health,
        money: this.money,
        wave: this.wave,
        score: this.score,
        kills: this.kills,
        elements: this.elementLevels,
        board
      }, force);
    }

    handleMpActionButton() {
      if (!this.mp || !this.mp.active) return;
      if (this.mp.mode === 'coop') {
        if (this.money < 100) {
          this.vfx.spawnText(LOGICAL_W / 2, 170, 'Need $100 to gift!', '#ff7675', 45);
          this.sound.play('error');
          return;
        }
        this.money -= 100;
        this.mp.sendGoldGift(100);
        this.vfx.spawnText(LOGICAL_W / 2, 170, '🤝 Gifted $100 to Allies!', '#55efc4', 55, true);
        this.sound.play('ui_click');
      } else {
        if (this.money < 120) {
          this.vfx.spawnText(LOGICAL_W / 2, 170, 'Need $120 to Send Creep!', '#ff7675', 45);
          this.sound.play('error');
          return;
        }
        this.money -= 120;
        this.bonusIncome += 15;
        const pool = ['fast_enemy', 'water_elemental', 'tank_enemy', 'light_seraph'];
        const pick = pool[Math.min(pool.length - 1, Math.floor(this.wave / 3))];
        this.mp.sendMercenaryCreep(pick);
        this.vfx.spawnText(LOGICAL_W / 2, 170, '⚔️ Raider Sent! (+15 Income/Wave)', '#ffd859', 60, true);
        this.sound.play('combine');
      }
      this._syncHUD();
      this._updateShopAffordability();
    }

    _openResultDialog(isVictory, stars = 0) {
      const dlg = document.getElementById('result-dialog');
      const title = document.getElementById('result-dialog-title');
      const stats = document.getElementById('result-dialog-stats');
      const acts = document.getElementById('result-dialog-actions');

      const isFinalStage = this.stageNumber >= 50;
      const starBadge = isVictory ? ` ${'★'.repeat(Math.max(1, stars))}${'☆'.repeat(3 - Math.max(1, stars))}` : '';
      title.textContent = isVictory
        ? (isFinalStage ? `👑 CAMPAIGN MASTERED!${starBadge}` : `🏆 STAGE CLEARED!${starBadge}`)
        : '💀 GAME OVER';
      title.style.color = isVictory ? '#55efc4' : '#ff7675';

      // Find MVP Tower (highest totalDamage)
      let mvp = null;
      for (const t of this.towers) {
        if (!mvp || t.totalDamage > mvp.totalDamage) mvp = t;
      }
      const mvpTxt = mvp ? ` • 🏆 MVP: ${mvp.data.name} (${Math.round(mvp.totalDamage)} DMG, ${mvp.kills}K)` : '';
      const earlyTxt = this.earlyCallCount > 0 ? ` • ⏩ Rush ×${this.earlyCallCount}` : '';
      let unlockTxt = '';
      if (isVictory && isFinalStage) {
        unlockTxt = ' • 🎉 ALL 50 STAGES CONQUERED!';
      } else if (isVictory && this.stageNumber < 50) {
        const nextId = `stage_${String(this.stageNumber + 1).padStart(2, '0')}`;
        const nextMap = this.data.maps && this.data.maps[nextId];
        if (nextMap) unlockTxt = ` • 🔓 UNLOCKED: ${nextMap.name}!`;
      }
      stats.textContent = `${this.currentMapName} • Wave ${this.wave} • Kills: ${this.kills} • Score: ${this.score}${earlyTxt}${mvpTxt}${unlockTxt}`;
      acts.innerHTML = '';

      const addBtn = (label, cls, fn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `menu-btn ${cls}`;
        b.textContent = label;
        b.addEventListener('click', () => { dlg.close(); fn(); });
        acts.appendChild(b);
      };

      if (isVictory) {
        if (!isFinalStage) addBtn('▶ Next Stage (N)', 'btn-emerald', () => this.goToNextStage());
        addBtn('♾️ Keep Playing — Endless (K)', 'btn-blue', () => {
          this.victory = false; this.endlessMode = true; this.sound.play('ui_click');
        });
      } else {
        addBtn('🔄 Restart Stage (R)', 'btn-emerald', () => { this.sound.play('ui_click'); this.setupGame(); });
      }
      addBtn('🗺️ Select Stage — 50 Stages (M)', 'btn-indigo', () => { this.sound.play('ui_click'); this.showScreen('stages'); });
      addBtn('🏠 Return to Start Screen', 'btn-slate', () => { this.sound.play('ui_click'); this.showScreen('title'); });

      if (!dlg.open) dlg.showModal();
    }

    goToNextStage() {
      const ids = Object.keys(this.data.maps || {});
      if (!ids.length) return;
      const idx = ids.indexOf(this.currentMapId);
      this.currentMapId = ids[(idx + 1) % ids.length];
      this.setupGame();
      this.sound.play('ui_click');
    }

    _isIOS() {
      return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    }

    _isStandalonePWA() {
      return window.matchMedia?.('(display-mode: fullscreen)').matches ||
        window.matchMedia?.('(display-mode: standalone)').matches ||
        window.navigator.standalone === true;
    }

    _showFsToast(msg, ms = 3600) {
      const el = document.getElementById('mobile-fs-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(this._fsToastTimer);
      this._fsToastTimer = setTimeout(() => el.classList.add('hidden'), ms);
    }

    _syncViewportAndCanvas() {
      const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
      document.documentElement.style.setProperty('--app-vh', `${Math.round(vh)}px`);

      const wrap = document.getElementById('canvas-wrap');
      if (!wrap || !this.canvas) return;
      const cw = wrap.clientWidth;
      const ch = wrap.clientHeight;
      if (cw <= 0 || ch <= 0) return;

      const scale = Math.min(cw / LOGICAL_W, ch / LOGICAL_H);
      this.canvas.style.width = `${Math.floor(LOGICAL_W * scale)}px`;
      this.canvas.style.height = `${Math.floor(LOGICAL_H * scale)}px`;
      this._repositionActivePopovers();
    }

    _syncFullscreenButtons() {
      const isNativeFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      const isImmersive = document.body.classList.contains('immersive-mode');
      const active = isNativeFs || isImmersive;

      const hudFs = document.getElementById('btn-fullscreen');
      if (hudFs) {
        hudFs.className = `hud-btn ${active ? 'btn-emerald' : 'btn-slate'}`;
        hudFs.textContent = active ? '⤢' : '⛶';
      }
      const setFs = document.getElementById('set-fullscreen-btn');
      if (setFs) {
        setFs.className = `hud-btn ${active ? 'btn-emerald' : 'btn-slate'}`;
        setFs.textContent = active ? '🖥️ Fullscreen: ON' : '🖥️ Fullscreen (F11)';
      }
    }

    async toggleFullscreen() {
      const root = document.documentElement;
      const reqFs = root.requestFullscreen || root.webkitRequestFullscreen || root.msRequestFullscreen;
      const exitFs = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      const isNativeFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      const isImmersive = document.body.classList.contains('immersive-mode');

      // 1) Android / Desktop / iPadOS with Fullscreen API support
      if (reqFs && !this._isIOS()) {
        try {
          if (!isNativeFs) {
            await reqFs.call(root, { navigationUI: 'hide' }).catch(() => reqFs.call(root));
            document.body.classList.add('immersive-mode');
            // Try locking landscape on mobile Android for wider playfield
            if (window.innerWidth <= 980 && screen.orientation && screen.orientation.lock) {
              screen.orientation.lock('landscape').catch(() => {});
            }
          } else {
            document.body.classList.remove('immersive-mode');
            if (exitFs) await exitFs.call(document).catch(() => {});
            if (screen.orientation && screen.orientation.unlock) {
              try { screen.orientation.unlock(); } catch (_) {}
            }
          }
        } catch (_) {
          // Fallback to immersive mode if browser refuses native fullscreen
          document.body.classList.toggle('immersive-mode');
        }
      } else {
        // 2) iOS Safari / iPhone (no native Fullscreen API) -> Immersive Fullscreen + PWA tip
        const nextState = !isImmersive;
        document.body.classList.toggle('immersive-mode', nextState);
        if (nextState) {
          window.scrollTo(0, 1);
          if (this._isIOS() && !this._isStandalonePWA()) {
            this._showFsToast('📱 เปิดโหมดเต็มจอแล้ว! สำหรับ iPhone แบบไร้แถบ 100%: กดปุ่มแชร์ (Share) → เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)', 5000);
          } else {
            this._showFsToast('⛶ Fullscreen Mode ON', 1800);
          }
        }
      }

      this._syncFullscreenButtons();
      requestAnimationFrame(() => this._syncViewportAndCanvas());
      setTimeout(() => this._syncViewportAndCanvas(), 250);
    }

    // ==========================================
    // CAMERA ZOOM & PAN + EMAIL ACCOUNT / SAVE SYSTEM
    // ==========================================
    setCameraZoom(newZoom) {
      const z = Math.max(1.0, Math.min(2.5, Number(newZoom) || 1.0));
      this.camera.zoom = z;
      if (z <= 1.01) {
        this.camera.zoom = 1.0;
        this.camera.panX = 0;
        this.camera.panY = 0;
      } else {
        this._clampCameraPan();
      }
      const lbl = document.getElementById('btn-zoom-reset');
      if (lbl) lbl.textContent = `${this.camera.zoom.toFixed(1).replace(/\.0$/, '')}×`;
      this._repositionActivePopovers();
    }

    _clampCameraPan() {
      const maxX = ((this.camera.zoom - 1) * LOGICAL_W) / 2;
      const maxY = ((this.camera.zoom - 1) * LOGICAL_H) / 2;
      this.camera.panX = Math.max(-maxX, Math.min(maxX, this.camera.panX));
      this.camera.panY = Math.max(-maxY, Math.min(maxY, this.camera.panY));
    }

    _loadActiveEmail() {
      try { return localStorage.getItem(STORAGE_ACTIVE_EMAIL_KEY) || ''; } catch (_) { return ''; }
    }

    _loadAllProfiles() {
      try { return JSON.parse(localStorage.getItem(STORAGE_PROFILES_KEY) || '{}'); } catch (_) { return {}; }
    }

    _saveAllProfiles() {
      try {
        localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(this.profiles || {}));
        localStorage.setItem(STORAGE_ACTIVE_EMAIL_KEY, this.activeEmail || '');
      } catch (_) {}
    }

    _loadTutorialDone() {
      try { return localStorage.getItem(STORAGE_TUTORIAL_KEY) === '1'; } catch (_) { return false; }
    }

    _clearTutorialHighlights() {
      document.querySelectorAll('.tut-highlight').forEach(el => el.classList.remove('tut-highlight'));
    }

    _setTutorialStep(step) {
      this.tutorialStep = step;
      this._clearTutorialHighlights();
      const box = document.getElementById('tutorial-coach');
      const badge = document.getElementById('tut-step-badge');
      const text = document.getElementById('tut-text');
      const nextBtn = document.getElementById('btn-tut-next');
      if (!box || !badge || !text || !nextBtn) return;

      if (step <= 0 || step === 4) {
        box.classList.add('hidden');
        return;
      }
      box.classList.remove('hidden');
      if (step === 1) {
        badge.textContent = '🎓 GUIDE 1/4 — สร้างป้อมแรก';
        text.innerHTML = '👆 <strong>แตะจุดตั้งป้อมสีทอง/กรอบสี่เหลี่ยม</strong> บนแผนที่ แล้วเลือกสร้าง <strong>Arrow</strong> หรือ <strong>Cannon</strong> ได้ตรงจุดนั้นเลย!';
        nextBtn.classList.add('hidden');
      } else if (step === 2) {
        badge.textContent = '🎓 GUIDE 2/4 — ปล่อยเวฟแรก';
        text.innerHTML = '⚔️ กดปุ่ม <strong>[▶ Wave]</strong> (หรือปุ่ม <code>W</code>) เพื่อเริ่มเวฟ — ดูธาตุและจุดอ่อนเวฟหน้าได้ที่แถบมุมบนซ้าย!';
        nextBtn.classList.add('hidden');
        const wb = document.getElementById('btn-next-wave');
        if (wb) wb.classList.add('tut-highlight');
      } else if (step === 3) {
        badge.textContent = '🎓 GUIDE 3/4 — อัปเกรด & สกิลผู้บัญชาการ';
        text.innerHTML = '✨ <strong>จิ้มที่ป้อม</strong> เพื่ออัปเกรด/เปลี่ยนโหมดเล็ง <code>Debuff</code> และใช้สกิลมุมซ้ายล่าง (<code>Q / E / V</code>) ช่วยจังหวะคับขัน — เคลียร์ <strong>Wave 4</strong> เพื่อรับไม้ 🪵 ชิ้นแรก!';
        nextBtn.classList.remove('hidden');
      } else if (step === 5) {
        badge.textContent = '🎓 GUIDE 4/4 — เก็บธาตุที่แท่นบูชา!';
        text.innerHTML = '🪵 <strong>ได้ไม้ชิ้นแรกแล้ว!</strong> แตะเลือก <strong>1 ใน 6 ธาตุ</strong> ที่แถบ ALTAR ด้านล่างเพื่อปลดล็อกสายป้อมธาตุและสูตรผสม!';
        nextBtn.classList.add('hidden');
        const ab = document.getElementById('element-altar-bar');
        if (ab) ab.classList.add('tut-highlight');
      }
    }

    _completeTutorial(celebrate = false) {
      this.tutorialDone = true;
      this.tutorialStep = 0;
      this._clearTutorialHighlights();
      const box = document.getElementById('tutorial-coach');
      if (box) box.classList.add('hidden');
      try { localStorage.setItem(STORAGE_TUTORIAL_KEY, '1'); } catch (_) {}
      if (celebrate) {
        this._showBanner('🎓 Tutorial Complete! ป้องกันฐานให้สำเร็จและผสมป้อม 2–6 ธาตุ!', 150);
      }
    }

    async _refreshCloudLeaderboard() {
      const list = document.getElementById('cloud-lb-list');
      const badge = document.getElementById('cloud-lb-badge');
      if (!list || !this.cloud) return;
      list.innerHTML = '<div class="muted-text" style="padding:6px;">Loading rankings...</div>';
      const { source, rows } = await this.cloud.fetchLeaderboard(this.profiles);
      if (badge) {
        badge.textContent = source === 'cloud' ? '☁️ GLOBAL CLOUD LIVE' : 'LOCAL HALL OF FAME';
        badge.classList.toggle('online', source === 'cloud');
      }
      list.innerHTML = '';
      if (!rows.length) {
        list.innerHTML = '<div class="muted-text" style="padding:6px;">No scores recorded yet.</div>';
        return;
      }
      const myTag = (this.activeEmail && this.cloud) ? this.cloud.computePlayerTag(this.activeEmail) : '';
      rows.forEach((r, idx) => {
        const isMe = Boolean(myTag && r.player_tag && r.player_tag === myTag);
        const medal = idx === 0 ? '🥇' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : `#${idx + 1}`));
        const row = document.createElement('div');
        row.className = `cloud-lb-row ${isMe ? 'me' : ''}`;
        row.innerHTML = `
          <span class="cloud-lb-rank">${medal}</span>
          <span class="cloud-lb-name">${escapeHtml(r.name || 'Commander')}${isMe ? ' (You)' : ''}</span>
          <span class="cloud-lb-score">${Number(r.best_score || 0).toLocaleString()}</span>
          <span class="cloud-lb-meta">🗺️${Number(r.cleared_count || 0)}/50</span>
          <span class="cloud-lb-meta">★${Number(r.total_stars || 0)}</span>
        `;
        list.appendChild(row);
      });
    }

    openAccountDialog() {
      this._syncAccountUI();
      if (this.cloud) {
        const uInp = document.getElementById('cloud-url-input');
        const kInp = document.getElementById('cloud-key-input');
        if (uInp) uInp.value = this.cloud.url || '';
        if (kInp) kInp.value = this.cloud.anonKey || '';
      }
      const dlg = document.getElementById('account-dialog');
      if (dlg && !dlg.open) dlg.showModal();
      this._refreshCloudLeaderboard();
      this.sound.play('ui_click');
    }

    loginEmail(rawEmail, rawName = '') {
      const email = String(rawEmail || '').trim().toLowerCase();
      if (!email || !email.includes('@') || !email.includes('.')) {
        const st = document.getElementById('acc-status-msg');
        if (st) { st.textContent = '⚠️ กรุณากรอกอีเมลให้ถูกต้อง (เช่น player@gmail.com)'; st.classList.add('error'); }
        this.sound.play('error');
        return false;
      }
      if (!this.profiles[email]) {
        this.profiles[email] = {
          email,
          name: (rawName || email.split('@')[0]).trim().slice(0, 16),
          bestScore: 0,
          stageScores: {},
          clearedMaps: [...this.clearedMaps],
          savedRun: null,
          updatedAt: Date.now()
        };
      } else if (rawName.trim()) {
        this.profiles[email].name = rawName.trim().slice(0, 16);
      }
      this.activeEmail = email;
      const prof = this.profiles[email];
      for (const m of (prof.clearedMaps || [])) this.clearedMaps.add(m);
      for (const [m, stVal] of Object.entries(prof.stageStars || {})) {
        this.stageStars[m] = Math.max(this.stageStars[m] || 0, Number(stVal || 0));
      }
      this._saveClearedMaps();
      this._saveStageStars();
      this._saveAllProfiles();
      const mpName = document.getElementById('mp-player-name');
      if (mpName && prof.name) mpName.value = prof.name;
      const st = document.getElementById('acc-status-msg');
      if (st) { st.textContent = `✅ ล็อกอินสำเร็จ: ${email} — โหลดข้อมูลการเล่นเก่าแล้ว!`; st.classList.remove('error'); }
      this._syncAccountUI();
      this.sound.play('combine');
      // If Supabase Cloud is connected, pull & merge cloud progress automatically!
      if (this.cloud && this.cloud.isConfigured()) {
        this.cloud.pullProfile(email).then(remote => {
          if (remote) {
            prof.bestScore = Math.max(prof.bestScore || 0, Number(remote.bestScore || 0));
            prof.clearedMaps = [...new Set([...(prof.clearedMaps || []), ...(remote.clearedMaps || [])])];
            prof.stageStars = { ...(remote.stageStars || {}), ...(prof.stageStars || {}) };
            for (const [m, sv] of Object.entries(remote.stageStars || {})) {
              prof.stageStars[m] = Math.max(prof.stageStars[m] || 0, Number(sv || 0));
              this.stageStars[m] = Math.max(this.stageStars[m] || 0, Number(sv || 0));
            }
            for (const m of prof.clearedMaps) this.clearedMaps.add(m);
            if (remote.savedRun && (!prof.savedRun || (remote.savedRun.savedAt || 0) > (prof.savedRun.savedAt || 0))) {
              prof.savedRun = remote.savedRun;
            }
            this._saveClearedMaps();
            this._saveStageStars();
            this._saveAllProfiles();
            this._syncAccountUI();
            if (st) { st.textContent = `☁️ ซิงค์ข้อมูลจาก Cloud สำเร็จ: ${email}!`; st.classList.remove('error'); }
          } else {
            this.cloud.pushProfile(prof);
          }
          this._refreshCloudLeaderboard();
        });
      } else {
        this._refreshCloudLeaderboard();
      }
      return true;
    }

    logoutEmail() {
      this.activeEmail = '';
      this._saveAllProfiles();
      const st = document.getElementById('acc-status-msg');
      if (st) { st.textContent = 'ออกจากระบบแล้ว — สามารถล็อกอินด้วยอีเมลอื่นได้'; st.classList.remove('error'); }
      this._syncAccountUI();
      this.sound.play('ui_click');
    }

    _autoSaveProfileRun(manual = false) {
      if (!this.activeEmail || !this.profiles[this.activeEmail]) return false;
      const prof = this.profiles[this.activeEmail];
      prof.bestScore = Math.max(prof.bestScore || 0, this.score);
      prof.stageScores = prof.stageScores || {};
      prof.stageScores[this.currentMapId] = Math.max(prof.stageScores[this.currentMapId] || 0, this.score);
      prof.clearedMaps = [...new Set([...(prof.clearedMaps || []), ...this.clearedMaps])];
      prof.stageStars = { ...(prof.stageStars || {}), ...(this.stageStars || {}) };
      prof.savedRun = {
        mapId: this.currentMapId,
        difficulty: this.difficulty,
        wave: this.wave,
        money: this.money,
        health: this.health,
        score: this.score,
        kills: this.kills,
        elementMode: this.elementMode,
        elementBuildMode: this.elementBuildMode,
        elementPoints: this.elementPoints,
        elementLevels: { ...this.elementLevels },
        towers: this.towers.map(t => ({
          x: t.x, y: t.y, id: t.towerId, level: t.level, targetMode: t.targetMode,
          spotBonus: t.spotBonus, investedCost: t.investedCost, kills: t.kills, totalDamage: t.totalDamage, data: t.data
        })),
        savedAt: Date.now()
      };
      prof.updatedAt = Date.now();
      this._saveAllProfiles();
      this._syncAccountUI();
      if (this.cloud && this.cloud.isConfigured()) {
        this.cloud.pushProfile(prof).then(ok => {
          if (ok && manual) this._refreshCloudLeaderboard();
        });
      }
      if (manual) {
        const st = document.getElementById('acc-status-msg');
        if (st) { st.textContent = `💾 บันทึกเกมแล้ว (${this.currentMapName} • Wave ${this.wave} • Score ${this.score})`; st.classList.remove('error'); }
        this.sound.play('combine');
      }
      return true;
    }

    _resolveCanonicalTowerRaw(towerId) {
      // Anti-tamper: rebuild tower stats from canonical game data rather than trusting arbitrary save JSON!
      const tid = String(towerId || 'arrow_tower');
      if (this.data.towers && this.data.towers[tid]) return this.data.towers[tid];
      for (const cdata of Object.values(this.data.combinations || {})) {
        if (cdata.result === tid && cdata.result_tower) return cdata.result_tower;
      }
      // Reconstruct infused Arrow/Cannon towers cleanly
      for (const elKey of ELEMENT_ORDER) {
        if (tid === `${elKey}_arrow_tower` || tid === `${elKey}_cannon_tower`) {
          const isArrow = tid.endsWith('_arrow_tower');
          const baseRaw = normalizeTower((this.data.towers || {})[isArrow ? 'arrow_tower' : 'cannon_tower'] || {});
          const spec = ELEMENT_INFUSION_SPECS[elKey];
          const cost = isArrow ? 160 : 210;
          return {
            name: `${spec.label} ${isArrow ? 'Arrow Tower' : 'Cannon Tower'}`,
            type: baseRaw.type, elements: [elKey], target_type: isArrow ? 'both' : 'ground',
            description: spec.desc,
            stats: {
              cost: baseRaw.cost + cost, damage: baseRaw.damage + (isArrow ? 15 : 24),
              range: baseRaw.range + (isArrow ? 25 : 15), attack_speed: baseRaw.attack_speed + (isArrow ? 0.25 : 0.1),
              proj_speed: baseRaw.proj_speed + 2, splash_radius: isArrow ? 0 : (baseRaw.splash_radius + 16)
            },
            effects: [spec.effect],
            upgrades: { max_level: 5, cost_multiplier: 1.5, damage_bonus: isArrow ? 11 : 15 },
            appearance: { shape: baseRaw.shape, barrel_style: baseRaw.barrel_style, aura_style: 'ring', color: spec.color, secondary_color: spec.sec, size: baseRaw.size + 2 }
          };
        }
      }
      return (this.data.towers && this.data.towers.arrow_tower) || { name: 'Arrow Tower', cost: 110, damage: 21, range: 165, attack_speed: 1.65 };
    }

    _sanitizeImportedProfile(parsed) {
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      const email = String(parsed.email || '').trim().toLowerCase();
      if (!email || !email.includes('@') || !email.includes('.') || email.length > 80) return null;
      const validMaps = new Set(Object.keys(this.data.maps || {}));
      const cleanCleared = Array.isArray(parsed.clearedMaps)
        ? [...new Set(parsed.clearedMaps.filter(m => typeof m === 'string' && validMaps.has(m)))]
        : [];
      const cleanStars = {};
      if (parsed.stageStars && typeof parsed.stageStars === 'object') {
        for (const [k, v] of Object.entries(parsed.stageStars)) {
          if (validMaps.has(k)) cleanStars[k] = Math.max(0, Math.min(3, Math.round(Number(v) || 0)));
        }
      }
      const cleanRun = (parsed.savedRun && typeof parsed.savedRun === 'object' && validMaps.has(parsed.savedRun.mapId))
        ? {
          mapId: parsed.savedRun.mapId,
          difficulty: ['easy', 'normal', 'hard', 'insane'].includes(parsed.savedRun.difficulty) ? parsed.savedRun.difficulty : 'normal',
          wave: Math.max(0, Math.min(500, Math.round(Number(parsed.savedRun.wave) || 0))),
          money: Math.max(0, Math.min(500000, Math.round(Number(parsed.savedRun.money) || 450))),
          health: Math.max(1, Math.min(100, Math.round(Number(parsed.savedRun.health) || 100))),
          score: Math.max(0, Math.min(5000000, Math.round(Number(parsed.savedRun.score) || 0))),
          kills: Math.max(0, Math.min(500000, Math.round(Number(parsed.savedRun.kills) || 0))),
          elementMode: ['classic', 'random', 'free'].includes(parsed.savedRun.elementMode) ? parsed.savedRun.elementMode : 'classic',
          elementPoints: Math.max(0, Math.min(30, Math.round(Number(parsed.savedRun.elementPoints) || 0))),
          elementLevels: Object.fromEntries(ELEMENT_ORDER.map(e => [e, Math.max(0, Math.min(3, Math.round(Number(parsed.savedRun.elementLevels && parsed.savedRun.elementLevels[e]) || 0)))])),
          towers: Array.isArray(parsed.savedRun.towers) ? parsed.savedRun.towers.slice(0, 25).map(t => ({
            x: Math.max(0, Math.min(LOGICAL_W, Number(t.x) || 200)),
            y: Math.max(0, Math.min(LOGICAL_H, Number(t.y) || 200)),
            id: String(t.id || 'arrow_tower').slice(0, 40),
            level: Math.max(1, Math.min(5, Math.round(Number(t.level) || 1))),
            targetMode: TARGET_MODES.includes(t.targetMode) ? t.targetMode : 'first',
            spotBonus: ['range', 'damage'].includes(t.spotBonus) ? t.spotBonus : null
          })) : [],
          savedAt: Number(parsed.savedRun.savedAt) || Date.now()
        }
        : null;
      return {
        email,
        name: String(parsed.name || email.split('@')[0]).replace(/[<>"'`&]/g, '').trim().slice(0, 16) || 'Commander',
        bestScore: Math.max(0, Math.min(5000000, Math.round(Number(parsed.bestScore) || 0))),
        stageScores: {},
        clearedMaps: cleanCleared,
        stageStars: cleanStars,
        savedRun: cleanRun,
        updatedAt: Date.now()
      };
    }

    resumeSavedRun() {
      const prof = this.activeEmail && this.profiles[this.activeEmail];
      if (!prof || !prof.savedRun) {
        this.sound.play('error');
        return false;
      }
      const run = prof.savedRun;
      this.dailyChallengeActive = false;
      this.currentMapId = (this.data.maps && this.data.maps[run.mapId]) ? run.mapId : 'stage_01';
      this.elementMode = ['classic', 'random', 'free'].includes(run.elementMode) ? run.elementMode : (run.elementBuildMode === false ? 'free' : 'classic');
      this.elementBuildMode = this.elementMode !== 'free';
      this.setDifficulty(run.difficulty || 'normal', false);
      this.setupGame();
      this.wave = Number(run.wave || 0);
      this.money = Number(run.money ?? 450);
      this.health = Math.max(1, Number(run.health ?? 100));
      this.score = Number(run.score || 0);
      this.kills = Number(run.kills || 0);
      this.elementPoints = Number(run.elementPoints ?? 0);
      this.elementLevels = { fire: 0, water: 0, nature: 0, earth: 0, light: 0, dark: 0, ...(run.elementLevels || {}) };
      this.towers = (run.towers || []).slice(0, this.maxTowers).map(st => {
        const raw = this._resolveCanonicalTowerRaw(st.id);
        const tw = new TowerEntity(st.x, st.y, st.id, raw, this.refundRatio);
        tw.level = Math.max(1, Math.min(tw.maxLevel, Number(st.level || 1)));
        tw.targetMode = TARGET_MODES.includes(st.targetMode) ? st.targetMode : 'first';
        tw.spotBonus = st.spotBonus || this._getSpotBonusAt(st.x, st.y);
        if (st.investedCost) tw.investedCost = Math.min(10000, Number(st.investedCost));
        if (st.kills) tw.kills = Number(st.kills);
        if (st.totalDamage) tw.totalDamage = Number(st.totalDamage);
        tw.buildAnim = 0;
        return tw;
      });
      this._recomputeTowerAuras();
      this._syncNextWavePreview();
      const dlg = document.getElementById('account-dialog');
      if (dlg && dlg.open) dlg.close();
      this.showScreen('game');
      this._syncElementAltar();
      this._syncSettingsUI();
      this._updateActiveBgmTheme();
      this._syncHUD();
      this._syncInspector();
      this._updateShopAffordability();
      this._showBanner(`💾 RESUMED: ${this.currentMapName} (Wave ${this.wave})`, 140);
      this.sound.play('wave_start');
      return true;
    }

    _syncAccountUI() {
      const prof = this.activeEmail && this.profiles[this.activeEmail];
      const lbl = document.getElementById('title-account-label');
      if (lbl) lbl.textContent = prof ? `${prof.name} (${prof.email}) • Best ${prof.bestScore}` : 'Email Login / Save Progress';
      const resumeTitle = document.getElementById('btn-title-resume');
      const resumeLbl = document.getElementById('resume-stage-label');
      if (resumeTitle) {
        const hasRun = Boolean(prof && prof.savedRun);
        resumeTitle.classList.toggle('hidden', !hasRun);
        if (hasRun && resumeLbl) resumeLbl.textContent = `W${prof.savedRun.wave} • ${prof.savedRun.mapId}`;
      }
      const form = document.getElementById('acc-login-form');
      const panel = document.getElementById('acc-profile-panel');
      if (form && panel) {
        form.classList.toggle('hidden', Boolean(prof));
        panel.classList.toggle('hidden', !prof);
        if (prof) {
          document.getElementById('acc-profile-email').textContent = `${prof.name} (${prof.email})`;
          const runTxt = prof.savedRun ? `Saved: ${prof.savedRun.mapId} W${prof.savedRun.wave}` : 'No saved run yet';
          document.getElementById('acc-profile-summary').textContent = `Best Score: ${prof.bestScore || 0} • Cleared: ${(prof.clearedMaps || []).length}/50 • ${runTxt}`;
          const resBtn = document.getElementById('btn-acc-resume');
          if (resBtn) resBtn.disabled = !prof.savedRun;
        }
      }
    }

    // ==========================================
    // INPUT & EVENT BINDINGS
    // ==========================================
    _toLogicalPos(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const rawX = ((clientX - rect.left) / rect.width) * LOGICAL_W;
      const rawY = ((clientY - rect.top) / rect.height) * LOGICAL_H;
      const z = this.camera.zoom || 1;
      const lx = (rawX - (LOGICAL_W / 2 + this.camera.panX)) / z + LOGICAL_W / 2;
      const ly = (rawY - (LOGICAL_H / 2 + this.camera.panY)) / z + LOGICAL_H / 2;
      return {
        x: Math.max(0, Math.min(LOGICAL_W, lx)),
        y: Math.max(0, Math.min(LOGICAL_H, ly))
      };
    }

    _handleCanvasTap(x, y) {
      this.sound.unlock();
      if (this.activeSkill && COMMANDER_SKILLS[this.activeSkill]) {
        this.castCommanderSkill(x, y);
        return;
      }
      if (this.placingTower && this.selectedTowerData) {
        if (this.isValidTowerPos(x, y)) {
          this.placeTower(x, y);
        } else {
          this.vfx.spawnText(x, y, 'Invalid Spot!', '#ff6b6b', 32);
          this.sound.play('error');
        }
        return;
      }

      // Breakable crates / collectible crystals
      for (let i = this.decorations.length - 1; i >= 0; i--) {
        const dec = this.decorations[i];
        const props = dec.properties || {};
        if ((props.breakable || props.resource) && Math.hypot(dec.position[0] - x, dec.position[1] - y) <= 24) {
          const bonus = props.resource ? 50 : 25;
          this.money += bonus;
          this.decorations.splice(i, 1);
          this.vfx.spawnParticles(dec.position[0], dec.position[1], '#74e8ff', 18, 3.2);
          this.vfx.spawnShockwave(dec.position[0], dec.position[1], 45, '#74e8ff', 14, 3, 0.25);
          this.vfx.spawnText(dec.position[0], dec.position[1] - 10, `+$${bonus}!`, '#81ecec', 42, true);
          this.sound.play('sell');
          this._syncHUD();
          this._updateShopAffordability();
          return;
        }
      }

      // Select placed tower (floating inspector opens right beside it!)
      let clickedTower = null;
      for (const t of this.towers) {
        if (Math.hypot(t.x - x, t.y - y) <= t.size + 12) {
          clickedTower = t;
          break;
        }
      }
      if (clickedTower) {
        this._closeSpotBuildPopover();
        this.selectedTowerObj = clickedTower;
        this._lastInspTowerRef = null; // Force fresh reposition right beside tower
        this.sound.play('ui_click');
        this._syncInspector();
        if (this.tutorialStep === 3) this._setTutorialStep(4);
        return;
      }

      // Clicking/tapping an empty build spot opens Contextual Build Menu right at that spot!
      const spot = this.getNearestSpot(x, y);
      if (spot && this.isValidTowerPos(spot[0], spot[1])) {
        this._openSpotBuildPopover(spot);
        return;
      }

      // Tapping empty ground closes both popovers
      this._closeSpotBuildPopover();
      this.selectedTowerObj = null;
      this._syncInspector();
    }

    _setupDialogFallback() {
      // Modern Web Guidance light-dismiss fallback for browsers without closedBy
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        const outside = (e, dlg) => {
          const r = dlg.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        document.querySelectorAll('dialog[closedby="any"]').forEach(dlg => {
          let downOutside = false;
          dlg.addEventListener('pointerdown', e => { downOutside = outside(e, dlg); });
          dlg.addEventListener('pointerup', e => { if (downOutside && outside(e, dlg)) dlg.close(); });
        });
      }

      const escDlg = document.getElementById('esc-dialog');
      escDlg.addEventListener('close', () => {
        escDlg.returnValue = '';
        if (this.screenMode === 'game' && !document.getElementById('settings-dialog').open &&
            !document.getElementById('combo-dialog').open) {
          this.paused = false;
          this._syncHUD();
        }
      });

      const setDlg = document.getElementById('settings-dialog');
      setDlg.addEventListener('close', () => {
        setDlg.returnValue = '';
        this._saveUserSettings();
      });

      const comboDlg = document.getElementById('combo-dialog');
      comboDlg.addEventListener('close', () => { comboDlg.returnValue = ''; });

      const resDlg = document.getElementById('result-dialog');
      resDlg.addEventListener('close', () => { resDlg.returnValue = ''; });

      const mpDlg = document.getElementById('mp-dialog');
      if (mpDlg) mpDlg.addEventListener('close', () => { mpDlg.returnValue = ''; });

      const accDlg = document.getElementById('account-dialog');
      if (accDlg) accDlg.addEventListener('close', () => { accDlg.returnValue = ''; });
    }

    _bindDOM() {
      // Persistent mobile/desktop audio unlock is installed inside WebSoundManager (touchstart/touchend/click/pointerdown)

      // Keep canvas & mobile viewport perfectly sized across iOS/Android address bar & orientation changes
      const onResize = () => {
        this._syncViewportAndCanvas();
        setTimeout(() => this._syncViewportAndCanvas(), 180);
      };
      window.addEventListener('resize', onResize);
      window.addEventListener('orientationchange', onResize);
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', onResize);
      }
      document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement) document.body.classList.remove('immersive-mode');
        this._syncFullscreenButtons();
        onResize();
      });
      document.addEventListener('webkitfullscreenchange', () => {
        if (!document.webkitFullscreenElement) document.body.classList.remove('immersive-mode');
        this._syncFullscreenButtons();
        onResize();
      });
      requestAnimationFrame(() => this._syncViewportAndCanvas());

      // Mobile Cancel Placement Pill
      document.getElementById('btn-cancel-place').addEventListener('click', () => {
        this.placingTower = false;
        this.selectedTowerData = null;
        this.sound.play('ui_click');
        this._updateShopAffordability();
        this._syncHUD();
      });

      // Canvas pointer, mouse wheel zoom, 2-finger pinch zoom & drag-to-pan
      this.canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.2 : -0.2;
        this.setCameraZoom(this.camera.zoom + delta);
      }, { passive: false });

      this.canvas.addEventListener('pointerdown', (e) => {
        if (e.button === 2) {
          this.activeSkill = null;
          this.placingTower = false;
          this.selectedTowerData = null;
          this.selectedTowerObj = null;
          this._closeSpotBuildPopover();
          this._syncSkillBar();
          this._syncInspector();
          this._updateShopAffordability();
          this._syncHUD();
          return;
        }
        this._activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this._activePointers.size === 2) {
          const pts = [...this._activePointers.values()];
          this._pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          this._pinchStartZoom = this.camera.zoom;
          this._dragState = null;
          return;
        }
        this._dragState = {
          id: e.pointerId,
          startX: e.clientX, startY: e.clientY,
          lastX: e.clientX, lastY: e.clientY,
          moved: false
        };
        this.pointerPos = this._toLogicalPos(e.clientX, e.clientY);
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (this._activePointers.has(e.pointerId)) {
          this._activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }
        if (this._activePointers.size === 2 && this._pinchStartDist > 10) {
          const pts = [...this._activePointers.values()];
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          this.setCameraZoom(this._pinchStartZoom * (dist / this._pinchStartDist));
          return;
        }
        if (this._dragState && this._dragState.id === e.pointerId && this.camera.zoom > 1.02) {
          const dx = e.clientX - this._dragState.lastX;
          const dy = e.clientY - this._dragState.lastY;
          if (Math.hypot(e.clientX - this._dragState.startX, e.clientY - this._dragState.startY) > 9) {
            this._dragState.moved = true;
          }
          if (this._dragState.moved) {
            const rect = this.canvas.getBoundingClientRect();
            this.camera.panX += (dx / Math.max(1, rect.width)) * LOGICAL_W;
            this.camera.panY += (dy / Math.max(1, rect.height)) * LOGICAL_H;
            this._clampCameraPan();
            this._repositionActivePopovers();
          }
          this._dragState.lastX = e.clientX;
          this._dragState.lastY = e.clientY;
        }
        this.pointerPos = this._toLogicalPos(e.clientX, e.clientY);
      });

      const endPtr = (e) => {
        const wasTap = this._dragState && this._dragState.id === e.pointerId && !this._dragState.moved && this._activePointers.size <= 1;
        this._activePointers.delete(e.pointerId);
        if (this._dragState && this._dragState.id === e.pointerId) this._dragState = null;
        if (wasTap && !this.spectatingPlayerId) {
          const p = this._toLogicalPos(e.clientX, e.clientY);
          this.pointerPos = p;
          this._handleCanvasTap(p.x, p.y);
        }
      };
      this.canvas.addEventListener('pointerup', endPtr);
      this.canvas.addEventListener('pointercancel', endPtr);
      this.canvas.addEventListener('contextmenu', e => e.preventDefault());

      // Commander Active Skill buttons
      for (const skId of Object.keys(COMMANDER_SKILLS)) {
        const sbtn = document.getElementById(`btn-skill-${skId}`);
        if (sbtn) sbtn.addEventListener('click', () => this.selectCommanderSkill(skId));
      }

      // Zoom buttons, Shop fold, Periodic summon, Spectate back, Inspector close & Email Account
      document.getElementById('btn-zoom-in').addEventListener('click', () => {
        this.setCameraZoom(this.camera.zoom + 0.3); this.sound.play('ui_click');
      });
      document.getElementById('btn-zoom-out').addEventListener('click', () => {
        this.setCameraZoom(this.camera.zoom - 0.3); this.sound.play('ui_click');
      });
      document.getElementById('btn-zoom-reset').addEventListener('click', () => {
        this.setCameraZoom(1.0); this.sound.play('ui_click');
      });
      document.getElementById('btn-shop-toggle').addEventListener('click', () => {
        const b = document.getElementById('hud-bottom');
        const btn = document.getElementById('btn-shop-toggle');
        if (b && btn) {
          const folded = b.classList.toggle('shop-folded');
          btn.textContent = folded ? '▴' : '▾';
          requestAnimationFrame(() => this._syncViewportAndCanvas());
          this.sound.play('ui_click');
        }
      });
      document.getElementById('btn-summon-periodic').addEventListener('click', () => this.summonPeriodicTower());
      document.getElementById('btn-spectate-back').addEventListener('click', () => {
        this.stopSpectating(); this.sound.play('ui_click');
      });
      document.getElementById('btn-insp-close').addEventListener('click', () => {
        this.selectedTowerObj = null; this._syncInspector(); this.sound.play('ui_click');
      });
      const spotCloseBtn = document.getElementById('btn-spot-build-close');
      if (spotCloseBtn) {
        spotCloseBtn.addEventListener('click', () => {
          this._closeSpotBuildPopover(); this.sound.play('ui_click');
        });
      }
      const tutSkip = document.getElementById('btn-tut-skip');
      if (tutSkip) tutSkip.addEventListener('click', () => { this._completeTutorial(false); this.sound.play('ui_click'); });
      const tutNext = document.getElementById('btn-tut-next');
      if (tutNext) tutNext.addEventListener('click', () => { this._setTutorialStep(4); this.sound.play('ui_click'); });
      const replayTut = document.getElementById('set-replay-tutorial');
      if (replayTut) {
        replayTut.addEventListener('click', () => {
          this.tutorialDone = false;
          try { localStorage.removeItem(STORAGE_TUTORIAL_KEY); } catch (_) {}
          document.getElementById('settings-dialog').close();
          if (this.screenMode !== 'game') {
            this.setupGame();
            this.showScreen('game');
          }
          this._setTutorialStep(1);
          this.sound.play('ui_click');
        });
      }
      const cloudRefresh = document.getElementById('btn-cloud-refresh');
      if (cloudRefresh) cloudRefresh.addEventListener('click', () => { this._refreshCloudLeaderboard(); this.sound.play('ui_click'); });
      const cloudSaveCfg = document.getElementById('btn-cloud-save-cfg');
      if (cloudSaveCfg) {
        cloudSaveCfg.addEventListener('click', async () => {
          if (!this.cloud) return;
          this.cloud.setConfig(
            document.getElementById('cloud-url-input').value,
            document.getElementById('cloud-key-input').value
          );
          const st = document.getElementById('acc-status-msg');
          if (this.cloud.isConfigured()) {
            if (this.activeEmail && this.profiles[this.activeEmail]) {
              await this.cloud.pushProfile(this.profiles[this.activeEmail]);
            }
            await this._refreshCloudLeaderboard();
            if (st) {
              st.textContent = this.cloud.lastError
                ? `⚠️ Cloud connect error: ${this.cloud.lastError}`
                : '☁️ เชื่อมต่อ Supabase Cloud สำเร็จ! Auto-Sync และ Global Leaderboard พร้อมใช้งาน';
              st.classList.toggle('error', Boolean(this.cloud.lastError));
            }
            this.sound.play(this.cloud.lastError ? 'error' : 'combine');
          } else {
            await this._refreshCloudLeaderboard();
            if (st) { st.textContent = 'Switched to Local Hall of Fame mode.'; st.classList.remove('error'); }
            this.sound.play('ui_click');
          }
        });
      }
      document.getElementById('btn-title-resume').addEventListener('click', () => this.resumeSavedRun());
      document.getElementById('btn-title-account').addEventListener('click', () => this.openAccountDialog());
      document.getElementById('btn-hud-account').addEventListener('click', () => this.openAccountDialog());
      document.getElementById('btn-acc-close-x').addEventListener('click', () => {
        this.sound.play('ui_click'); document.getElementById('account-dialog').close();
      });
      document.getElementById('btn-acc-login').addEventListener('click', () => {
        this.loginEmail(
          document.getElementById('acc-email-input').value,
          document.getElementById('acc-name-input').value
        );
      });
      document.getElementById('btn-acc-logout').addEventListener('click', () => this.logoutEmail());
      document.getElementById('btn-acc-save-now').addEventListener('click', () => this._autoSaveProfileRun(true));
      document.getElementById('btn-acc-resume').addEventListener('click', () => this.resumeSavedRun());
      document.getElementById('btn-acc-export').addEventListener('click', async () => {
        const prof = this.activeEmail && this.profiles[this.activeEmail];
        if (!prof) return;
        const code = btoa(unescape(encodeURIComponent(JSON.stringify(prof))));
        const inp = document.getElementById('acc-sync-code');
        if (inp) inp.value = code;
        try { await navigator.clipboard.writeText(code); } catch (_) {}
        const st = document.getElementById('acc-status-msg');
        if (st) { st.textContent = '📋 คัดลอก Sync Code แล้ว! นำไปวาง Import บนเครื่องอื่นได้เลย'; st.classList.remove('error'); }
        this.sound.play('ui_click');
      });
      document.getElementById('btn-acc-import').addEventListener('click', () => {
        const raw = (document.getElementById('acc-sync-code').value || '').trim();
        try {
          if (!raw || raw.length > 65536) throw new Error('Code too large');
          const parsed = JSON.parse(decodeURIComponent(escape(atob(raw))));
          const clean = this._sanitizeImportedProfile(parsed);
          if (!clean) throw new Error('Invalid code');
          this.profiles[clean.email] = clean;
          this.activeEmail = clean.email;
          for (const m of clean.clearedMaps) this.clearedMaps.add(m);
          for (const [m, stVal] of Object.entries(clean.stageStars)) {
            this.stageStars[m] = Math.max(this.stageStars[m] || 0, stVal);
          }
          this._saveClearedMaps();
          this._saveStageStars();
          this._saveAllProfiles();
          this._syncAccountUI();
          this._refreshCloudLeaderboard();
          const st = document.getElementById('acc-status-msg');
          if (st) { st.textContent = `✅ นำเข้าข้อมูลของ ${clean.email} สำเร็จ!`; st.classList.remove('error'); }
          this.sound.play('combine');
        } catch (_) {
          const st = document.getElementById('acc-status-msg');
          if (st) { st.textContent = '⚠️ Sync Code ไม่ถูกต้อง กรุณาคัดลอกมาใหม่'; st.classList.add('error'); }
          this.sound.play('error');
        }
      });

      // Title screen buttons
      document.getElementById('btn-title-campaign').addEventListener('click', () => {
        this.sound.play('ui_click'); this.showScreen('stages');
      });
      document.getElementById('btn-title-quick').addEventListener('click', () => {
        this.dailyChallengeActive = false;
        if (!this.isStageUnlocked(this.currentMapId)) {
          this.currentMapId = this.getHighestUnlockedStageId();
        }
        this.setupGame(); this.showScreen('game'); this.sound.play('wave_start');
      });
      const dailyBtn = document.getElementById('btn-title-daily');
      if (dailyBtn) dailyBtn.addEventListener('click', () => this.startDailyChallenge());
      document.getElementById('btn-title-mp').addEventListener('click', () => this.openMpDialog());
      document.getElementById('btn-title-combos').addEventListener('click', () => this.openComboDialog());
      document.getElementById('btn-title-settings').addEventListener('click', () => this.openSettingsDialog());
      document.getElementById('btn-title-fullscreen').addEventListener('click', () => {
        this.sound.play('ui_click'); this.toggleFullscreen();
      });

      // Stage select buttons
      document.getElementById('btn-stages-back').addEventListener('click', () => {
        this.sound.play('ui_click'); this.showScreen('title');
      });
      document.getElementById('btn-stages-settings').addEventListener('click', () => this.openSettingsDialog());
      document.getElementById('btn-stages-fullscreen').addEventListener('click', () => {
        this.sound.play('ui_click'); this.toggleFullscreen();
      });
      document.getElementById('btn-launch-hovered').addEventListener('click', () => {
        const targetMap = this.hoveredMapId || 'stage_01';
        if (!this.isStageUnlocked(targetMap)) {
          this.sound.play('error');
          return;
        }
        this.sound.play('ui_click');
        this.dailyChallengeActive = false;
        this.currentMapId = targetMap;
        this.setupGame();
        this.showScreen('game');
      });

      // Top HUD buttons
      document.getElementById('btn-next-wave').addEventListener('click', () => this.startNextWave());
      document.getElementById('btn-auto-wave').addEventListener('click', () => {
        this.autoWave = !this.autoWave; this._saveUserSettings(); this.sound.play('ui_click'); this._syncHUD();
      });
      document.getElementById('btn-speed').addEventListener('click', () => {
        this.timeScale = this.timeScale === 1 ? 2 : (this.timeScale === 2 ? 4 : 1);
        this.sound.play('ui_click'); this._syncHUD();
      });
      document.getElementById('btn-combos').addEventListener('click', () => this.openComboDialog());
      document.getElementById('btn-mp-lobby').addEventListener('click', () => this.openMpDialog());
      document.getElementById('hud-lumber-chip').addEventListener('click', () => {
        this.sound.play('ui_click');
        this._showBanner(
          this.elementPoints > 0
            ? `🪵 You have ${this.elementPoints} Element Pt! Click any Element Orb at the bottom Altar!`
            : '🪵 Earn +1 Wood (Element Point) every 4 Waves (W4, W8, W12...)!',
          130
        );
      });

      // Multiplayer Lobby & Chat controls
      document.getElementById('btn-mp-close-x').addEventListener('click', () => {
        this.sound.play('ui_click'); document.getElementById('mp-dialog').close();
      });
      document.getElementById('btn-mp-create').addEventListener('click', () => {
        const name = document.getElementById('mp-player-name').value || 'Host';
        const stageId = document.getElementById('mp-stage-select').value || 'stage_01';
        const mode = document.getElementById('mp-mode-select').value || 'versus';
        this.sound.play('ui_click');
        this.mp.createRoom(name, stageId, mode);
        this._syncMpLobbyUI();
      });
      document.getElementById('btn-mp-join').addEventListener('click', () => {
        const name = document.getElementById('mp-player-name').value || 'Friend';
        const code = document.getElementById('mp-join-code').value || '';
        this.sound.play('ui_click');
        this.mp.joinRoom(code, name);
        this._syncMpLobbyUI();
      });
      document.getElementById('btn-mp-copy-link').addEventListener('click', async () => {
        const url = this.mp.getInviteUrl();
        try {
          await navigator.clipboard.writeText(url);
          this._onMpStatus(`📋 Invite Link copied! Send to friends: ${url}`, false);
        } catch (_) {
          this._onMpStatus(`Share Room Code: ${this.mp.roomCode}  or URL: ${url}`, false);
        }
        this.sound.play('ui_click');
      });
      document.getElementById('btn-mp-add-bot').addEventListener('click', () => {
        if (this.mp.addBot()) this.sound.play('ui_click');
        else this.sound.play('error');
      });
      document.getElementById('btn-mp-start').addEventListener('click', () => {
        const stageId = document.getElementById('mp-stage-select').value || 'stage_01';
        const mode = document.getElementById('mp-mode-select').value || 'versus';
        this.mp.startMatch(stageId, mode);
      });
      document.getElementById('btn-mp-leave').addEventListener('click', () => {
        this.mp.leaveRoom(true);
        this._syncMpLobbyUI();
        this._syncMpLeaderboardVisibility();
        this._onMpStatus('Left room.', false);
        this.sound.play('ui_click');
      });
      document.getElementById('btn-mp-action').addEventListener('click', () => this.handleMpActionButton());
      const mbToggle = document.getElementById('btn-mp-mb-toggle');
      if (mbToggle) {
        mbToggle.addEventListener('click', () => {
          const board = document.getElementById('mp-leaderboard');
          if (!board) return;
          const collapsed = board.classList.toggle('collapsed');
          mbToggle.textContent = collapsed ? '▴' : '▾';
          this.sound.play('ui_click');
        });
      }
      document.getElementById('btn-mp-chat-toggle').addEventListener('click', () => {
        const box = document.getElementById('mp-chat-box');
        if (box) {
          box.classList.toggle('hidden');
          if (!box.classList.contains('hidden')) document.getElementById('mp-chat-input').focus();
        }
        this.sound.play('ui_click');
      });
      const sendChatFn = () => {
        const inp = document.getElementById('mp-chat-input');
        if (!inp || !inp.value.trim()) return;
        this.mp.sendChat(inp.value);
        inp.value = '';
      };
      document.getElementById('btn-mp-chat-send').addEventListener('click', sendChatFn);
      document.getElementById('mp-chat-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); sendChatFn(); }
      });
      document.getElementById('btn-fullscreen').addEventListener('click', () => {
        this.sound.play('ui_click'); this.toggleFullscreen();
      });
      document.getElementById('btn-maps').addEventListener('click', () => {
        this.sound.play('ui_click'); this.showScreen('stages');
      });
      document.getElementById('btn-esc-menu').addEventListener('click', () => this.openEscMenu());

      // Inspector buttons
      document.getElementById('btn-upgrade').addEventListener('click', () => this.upgradeSelectedTower());
      document.getElementById('btn-sell').addEventListener('click', () => this.sellSelectedTower());
      document.getElementById('btn-target').addEventListener('click', () => {
        if (!this.selectedTowerObj) return;
        const m = this.selectedTowerObj.cycleTargetMode();
        this.sound.play('ui_click');
        this.vfx.spawnText(this.selectedTowerObj.x, this.selectedTowerObj.y - 24, `Aim: ${m.toUpperCase()}`, '#81ecec', 34);
        this._syncInspector();
      });
      document.getElementById('btn-fuse').addEventListener('click', () => this.combineSelectedTower());

      // ESC System Menu actions
      const escDlg = document.getElementById('esc-dialog');
      document.getElementById('btn-esc-resume').addEventListener('click', () => {
        this.sound.play('ui_click'); escDlg.close();
      });
      document.getElementById('btn-esc-restart').addEventListener('click', () => {
        this.sound.play('ui_click'); escDlg.close(); this.setupGame();
      });
      document.getElementById('btn-esc-stages').addEventListener('click', () => {
        this.sound.play('ui_click'); escDlg.close(); this.showScreen('stages');
      });
      document.getElementById('btn-esc-combos').addEventListener('click', () => {
        this.openComboDialog();
      });
      document.getElementById('btn-esc-settings').addEventListener('click', () => {
        this.openSettingsDialog();
      });
      document.getElementById('btn-esc-title').addEventListener('click', () => {
        this.sound.play('ui_click'); escDlg.close(); this.showScreen('title');
      });

      // Settings modal controls
      const setDlg = document.getElementById('settings-dialog');
      document.getElementById('btn-settings-close-x').addEventListener('click', () => setDlg.close());
      document.getElementById('btn-settings-done').addEventListener('click', () => {
        this.sound.play('ui_click'); setDlg.close();
      });
      document.getElementById('set-sfx-toggle').addEventListener('click', () => {
        this.sound.toggleMute(); this._saveUserSettings(); this._syncSettingsUI(); this.sound.play('ui_click');
      });
      document.getElementById('set-test-sound').addEventListener('click', () => {
        if (!this.sound.enabled) this.sound.toggleMute();
        if (this.sound.volume < 0.1) this.sound.setVolume(0.7);
        this._saveUserSettings(); this._syncSettingsUI(); this.sound.play('combine');
      });
      document.getElementById('set-volume').addEventListener('input', (e) => {
        this.sound.setVolume(Number(e.target.value) / 100);
        document.getElementById('set-volume-val').textContent = `${e.target.value}%`;
        this._saveUserSettings();
      });
      const toggleBgmHandler = () => {
        this.sound.toggleBgm();
        this._updateActiveBgmTheme();
        this._saveUserSettings();
        this._syncSettingsUI();
        this.sound.play('ui_click');
      };
      document.getElementById('btn-bgm-toggle').addEventListener('click', toggleBgmHandler);
      document.getElementById('set-bgm-toggle').addEventListener('click', toggleBgmHandler);
      document.getElementById('set-bgm-volume').addEventListener('input', (e) => {
        this.sound.setBgmVolume(Number(e.target.value) / 100);
        document.getElementById('set-bgm-volume-val').textContent = `${e.target.value}%`;
        this._saveUserSettings();
      });
      document.getElementById('set-bgm-theme').addEventListener('change', (e) => {
        this.bgmThemePref = e.target.value || 'auto';
        this.sound.unlock();
        this._updateActiveBgmTheme();
        this._saveUserSettings();
        this.sound.play('ui_click');
      });
      document.querySelectorAll('#set-difficulty-group .seg-btn').forEach(btn => {
        btn.addEventListener('click', () => { this.setDifficulty(btn.dataset.diff); this.sound.play('ui_click'); });
      });
      document.querySelectorAll('#set-vfx-group .seg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this.vfx.quality = btn.dataset.vfx; this._saveUserSettings(); this._syncSettingsUI(); this.sound.play('ui_click');
        });
      });
      document.getElementById('set-shake-toggle').addEventListener('click', () => {
        this.vfx.shakeEnabled = !this.vfx.shakeEnabled; this._saveUserSettings(); this._syncSettingsUI(); this.sound.play('ui_click');
      });
      document.getElementById('set-fullscreen-btn').addEventListener('click', () => {
        this.sound.play('ui_click'); this.toggleFullscreen();
      });
      document.getElementById('set-element-mode-toggle').addEventListener('click', () => {
        const order = ['classic', 'random', 'free'];
        this.elementMode = order[(order.indexOf(this.elementMode) + 1) % order.length];
        this.elementBuildMode = this.elementMode !== 'free';
        if (this.elementMode === 'free') {
          for (const e of ELEMENT_ORDER) this.elementLevels[e] = Math.max(1, this.elementLevels[e] || 0);
        } else {
          // Reset element progress fairly when leaving FREE mode (fixes exploit!)
          for (const e of ELEMENT_ORDER) this.elementLevels[e] = 0;
          this.elementPoints = Math.floor(this.wave / 4);
        }
        this._saveUserSettings();
        this._syncSettingsUI();
        this._syncElementAltar();
        this._updateShopAffordability();
        this._syncInspector();
        this._syncHUD();
        this.sound.play('ui_click');
      });
      document.getElementById('set-unlock-all-toggle').addEventListener('click', () => {
        this.unlockAllStages = !this.unlockAllStages;
        this._saveUserSettings();
        this._syncSettingsUI();
        if (this.screenMode === 'stages') this._buildStageSelector();
        this.sound.play('ui_click');
      });
      const talToggle = document.getElementById('set-talents-toggle');
      if (talToggle) {
        talToggle.addEventListener('click', () => {
          this.talentsEnabled = !this.talentsEnabled;
          this._saveUserSettings();
          this._syncSettingsUI();
          this.sound.play('ui_click');
        });
      }
      document.getElementById('set-autowave-toggle').addEventListener('click', () => {
        this.autoWave = !this.autoWave; this._saveUserSettings(); this._syncSettingsUI(); this._syncHUD(); this.sound.play('ui_click');
      });
      document.getElementById('set-sell-toggle').addEventListener('click', () => {
        this.allowSell = !this.allowSell; this._saveUserSettings(); this._syncSettingsUI(); this._syncInspector(); this.sound.play('ui_click');
      });
      document.getElementById('set-boss-toggle').addEventListener('click', () => {
        this.enableBoss = !this.enableBoss; this._saveUserSettings(); this._syncSettingsUI(); this.sound.play('ui_click');
      });

      document.getElementById('btn-combo-close').addEventListener('click', () => {
        this.sound.play('ui_click'); document.getElementById('combo-dialog').close();
      });

      // Keyboard shortcuts
      window.addEventListener('keydown', (e) => {
        if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
        const key = e.key.toLowerCase();
        const anyDialogOpen = Boolean(document.querySelector('dialog[open]'));

        if (e.key === 'F11') {
          e.preventDefault();
          this.toggleFullscreen();
          return;
        }
        if (e.key === 'Escape') {
          if (anyDialogOpen) return; // Native <dialog> handles Esc cleanly!
          if (this.screenMode === 'game') {
            if (this.activeSkill) {
              this.activeSkill = null;
              this._syncSkillBar();
              this._syncHUD();
            } else if (this.selectedSpot) {
              this._closeSpotBuildPopover();
            } else if (this.placingTower) {
              this.placingTower = false;
              this.selectedTowerData = null;
              this._updateShopAffordability();
              this._syncHUD();
            } else if (this.selectedTowerObj) {
              this.selectedTowerObj = null;
              this._syncInspector();
            } else {
              this.openEscMenu();
            }
          } else if (this.screenMode === 'stages') {
            this.showScreen('title');
          }
          return;
        }
        if (anyDialogOpen) return;

        if (this.screenMode === 'title') {
          if (key === 'g') this.openComboDialog();
          else if (key === 's') this.openSettingsDialog();
          else if (e.key === 'Enter') this.showScreen('stages');
          return;
        }
        if (this.screenMode === 'stages') {
          if (key === 's') this.openSettingsDialog();
          else if (key === 'h') this.showScreen('title');
          return;
        }

        // Gameplay hotkeys
        if (key >= '1' && key <= '8') this.selectShopTower(Number(key) - 1);
        else if (key === 'q') this.selectCommanderSkill('meteor');
        else if (key === 'e') this.selectCommanderSkill('nova');
        else if (key === 'v') this.selectCommanderSkill('overcharge');
        else if (key === 'w') this.startNextWave();
        else if (key === 'a') {
          this.autoWave = !this.autoWave; this._saveUserSettings(); this.sound.play('ui_click'); this._syncHUD();
        } else if (key === 'f') {
          this.timeScale = this.timeScale === 1 ? 2 : (this.timeScale === 2 ? 4 : 1);
          this.sound.play('ui_click'); this._syncHUD();
        } else if (e.code === 'Space') {
          e.preventDefault();
          this.paused = !this.paused; this.sound.play('ui_click'); this._syncHUD();
        } else if (key === 'u') this.upgradeSelectedTower();
        else if (key === 'x') this.sellSelectedTower();
        else if (key === 'c') this.combineSelectedTower();
        else if (key === 't' && this.selectedTowerObj) {
          const m = this.selectedTowerObj.cycleTargetMode();
          this.sound.play('ui_click');
          this.vfx.spawnText(this.selectedTowerObj.x, this.selectedTowerObj.y - 24, `Aim: ${m.toUpperCase()}`, '#81ecec', 34);
          this._syncInspector();
        } else if (key === 'g') this.openComboDialog();
        else if (key === 'm') { this.sound.play('ui_click'); this.showScreen('stages'); }
        else if (key === 'r' && (this.gameOver || this.victory)) this.setupGame();
        else if (key === 'n' && this.victory && this.stageNumber < 50) this.goToNextStage();
        else if (key === 'k' && this.victory) {
          const rdlg = document.getElementById('result-dialog');
          if (rdlg && rdlg.open) rdlg.close();
          this.victory = false; this.endlessMode = true; this.sound.play('ui_click');
        }
      });
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.tdWebApp = new TowerDefenseWebApp();
    if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  });
})();
