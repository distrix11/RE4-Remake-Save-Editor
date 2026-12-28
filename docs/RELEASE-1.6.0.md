# RE4 Remake Save Editor v1.6.0

### Highlights
- **Equipped Weapon & Knife Selector**: choose which primary weapon/throwable and which knife are actively equipped right from the editor — via the **Equipped** dropdown bar under the Case toolbar, 1-click **Equip / Unequip** buttons in the Inventory list, and the 3D Attaché Case selected-item bar (syncs `EquipInfos`, `ActiveShortcutInfos`, and knife `ShortcutInfos` cleanly in-place with full Undo/Redo and pre-save diff; verified live in-game).
- **1-Click Unlock All Crafting Recipes**: adds every missing ammo, grenade, bolt, mine, and herb crafting recipe (`21` in Main Story / `16` in Separate Ways) so you can craft everything from Chapter 1 (verified live in-game).
- **Compare Two Save Slots**: new side-by-side comparison modal from the start screen, **More ▾** menu, and **Command Palette (`Ctrl+K`)** — compares chapter, difficulty, NG/NG+, play time, saves, Pesetas, Spinel, HP, equipped gear, DA rank, Castellans, Merchant requests, files, crafting recipes, run stats, challenge status, and full Case + Storage weapon upgrade lists.
- **Clear Slot Orange `NEW` Dots + Upgraded Profile `Fix orange dots`**: 1-click button to mark all unread in-slot `NEW` badges (items, shop, crafting) as seen, plus upgraded **Profile › Fix orange dots** (`data00-1.bin`) that now also clears unread **Tutorials** badges and cleans up dirty developer placeholder tutorial entries (`仮テクスチャー`).
- **14 Languages Updated**: all 24 new UI strings translated across all 14 locale packs (`693` keys each).

### Installation
- **All-in-One Windows archive (attached below):** extract anywhere and double-click `Start RE4 Save Editor.js`. Node.js is bundled inside — nothing to install, and 1-click in-app updates work automatically.
- **Nexus Mods script-only package:** requires [Node.js 20+ (LTS)](https://nodejs.org) installed once.

### Verification
- Automated test suite: **168 passed, 0 failed** (41 JS files syntax-checked, all 14 × 693 locale JSON files verified for key/placeholder/tag parity, plus live in-game verification of equipped weapon/knife switching, crafting recipes unlock, and tutorial NEW-dot/placeholder cleanup).
