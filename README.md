TOWER DEFENSE GAME MANAGER SYSTEM
==================================

📦 SYSTEM OVERVIEW:
------------------
This is a complete Tower Defense game creation system that separates:
1. Game Manager (game_manager.py): Tool for creating game content
2. Game Engine (game_engine.py / tower_defense_game.py): The actual game
3. Map Editor (map_editor.py): Visual map/path/decoration editor
4. Data Files (data/*.json): JSON files that store all game content

🚀 QUICK START:
--------------
1. INSTALLATION:
   - Run 'run_manager.bat' (installs requirements + starts manager)

2. CREATE GAME CONTENT:
   - Run 'python game_manager.py'
   - Create towers, enemies, bosses, maps, waves, effects
   - Everything saves instantly to data/*.json (also File > Save All, Ctrl+S)

3. DESIGN A MAP:
   - In Manager: Maps tab > "Launch Map Editor" (or 'python map_editor.py')
   - Editor keys: 1=Path, 2=Tower spot, 3=Decoration, 4=Obstacle
                  G=Auto spots, S=Save, L=Load, N=New map, Q=Quit

4. PLAY THE GAME:
   - Desktop (Pygame Ultra-VFX): Run 'python tower_defense_game.py' (or run_game.bat)
   - Web Edition (HTML5 Canvas Ultra-VFX): Run 'run_web.bat' (or 'python build_web.py --serve')
   - Publish to Web (itch.io / Netlify / Cloudflare Pages / GitHub Pages):
     Run 'python build_web.py' -> upload 'exports/web_release.zip' or the 'web/' folder!
   - Or click Tools > Test Game inside the Manager

🎮 GAME CONTROLS:
----------------
  1-8     : Select tower from shop (8 distinct towers)
  LMB     : Place tower / select placed tower / click UI buttons & breakable crates/crystals
  RMB     : Cancel placement / deselect
  W       : Start next wave
  A       : Toggle Auto-Wave ON / OFF
  U       : Upgrade selected tower
  X       : Sell selected tower
  T       : Cycle targeting mode (First / Strong / Weak / Close)
  C       : Fuse/Combine selected tower with nearby partner tower
  G       : Open Tower Combination Recipes Guide
  SPACE   : Pause / resume
  F       : Fast forward x1 / x2 / x4
  F11     : Toggle Fullscreen / Resizable Window mode
  M       : Open 50-Stage Campaign Selection screen (5 Chapters + Minimap Preview)
  N       : Next stage (after clearing a stage)
  R       : Restart
  ESC     : Open System / Pause Menu (Resume, Restart, Stage Select, Settings, Return to Start Screen, or Quit)

Also: python tower_defense_game.py --map stage_01  to start a specific stage (stage_01 to stage_50)
(or pick the map in the Manager and click Play)

📁 FOLDER STRUCTURE:
-------------------
- data/: JSON files storing all game content
  (towers, enemies, maps, waves, effects, combinations, bosses, settings)
- assets/: For images and sounds (optional)
- smoke_test.py / smoke_test_gui.py: Automated test scripts
  (run 'python smoke_test.py' and 'python smoke_test_gui.py')

🔧 FEATURES:
-----------
✓ Tower creation/editing with stats, effects and upgrade paths
✓ Enemy + Boss design (phases, special attacks, weaknesses)
✓ Visual map editor with path, tower spots, decorations
  - Click an existing object to select it, drag to move,
    E to change decoration type, DEL to delete
✓ Wave designer with boss waves (boss every 5 waves if no custom wave)
✓ Status effect system (burn, slow, stun, freeze, bleed, poison, shock)
✓ Tower shop, upgrades, selling, score, game over/restart
✓ Difficulty settings (Easy/Normal/Hard/Insane) from settings.json
✓ Map selection screen in-game (M key, 1-9, or click) + --map CLI arg
✓ Shape Editor: change shape/color/size of any tower, enemy or boss
  (circle / square / triangle / hexagon - with live preview)
✓ Bulk Effect Editor: toggle status effects for ALL towers in one window
✓ Export Game: creates a playable standalone folder in exports/<name>/
  with game code, data, assets, run.bat / run.sh and README

📝 NOTES:
--------
- Manager saves data in a format the engine fully understands
  (both nested "stats" objects and flat fields are supported)
- Default content is provided, so the game runs out of the box
- Test suite: python smoke_test.py && python smoke_test_gui.py
