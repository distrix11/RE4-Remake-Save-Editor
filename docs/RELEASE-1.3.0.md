# RE4 Save Editor v1.3.0

An unofficial, local save editor for **Resident Evil 4 (2023 remake), Steam, Windows**. It runs on your own computer and never sends your saves anywhere.

> [!WARNING]
> **Use at your own risk.** Editing saves can corrupt them. The editor makes a backup before every write and keeps a protected first-run copy of every slot, but keep your own copies too. It is best to close the game before saving, and consider turning off Steam Cloud for RE4.

## What is new in 1.3.0

- **SteamID Save Re-signer (Account Transfer)**:
  - Re-sign any `.bin` RE4 Remake save from another Steam account (e.g. downloaded from Nexus Mods) to your own Steam account — or re-sign your save for a friend.
  - Supports SteamID64 (`7656119...`), Steam3 account ID, and `[U:1:...]` formats, preserves DSSS headers, verifies decryption/re-encryption, and lets you either download the re-signed `.bin` or install it directly into an existing slot (with automatic slot retargeting and backup).
- **Profile Unlocker (`data00-1.bin`)**:
  - Unlock & purchase all **Extra Content Shop** items (`433`), unlock all **Costumes (`29`) & Accessories (`48`)** (Cat Ears, Chicken Hat, Gas Mask, Armor Ashley, etc.), unlock **Main Story & Separate Ways Challenges**, and set **Profile Shooting Gallery** S-ranks + skulls in place.
  - **Unlock & buy all** on Extra Content Shop automatically unlocks all Costumes & Accessories together so RE4 Remake keeps them persistent on startup.
- **New Charms & Shooting Gallery tab**:
  - View your 3 equipped charms and live **LotteryTable** gacha seeds/pull counts, add **+10 Silver / Gold Tokens**, browse all **32 charms** with one-click **Add all missing charms** (skipping paid DLC charms automatically), and manage all **12 Shooting Gallery stages (`1-A`–`4-C`)** (**Unlock all**, **All S-Rank + Skulls**, per-stage controls).
- **Overview upgrades**:
  - **Player Health (HP / Max HP)** editor for Leon, Ashley, and Ada (`Full heal`, `Max 2500`).
  - **Dynamic Difficulty (DA / GameRank)** viewer & editor (`AP` / `IP`, Rank `1–11`, presets).
  - **Clockwork Castellans (16/16)** chapter tracker & toggle across Chapters 1–16.
  - **Merchant Lv. 5 upgrade caps** unlocker.
- **QoL improvements**:
  - Readable EN/RU titles in the **Files** tab (all 15 radio comms, 19+7 Merchant requests, and Village/Castle/Island/Separate Ways regions).
  - **Case Loadout Export / Import (`.json`)** inside **Case tools ▾**.
  - Full editable slot support for **Autosave (`data000.bin`)**.

## Download

**`RE4SaveEditor-1.3.0-windows-allinone.zip`** (39.70 MB): extract it anywhere and double-click `Start RE4 Save Editor.js`. Nothing to install: Node.js is inside and the save encryption is built in. If Windows asks whether to run the script, choose Open / Run; if `Start RE4 Save Editor.js` opens in a text editor, use "Open with > Microsoft Windows Based Script Host".

SHA-256:

```text
1f0d9c5afb6fc2b88833a1e613d317ccf82f62c24204a0df504f60c10fac500a  RE4SaveEditor-1.3.0-windows-allinone.zip
```

A smaller script-only package (needs [Node.js](https://nodejs.org) 20+ installed) is published on Nexus Mods. To build from source: `git clone`, run `build.bat` once, then `start.bat`.

## Quick start

1. Close the game: if the game has saved a slot since it was started, it refuses that slot after an edit ("incompatible save data") until it is restarted.
2. Start the editor, pick a slot (or your **Profile `data00-1.bin`**) on the start screen, edit, press **Save to game**. A summary of the changes is shown first.
3. **More > Restore from backup...** undoes a write at any time (or save named checkpoints with **More > Save checkpoint…**).

The save folder (`<Steam>/userdata/<account>/2050650/remote/win64_save`) is found automatically; use the gear button if you have several Steam accounts.

## Feedback

Please open an issue and describe what happened (the editor's **Copy diagnostics** button gives a report without personal data). Please **do not attach your save files** to an issue: a save is tied to your Steam account number (not your password or e-mail), which would become public.

Full list of changes: [CHANGELOG.md](https://github.com/distrix11/RE4-Remake-Save-Editor/blob/main/CHANGELOG.md).
