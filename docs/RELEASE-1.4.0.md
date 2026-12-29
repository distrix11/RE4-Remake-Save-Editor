# RE4 Save Editor 1.4.0

### What's New
- **Challenge Run Tracker & Fixer + Run Stats Editor**: live status & one-click reset on every slot's **Overview** tab for **Frugalist** (no healing), **Minimalist** (pistols & knives only), **Silent Stranger** (no Merchant talk), and **Professional Agent** (no bonus weapons) — plus the 3 mirror **Separate Ways** challenges (*No Herbs, No Problem*, *Enough to Get the Job Done*, *No Time to Shop*). Also includes a **Run Stats Editor** for **Deaths**, **Damage Taken**, **Kills**, and **Accuracy %** (`0 Deaths`, `0 Damage`, `100% Accuracy`).
- **New Game ↔ New Game+ (`Playthrough`) Switcher**: directly inside the **S+ Rank Tracker**, convert a **New Game+** slot into **New Game (Playthrough #1)** so the run stays eligible for **S+ rank** rewards (Cat Ears, Chicken Hat, etc.), or toggle back to NG+.
- **The Mercenaries Editor (`data00-1.bin`)**: new dedicated **Mercenaries** tab in your Profile with an interactive **4 stages × 8 characters** grid (Village, Castle, Island, The Docks × Leon, Leon Pinstripe, Luis, Krauser, HUNK, Ada, Ada Dress, Wesker), per-cell Rank / High Score / Max Combo editing, and 1-click **All 32 → S+ (R.P.D. Leon)**, **All 32 → S++**, and **Unlock Handcannon (3× S)** presets. Higher existing scores are preserved. **Correction (1.7.1):** the game itself can offer to send edited scores to the online leaderboards; choose No when it asks.
- **Selective Profile Rewards Unlocker (`data00-1.bin`)**: individually unlock & purchase (or lock) **20 key rewards** — Cat Ears, Chicken Hat, Gas Mask, Deer Antlers, Wolf Tail, Chicago Sweeper, Handcannon, Primal Knife, Ashley Armor, Leon Pinstripe, Leon R.P.D. Uniform, Professional mode, and all Separate Ways bonus weapons & perk sets — with category filters, search, and automatic `GuiCostumeManager` sync, without unlocking the entire Extra Content Shop.
- **Command Palette (`Ctrl+K`), Custom Slot Notes & "Merchant Flame" Theme**: press **`Ctrl+K`** (or click **Search** in the header) to fuzzy-search tabs, slots, items/weapons, themes, languages, and quick actions; attach custom local notes to start-screen slot cards and the slot selector; and try the new purple-and-gold **Merchant Flame** theme in **Settings → Theme**.
- **One-Click GitHub Auto-Updater (All-in-One Build)**: future releases can be installed right from the in-app update banner or **About (`?`)** dialog with one click — preserving `app/config.json`, `backup/`, `runtime/`, and `icons/user/`.

### Download
- **Windows All-in-One (`RE4SaveEditor-1.4.0-windows-allinone.zip`)**: bundles unmodified official Node.js — extract anywhere and double-click `Start RE4 Save Editor.js`.
- **Nexus Mods (script-only, requires Node.js 20+ LTS)**: available on [Nexus Mods](https://www.nexusmods.com/residentevil42023/mods/8173).

### Verification
- Every new feature verified live in-game (Challenge Run reset, `NG+ → New Game` on Slot 002, The Mercenaries 4×8 matrix, Selective Profile Rewards in `data00-1.bin`, Command Palette, Slot Notes, Merchant Flame theme).
- Automated suite: **141 passed, 0 failed** (including offline self-update safety tests and round-trip tests on temporary save copies).

### SHA-256 Checksums
- `RE4SaveEditor-1.4.0-windows-allinone.zip`: `ca0dcc9509531685a2dfc8d382e51c152e7e34cf63820608613d7e226c8bbab8`
- `RE4SaveEditor-1.4.0-nexus.zip`: `01b9c8d8039fb52fb244eb5cb03cdae69c728140bbbec6c23e6510661d54def8`
