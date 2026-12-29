# RE4 Save Editor 1.7.1

A small update that protects players who edit **The Mercenaries** scores.

### What's New
- **Mercenaries, online leaderboards**: when you open the leaderboards, the game asks whether to send your results. The tab now says so and asks you to refuse with edited scores, and the editor asks once before it changes scores. The old note that edited scores are never uploaded is gone.
- **Mercenaries, score limit**: a score can be set up to 1,500,000 (enough for S++; it was 9,999,999), so edited scores stay away from the top of the leaderboards. Higher scores you already have are kept.

### Good to know
- **When you open the online leaderboards, the game asks whether to send your results. Choose No if you edited your scores.** The editor itself sends nothing and cannot stop the game from sending what you agree to.
- You do not need to change scores to open characters, stages and rewards: use the buttons at the top of the Mercenaries tab.
- Versions 1.4.0 to 1.7.0 said that edited scores are never sent to the online leaderboards. That was wrong: please do not rely on it.

### Download
- **Windows All-in-One (`RE4SaveEditor-1.7.1-windows-allinone.zip`)**: Node.js is bundled inside. Extract anywhere and double-click `Start RE4 Save Editor.js`, or press **Update now** in an all-in-one version you already have.
- **Nexus Mods (script-only, requires Node.js 20+ LTS)**: available on [Nexus Mods](https://www.nexusmods.com/residentevil42023/mods/8173).

### Verification
- Automated suite: **205 passed, 0 failed**, on copies of real saves.
- Checked in the game: opening the leaderboards asks before anything is sent.

### SHA-256 Checksums
- `RE4SaveEditor-1.7.1-windows-allinone.zip`: `0bb89c36572696d51c1060ba2560644491c147d6da5a103350cd57c7afb1774b`
- `RE4SaveEditor-1.7.1-nexus.zip`: `26bd752b75c344a42a52c82a0d361945693003041b0e449731b0b4c8c692df10`
