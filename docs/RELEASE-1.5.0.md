# RE4 Remake Save Editor v1.5.0

### Highlights
- **14-Language Localization (Modular JSON Locales)**: full UI translations for **English**, **Русский**, **Magyar** (Hungarian), **Українська** (Ukrainian), **Español** (Spanish), **Português (Brasil)**, **Deutsch** (German), **Français** (French), **Polski** (Polish), **Italiano** (Italian), **简体中文** (Simplified Chinese), **日本語** (Japanese), **한국어** (Korean), and **Türkçe** (Turkish) — with automatic browser-language detection, native number/date formatting, and instant switching via **Settings › Language** or **Command Palette (`Ctrl+K`)**.
- **1-Click Max All Weapons (+ Exclusive, Case & Storage) & Full Restock (Boss Prep)**:
  - **Max all weapons + Exclusive**: upgrades every weapon in both your **Attaché Case** and **Storage** to max normal level (Lv. 5) and enables **Exclusive Upgrade** in a single Undo-able click.
  - **Full restock (HP + Armor + Knives + Ammo)**: heals all characters (Leon, Ashley, Ada), repairs body armor and all knives, and fills every ammo & gunpowder stack in one click (in **Overview › Player Health**, **Case actions**, and **Command Palette `Ctrl+K`**).
- **Batch SteamID Save Re-signer**: select or drag-and-drop **multiple `.bin` save files** at once (e.g. a full 100% Nexus Mods save pack with `data00-1.bin` + slots) to re-sign the whole pack in one step — either downloading all re-signed files in one `.zip` (`RE4-resigned-saves.zip`) or installing them directly into your save folder with automatic backup.
- **1-Click Full Save Folder Backup (`.zip`)**: new **Backup all (.zip)** button on the start screen, in **Settings**, and in **Command Palette (`Ctrl+K`)** downloads a timestamped `RE4-saves-backup-YYYY-MM-DD.zip` with your profile (`data00-1.bin`), autosave (`data000.bin`), and every slot.

### Installation
- **All-in-One Windows archive (attached below):** extract anywhere and double-click `Start RE4 Save Editor.js`. Node.js is bundled inside — nothing to install, and 1-click in-app updates work automatically.
- **Nexus Mods script-only package:** requires [Node.js 20+ (LTS)](https://nodejs.org) installed once.

### Verification
- Automated test suite: **163 passed, 0 failed** (41 JS files syntax-checked, all 14 × 669 locale JSON files verified for key/placeholder/tag parity, pure-JS ZIP round-trip, batch SteamID re-signer, full backup ZIP, max weapons + exclusive, and boss-prep restock verified on temporary save copies).
