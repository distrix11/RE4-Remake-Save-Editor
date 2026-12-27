# RE4 Save Editor 1.4.2 (Hotfix)

### What's Fixed
- **Fixed permanent glowing orange `NEW` dot on the Main Story `Extras` menu after clicking "Unlock & buy all"**:
  - Root-caused and verified live in-game: buying Separate Ways accessories in `data00-1.bin` caused RE4 Remake on startup to insert unchecked `NewMarkRequest_ExShopAccessoryCommon` entries (`AccessoryId` `2010`, `2012`, `2013`, `_Category = 20`, `_IsChecked = 0`) that cannot be cleared from the Main Story `Extras` menu. In addition, earlier versions touched unused `*End` sentinels, unused dev slots, and unowned Deluxe DLC entries.
  - **Preventive fix**: Profile Unlocker (`Extra Content Shop`, `Costumes`, `Accessories`, and `Selective Rewards`) now unlocks only real earnable entries (`265` ExShop items, `11` costumes, `34` accessories) and proactively pre-registers checked (`_IsChecked = 1`) entries in `NewMarkGuiManagerSystemSaveData.Requests` so the orange dot never appears on startup.
  - **1-click repair for existing profiles**: open **Profile & settings (`data00-1.bin`) → Profile Unlocker** and click **Fix orange dots** → **Save to game** to immediately clear stuck orange dots and clean up any unused slots left behind by `v1.3.0–1.4.1`.

### Download
- **Windows All-in-One (`RE4SaveEditor-1.4.2-windows-allinone.zip`)**: bundles unmodified official Node.js — extract anywhere and double-click `Start RE4 Save Editor.js` (`v1.4.0` / `v1.4.1` all-in-one users can update in 1 click via **Update now**!).
- **Nexus Mods (script-only, requires Node.js 20+ LTS)**: available on [Nexus Mods](https://www.nexusmods.com/residentevil42023/mods/8173).

### Verification
- Verified live in-game that clearing `NewMarkGuiManagerSystemSaveData` (`2010 / 2012 / 2013`) removes the stuck orange dot on `Extras` immediately.
- Automated suite: **142 passed, 0 failed**.

### SHA-256 Checksums
- `RE4SaveEditor-1.4.2-windows-allinone.zip`: `fa2597d156ce9bbb7c72d9103dd8a3966cb641d3c67bedd58918c5807aa24827`
- `RE4SaveEditor-1.4.2-nexus.zip`: `78cdb054513b529f6a5294f0551cc8e31af87bf28560975a7a063f788f24d778`
