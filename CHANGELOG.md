# Changelog

## 1.8.2
- **All 16 Clockwork Castellans can be broken** from the profile page: the figures of Chapters 5, 6 and 8 are added. This changes the figures in the levels for all slots at once; the progress marks stay on the **Playthrough** tab of a slot.
- **One gear button** for **Settings** and **About**: both are tabs of one window now, and About can also be opened from the search (`Ctrl+K`).
- **The same header in every theme**, in the style of Classic Herb.
- **Fixed: header buttons dropped to a second line** in some themes and languages. When the window is narrow, less important labels are hidden first.
- **Thanks to SiposMarci310** for reports and testing.

## 1.8.1
- **Fixed: names of outfits**. In 1.8.0 Leon's **Jacket**, **Shirt** and **Pinstripe** were mixed up, Ada's **blonde** and **green** hair were swapped, and Leon's Foam Mask was called Surgical Mask. Every name of Leon's and Ada's accessories is now matched with the menu of the game.
- **All accessories of Leon and Ada** can be chosen: added Flight Helmet and Surgical Mask for Leon, and Countess Set, Wolf Set, Cat Set, Bear Hat, Chicken Hat and Cute Bear Earring for Ada.
- **Fixed: "Unlock all" for accessories and costumes**. The game locked them again at the next start, because they were not marked as bought in the Extra Content Shop. Now they are, without spending CP. If you used these buttons before, press them once more.
- **Fixed: the "Leon (Pinstripe)" reward** unlocked the wrong costume.
- **Corrected**: the game keeps outfits after a restart. The wrong note about it and its button were removed.

## 1.8.0
- **Outfits**: a new block on the profile page (`data00-1.bin`) to choose the costumes and accessories of Leon, Ashley, Ada, Luis and Wesker. Only items unlocked in your profile are offered.
- **Clockwork Castellans in the levels**: the figures themselves can now be brought back after you broke them, for all slots at once, and 13 of the 16 can be broken from the editor. The figures of Chapters 5, 6 and 8 are not known to the editor yet.
- **Fixed: Castellan progress marks** were shifted by one chapter, so **Mark all 16** missed Chapter 16. The note next to them now says clearly what the marks do and what they do not.

## 1.7.1
- **Mercenaries, online leaderboards**: when you open the leaderboards, the game asks whether to send your results. The tab now says so and asks you to refuse with edited scores, and the editor asks once before it changes scores. The old note that edited scores are never uploaded is gone.
- **Mercenaries, score limit**: a score can be set up to 1,500,000 (enough for S++; it was 9,999,999), so edited scores stay away from the top of the leaderboards. Higher scores you already have are kept.

## 1.7.0
- **Charms on the attaché case**: choose the three charms that hang on the case right in the editor (**Charms & Gallery** tab). A charm you do not own yet is added to the inventory, and the bonus of every charm is written next to it.
- **Body armor**: its own bar next to the health on the **Overview** tab, with repair, an exact value and **Add body armor** when a slot has none.
- **Health bar** now runs to the most the game gives (2500) and shows how far the maximum can still go up.
- **New Playthrough tab**: S+ rank, challenges, run stats, adaptive difficulty, Merchant upgrade caps and Clockwork Castellans. The Overview is much shorter now.
- **Clearer window**: tabs in one row with an icon each, the inventory opens with the Case view (your choice is remembered), story files grouped by region, simpler hints without technical names.
- **Pictures**: every charm has its own 3D figure (33 new ones instead of 12 shared medals).
- **Fixed**: repairing worn-out body armor (or a worn-out knife) set the durability but left the "broken" mark of the game. Setting the durability by hand clears it too.
- **Fixed**: a deleted charm is taken off the case as well; a few labels that were still in English are translated.

## 1.6.1
- **Run stats**: pressing **Apply** no longer moves the deaths, damage and kills of all chapters into the current one. Totals you did not change are left alone, and a changed total keeps the history of the chapters.
- **Merge stacks**: ammo stacks above the normal maximum are no longer cut down to it.
- **Files › Reset all** no longer touches radio logs `#10001` and `#10002`: they are flags of the story itself.
- **Batch re-signer**: whole save packs work now (the old limit was about 18 MB of saves), and a pack that is too big gets a clear message.
- **Installing a re-signed or uploaded save**: a Separate Ways save can no longer be put into a main game slot (or the other way round), nor the profile into a slot. The editor asks before it drops unsaved edits of an open slot.
- **Compare saves**: the chapter and the Clockwork Castellans are shown correctly.
- **Case view**: Equip / Unequip is in the right-click menu of a weapon, knife or grenade.
- **Translations**: about 170 hints, questions and messages that were always in English are now translated into all 14 languages.
- Smaller fixes: missing texts in the "game is running" question of the re-signer, the count of the Extra Content Shop on the start screen, more time for the in-app update on slow connections.

## 1.6.0
- **Equipped Weapon & Knife Selector (`EquipInfos`)**: choose which primary weapon/throwable and which knife are actively equipped right from the editor — via the new **Equipped** dropdown bar under the Case toolbar, 1-click **Equip / Unequip** buttons in the Inventory list, and the 3D Attaché Case selected-item bar. Syncs `EquipInfos[0..1]`, `ActiveShortcutInfos[0]`, and knife `ShortcutInfos` cleanly in-place with full Undo/Redo and pre-save diff support (verified live in-game).
- **1-Click Unlock All Crafting Recipes**: adds every missing crafting recipe (Handgun / Shotgun / SMG / Rifle / Magnum Ammo, Bolts, Attachable Mines, Heavy & Flash Grenades, and all 10 Mixed Herb recipes — campaign-aware for Main Story `21` / Separate Ways `16`) straight into your save so you can craft everything from Chapter 1 (available in **Case actions**, **Overview**, and **Command Palette `Ctrl+K`**; verified live in-game).
- **Compare Two Save Slots (`Compare saves…`)**: new side-by-side comparison modal accessible from the start screen, **More ▾** menu, and **Command Palette (`Ctrl+K`)** — compares chapter, difficulty, NG/NG+, play time, saves, Pesetas, Spinel, HP, equipped gear, Dynamic Difficulty rank, Clockwork Castellans, Merchant requests, files, crafting recipes, run stats, challenge status, and full Case + Storage weapon upgrade lists with differences highlighted.
- **Clear Orange `NEW` Dots Inside Slot + Improved Profile `Fix orange dots`**:
  - New **Clear slot orange dots** button in **Case actions**, **Overview**, and **Command Palette (`Ctrl+K`)** marks all unread in-slot `NEW` badges (`NewMarkGuiManagerGameSaveData`: items, shop, crafting) as seen in one click.
  - Upgraded **Profile › Fix orange dots** (`data00-1.bin`) to also clear unread **Tutorials (`NewMarkRequest_RichTutorial`)** badges and automatically clean up any dirty developer placeholder tutorial entries (`仮テクスチャー` blank rows).
- **14 Languages Updated**: all 24 new UI strings translated across all 14 locale packs (`693` keys each).

### Details
- **Backend (`app/inventory.js`, `app/extras.js`, `app/server.js`)**:
  - Added `INV.equippedInfo`, `INV.setEquipped`, `INV.isKnifeItem`, `EXT.craftingRecipes`, `EXT.unlockAllRecipes`, `EXT.slotNewMarks`, `EXT.clearSlotNewMarks`, and `EXT.compareSnapshot`.
  - Added `POST /api/equip-weapon`, `POST /api/unlock-recipes`, `POST /api/clear-slot-newmarks`, and `POST /api/compare-slots`; registered all mutating routes (`equip-weapon`, `unlock-recipes`, `clear-slot-newmarks`, `boss-prep`) in `UNDOABLE`.
  - Expanded automated test suite (`tests/run.js`) to **168 passing checks** (0 failed).

## 1.5.0
- **14-Language Localization (Modular JSON Locales)**: expanded the editor from 2 languages to **14 full languages** with automatic browser-language detection (`navigator.languages`), native number/date formatting, and instant switching via **Settings › Language** or **Command Palette (`Ctrl+K`)**:
  - **English**, **Русский**, **Magyar** (Hungarian), **Українська** (Ukrainian), **Español** (Spanish), **Português (Brasil)**, **Deutsch** (German), **Français** (French), **Polski** (Polish), **Italiano** (Italian), **简体中文** (Simplified Chinese), **日本語** (Japanese), **한국어** (Korean), and **Türkçe** (Turkish).
  - Translations live in modular `app/public/locales/<code>.json` files (`669` keys each) loaded on demand with automatic English fallback and strict CI verification of key parity, `{placeholder}` tokens, and inline HTML tags.
- **1-Click Max All Weapons (+ Exclusive, Case & Storage) & Full Restock (Boss Prep)**:
  - **Max all weapons + Exclusive**: upgrades every weapon in both your **Attaché Case** and **Storage** to max normal level (Lv. 5) and enables its **Exclusive Upgrade** in a single Undo-able click.
  - **Full restock (HP + Armor + Knives + Ammo)**: heals every character (Leon, Ashley, Ada), repairs body armor and all knives, and tops up every ammo & gunpowder stack in one click (available in **Overview › Player Health**, **Case actions**, and **Command Palette `Ctrl+K`**).
- **Batch SteamID Save Re-signer**: drag-and-drop or select **multiple `.bin` save files** at once (such as a full 100% Nexus Mods save pack with `data00-1.bin` + slots) to re-sign the whole pack in one step — either downloading all re-signed files in a single `.zip` (`RE4-resigned-saves.zip`) or installing them directly into your save folder with automatic backup.
- **1-Click Full Save Folder Backup (`.zip`)**: new **Backup all (.zip)** button on the start screen, in **Settings**, and in **Command Palette (`Ctrl+K`)** downloads a timestamped `RE4-saves-backup-YYYY-MM-DD.zip` containing your profile (`data00-1.bin`), autosave (`data000.bin`), and every slot (powered by a zero-dependency pure-JS ZIP builder in `app/zip.js`).

### Details
- **Localization architecture** (`app/public/i18n.js`, `app/public/locales/*.json`, `app/public/index.html`, `app/public/extras.js`, `app/public/app.js`, `app/server.js`):
  - Extracted `en.json` and `ru.json` + moved 16 radio log labels from `extras.js` into locale JSONs; added 12 new locale packs (`hu`, `uk`, `es`, `pt-BR`, `de`, `fr`, `pl`, `it`, `zh-CN`, `ja`, `ko`, `tr`) with 669 keys each.
  - Added `.json` MIME type in `app/server.js` and `I18N.ready` gating before initial start-screen render so the UI opens directly in the detected language without flashing English.
- **Backend & tests** (`app/zip.js`, `app/inventory.js`, `app/server.js`, `app/public/features.js`, `app/public/extras.js`, `app/public/settings.js`, `tests/run.js`):
  - Added `app/zip.js` (zero-dependency Store ZIP + IEEE CRC-32 + UTF-8 filenames), `POST /api/boss-prep`, `POST /api/resign-batch`, `GET /api/export-all-zip`, and `{ exclusive, includeStorage }` support on `POST /api/upgrade-weapons`.
  - Expanded automated test suite (`tests/run.js`) to **163 passing checks** (0 failed).

## 1.4.2
- **Fixed permanent glowing orange `NEW` dot on the Main Story `Extras` menu after "Unlock & buy all"**: verified live in-game that buying Separate Ways accessories via the Profile Unlocker caused `re4.exe` on startup to insert unchecked `NewMarkRequest_ExShopAccessoryCommon` entries (`AccessoryId` `2010`, `2012`, `2013`, `_Category = 20`, `_IsChecked = 0`) that cannot be cleared from the Main Story `Extras` menu — and previous bulk unlockers also flipped unused `*End` sentinels, unused dev costume/accessory slots, and unowned Deluxe DLC entries.
- **Preventive & 1-click repair in Profile Unlocker (`data00-1.bin`)**:
  - Bulk **Extra Content Shop**, **Costumes**, and **Accessories** unlockers now touch ONLY real earnable entries (`265` ExShop items, `11` costumes, `34` accessories — skipping `*End` sentinels, unused placeholders, and unowned Deluxe DLC).
  - Automatically pre-registers checked (`_IsChecked = 1`) `NewMarkRequest_ExShopAccessoryCommon` (`_Category = 20`) and `NewMarkRequest_ExShopCostumeCommon` (`_Category = 30`) entries in `NewMarkGuiManagerSystemSaveData.Requests` so the orange dot never appears on startup.
  - Added a 1-click **Fix orange dots** button in **Profile Unlocker (`data00-1.bin`)** to immediately cure profiles already affected by `v1.3.0–1.4.1`.

### Details
- **Profile Unlocker & NEW-mark hygiene** (`app/extras.js`, `app/public/extras.js`, `app/public/i18n.js`, `tests/run.js`):
  - Added exact whitelists (`VALID_EXSHOP_IDS`, `VALID_COSTUME_IDS`, `VALID_ACCESSORY_IDS`) and `clearProfileNewMarks()` + `ensureCheckedNewMarks()` (inserting missing checked `NewMarkRequest_ExShopAccessoryCommon` / `NewMarkRequest_ExShopCostumeCommon` objects into `NewMarkGuiManagerSystemSaveData.Requests` via `serialize()`).
  - Verified live in-game that clearing `2010 / 2012 / 2013` removes the stuck orange dot on `Extras` immediately, and verified automated suite (**142 passed, 0 failed**).

## 1.4.1
- **Unlock All Mercenaries Characters, Stages & Rewards (Before Even Playing!)**: upgraded the **Mercenaries** tab in `data00-1.bin` to directly edit `InfoSaveData` (`UnlockCharaKinds`, `UnlockStageKinds`, `DispNewCharaKinds`, `DispNewStageKinds`), Extra Content Shop, and `GuiCostumeManager`:
  - One-click **Unlock All Characters, Stages & Rewards** (unlocks all 8 characters — Leon, Leon Pinstripe, Luis, Krauser, HUNK, Ada, Ada Dress, Wesker — all 4 stages — Village, Castle, Island, The Docks — plus **Handcannon**, **Leon R.P.D. Uniform**, and all 5 **Mercenaries Figures**).
  - Separate **Unlock All Characters (8/8) & Stages (4/4)** and **Unlock All Mercenaries Rewards** buttons, plus **individual character & stage toggle chips** (works without faking high scores if you want to play Mercenaries legitimately with the full roster unlocked!).
  - Works even on brand-new profiles where the `HighScores` table has not been created by the game yet.
  - Bulk rank presets (**All 32 → S+**, **All 32 → S++**, **Unlock Handcannon**) now also automatically unlock the corresponding characters, stages, and Extra Content rewards (syncing both `GuiCostume` `300` and `301` for Leon's R.P.D. Uniform).

### Details
- **Mercenaries roster & rewards** (`app/extras.js`, `app/public/extras.js`, `app/public/i18n.js`, `tests/run.js`):
  - Resizes `AdditionalManager.SystemSaveData.SaveData.InfoSaveData.UnlockCharaKinds`, `UnlockStageKinds`, `DispNewCharaKinds`, and `DispNewStageKinds` cleanly via `serialize()` (0 physics blobs in `data00-1.bin`, full Undo/Redo and pre-save diff support).
  - Syncs `ExShopBonusID` `7` (Handcannon), `424` (`CP12_Costume00` — Leon R.P.D. Uniform + `GuiCostumeManager` `300` & `301`), and `426..430` (Mercenaries figures).
  - Added automated test coverage in `tests/run.js` (**142 passed, 0 failed**).

## 1.4.0
- **Challenge Run Tracker & Fixer + Run Stats Editor**: live tracker on every slot's Overview tab for **Frugalist** (no healing), **Minimalist** (pistols & knives only), **Silent Stranger** (no Merchant talk), and **Professional Agent** (no bonus weapons) — plus the 3 mirror **Separate Ways** challenges (*No Herbs, No Problem*, *Enough to Get the Job Done*, *No Time to Shop*) — with one-click reset of failed flags/counters and a **Run Stats Editor** for **Deaths**, **Damage Taken**, **Kills**, and **Accuracy %** (`0 Deaths`, `0 Damage`, `100% Accuracy`).
- **New Game ↔ New Game+ (`Playthrough`) Switcher**: directly inside the **S+ Rank Tracker**, convert a **New Game+** slot into **New Game (Playthrough #1)** (clearing `CampaignManager._ClearedCampaignGuids` and updating the slot subtitle) so the playthrough becomes eligible for **S+ rank** (Cat Ears, Chicken Hat, etc.), or toggle back to NG+.
- **The Mercenaries Editor (`data00-1.bin`)**: new dedicated **Mercenaries** tab in your Profile with an interactive **4 stages × 8 characters** matrix (Village, Castle, Island, The Docks × Leon, Leon Pinstripe, Luis, Krauser, HUNK, Ada, Ada Dress, Wesker), custom per-cell Rank / High Score / Max Combo editing, and one-click presets (**All 32 → S+ for R.P.D. Leon**, **All 32 → S++**, **Unlock Handcannon 3× S**) that preserve higher existing scores. (Corrected in 1.7.1: the game can offer to send edited scores to the online leaderboards; refuse it.)
- **Selective Profile Rewards Unlocker (`data00-1.bin`)**: pick and unlock/purchase (or lock) **20 individual key rewards** — Cat Ears, Chicken Hat, Gas Mask, Deer Antlers, Wolf Tail, Chicago Sweeper, Handcannon, Primal Knife, Ashley Armor, Leon Pinstripe, Leon R.P.D. Uniform, Professional mode, and all Separate Ways bonus weapons & perk sets — with category filters, search, and automatic `GuiCostumeManager` sync, without unlocking the entire Extra Content Shop.
- **Command Palette (`Ctrl+K`), Custom Slot Notes & "Merchant Flame" Theme**: press **`Ctrl+K`** (or click **Search** in the header) to jump to any tab, slot, item/weapon, theme, language, or quick action; add custom local notes/labels to start-screen slot cards and the slot dropdown; and enjoy the new **Merchant Flame** purple-and-gold theme in Settings.
- **One-Click In-App Auto-Updater (GitHub All-in-One Build)**: when a newer release is available on GitHub, all-in-one users can click **Update now** in the update banner or About dialog to download the official release zip, swap code cleanly while preserving `app/config.json`, `backup/`, `runtime/`, and `icons/user/`, and automatically restart the editor (excluded from the Nexus Mods script-only build for full Nexus compliance).

### Details
- **Backend (`app/extras.js`, `app/server.js`, `app/self-update.js`, `app/updater.js`)**:
  - `POST /api/challenge-fix` (`GameRecordManager.GameSaveData.GameSaveRecordList` entries `8..11` Main Story / `20..22` Separate Ways), `POST /api/run-stats` (`GameStatsManager.GameSaveData`), `POST /api/playthrough` (`CampaignManager.GameData._MainCampaignGameClearInfo._ClearedCampaignGuids` structural rebuild + fixed-length UTF-16 trailer digit sync), `POST /api/mercenaries` (`AdditionalManager.SystemSaveData.SaveData.ResultSaveData.HighScores` 4×8 fixed array), and `POST /api/profile-reward` (`SaveRecordExShopList` + linked `GuiCostumeManager` sync) — all integrated with `Undo / Redo` and pre-save diff summaries.
  - `POST /api/update-install` powered by `app/self-update.js` (bundled only in `-windows-allinone.zip`, stripped from `-nexus.zip` by `scripts/make-dist.js`).
- **Frontend (`app/public/extras.js`, `app/public/app.js`, `app/public/index.html`, `app/public/settings.js`, `app/public/about.js`, `app/public/i18n.js`, `app/public/icons.js`)**:
  - Full English and Russian localization (`620` keys per language, zero duplicates).
  - Expanded automated test suite (`tests/run.js`) to **141 passing checks** across offline safety checks and temporary copies of real saves.

## 1.3.0
- **SteamID Save Re-signer (Account Transfer)**: import any `.bin` save file from another Steam account (e.g. downloaded from Nexus Mods) and re-sign it to your own Steam account — or re-sign your save for a friend. Accepts SteamID64, Steam3 account ID, or `[U:1:...]` format, preserves DSSS container headers, verifies decryption/re-encryption, and lets you either download the re-signed `.bin` or install it straight into any slot (with automatic slot retargeting and backup).
- **Profile Unlocker (`data00-1.bin`)**: unlock and purchase all **Extra Content Shop** items (`433`), unlock all **Costumes (`29`) & Accessories (`48`)** (Cat Ears, Chicken Hat, Gas Mask, Armor Ashley, etc.), unlock **Main Story & Separate Ways Challenges**, and set **Profile Shooting Gallery** S-ranks + skulls in place.
- **Charms & Shooting Gallery tab**: new dedicated slot tab showing your 3 equipped charms, live **LotteryTable** gacha seeds & pull counts, quick **+10 Silver / Gold Tokens**, searchable **32-charm collection** with one-click **Add all missing charms** (skipping paid DLC charms automatically), and full **12-stage Shooting Gallery** (`1-A`–`4-C`) controls (**Unlock all**, **All S-Rank + Skulls**, per-stage controls).
- **Player Health (HP / Max HP), Dynamic Difficulty (DA), Clockwork Castellans & Merchant Lv. 5**: edit Leon / Ashley / Ada current & max HP (`Full heal` / `Max 2500`), view and tune hidden **Dynamic Difficulty (`GameRank` AP / IP, Rank 1–11)** with presets, track & toggle all **16 Clockwork Castellans** across Chapters 1–16, and unlock **Merchant Lv. 5 upgrade caps** early.
- **Readable Files tab, Case Loadout presets (`.json`), and full Autosave (`data000.bin`) support**: added EN/RU titles for all 15 Main Story radio logs, 19+7 Merchant requests, and story file regions (Village / Castle / Island / Separate Ways); added **Export / Import loadout (`.json`)** in Case tools; and promoted **`data000.bin` (Autosave)** to a full editable slot.

### Details
- **New backend & UI modules** (`app/extras.js`, `app/public/extras.js`, `app/server.js`, `app/public/app.js`, `app/public/features.js`, `app/public/i18n.js`, `app/public/index.html`, `app/public/icons.js`):
  - `POST /api/resign`: pure-JS SteamID64/Steam3 re-signer using `LIME.unpack` / `LIME.pack` with `headerWord3` preservation, round-trip verification, and optional slot installation with `retargetSlot`.
  - `POST /api/health`, `POST /api/game-rank`, `POST /api/castellans`, `POST /api/gallery`, `POST /api/charms-add-all`, `POST /api/merchant-upgrades`, `POST /api/profile-unlocks`, `POST /api/loadout-export`, `POST /api/loadout-import` — all undoable via `Ctrl+Z` / `Ctrl+Y` and listed in the pre-save **What will be written** summary.
  - `Extra Content Shop → Unlock & buy all` automatically syncs `GuiCostumeManager` costumes & accessories so RE4 Remake keeps all unlocked shop costumes/accessories persistent on startup.
  - Expanded automated test suite (`tests/run.js`) to 132 checks covering every new feature on temporary copies of real saves.

## 1.2.5
- **Fixed `"Head for the Lake"` objective bug at the start of Chapter 1 (`#10002` / Hunnigan #2)**: verified in-game on a fresh Chapter 1 save that **`#10002` (`Comms Log: Hunnigan #2`, `RadioEnd00` bit `2`)** also immediately advances Chapter 1's objective to **"Head for the Lake"** even when `#10001` is locked — while all other 105 files (all 73 story files, 19 request notes, and `#10003..#10015` Hunnigan #3–10 / Luis / Ada) keep Chapter 1's objective and Hunter's Lodge completely intact.
- **Cleaner radio unlocking & complete 1-click Chapter 1 repair**: Main Story radio logs (`#10002..#10015`) now write only `RadioEnd00` (verified in-game as sufficient to display them without touching `RadioStart00` / `RadioInitialVoiceStart00`), both `#10001` and `#10002` are protected on Chapter 1 saves, and the **Fix Ch. 1** button now resets both `#10001` and `#10002` (plus leftover `RadioStart00` / `RadioInitialVoiceStart00` / `IsEscapeHouseEventFlag`) in one click.

### Details
- **Files & documents** (`app/inventory.js`, `app/public/app.js`, `app/public/i18n.js`):
  - Verified live in-game on Chapter 1 (`00:00:34`) that `RadioEnd00` alone displays Main Story radio logs (`#10003..#10015`) in **Documents → Comms**, and that `RadioEnd00` bit `2` (`#10002`, *Comms Log: Hunnigan #2*) is the exact bit that switches Chapter 1's objective to *"Head for the Lake"*.
  - Protected both `#10001` (before Hunter's Lodge) and `#10002` (on Chapter 1) from being unlocked early; added dedicated `repair-ch1` action wired to the **Fix Ch. 1** button to reset both flags (and clean up `RadioStart00`, `RadioInitialVoiceStart00`, and leftover `IsEscapeHouseEventFlag`) in one click.
  - Updated `tests/run.js` to verify `#10001` + `#10002` Chapter 1 protection and `repair-ch1`.

## 1.2.4
- **Fixed Chapter 1 forest/house bug & added 1-click Chapter 1 repair**: fixed a flaw in `v1.2.3`'s Chapter 1 guard where a leftover `IsEscapeHouseEventFlag = 1` from `v1.2.2` bypassed the safety check and flipped `EventTimelineEnd00` bit `155` early. The guard now checks only genuine game flags (`System00` bit 2 and `EventTimelineStart00` bit 155), blocks unlocking `#10001` before leaving the Hunter's Lodge, and offers a **Fix Ch. 1 (Lock)** button if `#10001` was already unlocked early on a Chapter 1 save (clearing both `EventTimelineEnd00` bit 155 and any leftover `IsEscapeHouseEventFlag`).

### Details
- **Files & documents** (`app/inventory.js`, `app/public/app.js`, `app/public/i18n.js`):
  - `isBeforeHuntersLodge()` now ignores `FileManager.GameSaveData.IsEscapeHouseEventFlag` (which `v1.2.2` wrote on Chapter 1 saves) and checks only `System00` bit `2` (Chapter 2+) and `EventTimelineStart00` bit `155` (Hunter's Lodge cutscene genuinely started in-game).
  - Blocked unlocking `#10001` (`Comms Log: Hunnigan #1`) on pre-Hunter's-Lodge Chapter 1 saves completely so the beginning of Chapter 1 (forest & Hunter's Lodge) can never be bugged.
  - Added automatic detection (`storyRiskUnlocked`) and a prominent **Fix Ch. 1 (Lock)** repair banner/button for Chapter 1 saves that were already affected by `v1.2.3`, clearing both `EventTimelineEnd00` bit `155` and any leftover `IsEscapeHouseEventFlag`.
  - Updated `tests/run.js` to test leftover `IsEscapeHouseEventFlag = 1` from `v1.2.2`, blocked early `#10001` unlock, and 1-click repair of bugged Chapter 1 saves.

## 1.2.3
- **True fix for Comms Log: Hunnigan #1 (`#10001`) + Chapter 1 safety guard**: verified in-game that `#10001` (*"Roost, this is Condor One"*) is actually controlled by `EventTimelineEnd00` bit `155` (Hunter's Lodge upstairs cutscene), not `IsEscapeHouseEventFlag`. Removed the incorrect `IsEscapeHouseEventFlag` write and added an automatic Chapter 1 guard: on early Chapter 1 saves before leaving the Hunter's Lodge, **Unlock all** skips `#10001` so it won't skip the basement enemy or jump your objective to the lake — while still letting you unlock `#10001` manually with a clear warning if you want it early.
- **Clearer service-file labels**: renamed `data00-1.bin` to **Profile & settings** and `data000.bin` to **Autosave (service)** in the slot selector (EN / RU).

### Details
- **Files & documents** (`app/inventory.js`, `app/public/app.js`, `app/public/i18n.js`, `app/public/icons.js`):
  - Re-bound `DocumentID 10001` (*Comms Log: Hunnigan #1*) from `FileManager.GameSaveData.IsEscapeHouseEventFlag` to `ScenarioFlagManager.SaveData` → `EventTimelineEnd00` bit `155` (`Flags[4]` mask `0x08000000`), verified live in-game on both Chapter 9 and Chapter 1 saves.
  - Added `isBeforeHuntersLodge()` safety detection (`System00` bit 2 = `0` and `IsEscapeHouseEventFlag` = `0`): on pre-Hunter's-Lodge Chapter 1 saves, **Unlock all** skips `#10001` with a clear banner and toast, while the `#10001` row displays a `Story cutscene` badge and a confirmation warning modal if clicked manually.
  - Localized the `data00-1.bin` (**Profile & settings**) and `data000.bin` (**Autosave (service)**) labels in `slotTitle()`.
  - Added automated test coverage in `tests/run.js` verifying the Chapter 1 pre-Hunter's-Lodge safety guard (`skippedStoryRisk === 1` on `unlock-all`, manual `toggle` unlocks `#10001`).

## 1.2.2
- **Fixed Comms Log: Hunnigan #1 (`#10001`)**: mapped `#10001` to `FileManager.GameSaveData.IsEscapeHouseEventFlag` (where RE4 Remake actually stores it) and added `RadioInitialVoiceStart00` / `AO_RadioInitialVoiceStart00` when unlocking radio logs so all 15 Main Story comms (Hunnigan 1–10, Luis 1–2, Ada 1–3) unlock reliably even on early Chapter 1 saves.
- **Improved Files tab UX**: made **Unlock all files, radio & notes** the primary one-click button (unlocking Village/Castle/Island files, all radio comms, and all Merchant request notes together), kept **Unlock story files only** alongside it, and added a note explaining that the game reveals the Castle tab from Chapter 7 and Island tab from Chapter 13.

### Details
- **Files & documents** (`app/inventory.js`, `app/public/app.js`, `app/public/i18n.js`):
  - Bound `DocumentID 10001` (*Comms Log: Hunnigan #1*) to `FileManager.GameSaveData.IsEscapeHouseEventFlag` so unlocking or toggling `#10001` works on any save (including Chapter 1 saves prior to escaping the Hunter's Lodge) and reports accurate counts (`15 / 15` instead of `14 / 15`).
  - Radio unlock/lock now also updates `RadioInitialVoiceStart00` / `AO_RadioInitialVoiceStart00` alongside `RadioStart00` and `RadioEnd00`.
  - Promoted **Unlock all files, radio & notes** to the primary button on the **Files** tab; clarified region-tab chapter visibility in both EN and RU.
  - Updated `tests/run.js` to explicitly verify `#10001` (`IsEscapeHouseEventFlag`) read, toggle, diff, and Undo.

## 1.2.1
- **Unlock all files & documents**: new **Files** tab on every save slot (Main Story and Separate Ways) to view and unlock **Story files** (Village / Castle / Island), **Radio logs**, and **Merchant request notes** — with one-click **Unlock all story files**, **Unlock all (+ radio & notes)**, **Reset all**, category/status filters, and individual toggles.
- **Safe in-place bitfield patching**: reads each slot's exact campaign `DocumentID` list from `FileManager.GameSaveData.FileStatusData` and updates the slot's scenario bitfields (`File00` / `AO_File00`, `RadioStart00` / `AO_RadioStart00`, `QuestFile00` / `AO_QuestFile00`, plus `AdditionalFileManager`) in place with full **Undo / Redo**, pre-save diff, and cleared `_IsNew` badges.

### Details
- **Files & documents** (`app/inventory.js`, `app/server.js`, `app/public/app.js`):
  - Reads valid campaign `DocumentID`s directly from `FileManager.GameSaveData.FileStatusData` (73 story files, 15 radio logs, and 19 request notes in Main Story; 24 story files, 16 radio logs, and 7 request notes in Separate Ways).
  - Patches `ScenarioFlagManager.SaveData` bitfields (`File00` / `FileRead00`, `AO_File00` / `AO_FileRead00`, `RadioStart00` / `RadioEnd00`, `AO_RadioStart00` / `AO_RadioEnd00`, `QuestFile00` / `QuestFileRead00`, `AO_QuestFile00` / `AO_QuestFileRead00`) and `AdditionalFileManager.SaveData.FileSaveDatas` in place without changing file structure.
  - Clears `_IsNew` when toggling/unlocking so newly unlocked files do not spam yellow "NEW" indicators in-game.
  - Added full English and Russian (`EN` / `RU`) localization strings and automated tests for both Main Story and Separate Ways slots in `tests/run.js`.

## 1.2.0
- **Profile & Extra Content editor (`data00-1.bin`)**: new start-screen Profile card with live stats and a dedicated **Profile** tab to edit **Extra Content Shop Points (CP)** (`+1,000` / `+10,000` / `+50,000`) and view Challenges, Extra Content Shop, and campaign clear progress.
- **Unlock all tutorial lessons**: dedicated **Tutorials** tab for `data00-1.bin` (`Unlock all tutorial lessons`, `Reset all`, filters, and individual toggles) plus per-slot HUD popup tracking — automatically skips verified unused/placeholder dev entries (`0x7250A098`, `0xAA10AE5E`, `0xFE3B0F5B`) so blank placeholder rows never appear in-game.
- **Slot QoL (Armor, Difficulty, Time & Saves)**: **Repair body armor** in Case tools (restores Body Armor durability to 1000), **Difficulty** switcher (`Assisted` / `Standard` / `Hardcore` / `Professional`) on Overview, and inline **Play time** & **Save count** editors inside the **S+ Rank Tracker** (with chapter-sum sync).
- **Full English / Russian localization**: translated all remaining modals, dialogs, banners, Settings, About, Backups, Achievements, and Treasures screens.
- **Safe service-file saving**: preserves the DSSS container header word (`0x0C`) on `data00-1.bin` and `data000.bin`, with full Undo/Redo, pre-save diff, and automatic backups.

### Details
- **Profile editor (`data00-1.bin`)**:
  - Start screen displays a dedicated **Profile & Extra Content (`data00-1.bin`)** card showing current CP balance, tutorial lesson count, total completed Challenges, and Extra Content Shop progress.
  - **Profile** tab edits `GameRecordManager.SaveData._ExPoint` (**CP**, `0..9,999,999`) with quick increment buttons and shows read-only progress metrics for Main Story Challenges, Separate Ways Challenges, Extra Content Shop unlocked/purchased items, and campaign clears.
  - `LIME.pack` now preserves DSSS header word 3 (e.g. `0x237` on `data00-1.bin`, `0x24E` on `data000.bin`) on save and checkpoint creation; external file change polling now covers service files too.
- **Tutorial lessons**:
  - **Tutorials** tab on `data00-1.bin` manages `TutorialManager.SystemSaveData.RichTutorialDispSaveData` in place (`Unlock all tutorial lessons`, `Reset all`, `All / Locked / Unlocked` filters, per-entry toggle).
  - Automatically skips and cleans up 3 verified unused/cut placeholder entries (`0x7250A098` sentinel, plus cut dev entries `0xAA10AE5E` and `0xFE3B0F5B` that otherwise show blank placeholder rows in-game).
  - Slot **Overview** tab displays a two-column **Tutorials** card separating **Profile tutorial lessons (`data00-1.bin`)** from **Slot HUD popups (`TutorialDispSaveData`)** with one-click actions for each.
- **Slot QoL**:
  - **Case tools > Repair body armor**: locates `Body Armor` (`124001600`) in `UniqueInventorySaveData` and restores durability to `1000`.
  - **Difficulty switcher**: changes `CampaignManager.GameData._CurrentDifficulty` (`10` Assisted, `20` Standard, `30` Hardcore, `40` Professional) directly from Overview.
  - **Play time & Save count editors**: inline controls inside the **S+ Rank Tracker** update `GameClock.GameSaveData._GameElapsedTime` and `CampaignManager.GameData._SaveCount` and trim chapter history sums if needed so in-game results and the tracker stay in sync.
  - All new actions support **Undo / Redo** and are listed in the pre-save **What will be written** summary.
- **Localization & tests**:
  - Completed English and Russian (`EN` / `RU`) translations across all remaining dialogs, banners, About, Settings, Backups, Restore, Copy slot, Achievements, and Treasures views.
  - Expanded `tests/run.js` with offline and real-save integration checks for header word preservation, profile summary, CP editing, tutorial unlocking/filtering/cleanup, body armor repair, difficulty switching, play time, and save count editing.

## 1.1.0
- **Dark RE4 Remake & Winter themes**: new obsidian/crimson RE4 Remake look, an automatic **Winter** theme (Dec–Feb) with falling snowflakes and snow-capped buttons, and a Theme switcher in Settings (`Auto` / `RE4 Remake` / `Winter` / `Classic Herb`).
- **Upgraded 3D icons**: brushed gunmetal, walnut wood grain and studio rim-lighting for all weapons, multi-faceted round/square gemstones, and a new tactical Body Armor vest.
- **Case view upgrades**: floating RE4 tooltips, **R** rotates while dragging, drag-and-drop **swap & stack merge**, **EQ** badges and linked attachment highlighting, loaded ammo / knife durability / exclusive `★` indicators, case occupancy counter, and always-visible Add buttons.
- **Overview tab & S+ Rank Tracker**: slot stats and S+ time/save limit progress right alongside Pesetas and Spinel, plus **Redo** (`Ctrl+Y` / `Ctrl+Shift+Z`) and one-click return to the start screen.
- **Treasures & Merchant requests**: exact Merchant sell price calculator with **Best value** / **Best gems for all treasures**, 3D treasure icons, quest filters, and one-click **Add item** buttons for item hand-in requests.
- **Named checkpoints, Merge stacks & QoL**: **More > Save checkpoint…** (kept during backup cleanup), slot filter in Backup Manager, drag-and-drop `.bin` restore, **Merge partial stacks**, optional WebAudio UI sounds, and **English / Russian** language switcher in Settings.

### Details
- **Themes**: new dark **RE4 Remake** look (obsidian charcoal, crimson accents, antique gold, serif headings), an automatic **Winter** theme (enabled Dec–Feb in `Auto` mode, or selectable anytime) with gentle falling canvas snowflakes and frosted snow caps on buttons and cards, plus the original **Classic Herb** olive theme in Settings > Theme.
- **3D Icon renderer** (`scripts/icon-render`): upgraded weapon studio lighting with cool steel rim-light and procedural brushed steel, oiled walnut wood, and stippled polymer textures across all 33 weapon models; rebuilt gemstones with `MeshPhysicalMaterial` clearcoat and round vs. square cuts matching in-game socket shapes; replaced Body Armor with a detailed ballistic plate carrier vest; regenerated README banners and icon gallery.
- **Case view**:
  - Floating RE4-styled hover tooltips showing stats, upgrades, quick slot, equipped status, and fitted attachments.
  - Press **R** while dragging an item to rotate it live in flight; drag a partial ammo/gunpowder stack onto a matching stack to merge, or drag one item onto another to swap places.
  - Equipped weapons and knives display an `EQ` badge; hovering or selecting a weapon highlights its fitted attachments in the case (and vice versa).
  - Case cells show loaded ammo on guns, a color-coded durability bar on knives, and a gold `★` on weapons with the exclusive upgrade.
  - Clicking empty foam deselects the item; selection updates only the inspector panel without rebuilding the 3D case DOM; inspector uses a clean 2-row layout; `+ Add weapon…` and `+ Add item` stay visible next to `Sort` along with the case occupancy counter.
- **Overview & navigation**: expanded the first tab into **Overview** with slot metrics and an **S+ Rank Tracker** (main campaign and Separate Ways limits, NG+ notice); added **Redo** (`Ctrl+Y` / `Ctrl+Shift+Z`); clicking the header title returns to the start screen (with unsaved-changes confirmation).
- **Inventory, Treasures & Requests**:
  - Consolidated the Inventory top controls with a compact `Case tools ▾` menu and added **Merge partial stacks** plus a rotation fallback pass in **Sort** for densely packed cases.
  - Weapon rows in the List view show compact upgrade summaries (`4/4/4/4 ★`) and `EQ` badges; renaming an item now uses a custom styled dialog instead of native `prompt()`.
  - Gem sockets display live Merchant sell price with RE4R color combo multipliers (`×1.1`–`×2.0`) plus **Best value** and **Best gems for all treasures** auto-fill; the Treasures tab shows total inventory sell value and 3D icons.
  - Merchant requests tab adds `All / Incomplete / Completed` filters, remaining Spinel counter, one-click **Add item** buttons for item hand-ins, and updated description text.
- **Backups, audio & localization**:
  - **More > Save checkpoint…** saves named snapshots in `backup/snapshots/` that are protected from automatic cleanup; Backup Manager adds a per-slot filter; Restore modal accepts drag-and-drop `.bin` files.
  - Added optional procedural WebAudio micro-sounds (Settings > Sounds) and an English / Russian UI language selector (Settings > Language) with system-locale date/number formatting.
- **Bug fixes & hardening**:
  - Pre-save change summary (`What will be written`) now reports case skin changes, treasure gem socket edits, and Storage moves/upgrades.
  - Fixed rapid-click race condition on `+10,000` / `+100,000` money buttons and waited for pending field saves on `Ctrl+S`.
  - Fixed duplicate `loadSummaries()` call in Settings, duplicate Node version check in `launcher.js`, and missing `Assisted` / `Hardcore` labels in `achievements.js`.
  - Hardened local server with `POST` `Origin` verification, strict static file path checks, and `req.on('error')` handling.

## 1.0.2
- **Quick slots (keys 1-8)**: the Case view shows the quick slot of each weapon in its corner, as the game does; choose the quick slot of the selected weapon or grenade, or take it off.
- A save that cannot be read now says so clearly, with what to do.
- The search of the Advanced tab says when only the first 150 results are shown.

### Details
- **Quick slots** (keys 1-8): the Case view shows the quick slot of each weapon in its corner, as the game does, and the selected weapon or grenade can be put on a quick slot (or taken off it). What was on that key moves off it. Mapped from saves where the game had all eight set, for Leon and Ada.
- A save that cannot be read (a damaged file, or a game update that changed the format) now gives a clear message with what to do, instead of "resync failed"; a failed check before a write says that nothing was written.
- The search of the Advanced tab says when only the first 150 results are shown.

## 1.0.1
- **Fixed: weapon upgrades that did not stick.** For the Rifle SR M1903 of Separate Ways, the Broken Butterfly, the Riot Gun, the Striker, the Skull Shaker, the Bolt Thrower and the W-870s the game reset every upgrade after an edit. Their levels are now written where the game keeps them (checked in the game), and a weapon written by 1.0.0 is repaired the next time it is upgraded.
- **Reset upgrades** in the Case view: in the bar of the selected weapon and in its right-click menu.

### Details
- **Fixed**: the same for the **Broken Butterfly**, **Riot Gun**, **Striker**, **Skull Shaker** and **Bolt Thrower** (checked in saves where the game bought the upgrades), and for the **W-870** and the **Sawed-off W-870** (pump-action shotguns like the Riot Gun): their reload level, and for some the fire rate, is kept in other fields, so the game reset their upgrades.
- **Reset upgrades** in the Case view too: in the bar of the selected weapon and in its right-click menu.
- **Fixed**: upgrading the Rifle SR M1903 of Separate Ways had no effect: the game reset all its upgrades (issue #1). Its reload and fire-rate levels are kept in other fields than usual, as for the M1903 of the main game; the editor now writes those, and corrects a weapon an older version wrote wrongly.

## 1.0.0
- **Stable release**: every feature of the pre-releases was checked in the game, from start to end (the checklist is in docs/TESTING.md).
- **Merchant requests**: all 26 names are confirmed.
- **Item sizes** checked in the game; **Blast Arrows** can be added in Separate Ways.
- **New pictures** for the rocket launchers, the Killer7 and the Chicago Sweeper, closer to the game.

### Details
- New pictures: the three rocket launchers (flared back, wooden heat guard, two grips, a green or red cone warhead; the Infinite one has brass bands), the Killer7 (a large semi-automatic pistol) and the Chicago Sweeper (dark wood).
- **Blast Arrows** (the arrows of the Blast Crossbow, Separate Ways) can be added; they were listed as "Dynamite Arrows" and hidden. "Explosive Arrows" are hidden instead: the game does not take them (checked in the game).
- Item sizes checked in the game: Yellow Herb 1×2, Lunker Bass 4×2, Bolts 3×1, Attachable Mine 2×1; Rhinoceros Beetle and the eggs 1×1.
- **Merchant requests**: all 26 names are confirmed now (the "probably" marks are gone): matched by their goals and by the order in which test slots completed them, which follows the chapters. The first one is called "Destroy the Blue Medallions" (without a number), as in the game; Blue Medallions 4 has 6 medallions.
- The **What's new** window of a stable release (1.0) celebrates it: leaves and brass sparks, a shine on the version, a "Stable release" badge (only the badge when animations are off).
- Checked in the saves: every fully upgraded weapon has 4 in each of its upgrades, so the 0-4 range holds for all weapons; the README says so now.

## 0.9.9 (pre-release)
- **Twelve more weapons** in Add weapon: Broken Butterfly, Skull Shaker, both special rocket launchers, Primal, Kitchen and Boot Knife; for Separate Ways Punisher MC, TMP, Chicago Sweeper, Rocket Launcher and the Elite Knife (it goes into the storage).
- **Case view**: a click on an item shows everything about it (ammo, durability, upgrades, gems, To storage); a right click opens a menu; a right click on an empty place adds an item or a weapon right there.
- **Equipped weapons** can be deleted or put into the storage.
- **Storage**: weapons go there and back with the attachments fitted to them; attachments can be moved on their own.
- The page keeps its place after a change; a revolver picture for the Broken Butterfly.

### Details
- **Seven more weapons** in **Add weapon…**: Broken Butterfly, Skull Shaker, Rocket Launcher (Special), Rocket Launcher (Infinite), Primal Knife, Kitchen Knife and Boot Knife, taken from saves where the game itself added them. The weapon library is also built from weapons in the storage now.
- **Elite Knife** (Separate Ways) in **Add weapon…**: the knife that never breaks, a reward of the Merchant's requests of Separate Ways. It goes into the **storage**: checked in the game, the game removes it from the case when the editor puts it there, but keeps it in the storage (take it out at a typewriter).
- A name for one more recipe of the Bolt Thrower (Recipe: Bolts (3)).
- The **Boot Knife** can be added in Separate Ways too (the same weapon as in the main game).
- **Four more Separate Ways weapons** in **Add weapon…**: Punisher MC, TMP, Chicago Sweeper and Rocket Launcher, with their sizes as in the game. Two of them (Punisher MC, Chicago Sweeper) had been left out after an early test; the "incompatible save data" of that test was the game's own cache.
- Fixed: the Kitchen Knife takes 1×2 cells (it was 1×3), as in the game.
- **Storage**: weapons go there and back **with the attachments fitted to them**, as the game does (a stored rifle and its scope are both in the storage). Attachments (scopes, stocks, the laser sight) can be moved on their own too, if they are not fitted. Other things stay out of the storage, as in the game.
- **Equipped weapons can be deleted** (and put into the storage): their equip slot and quick slots are emptied, as the game does for quick slots. An item another item refers to (for example fitted to a weapon) is still refused.
- **Case view**: the selected item shows its ammo and durability too, the upgrade levels, the gem sockets, and a **To storage** button: everything the list has, without searching the list.
- **Right-click menu** on an item of the Case view: Rotate, Full upgrade, Upgrades, To storage, Copy, Delete.
- **Add here**: a right click on an empty place of the Case view offers Add item here… and Add weapon here…; the new item goes onto that place (shifted or turned if it is needed to fit).
- The page no longer jumps to the top after Delete, Copy or another change, or when an item of the case is selected.
- A new picture for the Broken Butterfly: a revolver with a round cylinder (it looked like a pistol).

## 0.9.8 (pre-release)
- **Storage**: the storage is shown; weapons move between it and the case, with their upgrades, and can be upgraded there.
- **Gems**: set gems in the sockets of the crown, the lynx, the mask and the other treasures.
- **Six more weapons** in Add weapon: W-870, Striker, TMP, CQBR, Bolt Thrower, Rocket Launcher.
- **Eggs** can be added; treasures with sockets get their own sockets.
- "Incompatible save data" explained: the game shows it for a slot it saved in the same run after an edit; restart the game.

### Details
- **Storage**: the Inventory tab shows the storage, with the upgrades of every weapon (they can be changed there too); weapons move between the case and the storage (with their upgrades), and **Add weapon…** offers to put a new weapon into the storage when the case is full.
- Found in the game: if the game has saved a slot since it was started, it shows **"incompatible save data"** for that slot after the editor changes it, until the game is restarted; the slot itself is fine. The "game is running" warnings say so now.
- **Gems in treasures**: the Treasures list shows the sockets of every treasure that has them (round or square), and a gem of the right shape can be set in each.
- **Eggs** can be added; **treasures with gem sockets** added from the catalogue get their own sockets; every added item is marked as obtained, as the game does (from a save where the game itself added them).
- **Add weapon…** offers six more weapons: W-870, Striker, TMP, CQBR Assault Rifle, Bolt Thrower and the Rocket Launcher (from a save where the game added them; their sizes checked in the game). The Striker takes 5×2 cells.

## 0.9.7 (pre-release)
- **Fixed item sizes** (checked in the game): Magnum and SMG ammo, large resources, mixed herb vials and the TMP stock. Before, a new item could be put on top of them and the game deleted it.
- Items that overlap or stick out of the case are shown in **red**, with a **Sort the case** button and a warning before writing.
- **Start screen**: every slot shows a small picture of its own case.
- **Refresh** button next to the slot list.
- Merchant requests: blue medallion requests are left to the game (it counts the medallions you really destroy).

### Details
- Case sizes checked in the game: Magnum Ammo, Submachine Gun Ammo and Resources (L) take 2 cells, the TMP Stock 3×2, the mixed herb vials 1×2. Before, a new item could be put on top of them.
- Merchant requests: **Complete** is checked in the game for the request goals (the reward is given). Blue medallion requests are left to the game: it counts the medallions really destroyed and ignores a mark.
- Items that overlap another one or stick out of the case are shown in red, a banner names them with a **Sort the case** button, and the summary before writing warns that the game would delete them.
- A **refresh** button (two arrows) next to the slot list reads the save files again (after the game saved, for example).
- Start screen: every card shows a small picture of the slot's own case, with its look and the items in their places.

## 0.9.6 (pre-release)
- **Start screen** with a card for every save slot.
- **Grenades** can be added (hand, heavy, flash).
- New buttons above the case: **Upgrade all weapons**, **Repair knives**, **Fill ammo stacks**.
- **Separate Ways**: the merchant requests have names, descriptions and rewards.
- Safer: money cannot become a wrong number, switching slots asks before dropping edits, key items warn before you delete them.
- Easier to use: own question windows, **Ctrl+S**, upgrade steps like at the Merchant, a **More** menu in the header.
- New pictures for the key items.

### Details
- **Grenades** (hand, heavy, flash) can be added with **Add item**.
- Fixed the case size of the Heavy and Flash Grenade (two cells, not one): the game deleted one that stuck out of the case.
- Buttons **Repair knives** and **Fill ammo stacks** above the case.
- Names for most of the items that were shown as numbers (Separate Ways items, some recipes).
- A new knife from **Add weapon…** has the durability of an unupgraded knife (it kept the durability of the knife it was copied from).
- Merchant requests of **Separate Ways** have names, descriptions and rewards now (before: "Request without description").
- **What's new** window: shown once when you first start a new version, with the changes and a link to GitHub. It can be opened again from the **?** dialog.
- Fixed: a negative amount of money was written as about 4.3 billion. Pesetas take 0 to 99,999,999, Spinel 0 to 999; counts, ammo and durability are checked too (the Advanced tab only keeps to the type of the field).
- Fixed: choosing another slot threw unsaved edits away without asking. Now the editor asks first.
- The Inventory list shows only the numbers that mean something: count for things that stack, ammo for guns, durability for knives and the body armour.
- The other inventories the save keeps (for other parts of the story) are named ("Other case", "Other key items"...) and hidden behind **Other inventories**.
- **Add item** shows the picture of every item.
- **Save to game** and **Discard edits** are available only when there are edits. The header buttons keep their places.
- The case fits narrow windows, the tabs wrap instead of running off the side, and there is no empty band under the case.
- The game's service files are listed apart as "Service files of the game (advanced users only)".
- A start screen with a card for every save slot (case look, chapter, play time, money); a click opens the slot.
- Questions are asked in the editor's own window instead of the plain Windows box, with clear buttons (for example "Stay here", "Discard edits and open Slot 101", "Save first").
- Key items: deleting one warns that the story may need it; key items, recipes, case skins and charms cannot be copied any more.
- **Ctrl+S** opens "Save to game" (the summary is shown first).
- **Upgrade all weapons** button above the case.
- Weapon upgrades are set with steps, like the bars at the Merchant, instead of number fields.
- The header is tidier: Discard edits, Restore from backup, Copy slot and Export are in the **More** menu.
- New pictures for the key items, closer to how they look in the game (the Insignia Key has its own now).
- For developers: automatic checks (`npm test`); the part that needs no saves also runs on GitHub. The unused 2D case map was removed.

## 0.9.5 (pre-release)
- New pictures for the treasures (jewellery, statues, clocks, gold and the rest) and the red herb (a tied bunch of pink flowers), closer to how they look in the game.
- Fixed the case sizes of the High-Power Scope (3 cells), Red9 Stock (4) and Matilda Stock (3): they were taken as one cell, so such an item could be added on top of another.
- New pictures for the accessories: the three scopes, the laser sight and the Red9, Matilda and TMP stocks.
- Case view: the picture of an item turns with the item (R or Rotate), as in the game, and fills its cells better.
- New pictures for the Black Bass, the viper and the Ornate Beetle.
- Mixed herbs are drawn as corked vials with a layer of powder per herb, as in the game.
- New pictures for the single herbs (bunches of feathery leaves), the first aid spray, the three grenades (one shape, green, blue and red), the mines, the bolts and the explosive arrows. The leaf stays the logo of the editor.
- New pictures for the ammunition boxes (a colour for every kind), the gunpowder tin and the two bags of resources, closer to how they look in the game.
- The Inventory lists show the picture of every item and weapon instead of the category sign.
- **Undo** (button and Ctrl+Z): takes back the last changes one by one, up to 30.
- Keys in the Case view for the selected item: R rotate, Delete remove, arrows move, Esc deselect.
- **Add weapon…** shows the picture of every weapon and whether it fits the case now (fits, fits turned, no room, with the size).
- The leaf in the header sways under the mouse and shakes when clicked.

## 0.9.4 (pre-release)
- The file that starts the editor is now called **Start RE4 Save Editor.js** (it was `start.js`).
- Settings > **Create desktop shortcut**: a "RE4 Save Editor" shortcut with the herb icon on the desktop.
- Every weapon has its own picture now, an original model with the recognisable shape of the weapon, drawn to the cells it takes in the case (before: pictures from a general CC0 gun pack, many of them unlike the weapon).
- The Leather case is red, as in the game (Case view and icon).
- Interface motion: a short start screen; the attaché case opens, items slide to their new cells (move, rotate, Sort), a new item or weapon is laid in and glows, removed ones fade; soft transitions between tabs, dialogs, banners and messages; "Save to game" pulses while there are unsaved edits and confirms the write; money counts up; a loading placeholder.
- Settings > Animations: "As in Windows" (default; off when animation effects are off in Windows), "On" or "Off".

## 0.9.3 (pre-release)
- The GitHub archive has no launcher `.exe` of its own any more: double-click `start.js` (Node.js is still inside). Windows Defender flagged the unsigned launcher of 0.9.1 (`Trojan:Win32/Wacatac.B!ml`, a machine-learning verdict) and a few other scanners did too. The editor itself is unchanged.

## 0.9.2 (pre-release)
- The exclusive upgrade switch now also sets the two other values that real saves have together with that upgrade (and clears them when it is switched off). Tested in the game.
- Fixed: opening the editor again after closing it could show a window that cannot connect to the editor (Edge handed the window to a process that was still running, and the server was stopped too early or left over). The server now notices itself that its last window is closed and stops after a few seconds; the launchers no longer decide that.
- **Add weapon…** now also offers **new weapons** from a built-in library (no upgrades, empty magazine; 15 weapons of the main game and 7 of Separate Ways). Adding a weapon also sets its "obtained" flag in the save. The library is made from real entries by `scripts/build-weapon-library.js` and has no personal data. Weapons of the other campaign are refused. Tested in the game as new weapons: SG-09 R, Punisher, Red9, Blacktail, Sentinel Nine, Riot Gun, Semi Auto Rifle Stingray, LE 5, Fighting Knife; Separate Ways: Sawed-off W-870, SR M1903, Red9. The others are not tested. Bonus and DLC weapons (Chicago Sweeper, Handcannon, Sentinel Nine) carry a warning: the game deletes a weapon you have not unlocked (seen with the Chicago Sweeper). Left out because the game did not accept them: two Separate Ways weapons. A second copy of a weapon already in the case may be removed by the game. Not in the library: W-870 (main game), Striker, TMP, CQBR, Broken Butterfly, Bolt Thrower, the rocket launchers, Kitchen/Boot/Primal Knife, Skull Shaker, Krauser's Bow.
- Fixed: the sizes of long weapons in the case were underestimated (for example the Riot Gun is 2x8, not 2x5, the SR M1903 1x9, not 1x6, and the LE 5 2x6), so an added or moved item could stick out of the case or cover another one; the game deletes such a weapon. The sizes are now taken from the free space around them in many real layouts. A new weapon is turned when only that fits.
- Fixed: slots whose inventories are stored in another order (the treasures first) showed the treasures instead of the case. The inventories are put in a fixed order now.
- Fixed: the parser stopped at an empty object of a class it does not know (found in saves of other players); such objects are accepted now.
- The hint of the "Sprinter" achievement no longer shows a green "ok" when the time so far is under 8 h but the pace of the slot would take longer: it is a neutral note and says that the estimate is rough.

## 0.9.1 (pre-release)
- Fixed: the update check did not see pre-releases (GitHub never reports a pre-release as "latest"), so it said that no release exists. It now looks at the list of releases and names a pre-release as such.
- Fixed (found in the first Separate Ways test): "Case look" changed the skin of Leon only, so the case of a Separate Ways slot (Ada) did not change; the skin of the character of the slot is read and written now.
- Weapons that are not in the catalogue (Ada's weapons of Separate Ways) were drawn as empty cells; they are shown now as "Weapon / Knife (not in the catalogue, ID ...)" with a generic icon.
- New **Add weapon…** button: takes a real weapon (with its upgrades, ammo and durability) from one of your other slots and puts a copy into this case, with a new id in a free cell. Levels above the maximum are cut and the exclusive upgrade is dropped if another upgrade is not at the maximum, so mistakes of other slots do not spread. Only weapons that exist in your other slots of the same campaign are offered: tested in the game, a copy from the same campaign works, while a Handcannon put into a Separate Ways slot was removed by the game.
- Ada's weapons of Separate Ways have names now (Blast Crossbow, Blacktail AC, Stingray, Tactical Knife; names confirmed in the game) and use the picture of the matching weapon.
- New banner when the file of the open slot was changed outside the editor after it was opened (the game saved it, Steam Cloud, another tool): "Reload from disk" or "Keep my copy". "Save to game" also asks before it would overwrite such a change.
- Wording: closing the game before writing is advised, not required (banner, README, release notes); writing from the main menu and loading the slot works too.
- The update banner has GitHub and Nexus Mods buttons (and the About dialog a link to the Nexus Mods page).
- Issue templates are forms now (package, version, did the game load the save, diagnostics, a required "no save files attached" box).

## 0.9.0 (pre-release)
- No more .NET and no separate encryptor: the save encryption is built in (`app/lime.js`, a JavaScript port of LimebrellaSharp checked byte for byte against the original on real saves in both directions). Opening a slot takes about 0.1 s instead of seconds.
- New `start.js` (double-click, no console window) starts the editor in its own app-style window, using `runtime/node.exe` or the Node.js 20+ installed on the PC (if there is none, it offers to open the Node.js download page; the script downloads nothing itself). The Nexus archive contains no `.exe`, `.dll` or `.bat` any more. The all-in-one archive is half the size (about 37 MB).
- Fixed: the backup list and the "Restore from backup" window failed with "fmtSize is not defined" and showed nothing.
- Fixed: the "Reset upgrades" button was drawn on top of "Full upgrade" (a leftover style of the removed Map view).
- New "Case look" selector next to the case size: choose Silver, Black, Leather, Gold or Classic. A skin you do not own yet is unlocked too (added to the recipes, cases and charms inventory).
- The Advanced tab asks for a one-time confirmation (a checkbox) that it is for experienced users and can damage the save. The choice is remembered in config.json.
- Weapon upgrades reworked after checking how the game stores them: all effect fields of an upgrade are written together (the Handcannon and SR M1903 reload through a different field than other guns, which used to be left at the old value). The exclusive upgrade is its own 0/1 setting and is taken away when a normal upgrade is lowered (the game needs all of them at 4 for it).
- New "Full upgrade" button next to weapons (list and Case view) and "Reset upgrades" in the upgrade panel.
- New "Sort" button in the Case view: packs the items to the left, grouped (weapons, throwables, healing, ammo, accessories, the rest), big items first. Rotations are kept, nothing changes if an item would not fit; "Discard edits" undoes it.
- Fixed (found in the first in-game test): weapon upgrade levels go up to 4 (the highest seen in real saves); the game reset higher values such as 7 to the first level.
- Fixed (found in the first in-game test): herbs, sprays and accessories are added as separate entries instead of stacking into one (they do not stack in the game). Ammo stacks only up to the per-slot limit seen in real saves (handgun 50, rifle 15, ...) and the rest goes into new entries.
- Weapon sizes corrected: guns are two rows tall and 2-6 columns wide, the SR M1903 is one row; checked so that no items overlap in real saves.
- Fixed saves that failed to open ("unknown class" error): the size of the physics data blocks is now found by the shape of their elements instead of guessing the next token.
- Settings window: choose the save folder or Steam account from inside the editor.
- Safer writes: the new file is written to a temporary name, decrypted back and compared, then moved into place.
- Backup manager, plus an automatic first-run copy of every slot that is never deleted by the editor.
- Format guard: if a game update changes the save layout, structural edits are disabled and a banner explains it.
- Copy diagnostics (no personal data) for bug reports.
- Pale-green colour scheme closer to the original game.
- The flat Map view is gone: the Case view now does everything it did (drag to move, Rotate button), with hover and selection effects.
- Static case view with 3D-rendered item icons (about 150 original icons for every catalogue item, generated by `scripts/icon-render`); the case takes the look of the skin chosen in the save.
- The launcher exe and the editor window now use the 3D herb as their icon (`launcher/icon.ico`, built by `scripts/make-icon.js`).
- Daily update check (switch in the new About dialog, opened with the ? button). It never downloads anything.
- The launcher opens the editor in its own app-style window and stops the server when the window is closed.
- Small launcher `RE4SaveEditor.exe` and an all-in-one Windows archive with bundled Node.js and encryptor.

## 0.1.0
- First version: money, inventory (add, remove, copy, move on a case map), case size, weapon upgrades, merchant requests, treasures, achievements, restore from backup.
