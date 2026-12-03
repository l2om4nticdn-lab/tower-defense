/**
 * WebMultiplayerManager — PeerJS WebRTC Room Multiplayer + WC3-Style 8-Player Multiboard
 * Works directly on static GitHub Pages (zero backend server required!)
 * Supports: Create/Join Room via 5-char Code or Invite Link, Co-op Gift Gold,
 * Versus Send Creep, Synchronized Waves, In-Game Chat, and AI Bot Friends.
 */
(() => {
  'use strict';

  const WC3_COLORS = [
    '#ff4d4d', // Player 1 - Red
    '#3498ff', // Player 2 - Blue
    '#1de9b6', // Player 3 - Teal
    '#b366ff', // Player 4 - Purple
    '#ffe033', // Player 5 - Yellow
    '#ff9133', // Player 6 - Orange
    '#38e04b', // Player 7 - Green
    '#ff70c8'  // Player 8 - Pink
  ];

  const BOT_PROFILES = [
    { name: 'FFV_SpitFire', prefs: ['fire', 'light', 'water'] },
    { name: 'FrostKing_TH', prefs: ['water', 'earth', 'dark'] },
    { name: 'ShadowBlade', prefs: ['dark', 'light', 'fire'] },
    { name: 'NatureSage', prefs: ['nature', 'water', 'light'] },
    { name: 'MagmaLord', prefs: ['fire', 'earth', 'dark'] },
    { name: 'StormCaller', prefs: ['water', 'light', 'nature'] },
    { name: 'VoidWalker', prefs: ['dark', 'earth', 'nature'] }
  ];

  class WebMultiplayerManager {
    constructor(callbacks = {}) {
      this.cb = callbacks; // onRosterChange, onChat, onStartMatch, onWaveSync, onGiftGold, onSendCreep, onStatus
      this.peer = null;
      this.connections = new Map(); // peerId -> DataConnection (Host)
      this.hostConn = null;         // DataConnection to Host (Client)

      this.active = false;
      this.inMatch = false;
      this.isHost = false;
      this.roomCode = '';
      this.mode = 'versus'; // 'versus' | 'coop'
      this.stageId = 'stage_01';

      this.localId = 'local';
      this.localName = 'Player';
      this.players = new Map(); // id -> { id, name, color, isHost, isBot, hp, wave, score, kills, elements, alive }
      this.chatLog = [];
      this._lastBroadcast = 0;
      this._peerRateMap = new Map(); // peerId -> { chatTs, creepTs, giftTs, stateTs }
    }

    _sanitizeName(raw, fallback = 'Player') {
      const clean = String(raw || fallback).replace(/[<>"'`&]/g, '').trim().slice(0, 16);
      return clean || fallback;
    }

    _sanitizeColor(col, fallback = '#74b9ff') {
      return /^#[0-9a-fA-F]{6}$/.test(String(col || '')) ? String(col) : fallback;
    }

    _allowPeerAction(peerId, action, minIntervalMs) {
      const now = Date.now();
      let rec = this._peerRateMap.get(peerId);
      if (!rec) { rec = {}; this._peerRateMap.set(peerId, rec); }
      const last = rec[action] || 0;
      if (now - last < minIntervalMs) return false;
      rec[action] = now;
      return true;
    }

    _emitStatus(msg, isError = false) {
      if (this.cb.onStatus) this.cb.onStatus(msg, isError);
    }

    _emitRoster() {
      if (this.cb.onRosterChange) this.cb.onRosterChange(this.getSortedPlayers());
    }

    _pushChat(sender, color, text, isSystem = false) {
      const entry = { sender, color, text, isSystem, ts: Date.now() };
      this.chatLog.push(entry);
      if (this.chatLog.length > 40) this.chatLog.shift();
      if (this.cb.onChat) this.cb.onChat(entry);
    }

    getSortedPlayers() {
      return [...this.players.values()].sort((a, b) => {
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        if (b.hp !== a.hp) return b.hp - a.hp;
        return b.score - a.score;
      });
    }

    getInviteUrl() {
      if (!this.roomCode) return window.location.href;
      const u = new URL(window.location.href);
      u.searchParams.set('room', this.roomCode);
      return u.toString();
    }

    _nextColor() {
      return WC3_COLORS[this.players.size % WC3_COLORS.length];
    }

    _genRoomCode() {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
      return code;
    }

    createRoom(playerName, stageId = 'stage_01', mode = 'versus') {
      this.leaveRoom(false);
      this.isHost = true;
      this.active = true;
      this.inMatch = false;
      this.mode = mode;
      this.stageId = stageId;
      this.localName = this._sanitizeName(playerName, 'Host');
      this.roomCode = this._genRoomCode();
      this.localId = `host_${this.roomCode}`;

      this.players.clear();
      this.players.set(this.localId, {
        id: this.localId,
        name: this.localName,
        color: WC3_COLORS[0],
        isHost: true,
        isBot: false,
        hp: 100,
        money: 1000,
        wave: 0,
        score: 0,
        kills: 0,
        elements: {},
        board: { towers: [], enemies: [] },
        alive: true
      });
      this._emitRoster();

      if (typeof window.Peer === 'undefined') {
        this._emitStatus(`Offline Mode (Room ${this.roomCode}) — PeerJS unavailable, you can still add AI Bots!`, false);
        this._pushChat('System', '#ffd859', 'Offline lobby ready — add AI Bot friends to play!', true);
        return;
      }

      this._emitStatus(`Creating Room ${this.roomCode}...`, false);
      try {
        const peerId = `etd-room-${this.roomCode}`;
        this.peer = new window.Peer(peerId, { debug: 0 });

        this.peer.on('open', () => {
          this._emitStatus(`Room ${this.roomCode} LIVE! Share code or Invite Link with friends.`, false);
          this._pushChat('System', '#55efc4', `Room ${this.roomCode} created! Waiting for friends...`, true);
          this._emitRoster();
        });

        this.peer.on('connection', (conn) => {
          if (this.players.size >= 8) {
            conn.on('open', () => {
              conn.send({ type: 'error', message: 'Room is full (max 8 players).' });
              setTimeout(() => conn.close(), 200);
            });
            return;
          }
          conn.on('open', () => {
            this.connections.set(conn.peer, conn);
          });
          conn.on('data', (msg) => this._handleHostReceive(conn, msg));
          conn.on('close', () => {
            this.connections.delete(conn.peer);
            const left = this.players.get(conn.peer);
            if (left) {
              this.players.delete(conn.peer);
              this._pushChat('System', '#ff7675', `${left.name} left the room.`, true);
              this._broadcastAll({ type: 'roster', players: [...this.players.values()], stageId: this.stageId, mode: this.mode });
              this._emitRoster();
            }
          });
        });

        this.peer.on('error', (err) => {
          this._emitStatus(`Network note (${err.type || 'peer'}): Room ${this.roomCode} ready locally + AI Bots.`, true);
        });
      } catch (e) {
        this._emitStatus(`PeerJS init failed: ${e.message}. You can still play with AI Bots.`, true);
      }
    }

    joinRoom(roomCode, playerName) {
      const code = String(roomCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length < 4) {
        this._emitStatus('Please enter a valid Room Code (e.g. FIRE7).', true);
        return;
      }
      if (typeof window.Peer === 'undefined') {
        this._emitStatus('Cannot join online room: PeerJS library not loaded (check internet connection).', true);
        return;
      }

      this.leaveRoom(false);
      this.isHost = false;
      this.active = true;
      this.inMatch = false;
      this.roomCode = code;
      this.localName = this._sanitizeName(playerName, 'Guest');

      this._emitStatus(`Connecting to Room ${code}...`, false);
      try {
        this.peer = new window.Peer(undefined, { debug: 0 });
        this.peer.on('open', (myId) => {
          this.localId = myId;
          const hostPeerId = `etd-room-${code}`;
          const conn = this.peer.connect(hostPeerId, { reliable: true });
          this.hostConn = conn;

          conn.on('open', () => {
            this._emitStatus(`Connected to Room ${code}! Waiting for Host to start.`, false);
            conn.send({ type: 'hello', id: myId, name: this.localName });
          });
          conn.on('data', (msg) => this._handleClientReceive(msg));
          conn.on('close', () => {
            this._emitStatus('Disconnected from Host.', true);
            this._pushChat('System', '#ff7675', 'Host closed the room.', true);
          });
        });

        this.peer.on('error', (err) => {
          this._emitStatus(`Could not join Room ${code}: ${err.type || err.message}`, true);
        });
      } catch (e) {
        this._emitStatus(`Join failed: ${e.message}`, true);
      }
    }

    _handleHostReceive(conn, msg) {
      if (!msg || typeof msg !== 'object') return;
      const ALLOWED_CREEPS = new Set(['fast_enemy', 'water_elemental', 'tank_enemy', 'light_seraph']);
      if (msg.type === 'hello') {
        const pid = conn.peer;
        const pName = this._sanitizeName(msg.name, 'Friend');
        const col = this._nextColor();
        this.players.set(pid, {
          id: pid, name: pName, color: col, isHost: false, isBot: false,
          hp: 100, wave: 0, score: 0, kills: 0, elements: {}, alive: true
        });
        this._pushChat('System', col, `${pName} joined the lobby!`, true);
        this._broadcastAll({ type: 'roster', players: [...this.players.values()], stageId: this.stageId, mode: this.mode });
        this._emitRoster();
        if (this.inMatch) {
          conn.send({ type: 'start_match', stageId: this.stageId, mode: this.mode });
        }
      } else if (msg.type === 'state') {
        if (!this._allowPeerAction(conn.peer, 'state', 250)) return;
        const p = this.players.get(conn.peer);
        if (p) {
          const safeBoard = (msg.board && typeof msg.board === 'object') ? {
            towers: Array.isArray(msg.board.towers) ? msg.board.towers.slice(0, 24) : [],
            enemies: Array.isArray(msg.board.enemies) ? msg.board.enemies.slice(0, 20) : []
          } : (p.board || { towers: [], enemies: [] });
          Object.assign(p, {
            hp: Math.max(0, Math.min(999, Number(msg.hp ?? p.hp) || 0)),
            money: Math.max(0, Math.min(999999, Number(msg.money ?? p.money ?? 0) || 0)),
            wave: Math.max(0, Math.min(999, Number(msg.wave ?? p.wave) || 0)),
            score: Math.max(0, Math.min(99999999, Number(msg.score ?? p.score) || 0)),
            kills: Math.max(0, Math.min(999999, Number(msg.kills ?? p.kills) || 0)),
            elements: (msg.elements && typeof msg.elements === 'object') ? msg.elements : p.elements,
            board: safeBoard,
            alive: Boolean(msg.alive ?? (p.hp > 0))
          });
          this._broadcastAll({ type: 'roster', players: [...this.players.values()], stageId: this.stageId, mode: this.mode });
          this._emitRoster();
        }
      } else if (msg.type === 'chat') {
        if (!this._allowPeerAction(conn.peer, 'chat', 700)) return;
        const p = this.players.get(conn.peer);
        const sender = this._sanitizeName(p ? p.name : 'Friend', 'Friend');
        const color = this._sanitizeColor(p ? p.color : '#74b9ff');
        const text = String(msg.text || '').trim().slice(0, 140);
        if (text) {
          this._pushChat(sender, color, text, false);
          this._broadcastAll({ type: 'chat', sender, color, text }, conn.peer);
        }
      } else if (msg.type === 'gift_gold') {
        if (!this._allowPeerAction(conn.peer, 'gift', 1200)) return;
        const sender = this.players.get(conn.peer);
        const amount = Math.max(10, Math.min(250, Math.round(Number(msg.amount || 100))));
        const fromName = this._sanitizeName(sender ? sender.name : 'Ally', 'Ally');
        const payload = { type: 'gift_gold', fromName, amount };
        if (this.cb.onGiftGold) this.cb.onGiftGold(payload.fromName, amount);
        this._broadcastAll(payload, conn.peer);
      } else if (msg.type === 'send_creep') {
        if (!this._allowPeerAction(conn.peer, 'creep', 1000)) return;
        const sender = this.players.get(conn.peer);
        const rawType = String(msg.creepType || 'fast_enemy');
        const creepType = ALLOWED_CREEPS.has(rawType) ? rawType : 'fast_enemy';
        const fromName = this._sanitizeName(sender ? sender.name : 'Rival', 'Rival');
        const payload = { type: 'send_creep', fromName, creepType };
        if (this.cb.onSendCreep) this.cb.onSendCreep(payload.fromName, creepType);
        this._broadcastAll(payload, conn.peer);
      }
    }

    _handleClientReceive(msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'error') {
        this._emitStatus(msg.message || 'Room error', true);
      } else if (msg.type === 'roster') {
        this.stageId = msg.stageId || this.stageId;
        this.mode = msg.mode || this.mode;
        this.players.clear();
        for (const p of (msg.players || [])) this.players.set(p.id, p);
        this._emitRoster();
      } else if (msg.type === 'start_match') {
        this.stageId = msg.stageId || this.stageId;
        this.mode = msg.mode || this.mode;
        this.inMatch = true;
        this._pushChat('System', '#ffd859', 'Match Started! Good luck, have fun!', true);
        if (this.cb.onStartMatch) this.cb.onStartMatch(this.stageId, this.mode);
      } else if (msg.type === 'wave_sync') {
        if (this.cb.onWaveSync) this.cb.onWaveSync(Number(msg.wave || 1));
      } else if (msg.type === 'chat') {
        this._pushChat(msg.sender || 'Friend', msg.color || '#74b9ff', msg.text || '', false);
      } else if (msg.type === 'gift_gold') {
        if (this.cb.onGiftGold) this.cb.onGiftGold(msg.fromName || 'Ally', Number(msg.amount || 100));
      } else if (msg.type === 'send_creep') {
        if (this.cb.onSendCreep) this.cb.onSendCreep(msg.fromName || 'Rival', msg.creepType || 'fast_enemy');
      }
    }

    _broadcastAll(payload, excludePeerId = null) {
      for (const [pid, conn] of this.connections.entries()) {
        if (pid === excludePeerId) continue;
        if (conn && conn.open) {
          try { conn.send(payload); } catch (_) {}
        }
      }
    }

    addBot() {
      if (!this.active || !this.isHost) return false;
      if (this.players.size >= 8) return false;
      const existingNames = new Set([...this.players.values()].map(p => p.name));
      const prof = BOT_PROFILES.find(b => !existingNames.has(b.name)) || {
        name: `Bot_ETD_${this.players.size + 1}`,
        prefs: ['fire', 'water', 'light']
      };
      const id = `bot_${Date.now()}_${Math.floor(Math.random() * 999)}`;
      const col = this._nextColor();
      this.players.set(id, {
        id, name: prof.name, color: col, isHost: false, isBot: true,
        prefs: prof.prefs, hp: 100, wave: 0, score: 0, kills: 0,
        elements: {}, alive: true
      });
      this._pushChat('System', col, `🤖 ${prof.name} entered the lobby.`, true);
      this._broadcastAll({ type: 'roster', players: [...this.players.values()], stageId: this.stageId, mode: this.mode });
      this._emitRoster();
      return true;
    }

    setRoomConfig(stageId, mode) {
      if (!this.isHost) return;
      this.stageId = stageId || this.stageId;
      this.mode = mode || this.mode;
      this._broadcastAll({ type: 'roster', players: [...this.players.values()], stageId: this.stageId, mode: this.mode });
      this._emitRoster();
    }

    startMatch(stageId, mode) {
      if (!this.active || !this.isHost) return;
      this.stageId = stageId || this.stageId;
      this.mode = mode || this.mode;
      this.inMatch = true;
      for (const p of this.players.values()) {
        p.hp = 100; p.wave = 0; p.score = 0; p.kills = 0; p.alive = true;
        if (p.isBot) p.elements = {};
      }
      this._broadcastAll({ type: 'roster', players: [...this.players.values()], stageId: this.stageId, mode: this.mode });
      this._broadcastAll({ type: 'start_match', stageId: this.stageId, mode: this.mode });
      this._pushChat('System', '#ffd859', 'Match Started! Defend your lane!', true);
      if (this.cb.onStartMatch) this.cb.onStartMatch(this.stageId, this.mode);
    }

    syncLocalState(state, force = false) {
      if (!this.active) return;
      const now = Date.now();
      if (!force && now - this._lastBroadcast < 450) return;
      this._lastBroadcast = now;

      const me = this.players.get(this.localId);
      if (me) {
        me.hp = state.hp;
        me.money = state.money ?? me.money ?? 0;
        me.wave = state.wave;
        me.score = state.score;
        me.kills = state.kills;
        me.elements = { ...(state.elements || {}) };
        if (state.board) me.board = state.board;
        me.alive = state.hp > 0;
      }

      if (this.isHost) {
        this._broadcastAll({ type: 'roster', players: [...this.players.values()], stageId: this.stageId, mode: this.mode });
        this._emitRoster();
      } else if (this.hostConn && this.hostConn.open) {
        try {
          this.hostConn.send({ type: 'state', ...state, alive: state.hp > 0 });
        } catch (_) {}
      }
    }

    broadcastWaveStart(waveNum) {
      if (!this.active || !this.isHost) return;
      this._broadcastAll({ type: 'wave_sync', wave: waveNum });
      // Advance AI Bots along with the wave
      for (const p of this.players.values()) {
        if (!p.isBot || !p.alive) continue;
        p.wave = waveNum;
        p.kills += 6 + Math.floor(waveNum * 1.6);
        p.score += 180 + waveNum * 85 + Math.floor(Math.random() * 120);
        // Bots collect elements every 4 waves like human players!
        if (waveNum % 4 === 0 && p.prefs) {
          const pick = p.prefs[(Math.floor(waveNum / 4) - 1) % p.prefs.length];
          p.elements[pick] = Math.min(3, (p.elements[pick] || 0) + 1);
        }
        // Small realistic chance of leaking on hard/boss waves
        const leakChance = (waveNum % 5 === 0) ? 0.35 : 0.16;
        if (Math.random() < leakChance) {
          p.hp = Math.max(0, p.hp - (waveNum % 5 === 0 ? 15 : 10));
          if (p.hp <= 0) {
            p.alive = false;
            this._pushChat('System', '#ff7675', `💀 ${p.name} was defeated on Wave ${waveNum}!`, true);
          }
        }
      }
      this._broadcastAll({ type: 'roster', players: [...this.players.values()], stageId: this.stageId, mode: this.mode });
      this._emitRoster();
    }

    sendChat(text) {
      const clean = String(text || '').trim().slice(0, 140);
      if (!clean || !this.active) return;
      const me = this.players.get(this.localId);
      const sender = me ? me.name : this.localName;
      const color = me ? me.color : '#ffd859';
      this._pushChat(sender, color, clean, false);
      if (this.isHost) {
        this._broadcastAll({ type: 'chat', sender, color, text: clean });
      } else if (this.hostConn && this.hostConn.open) {
        try { this.hostConn.send({ type: 'chat', text: clean }); } catch (_) {}
      }
    }

    sendGoldGift(amount = 100) {
      if (!this.active) return false;
      const me = this.players.get(this.localId);
      const fromName = me ? me.name : this.localName;
      this._pushChat('System', '#ffeaa7', `🤝 ${fromName} sent +$${amount} gold to allies!`, true);
      if (this.isHost) {
        this._broadcastAll({ type: 'gift_gold', fromName, amount });
      } else if (this.hostConn && this.hostConn.open) {
        try { this.hostConn.send({ type: 'gift_gold', amount }); } catch (_) {}
      }
      return true;
    }

    sendMercenaryCreep(creepType = 'fast_enemy') {
      if (!this.active) return false;
      const me = this.players.get(this.localId);
      const fromName = me ? me.name : this.localName;
      this._pushChat('System', '#ff7675', `⚔️ ${fromName} sent mercenary raiders to rivals!`, true);
      if (this.isHost) {
        this._broadcastAll({ type: 'send_creep', fromName, creepType });
      } else if (this.hostConn && this.hostConn.open) {
        try { this.hostConn.send({ type: 'send_creep', creepType }); } catch (_) {}
      }
      return true;
    }

    getPlayerById(pid) {
      return this.players.get(pid) || null;
    }

    leaveRoom(notify = true) {
      for (const conn of this.connections.values()) {
        try { conn.close(); } catch (_) {}
      }
      this.connections.clear();
      if (this.hostConn) {
        try { this.hostConn.close(); } catch (_) {}
        this.hostConn = null;
      }
      if (this.peer) {
        try { this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }
      this.active = false;
      this.inMatch = false;
      this.isHost = false;
      this.roomCode = '';
      this.players.clear();
      if (notify) this._emitRoster();
    }
  }

  window.WebMultiplayerManager = WebMultiplayerManager;
})();
