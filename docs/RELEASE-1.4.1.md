# RE4 Save Editor 1.4.1

### What's New
- **Unlock All Mercenaries Characters, Stages & Rewards (Before Even Playing!)**:
  - Upgraded the **Mercenaries** tab in `data00-1.bin` to edit `InfoSaveData` (`UnlockCharaKinds`, `UnlockStageKinds`, `DispNewCharaKinds`, `DispNewStageKinds`) directly alongside Extra Content Shop & `GuiCostumeManager`.
  - **1-click Unlock All Characters, Stages & Rewards**: unlocks all **8 characters** (Leon, Leon Pinstripe, Luis, Krauser, HUNK, Ada, Ada Dress, Wesker), all **4 stages** (Village, Castle, Island, The Docks), **Handcannon**, **Leon R.P.D. Uniform**, and all **5 Mercenaries Figures** — even on a fresh profile before playing a single match (and without faking high scores if you want to play Mercenaries legitimately!).
  - **Individual character & stage toggle chips**: unlock or lock any individual unlockable character or stage with full Undo/Redo and pre-save diff support.
  - **Bulk rank presets upgraded**: **All 32 → S+ (R.P.D. Leon)**, **All 32 → S++**, and **Unlock Handcannon (3× S)** now also automatically unlock all corresponding characters, stages, and Extra Content rewards (syncing both Main Story & Mercenaries R.P.D. Leon costume entries).

### Download
- **Windows All-in-One (`RE4SaveEditor-1.4.1-windows-allinone.zip`)**: bundles unmodified official Node.js — extract anywhere and double-click `Start RE4 Save Editor.js` (v1.4.0 all-in-one users can also update directly via **Update now** in-app!).
- **Nexus Mods (script-only, requires Node.js 20+ LTS)**: available on [Nexus Mods](https://www.nexusmods.com/residentevil42023/mods/8173).

### Verification
- Automated suite: **142 passed, 0 failed** (including Mercenaries character/stage toggle, `unlock-everything`, diff, undo, and round-trip tests on temporary save copies).

### SHA-256 Checksums
- `RE4SaveEditor-1.4.1-windows-allinone.zip`: `000bb4e24fdd78479335c0819343c255fe50d27ee445d9d6cc95b2aee05a707d`
- `RE4SaveEditor-1.4.1-nexus.zip`: `11ef8f83857e197b040e2cc574db49d8dc032589962f441acff7e9517a578445`
