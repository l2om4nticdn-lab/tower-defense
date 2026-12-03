[README.md](https://github.com/user-attachments/files/35795824/README.md)
# 🏰 Tower Defense Advanced — Element TD Edition

> **Warcraft III: The Frozen Throne** inspired 2.5D Element Tower Defense — playable directly in your browser on **PC, iOS, and Android** at 60 FPS with Ultra-VFX, Procedural Sound Effects, 50 Stages, and Peer-to-Peer Multiplayer!

### 🎮 [▶ Play Live Now on GitHub Pages](https://l2om4nticdn-lab.github.io/tower-defense/)

---

## ✨ Key Features

- **🗺️ 50-Stage Campaign (5 Biomes + Environmental Modifiers):** Lordaeron Grasslands (`+5% Wave Gold`), Barrens Desert (`Fire +12% DMG`), Northrend Tundra (`Enemies -6% SPD`), Blackrock Volcano (`Fire & Earth +10% DMG`), and Twisting Nether (`Magic +12% DMG & Skill CD -12%`).
- **⭐ Star Talent Tree & 📅 Daily Challenge Mode:** Earn campaign stars (`3★ / 10★ / 20★ / 35★`) to unlock permanent Commander Talents (`+$40 Start Gold`, `4% Interest / $200 Cap`, `-15% Skill CD`, `80% Sell Refund`), or test your skill in the date-seeded **Daily Challenge** (same Hard Random seed for every player each day!).
- **📴 Offline PWA & Security Hardened:** Service Worker (`sw.js`) caches all game assets for offline play on PC & Mobile, backed by CSP headers, XSS escaping, P2P rate-limiting, and anti-tamper profile sanitization.
- **🌿 Frozen Throne Nature-Inspired 2.5D Towers:** Watchtower (`Arrow`), Ironclad Mortar (`Cannon`), Volcanic `Fire Spire`, Marble Fountain `Water Spire`, Ancient Treant `Nature Spire`, Runic `Earth Monolith`, Elven Sunwell `Light Prism`, Scourge `Darkness Obelisk`, and the 6-Element `Periodic Sanctuary`.
- **🪵 Strategic Element Collecting & Chaos Random Mode:** Start with `$450` Gold and `0 🪵 Wood`, earning `+1 🪵` every **4 waves** (plus **+3% Interest** on saved gold & **⏩ Early Wave Call** rush bonuses!). Choose **Classic Pick**, **🎲 Chaos Random (`-random`)**, or **Free Build** in Settings!
- **🌊 Next-Wave Intel, Wave Traits & Active Bosses:** Preview upcoming waves (Element, Air/Ground, Trait, Counter) before calling them. Adapt to **6 Wave Traits** (`⚡Haste`, `🛡️Armored`, `🧬Splitting`, `✨Spellshield`, `⚙️Mechanical`, `💀Undead`), Physical Armor vs Magic Resist, and Boss phase abilities (*Earthquake Tower Stun*, *Magic Shield*, *Tidal Heal*, *Void Rift*).
- **⛰️ High-Ground Spots, Support Auras & Commander Skills:** Claim golden **+15% Range / +15% DMG** tactical pads, stack Support Auras (`Blacksmith` +18% DMG, `Well Spring` +18% SPD), and cast **3 Active Commander Skills** (`☄️ Meteor Strike [Q]`, `❄️ Frost Nova [E]`, `⚡ Overcharge [V]`).
- **🎵 7-Theme Procedural Background Music & 3-Star Campaign:** Dynamic Web Audio BGM adapts to Title, all 5 Biomes, and Boss fights, with **3-Star Stage Ratings (`★★★`)** and **MVP Tower** post-match summaries.
- **⚡ 15 Dual-Element Fusions + Arrow/Cannon Elemental Infusions + All-Element Periodic Tower:**
  - Fuse 2 nearby elemental spires with `[C]` for a discount, **OR** click any spire to **Direct Evolve** on the spot.
  - Upgrade `Arrow Tower` or `Cannon Tower` with any unlocked element to infuse elemental damage & status effects!
  - Collect all 6 elements (`Lv.1+`) to unlock **✨ Periodic Sanctuary** (`All-Element` — `1.5×` counter damage against every elemental wave!).
- **🦅 Air & Ground Targeting:** Prepare for flying **Air Waves** (every 4th wave) using `Air+Ground` towers or specialized **Anti-Air** dual towers (`Storm Tempest AA`, `Sky-Thorn Sentinel AA`).
- **👥 Play with Friends (WebRTC Multiplayer — up to 8 Players):** Create a room, copy the 1-click Invite Link, compete in **Versus Race (Send Creeps)** or team up in **Co-op Allies (Gift Gold)**, chat in-game, add AI Bots, and click any friend on the **WC3 Dropdown Scoreboard** to **👁️ Spectate** their live battlefield!
- **📱 Mobile Fullscreen, Pinch-to-Zoom & Email Save:** Built for iOS & Android with full-screen fit, 2-finger pinch zoom & drag-to-pan, detailed tower tooltips, and **Email Profile** high-score + mid-game run saving (with Sync Code transfer).

---

## 🔄 Elemental Counter Wheel

```
💧 Water  >  🔥 Fire  >  🌿 Nature  >  🪨 Earth  >  🌑 Dark  >  ☀️ Light  >  💧 Water
```

- **Strong Against:** **1.5× Damage** (Golden Critical Hit!)
- **Weak Against:** **0.75× Damage**
- **Dual-Element & Periodic Towers:** Trigger **1.5×** if *any* of their elements counters the enemy!

---

## 🔮 All 15 Dual-Element Combinations

| Recipe | Result Tower | Target | Signature Effects |
|---|---|---|---|
| 🔥 Fire + 💧 Water | **Vapor Tower** | 🌐 Air & Ground | Burn, Slow, Wide AoE |
| 🔥 Fire + 🌿 Nature | **Blacksmith Tower** | 🌐 Air & Ground | Burn, Vulnerable + **Aura +18% DMG** |
| 🔥 Fire + 🪨 Earth | **Magma Tower** | 🛡️ Ground Only | Burn, Stun, Massive Scorch AoE |
| 🔥 Fire + ☀️ Light | **Electricity Tower** | 🌐 Air & Ground | Chain Lightning, Burn, Shock |
| 🔥 Fire + 🌑 Dark | **Hellfire Tower** | 🌐 Air & Ground | High-Burst Lance, Burn, Bleed |
| 💧 Water + 🌿 Nature | **Well Spring Tower** | 🌐 Air & Ground | Slow, Poison + **Aura +18% SPD** |
| 💧 Water + 🪨 Earth | **Glacial Ice Tower** | 🌐 Air & Ground | AoE Freeze & Slow |
| 💧 Water + ☀️ Light | **Storm Tempest AA** | 🦅 AA 1.65× (Both) | Anti-Air Lightning, Shock, Freeze |
| 💧 Water + 🌑 Dark | **Tidal Poison Tower** | 🛡️ Ground Only | Poison, Slow, Confuse |
| 🌿 Nature + 🪨 Earth | **Quake Tower** | 🛡️ Ground Only | Seismic AoE Stun & Bleed |
| 🌿 Nature + ☀️ Light | **Sky-Thorn Sentinel AA** | 🦅 AA 1.65× (Both) | Rapid Anti-Air Bleed & Vulnerable |
| 🌿 Nature + 🌑 Dark | **Disease Plague Tower** | 🛡️ Ground Only | Acid Cauldron, Poison, Vulnerable |
| 🪨 Earth + ☀️ Light | **Gunpowder Railgun** | 🛡️ Ground Only | Long-Range Rail-Mortar, Stun, Vulnerable |
| 🪨 Earth + 🌑 Dark | **Obsidian Muck Tower** | 🛡️ Ground Only | Heavy Slow & Stun AoE |
| ☀️ Light + 🌑 Dark | **Eclipse Magic Tower** | 🌐 Air & Ground | Cosmic Prism Beam, Shock, Vulnerable, Confuse |
| ✨ **All 6 Elements** | **Periodic Sanctuary** | 🌐 Air & Ground | **1.5× vs All Elements**, Rainbow Prism AoE + All Statuses |

### 💎 Tier-3 Triple-Element Towers (Bridge to Periodic Sanctuary!)
Build directly on any spot once all 3 elements are `Lv.1+`, or **Direct Evolve** from any matching Dual-Element Tower:
- **❄️ Polar Frostspire** (`💧+🪨+☀️` — `$960`): Wide Freeze + Slow + Vulnerable AoE
- **🌊 Impulse Kinetic Spire** (`🔥+💧+🌿` — `$940`): Up to **+40% Kinetic Distance Bonus** + **Aura +22% SPD**
- **☀️ Nova Cataclysm** (`🔥+🌿+☀️` — `$980`): Massive Burn + Shock + Vulnerable AoE + **Aura +22% DMG**
- **⚡ Void-Laser Obelisk** (`🪨+☀️+🌑` — `$1020`): Ultra-range Prism Beam (Shock, Vulnerable, Poison, Stun)

---

## 🕹️ Controls

### 💻 PC / Keyboard
| Input | Action |
|---|---|
| `1` – `8` / Click Shop | Select Tower to build |
| `Left Click` | Place tower / Select placed tower / Collect crates & crystals |
| `Right Click` / `ESC` | Cancel placement / Open System Menu |
| `Mouse Wheel` + Drag | Zoom In/Out (`1×`–`2.5×`) & Pan camera |
| `U` / `X` / `T` / `C` | Upgrade / Sell / Cycle Aim Mode / Fuse Nearby Towers |
| `Q` / `E` / `V` | Cast Commander Skills (☄️ Meteor / ❄️ Frost Nova / ⚡ Overcharge) |
| `W` / `A` / `F` | Start or Rush Next Wave / Toggle Auto-Wave / Speed (`x1 / x2 / x4`) |
| `G` / `M` / `F11` | Combination Guide / 50-Stage Map Select / Fullscreen |

### 📱 Mobile (iOS & Android)
- **Tap** a tower card or Element Altar orb, then tap any glowing build pad on the map.
- **Pinch with 2 fingers** to zoom in/out, **drag** to pan, or use the **`＋ / 1× / －`** zoom buttons.
- Tap **`⛶`** for Fullscreen mode (on iPhone Safari, tap **Share → Add to Home Screen** for true edge-to-edge fullscreen!).
- Tap **`▾`** on the bottom bar to fold/expand the tower shop for maximum battlefield visibility.

---

## 📁 Project Structure (Web Edition)

- `index.html` — Responsive UI shell, Element Altar, Multiplayer Lobby, Email Save Modal & native dialogs
- `styles.css` — Warcraft III carved stone & gold HUD theme + mobile fullscreen layout
- `game.js` — 60 FPS game loop, Element TD mechanics, Zoom/Pan camera, Email Profile Save
- `renderer.js` — Pre-rendered 2.5D 5-biome cliff terrain, Frozen Throne nature towers, Y-sorting & scaffolding
- `vfx.js` — Zero-allocation cached glow/decal sprite engine, beams, lightning, shockwaves & weather
- `sfx.js` — Procedural Web Audio API synthesizer (21 SFX + 7-theme BGM with iOS/Android mobile unlock)
- `multiplayer.js` — PeerJS WebRTC Room Multiplayer, WC3 Dropdown Scoreboard & Friend Spectating
- `cloud.js` — Zero-dependency Supabase Cloud Profile Sync & Privacy-Safe Global Top-20 Leaderboard (no email PII exposure; Local Hall of Fame fallback)
- `sw.js` — Offline-First PWA Service Worker (Stale-While-Revalidate cache for offline play)
- `data/*.json` — 50 Stages (Progression Unlock + 3-Star Rating), 13 Towers (incl. 4 Tier-3 Triple-Element & Periodic), 15 Enemies/Bosses, 50 Waves with Traits & 15 Dual Fusions
