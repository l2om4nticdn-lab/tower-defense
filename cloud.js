/**
 * WebCloudManager — Zero-Dependency Supabase Cloud Profile Sync & Global Leaderboard
 * Works directly on static GitHub Pages!
 *
 * === 1-MINUTE FREE SUPABASE SETUP (optional for cross-device global cloud sync) ===
 * 1) Create a free project at https://supabase.com
 * 2) In SQL Editor, run:
 *    create table if not exists public.etd_profiles (
 *      email text primary key,
 *      name text not null default 'Commander',
 *      best_score integer not null default 0,
 *      cleared_count integer not null default 0,
 *      total_stars integer not null default 0,
 *      profile_json jsonb not null default '{}'::jsonb,
 *      updated_at timestamptz not null default now()
 *    );
 *    alter table public.etd_profiles enable row level security;
 *    create policy "Public read leaderboard" on public.etd_profiles for select using (true);
 *    create policy "Public upsert profile" on public.etd_profiles for insert with check (true);
 *    create policy "Public update profile" on public.etd_profiles for update using (true);
 * 3) Paste your Project URL & Publishable/Anon Key below (or in the in-game Cloud Setup panel).
 */
(() => {
  'use strict';

  const STORAGE_CLOUD_CFG_KEY = 'td_advanced_cloud_cfg_v1';
  const DEFAULT_SUPABASE_URL = '';      // e.g. 'https://your-project.supabase.co'
  const DEFAULT_SUPABASE_ANON_KEY = ''; // e.g. 'eyJhbGciOi...'

  const BENCHMARK_RIVALS = [
    { name: 'Archmage_Antonidas', best_score: 48500, cleared_count: 50, total_stars: 142, isRival: true },
    { name: 'FFV_SpitFire',       best_score: 36200, cleared_count: 38, total_stars: 104, isRival: true },
    { name: 'Northrend_Lich',     best_score: 24900, cleared_count: 27, total_stars: 72,  isRival: true },
    { name: 'Sunwell_Ranger',     best_score: 14800, cleared_count: 16, total_stars: 41,  isRival: true },
    { name: 'Lordaeron_Guard',    best_score: 6400,  cleared_count: 6,  total_stars: 15,  isRival: true }
  ];

  class WebCloudManager {
    constructor() {
      const saved = this._loadConfig();
      this.url = (saved.url || DEFAULT_SUPABASE_URL || '').replace(/\/+$/, '');
      this.anonKey = (saved.anonKey || DEFAULT_SUPABASE_ANON_KEY || '').trim();
      this.lastSyncAt = 0;
      this.lastError = '';
    }

    _loadConfig() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_CLOUD_CFG_KEY) || '{}') || {};
      } catch (_) { return {}; }
    }

    setConfig(url, anonKey) {
      this.url = String(url || '').trim().replace(/\/+$/, '');
      this.anonKey = String(anonKey || '').trim();
      try {
        localStorage.setItem(STORAGE_CLOUD_CFG_KEY, JSON.stringify({ url: this.url, anonKey: this.anonKey }));
      } catch (_) {}
    }

    isConfigured() {
      return Boolean(this.url && this.url.startsWith('https://') && this.anonKey && this.anonKey.length > 20);
    }

    _headers(extra = {}) {
      return {
        apikey: this.anonKey,
        Authorization: `Bearer ${this.anonKey}`,
        'Content-Type': 'application/json',
        ...extra
      };
    }

    async pullProfile(email) {
      if (!this.isConfigured() || !email) return null;
      try {
        const clean = encodeURIComponent(String(email).trim().toLowerCase());
        const resp = await fetch(`${this.url}/rest/v1/etd_profiles?email=eq.${clean}&select=*`, {
          method: 'GET',
          headers: this._headers()
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const rows = await resp.json();
        this.lastError = '';
        if (Array.isArray(rows) && rows.length > 0) {
          const row = rows[0];
          const prof = (row.profile_json && typeof row.profile_json === 'object') ? row.profile_json : {};
          return {
            ...prof,
            email: row.email,
            name: row.name || prof.name || row.email.split('@')[0],
            bestScore: Math.max(Number(row.best_score || 0), Number(prof.bestScore || 0)),
            updatedAt: Date.now()
          };
        }
        return null;
      } catch (err) {
        this.lastError = String(err && err.message ? err.message : err);
        return null;
      }
    }

    async pushProfile(prof) {
      if (!this.isConfigured() || !prof || !prof.email) return false;
      try {
        const cleared = Array.isArray(prof.clearedMaps) ? prof.clearedMaps.length : 0;
        const starsObj = prof.stageStars || {};
        const totalStars = Object.values(starsObj).reduce((acc, v) => acc + (Number(v) || 0), 0);
        const payload = {
          email: String(prof.email).trim().toLowerCase(),
          name: String(prof.name || 'Commander').slice(0, 16),
          best_score: Math.round(Number(prof.bestScore || 0)),
          cleared_count: cleared,
          total_stars: totalStars,
          profile_json: prof,
          updated_at: new Date().toISOString()
        };
        const resp = await fetch(`${this.url}/rest/v1/etd_profiles`, {
          method: 'POST',
          headers: this._headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
          body: JSON.stringify(payload)
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        this.lastSyncAt = Date.now();
        this.lastError = '';
        return true;
      } catch (err) {
        this.lastError = String(err && err.message ? err.message : err);
        return false;
      }
    }

    async fetchLeaderboard(localProfiles = {}) {
      // 1) Try real Supabase Global Top 20 Leaderboard when configured
      if (this.isConfigured()) {
        try {
          const resp = await fetch(
            `${this.url}/rest/v1/etd_profiles?select=email,name,best_score,cleared_count,total_stars&order=best_score.desc&limit=20`,
            { method: 'GET', headers: this._headers() }
          );
          if (resp.ok) {
            const rows = await resp.json();
            if (Array.isArray(rows)) {
              this.lastError = '';
              return { source: 'cloud', rows };
            }
          }
        } catch (err) {
          this.lastError = String(err && err.message ? err.message : err);
        }
      }

      // 2) Fallback: Local Email Profiles + Element TD Hall of Fame Benchmarks
      const localRows = Object.values(localProfiles || {}).map(p => ({
        email: p.email,
        name: p.name || (p.email ? p.email.split('@')[0] : 'Player'),
        best_score: Math.round(Number(p.bestScore || 0)),
        cleared_count: Array.isArray(p.clearedMaps) ? p.clearedMaps.length : 0,
        total_stars: Object.values(p.stageStars || {}).reduce((a, b) => a + (Number(b) || 0), 0),
        isLocal: true
      }));
      const merged = [...localRows, ...BENCHMARK_RIVALS]
        .sort((a, b) => (b.best_score - a.best_score) || (b.total_stars - a.total_stars))
        .slice(0, 15);
      return { source: 'local', rows: merged };
    }
  }

  window.WebCloudManager = WebCloudManager;
})();
