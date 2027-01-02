'use strict';
// Extended save-editing features for v1.3.0+:
//   - Player Health (CharacterManager.GameSaveData -> PlayerBaseBackup _HP / _MaxHP)
//   - Dynamic Difficulty / DA (GameRankSystem.GameSaveData -> ActionPoint / ItemPoint)
//   - Clockwork Castellans (ScenarioFlagManager -> Doll001 bits 1..16)
//   - Shooting Gallery (ShootingGalleryManager.GameSaveData -> 12 stages)
//   - Charms & Gacha info (CharmManager.GameSaveData + catalog charms + tokens)
//   - Merchant upgrade-cap unlocker (InGameShopManager.GameSaveData -> InGameShopCustomUnlockSaveDatas)
//   - Profile unlocker (data00-1.bin -> ExShop, Challenges, Costumes, Accessories, Profile Shooting Gallery)
//   - Portable Case Loadout export / import (.json)
//   - Challenge Run Tracker & Fixer (GameRecordManager.GameSaveData -> GameSaveRecordList) + Run Stats editor
//   - The Mercenaries Editor (data00-1.bin -> AdditionalManager.SystemSaveData -> ResultSaveData.HighScores)
const crypto = require('crypto');
const { parse, readValue, writeValue, isEditable } = require('./parser');
const { serialize } = require('./serializer');
const INV = require('./inventory');
const { hashText } = require('./murmur');

const F = (S, o, name) => {
  if (!o || o.k !== 'o') return null;
  const e = o.f.find((x) => x[0] === name);
  return e ? S.parsed.nodes[e[1]] : null;
};
const sec = (S, suffix) => INV.sections(S).find((o) => o.c.endsWith(suffix));

// ---- 1. Player Health (HP / Max HP) ----------------------------------------
const PLAYER_NAMES = { 4: 'Leon', 5: 'Ashley', 0: 'Ada' };
const MAX_HP_CAP = 2500;

function playerBackupNodes(S) {
  const cm = sec(S, 'CharacterManager.GameSaveData');
  const arr = cm && F(S, cm, '_CharacterSaves');
  if (!arr || !arr.items) return [];
  const out = [];
  for (const nid of arr.items) {
    const o = S.parsed.nodes[nid];
    if (!o || !o.c || !o.c.endsWith('PlayerBaseBackup')) continue;
    const ctx = F(S, o, '_ContextID');
    const grpN = ctx && F(S, ctx, '_Group');
    const idxN = ctx && F(S, ctx, '_Index');
    const hpN = F(S, o, '_HP');
    const maxN = F(S, o, '_MaxHP');
    if (!grpN || !idxN || !hpN || !maxN) continue;
    if (Number(readValue(S.buf, grpN)) !== 2) continue;
    const index = Number(readValue(S.buf, idxN));
    out.push({ index, name: PLAYER_NAMES[index] || ('Character #' + index), hpN, maxN });
  }
  return out;
}

function playerHealth(S) {
  const list = playerBackupNodes(S);
  if (!list.length) return null;
  return list.map((p) => ({
    index: p.index,
    name: p.name,
    hp: Number(readValue(S.buf, p.hpN)),
    maxHp: Number(readValue(S.buf, p.maxN)),
    cap: p.index === 5 ? 1260 : MAX_HP_CAP,
  }));
}

function setPlayerHealth(S, index, action, hp, maxHp) {
  const list = playerBackupNodes(S);
  const p = list.find((x) => x.index === Number(index)) || list[0];
  if (!p) throw new Error('Player health data not found in this save');
  const curHp = Number(readValue(S.buf, p.hpN));
  const curMax = Number(readValue(S.buf, p.maxN));
  const cap = p.index === 5 ? 1260 : MAX_HP_CAP;
  let nextHp = curHp, nextMax = curMax;
  if (action === 'heal') {
    nextHp = curMax;
  } else if (action === 'max') {
    nextMax = cap;
    nextHp = cap;
  } else {
    if (maxHp !== undefined && maxHp !== null && maxHp !== '') {
      const m = Math.round(Number(maxHp));
      if (!Number.isFinite(m) || m < 100 || m > 5000) throw new Error('Max HP must be between 100 and 5000');
      nextMax = m;
    }
    if (hp !== undefined && hp !== null && hp !== '') {
      const h = Math.round(Number(hp));
      if (!Number.isFinite(h) || h < 1 || h > 5000) throw new Error('HP must be between 1 and 5000');
      nextHp = h;
    }
    if (nextHp > nextMax) nextHp = nextMax;
  }
  let changed = 0;
  if (nextMax !== curMax && isEditable(p.maxN)) { writeValue(S.buf, p.maxN, String(nextMax)); changed++; }
  if (nextHp !== curHp && isEditable(p.hpN)) { writeValue(S.buf, p.hpN, String(nextHp)); changed++; }
  return { ok: true, changed, hp: nextHp, maxHp: nextMax };
}

// ---- 2. Dynamic Difficulty / Game Rank (DA) --------------------------------
function gameRank(S) {
  const gr = sec(S, 'GameRankSystem.GameSaveData');
  const data = gr && F(S, gr, 'GameRankSaveData');
  if (!data) return null;
  const apN = F(S, data, 'ActionPoint');
  const ipN = F(S, data, 'ItemPoint');
  const kcN = F(S, data, 'RankPointKillCount');
  if (!apN || !ipN) return null;
  const actionPoint = Math.round(Number(readValue(S.buf, apN)));
  const itemPoint = Math.round(Number(readValue(S.buf, ipN)));
  const rank = Math.min(11, Math.max(1, Math.floor(actionPoint / 1000) + 1));
  return {
    actionPoint,
    itemPoint,
    rank,
    kills: kcN ? Number(readValue(S.buf, kcN)) : 0,
  };
}

function setGameRank(S, actionPoint, itemPoint) {
  const gr = sec(S, 'GameRankSystem.GameSaveData');
  const data = gr && F(S, gr, 'GameRankSaveData');
  if (!data) throw new Error('Dynamic difficulty data not found in this save');
  const apN = F(S, data, 'ActionPoint');
  const ipN = F(S, data, 'ItemPoint');
  if (!apN || !ipN) throw new Error('Dynamic difficulty fields not editable');
  let changed = 0;
  if (actionPoint !== undefined && actionPoint !== null && actionPoint !== '') {
    const v = Number(actionPoint);
    if (!Number.isFinite(v) || v < 0 || v > 11000) throw new Error('Action Point must be between 0 and 11000');
    if (Math.round(Number(readValue(S.buf, apN))) !== Math.round(v)) {
      writeValue(S.buf, apN, String(v));
      changed++;
    }
  }
  if (itemPoint !== undefined && itemPoint !== null && itemPoint !== '') {
    const v = Math.round(Number(itemPoint));
    if (!Number.isFinite(v) || v < 0 || v > 11000) throw new Error('Item Point must be between 0 and 11000');
    if (Math.round(Number(readValue(S.buf, ipN))) !== v) {
      writeValue(S.buf, ipN, String(v));
      changed++;
    }
  }
  return { ok: true, changed, ...gameRank(S) };
}

// ---- 3. Clockwork Castellans (Doll001, Chapters 1-16) ----------------------
function dollFlagNode(S) {
  const sf = sec(S, 'ScenarioFlagManager.SaveData');
  const datas = sf && F(S, sf, 'Datas');
  if (!datas || !datas.items) return null;
  for (const id of datas.items) {
    const o = S.parsed.nodes[id];
    const gn = F(S, o, 'GroupName');
    if (gn && String(readValue(S.buf, gn)) === 'Doll001') {
      const fl = F(S, o, 'Flags');
      if (fl && fl.k === 'a' && !fl.blob && fl.esz === 4 && fl.cnt >= 1) return fl;
    }
  }
  return null;
}

// The bit number is the chapter number (checked in the game: loading a slot copies its marks
// into ChapterFigureInfoSave of the shared profile). Bit 0 is not used by the game; versions up
// to 1.7.1 counted from 0 and could set it, so a reset clears it too.
// The mark is only the progress: the broken figures themselves are in the profile (worldFigures).
const CASTELLAN_BITS = 0x1fffe;
function castellans(S) {
  const gs = INV.gameStats(S);
  if (gs && gs.mode === 'separateWays') return null;
  const fl = dollFlagNode(S);
  if (!fl) return null;
  const word = S.buf.readUInt32LE(fl.off);
  const chapters = [];
  for (let i = 1; i <= 16; i++) {
    chapters.push({ chapter: i, bit: i, destroyed: ((word >>> i) & 1) === 1 });
  }
  const destroyed = chapters.filter((x) => x.destroyed).length;
  return { total: 16, destroyed, remaining: 16 - destroyed, chapters };
}

function setCastellans(S, action, bit) {
  const fl = dollFlagNode(S);
  if (!fl) throw new Error('Clockwork Castellan data not found in this save');
  const old = S.buf.readUInt32LE(fl.off);
  let next = old;
  if (action === 'unlock-all') {
    next = (old | CASTELLAN_BITS) >>> 0;
  } else if (action === 'reset-all') {
    next = (old & ~(CASTELLAN_BITS | 1)) >>> 0;
  } else if (action === 'toggle') {
    const b = Number(bit);
    if (!Number.isInteger(b) || b < 1 || b > 16) throw new Error('Invalid chapter (1..16)');
    next = (old ^ (1 << b)) >>> 0;
  } else {
    throw new Error('Unknown castellans action');
  }
  const changed = next !== old ? 1 : 0;
  if (changed) S.buf.writeUInt32LE(next, fl.off);
  const after = castellans(S);
  return { ok: true, changed, destroyed: after.destroyed, total: after.total };
}

// ---- 4. Shooting Gallery (Slot, 12 stages) ---------------------------------
const GALLERY_NAMES = ['1-A', '1-B', '1-C', '2-A', '2-B', '2-C', '3-A', '3-B', '3-C', '4-A', '4-B', '4-C'];
const GALLERY_RANKS = { 0: 'S', 1: 'A', 2: 'B', 3: '—' };

function gallery(S) {
  const sg = sec(S, 'ShootingGalleryManager.GameSaveData');
  const list = sg && F(S, sg, '_RecordDataList');
  if (!list || !list.items || !list.items.length) return null;
  const stages = list.items.map((id, i) => {
    const o = S.parsed.nodes[id];
    const g = (k) => { const n = F(S, o, k); return n ? Number(readValue(S.buf, n)) : 0; };
    const rankCode = g('_ClearRank');
    return {
      idx: i,
      label: GALLERY_NAMES[i] || ('Stage ' + (i + 1)),
      unlocked: g('_IsUnlock') > 0,
      cleared: g('_IsClearStage') > 0,
      rankCode,
      rank: GALLERY_RANKS[rankCode] || '—',
      score: g('_HighScore'),
      allMedals: g('_IsMedalAllDefeat') > 0,
    };
  });
  return {
    total: stages.length,
    unlocked: stages.filter((x) => x.unlocked).length,
    cleared: stages.filter((x) => x.cleared).length,
    sRanks: stages.filter((x) => x.cleared && x.rankCode === 0).length,
    allMedals: stages.filter((x) => x.allMedals).length,
    stages,
  };
}

function setGallery(S, action, stageIdx) {
  const sg = sec(S, 'ShootingGalleryManager.GameSaveData');
  const list = sg && F(S, sg, '_RecordDataList');
  if (!list || !list.items) throw new Error('Shooting Gallery data not found in this save');
  const setField = (o, k, val) => {
    const n = F(S, o, k);
    if (!n || !isEditable(n)) return false;
    if (String(readValue(S.buf, n)) === String(val)) return false;
    writeValue(S.buf, n, String(val));
    return true;
  };
  let changed = 0;
  const applyStage = (o, mode) => {
    let ch = false;
    if (mode === 'unlock') {
      if (setField(o, '_IsUnlock', 1)) ch = true;
    } else if (mode === 's-rank') {
      if (setField(o, '_IsUnlock', 1)) ch = true;
      if (setField(o, '_IsClearStage', 1)) ch = true;
      if (setField(o, '_ClearRank', 0)) ch = true;
      if (setField(o, '_RewardRank', 0)) ch = true;
      if (setField(o, '_IsMedalAllDefeat', 1)) ch = true;
      if (setField(o, '_IsNewMark', 0)) ch = true;
      const hsN = F(S, o, '_HighScore');
      if (hsN && Number(readValue(S.buf, hsN)) < 10000) {
        if (setField(o, '_HighScore', 10000)) ch = true;
        if (setField(o, '_DispHighScore', 10000)) ch = true;
      }
    } else if (mode === 'reset') {
      if (setField(o, '_IsClearStage', 0)) ch = true;
      if (setField(o, '_ClearRank', 3)) ch = true;
      if (setField(o, '_RewardRank', 3)) ch = true;
      if (setField(o, '_HighScore', 0)) ch = true;
      if (setField(o, '_DispHighScore', 0)) ch = true;
      if (setField(o, '_IsMedalAllDefeat', 0)) ch = true;
    }
    return ch;
  };
  if (action === 'unlock-all') {
    for (const id of list.items) if (applyStage(S.parsed.nodes[id], 'unlock')) changed++;
  } else if (action === 's-rank-all') {
    for (const id of list.items) if (applyStage(S.parsed.nodes[id], 's-rank')) changed++;
  } else if (action === 'reset-all') {
    for (const id of list.items) if (applyStage(S.parsed.nodes[id], 'reset')) changed++;
  } else if (action === 's-rank' || action === 'reset') {
    const i = Number(stageIdx);
    if (!Number.isInteger(i) || i < 0 || i >= list.items.length) throw new Error('Invalid stage index');
    if (applyStage(S.parsed.nodes[list.items[i]], action)) changed = 1;
  } else {
    throw new Error('Unknown gallery action');
  }
  return { ok: true, changed, gallery: gallery(S) };
}

// ---- 5. Charms & Tokens (CharmManager + Catalog) ---------------------------
const SILVER_TOKEN_ID = '119286400';
const GOLD_TOKEN_ID = '119288000';
const ADA_CHARM_ID = '126880000'; // the charm Ada starts Separate Ways with: a charm like the others, but the editor cannot add it
const LOTTERY_COMBOS = ['3× Silver', '2× Silver + 1× Gold', '1× Silver + 2× Gold', '3× Gold'];

function charms(S) {
  const cm = sec(S, 'CharmManager.GameSaveData');
  const invs = INV.model(S);
  const ownedIds = new Set();
  if (invs[1] && invs[1].items) {
    for (const it of invs[1].items) {
      if (it.cat === 'charm' || String(it.itemId.value) === ADA_CHARM_ID) ownedIds.add(String(it.itemId.value));
    }
  }
  let silverTokens = 0, goldTokens = 0;
  if (invs[2] && invs[2].items) {
    for (const it of invs[2].items) {
      const id = String(it.itemId.value);
      const cnt = it.count ? Number(it.count.value) : 1;
      if (id === SILVER_TOKEN_ID) silverTokens += cnt;
      if (id === GOLD_TOKEN_ID) goldTokens += cnt;
    }
  }
  const equipped = [];
  const equippedSet = new Set();
  const lottery = [];
  if (cm) {
    const rec = F(S, cm, 'GameSaveRecordList');
    if (rec && rec.items) {
      rec.items.forEach((nid, slotIdx) => {
        const o = S.parsed.nodes[nid];
        const hn = F(S, o, 'SelectedCharmHashCode');
        const id = hn ? String(readValue(S.buf, hn)) : '0';
        const info = INV.CATALOG[id];
        const empty = id === '-1' || id === '0';
        if (!empty) equippedSet.add(id);
        equipped.push({ slot: slotIdx + 1, id: empty ? null : id, name: empty ? null : (info ? info.n : '#' + id) });
      });
    }
    const lt = F(S, cm, 'LotteryTable');
    if (lt && lt.items) {
      lt.items.forEach((nid, idx) => {
        const o = S.parsed.nodes[nid];
        const sN = F(S, o, '_Seed');
        const cN = F(S, o, '_CurrnetCount') || F(S, o, '_CurrentCount');
        lottery.push({
          idx,
          combo: LOTTERY_COMBOS[idx] || ('Table #' + (idx + 1)),
          seed: sN ? (Number(readValue(S.buf, sN)) >>> 0) : 0,
          pulls: cN ? Number(readValue(S.buf, cN)) : 0,
        });
      });
    }
  }
  const list = Object.entries(INV.CATALOG)
    .filter(([id, v]) => v.c === 'charm' || (id === ADA_CHARM_ID && (ownedIds.has(id) || equippedSet.has(id))))
    .map(([id, v]) => ({
      id,
      name: v.n,
      owned: ownedIds.has(id),
      equipped: equippedSet.has(id),
      dlc: /deluxe|pre-order/i.test(v.n),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const nonDlc = list.filter((x) => !x.dlc);
  return {
    total: list.length,
    owned: list.filter((x) => x.owned).length,
    missingNonDlc: nonDlc.filter((x) => !x.owned).length,
    silverTokens,
    goldTokens,
    equipped,
    lottery,
    items: list,
  };
}

// Hangs a charm on one of the 3 places of the case (slot 1..3); itemId null / '' empties the place, which the game stores as -1.
// A charm that hangs on another place changes places with this one. A charm that is not owned yet is added to the inventory first.
function setCharm(S, slot, itemId) {
  const places = () => {
    const cm = sec(S, 'CharmManager.GameSaveData');
    const rec = cm && F(S, cm, 'GameSaveRecordList');
    return ((rec && rec.items) || []).map((nid) => F(S, S.parsed.nodes[nid], 'SelectedCharmHashCode'));
  };
  const n = Number(slot);
  const at = places();
  if (!Number.isInteger(n) || n < 1 || n > at.length || !at[n - 1]) throw new Error('No such charm place in this save');
  const id = itemId === null || itemId === undefined || itemId === '' ? '-1' : String(itemId);
  const old = String(readValue(S.buf, at[n - 1]));
  if (old === id || (id === '-1' && old === '0')) return { ok: true, changed: 0, added: false, charms: charms(S) };
  let added = false;
  if (id !== '-1') {
    const it = charms(S).items.find((x) => x.id === id);
    if (!it) throw new Error('This is not a charm');
    if (!it.owned && !it.equipped) {
      if (it.dlc) throw new Error('This charm belongs to a DLC. Add it to the inventory first, if you own the DLC.');
      INV.addItem(S, { itemId: id, count: 1 }); // rebuilds the tree: the places are read again below
      added = true;
    }
  }
  const now = places();
  if (id !== '-1') now.forEach((v, i) => { if (i !== n - 1 && v && String(readValue(S.buf, v)) === id) writeValue(S.buf, v, old); });
  writeValue(S.buf, now[n - 1], id);
  return { ok: true, changed: 1, added, charms: charms(S) };
}

function addAllMissingCharms(S) {
  const cur = charms(S);
  const missing = cur.items.filter((x) => !x.owned && !x.dlc);
  let added = 0;
  for (const ch of missing) {
    INV.addItem(S, { itemId: ch.id, count: 1 });
    added++;
  }
  return { ok: true, changed: added, added, charms: charms(S) };
}

// ---- 6. Merchant Upgrade Cap Unlocker (InGameShopManager) ------------------
function merchantUpgrades(S) {
  const sh = sec(S, 'InGameShopManager.GameSaveData');
  const cu = sh && F(S, sh, 'InGameShopCustomUnlockSaveDatas');
  if (!cu || !cu.items || !cu.items.length) return null;
  let total = 0, unlocked = 0;
  for (const nid of cu.items) {
    const cats = F(S, S.parsed.nodes[nid], 'CategoryDatas');
    if (!cats || !cats.items) continue;
    for (const cid of cats.items) {
      const lvlN = F(S, S.parsed.nodes[cid], 'CurrLevel');
      if (!lvlN) continue;
      total++;
      if (Number(readValue(S.buf, lvlN)) >= 4) unlocked++;
    }
  }
  return total ? { weapons: cu.items.length, unlocked, total, remaining: total - unlocked } : null;
}

function unlockMerchantUpgrades(S) {
  const sh = sec(S, 'InGameShopManager.GameSaveData');
  const cu = sh && F(S, sh, 'InGameShopCustomUnlockSaveDatas');
  if (!cu || !cu.items || !cu.items.length) throw new Error('Merchant upgrade table is not initialized yet (visit the Merchant once first)');
  let changed = 0;
  for (const nid of cu.items) {
    const cats = F(S, S.parsed.nodes[nid], 'CategoryDatas');
    if (!cats || !cats.items) continue;
    for (const cid of cats.items) {
      const lvlN = F(S, S.parsed.nodes[cid], 'CurrLevel');
      if (lvlN && isEditable(lvlN) && Number(readValue(S.buf, lvlN)) < 4) {
        writeValue(S.buf, lvlN, '4');
        changed++;
      }
    }
  }
  return { ok: true, changed, merchantUpgrades: merchantUpgrades(S) };
}

// ---- 7. Profile Unlocker (data00-1.bin) ------------------------------------
// Exact valid earnable Extra Content Shop BonusIDs (259 base + Separate Ways items + 6 Mercenaries rewards).
// Excludes *End sentinels, unused dev placeholders, and paid Deluxe DLC (which cause permanent stuck orange
// "NEW" dots on the Extras menu when force-unlocked on profiles that do not own those DLCs or invisible slots).
const VALID_EXSHOP_IDS = new Set([
  0, 1, 6, 7, 8, 17, 18, 19, 27, 28, 29, 38, 39, 40, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 62,
  69, 70, 71, 76, 77, 78, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103,
  104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 120, 121, 122, 123, 124, 125, 126, 128, 129,
  130, 131, 132, 134, 135, 136, 138, 139, 140, 141, 142, 143, 144, 145, 146, 147, 148, 149, 151, 152, 153, 154, 155, 156,
  157, 158, 159, 162, 163, 169, 170, 171, 172, 173, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187,
  188, 189, 190, 191, 192, 193, 194, 197, 198, 199, 200, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 212, 213,
  214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 270, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 281, 282, 283,
  284, 285, 286, 287, 288, 289, 290, 291, 292, 293, 294, 295, 296, 297, 298, 299, 300, 301, 302, 303, 304, 305, 306, 307,
  308, 309, 310, 311, 312, 313, 314, 315, 316, 317, 318, 319, 321, 322, 323,
  358, 359, 363, 364, 365, 366, 370, 371, 372, 373, 374, 375, 376, 377, 378, 379, 380, 381, 382, 383,
  392, 393, 394, 395, 396, 397, 398, 399, 400, 401, 402, 403, 404, 405, 406, 407, 408, 409, 410, 411,
  424, 426, 427, 428, 429, 430,
]);
// Real earnable GuiCostumeManager IDs (non-DLC, non-unused, non-default)
const VALID_COSTUME_IDS = new Set([102, 103, 104, 110, 111, 112, 201, 202, 211, 221, 300]);
const VALID_ACCESSORY_IDS = new Set([
  1001, 1002, 1003, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014, 1015, 1016, 1017, 1018, 1019, 1020, 1024,
  2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017,
]);
// Extra Content Shop entries of these costumes and accessories. At every start the game locks what is
// not bought there (checked in the game), so opening an item means marking its purchase as well.
const SHOP_COSTUMES = new Set([17, 18, 19, 27, 28, 29, 363, 364, 365, 366, 424]);
const SHOP_ACCESSORIES = new Set([
  38, 39, 40, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 62,
  370, 371, 372, 373, 374, 375, 376, 377, 378, 379, 380, 381, 382, 383,
]);
// Exact RSZ class/field hashes for NewMarkGuiManagerSystemSaveData.Requests entries
const NM_ACC_SPEC = { ch: 1055804745, c: 'chainsaw.NewMarkRequest_ExShopAccessoryCommon', idName: 'AccessoryId', idFh: 1514826601, cat: 20 };
const NM_COS_SPEC = { ch: 3613796620, c: 'chainsaw.NewMarkRequest_ExShopCostumeCommon', idName: 'CostumeId', idFh: 3261686881, cat: 30 };
const NM_CAT_FH = 448770141;
const NM_CHK_FH = 2584387463;
// Paid Deluxe DLC IDs (kept intact if owned by player; skipped during bulk unlock; cleared during stuck-dot repair since Steam auto-restores owned DLC on boot)
const DLC_EXSHOP_IDS = new Set([22, 23, 24, 25, 30, 31, 41, 59, 60, 61, 63]);
const DLC_COSTUME_IDS = new Set([105, 106, 107, 108, 113, 114]);
const DLC_ACCESSORY_IDS = new Set([1004, 1021, 1022, 1023, 1025]);
// Photo Style filters unlocked naturally by gameplay (never treat as dirty unused)
const PHOTO_STYLE_IDS = new Set([344, 345, 346, 347, 348, 349, 350, 351, 352]);

function countStuckNewMarks(S) {
  const gr = sec(S, 'GameRecordManager.SaveData');
  const gc = sec(S, 'GuiCostumeManager.SystemSaveData');
  const nm = sec(S, 'NewMarkGuiManagerSystemSaveData');
  let dirtyUnused = 0, unreadMarks = 0;
  if (gr) {
    const exArr = F(S, gr, 'SaveRecordExShopList');
    if (exArr && exArr.items) {
      for (const nid of exArr.items) {
        const el = F(S, S.parsed.nodes[nid], 'ElementData');
        if (!el) continue;
        const bidN = F(S, el, '_BonusID'), uN = F(S, el, '_IsUnlock'), bN = F(S, el, '_IsBuy'), mN = F(S, el, '_IsNewMark');
        const bid = bidN ? Number(readValue(S.buf, bidN)) : -1;
        const isOn = (uN && Number(readValue(S.buf, uN)) > 0) || (bN && Number(readValue(S.buf, bN)) > 0);
        if (!VALID_EXSHOP_IDS.has(bid) && !DLC_EXSHOP_IDS.has(bid) && !PHOTO_STYLE_IDS.has(bid) && isOn) dirtyUnused++;
        if (mN && Number(readValue(S.buf, mN)) > 0) unreadMarks++;
      }
    }
  }
  if (gc) {
    const scanCos = (field, validSet, dlcSet) => {
      const arr = F(S, gc, field);
      if (!arr || !arr.items) return;
      for (const nid of arr.items) {
        const o = S.parsed.nodes[nid];
        const idN = F(S, o, '_ID'), uN = F(S, o, '_IsUnlock'), mN = F(S, o, '_IsNewMark');
        const id = idN ? Number(readValue(S.buf, idN)) : 0;
        if (id === 0) continue;
        if (!validSet.has(id) && !dlcSet.has(id) && uN && Number(readValue(S.buf, uN)) > 0) dirtyUnused++;
        if (mN && Number(readValue(S.buf, mN)) > 0) unreadMarks++;
      }
    };
    scanCos('saveCostumeDatas', VALID_COSTUME_IDS, DLC_COSTUME_IDS);
    scanCos('saveAccessoryDatas', VALID_ACCESSORY_IDS, DLC_ACCESSORY_IDS);
  }
  if (nm) {
    for (const field of ['Requests', 'Requests01']) {
      const arr = F(S, nm, field);
      if (!arr || !arr.items) continue;
      for (const nid of arr.items) {
        const o = S.parsed.nodes[nid];
        if (!o) continue;
        const chN = F(S, o, '_IsChecked');
        if (chN && Number(readValue(S.buf, chN)) === 0) unreadMarks++;
      }
    }
  }
  const tut = INV.tutorials(S);
  if (tut && tut.dirtyUnused) dirtyUnused += tut.dirtyUnused;
  return { dirtyUnused, unreadMarks };
}

function clearProfileNewMarks(S, cleanDlcToo) {
  const gr = sec(S, 'GameRecordManager.SaveData');
  const gc = sec(S, 'GuiCostumeManager.SystemSaveData');
  const nm = sec(S, 'NewMarkGuiManagerSystemSaveData');
  const setF = (o, k, v) => {
    const n = o && F(S, o, k);
    if (!n || !isEditable(n)) return false;
    if (String(readValue(S.buf, n)) === String(v)) return false;
    writeValue(S.buf, n, String(v));
    return true;
  };
  let changed = 0;
  if (gr) {
    const exArr = F(S, gr, 'SaveRecordExShopList');
    if (exArr && exArr.items) {
      for (const nid of exArr.items) {
        const el = F(S, S.parsed.nodes[nid], 'ElementData');
        if (!el) continue;
        const bidN = F(S, el, '_BonusID');
        const bid = bidN ? Number(readValue(S.buf, bidN)) : -1;
        if (setF(el, '_IsNewMark', 0)) changed++;
        const isUnused = !VALID_EXSHOP_IDS.has(bid) && !PHOTO_STYLE_IDS.has(bid) && (cleanDlcToo || !DLC_EXSHOP_IDS.has(bid));
        if (isUnused) {
          if (setF(el, '_IsUnlock', 0)) changed++;
          if (setF(el, '_IsBuy', 0)) changed++;
        }
      }
    }
    for (const field of ['SaveRecordList', 'SaveRecordList_Cp11']) {
      const arr = F(S, gr, field);
      if (!arr || !arr.items) continue;
      for (const nid of arr.items) {
        const el = F(S, S.parsed.nodes[nid], 'ElementData');
        if (el && setF(el, '_IsNotice', 0)) changed++;
      }
    }
  }
  if (gc) {
    const cleanCos = (field, validSet, dlcSet) => {
      const arr = F(S, gc, field);
      if (!arr || !arr.items) return;
      for (const nid of arr.items) {
        const o = S.parsed.nodes[nid];
        const idN = F(S, o, '_ID');
        const id = idN ? Number(readValue(S.buf, idN)) : 0;
        if (setF(o, '_IsNewMark', 0)) changed++;
        if (id !== 0 && !validSet.has(id) && (cleanDlcToo || !dlcSet.has(id))) {
          if (setF(o, '_IsUnlock', 0)) changed++;
        }
      }
    };
    cleanCos('saveCostumeDatas', VALID_COSTUME_IDS, DLC_COSTUME_IDS);
    cleanCos('saveAccessoryDatas', VALID_ACCESSORY_IDS, DLC_ACCESSORY_IDS);
  }
  if (nm) {
    for (const field of ['Requests', 'Requests01']) {
      const arr = F(S, nm, field);
      if (!arr || !arr.items) continue;
      for (const nid of arr.items) {
        const o = S.parsed.nodes[nid];
        if (!o) continue;
        if (setF(o, '_IsChecked', 1)) changed++;
      }
    }
    // Proactively insert checked (_IsChecked=1) NewMarkRequest entries for unlocked costumes & accessories
    // (especially Separate Ways multi-part sets 2010/2012/2013) so RE4 Remake never spawns stuck orange
    // NEW dots on the Main Story Extras menu on startup.
    changed += ensureCheckedNewMarks(S);
  }
  // Also reset any dirty unused developer placeholder tutorials (avoiding blank "仮テクスチャー" rows in Tutorials)
  const tutSec = sec(S, 'TutorialManager.SystemSaveData');
  const tutArr = tutSec && F(S, tutSec, 'RichTutorialDispSaveData');
  if (tutArr && tutArr.items) {
    for (const nid of tutArr.items) {
      const o = S.parsed.nodes[nid];
      const hN = o && F(S, o, 'Hash');
      const cN = o && F(S, o, 'CurrDispCount');
      if (!hN || !cN) continue;
      const h = Number(readValue(S.buf, hN)) >>> 0;
      if (INV.SKIP_TUTORIAL_HASHES.has(h) && Number(readValue(S.buf, cN)) > 0) {
        if (setF(o, 'CurrDispCount', 0)) changed++;
      }
    }
  }
  return changed;
}

function ensureCheckedNewMarks(S) {
  const nm = sec(S, 'NewMarkGuiManagerSystemSaveData');
  const gc = sec(S, 'GuiCostumeManager.SystemSaveData');
  const reqs = nm && F(S, nm, 'Requests');
  if (!reqs || reqs.k !== 'a' || reqs.et !== 0x11 || !reqs.items || !gc) return 0;

  const haveAcc = new Set(), haveCos = new Set();
  for (const nid of reqs.items) {
    const o = S.parsed.nodes[nid];
    if (!o || !o.c) continue;
    const catN = F(S, o, '_Category');
    const cat = catN ? Number(readValue(S.buf, catN)) : -1;
    if (o.c.endsWith('NewMarkRequest_ExShopAccessoryCommon') && cat === NM_ACC_SPEC.cat) {
      const idN = F(S, o, 'AccessoryId');
      if (idN) haveAcc.add(Number(readValue(S.buf, idN)));
    } else if (o.c.endsWith('NewMarkRequest_ExShopCostumeCommon') && cat === NM_COS_SPEC.cat) {
      const idN = F(S, o, 'CostumeId');
      if (idN) haveCos.add(Number(readValue(S.buf, idN)));
    }
  }

  const missingAcc = [], missingCos = [];
  const collectUnlocked = (field, validSet, haveSet, outArr) => {
    const arr = F(S, gc, field);
    if (!arr || !arr.items) return;
    for (const nid of arr.items) {
      const o = S.parsed.nodes[nid];
      const idN = F(S, o, '_ID'), uN = F(S, o, '_IsUnlock');
      const id = idN ? Number(readValue(S.buf, idN)) : 0;
      if (validSet.has(id) && uN && Number(readValue(S.buf, uN)) > 0 && !haveSet.has(id)) {
        outArr.push(id);
        haveSet.add(id);
      }
    }
  };
  collectUnlocked('saveAccessoryDatas', VALID_ACCESSORY_IDS, haveAcc, missingAcc);
  collectUnlocked('saveCostumeDatas', VALID_COSTUME_IDS, haveCos, missingCos);
  // Also pre-register SW set accessories 2001..2017 whenever any CP11 accessory is bought in ExShop
  const gr = sec(S, 'GameRecordManager.SaveData');
  const exArr = gr && F(S, gr, 'SaveRecordExShopList');
  if (exArr && exArr.items) {
    let anySwAccBought = false;
    for (const nid of exArr.items) {
      const el = F(S, S.parsed.nodes[nid], 'ElementData');
      const bidN = el && F(S, el, '_BonusID'), bN = el && F(S, el, '_IsBuy');
      const bid = bidN ? Number(readValue(S.buf, bidN)) : -1;
      if (bid >= 370 && bid <= 383 && bN && Number(readValue(S.buf, bN)) > 0) { anySwAccBought = true; break; }
    }
    if (anySwAccBought) {
      for (let id = 2001; id <= 2017; id++) {
        if (!haveAcc.has(id)) { missingAcc.push(id); haveAcc.add(id); }
      }
    }
  }

  if (!missingAcc.length && !missingCos.length) return 0;
  const nodes = S.parsed.nodes;
  const pushReq = (spec, itemId) => {
    const objId = nodes.length;
    const idNodeId = objId + 1, catNodeId = objId + 2, chkNodeId = objId + 3;
    const idBuf = Buffer.alloc(4); idBuf.writeInt32LE(itemId, 0);
    const catBuf = Buffer.alloc(4); catBuf.writeInt32LE(spec.cat, 0);
    const chkBuf = Buffer.from([1]);
    nodes.push({
      k: 'o', n: '', p: reqs.id, id: objId, ch: spec.ch, c: spec.c,
      f: [[spec.idName, idNodeId, spec.idFh], ['_Category', catNodeId, NM_CAT_FH], ['_IsChecked', chkNodeId, NM_CHK_FH]],
    });
    nodes.push({ k: 'v', n: spec.idName, p: objId, id: idNodeId, fh: spec.idFh, tag: 1, sz: 4, data: idBuf });
    nodes.push({ k: 'v', n: '_Category', p: objId, id: catNodeId, fh: NM_CAT_FH, tag: 1, sz: 4, data: catBuf });
    nodes.push({ k: 'v', n: '_IsChecked', p: objId, id: chkNodeId, fh: NM_CHK_FH, tag: 2, sz: 1, data: chkBuf });
    reqs.items.push(objId);
    reqs.cnt += 1;
  };
  for (const id of missingAcc) pushReq(NM_ACC_SPEC, id);
  for (const id of missingCos) pushReq(NM_COS_SPEC, id);
  const out = serialize(S.parsed, S.buf);
  const parsed = parse(out.buf);
  if (parsed.trailer !== S.parsed.trailer) throw new Error('Internal error: the file tail changed');
  S.buf = out.buf;
  S.parsed = parsed;
  return missingAcc.length + missingCos.length;
}

// ---- Chosen outfits (data00-1.bin) -----------------------------------------
// GuiCostumeManager.SystemSaveData.CostumeSettingList: 12 cells in the order of the menu "Extra";
// the game reads and writes them itself, only SelectNo matters. Cells 4 and 5 (filter, original
// sounds) and 9 and 11 (accessories of Luis and Wesker, never used) are not offered. The names were
// matched with the menu of the game, whose order is not always the order of the numbers. 2010, 2012
// and 2013 are parts of Ada's sets: the game shows them as None, a set is chosen by its own number.
const OUTFIT_CELLS = [
  { cell: 0, who: 'leon', type: 'costume', items: { 102: 'Jacket', 103: 'Shirt', 104: 'Pinstripe', 105: 'Hero', 106: 'Villain', 107: 'Casual', 108: 'Romantic', 300: 'R.P.D. Uniform' } },
  { cell: 1, who: 'leon', type: 'accessory', items: { 1001: 'Glasses (Lexington)', 1002: 'Glasses (Square)', 1003: 'Glasses (Round)', 1004: 'Sunglasses (Sporty)', 1005: 'Sunglasses (Frameless)', 1006: 'Sunglasses (Round)', 1007: 'Gas Mask', 1008: 'Face Guard', 1009: 'Flight Helmet', 1010: 'Skull Mask', 1011: 'Iron Helmet', 1012: 'Foam Mask', 1013: 'Surgical Mask', 1014: 'Eye Patch', 1015: 'Knitted Hat', 1016: 'Flight Cap', 1017: 'Chicken Hat', 1018: 'Wolf Tail', 1019: 'Deer Antlers', 1020: 'Cat Ears' } },
  { cell: 2, who: 'ashley', type: 'costume', items: { 110: 'Jacket', 111: 'No Jacket', 112: 'Armor', 113: 'Casual', 114: 'Romantic' } },
  { cell: 3, who: 'ashley', type: 'accessory', items: { 1021: 'Hair Color (Red)', 1022: 'Hair Color (Blue)', 1023: 'Glasses (Wellington)', 1024: 'Sunglasses (Cat Eye)', 1025: 'Stylish Mask' } },
  { cell: 6, who: 'ada', type: 'costume', items: { 201: 'Dress', 202: 'Undercover' } },
  { cell: 7, who: 'ada', type: 'accessory', items: { 2001: 'Glasses (Rectangular)', 2002: 'Glasses (Windsor)', 2003: 'Glasses (Round)', 2004: 'Sunglasses (Windsor)', 2005: 'Sunglasses (Oversized)', 2006: 'Sunglasses (Browline)', 2007: 'Hair Color (Green)', 2008: 'Countess Set', 2009: 'Cute Bear Earring', 2011: 'Hair Color (Blonde)', 2014: 'Chicken Hat', 2015: 'Wolf Set', 2016: 'Cat Set', 2017: 'Bear Hat' } },
  { cell: 8, who: 'luis', type: 'costume', items: { 211: 'Vest' } },
  { cell: 10, who: 'wesker', type: 'costume', items: { 221: 'Suit' } },
];

function outfitRecords(S) {
  const gc = sec(S, 'GuiCostumeManager.SystemSaveData');
  const arr = gc && F(S, gc, 'CostumeSettingList');
  if (!arr || !arr.items || arr.items.length !== 12) return null;
  const recs = arr.items.map((nid) => { const o = S.parsed.nodes[nid]; return { no: F(S, o, 'SelectNo') }; });
  if (recs.some((r) => !r.no)) return null;
  const open = new Set();
  for (const field of ['saveCostumeDatas', 'saveAccessoryDatas']) {
    const a = F(S, gc, field);
    for (const nid of (a && a.items) || []) {
      const o = S.parsed.nodes[nid], idN = F(S, o, '_ID'), uN = F(S, o, '_IsUnlock');
      if (idN && uN && Number(readValue(S.buf, uN)) > 0) open.add(Number(readValue(S.buf, idN)));
    }
  }
  return { recs, open };
}

function outfits(S) {
  const r = outfitRecords(S);
  if (!r) return null;
  return {
    cells: OUTFIT_CELLS.map((c) => {
      const id = Number(readValue(S.buf, r.recs[c.cell].no));
      const names = c.items;
      const options = Object.keys(names).map(Number).filter((n) => r.open.has(n)).map((n) => ({ id: n, name: names[n] }));
      return { cell: c.cell, who: c.who, type: c.type, id, name: id === 0 ? 'default' : names[id] || '#' + id, options, closed: Object.keys(names).length - options.length };
    }),
  };
}

// After something was locked again: the game must not keep wearing it
function dropLockedOutfits(S) {
  const o = outfits(S);
  if (o) setOutfit(S, null);
}

// cell = null only takes off what is not unlocked
function setOutfit(S, cell, id) {
  const r = outfitRecords(S);
  if (!r) throw new Error('Outfit data not found in this profile');
  let changed = 0;
  const set = (n, v) => { if (Number(readValue(S.buf, n)) !== v) { writeValue(S.buf, n, v); changed++; } };
  if (cell !== null && cell !== undefined) {
    const c = OUTFIT_CELLS.find((x) => x.cell === Number(cell));
    const v = Number(id);
    if (!c) throw new Error('No such outfit cell');
    if (v !== 0 && !c.items[v]) throw new Error('This item does not belong here');
    if (v !== 0 && !r.open.has(v)) throw new Error('This item is not unlocked in the profile');
    set(r.recs[c.cell].no, v);
  }
  // A choice that is not unlocked here goes back to the default. 4 and 5 are not outfits.
  r.recs.forEach((x, i) => {
    const no = Number(readValue(S.buf, x.no));
    if (i !== 4 && i !== 5 && no !== 0 && !r.open.has(no)) set(x.no, 0);
  });
  return { ok: true, changed, outfits: outfits(S) };
}

// ---- Clockwork Castellans in the levels (data00-1.bin) ---------------------
// GimmickManager.SystemSaveData.Datas: one entry per figure the game has seen broken, for all slots.
// IsBroken = 0 brings the figure back (checked in the game). The object ids below are all 16 figures
// placed in the game's level files; 13 of them were also seen in a real profile.
const FIGURE_IDS = [[11, 3072], [11, 3438], [11, 3439], [11, 3440], [11, 3441], [12, 1152], [12, 2199], [12, 2200], [12, 2201], [12, 2202],
  [17, 745], [17, 746], [17, 747], [17, 748], [17, 749], [17, 750]];

function figureEntries(S) {
  const gm = sec(S, 'GimmickManager.SystemSaveData');
  const arr = gm && F(S, gm, 'Datas');
  if (!arr || arr.k !== 'a' || arr.et !== 0x11 || !arr.items) return null;
  const list = [];
  for (const nid of arr.items) {
    const acc = F(S, S.parsed.nodes[nid], 'Accessories');
    for (const aid of (acc && acc.items) || []) {
      const o = S.parsed.nodes[aid];
      if (!o.c || !o.c.endsWith('GmSrRamon.SrRamonData')) continue;
      const id = F(S, o, 'ID'), brk = F(S, o, 'IsBroken');
      if (id && brk) list.push({ key: readValue(S.buf, F(S, id, '_Group')) + ':' + readValue(S.buf, F(S, id, '_Index')), brk });
    }
  }
  return { arr, list };
}

function worldFigures(S) {
  const e = figureEntries(S);
  if (!e) return null;
  return { total: 16, known: FIGURE_IDS.length, broken: e.list.filter((x) => Number(readValue(S.buf, x.brk)) === 1).length };
}

function setWorldFigures(S, action) {
  const e = figureEntries(S);
  if (!e) throw new Error('Clockwork Castellan data not found in this profile');
  let changed = 0;
  const set = (v) => { for (const x of e.list) if (Number(readValue(S.buf, x.brk)) !== v) { writeValue(S.buf, x.brk, v); changed++; } };
  if (action === 'restore-all') set(0);
  else if (action === 'break-all') {
    set(1);
    const have = new Set(e.list.map((x) => x.key));
    const missing = FIGURE_IDS.filter(([g, i]) => !have.has(g + ':' + i));
    if (missing.length) {
      const nodes = S.parsed.nodes;
      const add = (n) => { n.id = nodes.length; nodes.push(n); return n; };
      const val = (p, n, fh, tag, sz, v) => { const data = Buffer.alloc(sz); data.writeUIntLE(v, 0, sz); return [n, add({ k: 'v', n, p, fh, tag, sz, data }).id, fh]; };
      const FH = { id: 1941915881, cat: 448770141, kind: 2575978092, grp: 1632073539, idx: 1961820349, acc: 2466000078, brk: 2920396063 };
      const ctx = (p, g, i) => {
        const o = add({ k: 'o', n: 'ID', p, ch: 2677371881, c: 'chainsaw.ContextID', f: [], fh: FH.id });
        o.f.push(val(o.id, '_Category', FH.cat, 1, 1, 1), val(o.id, '_Kind', FH.kind, 4, 1, 0),
          val(o.id, '_Group', FH.grp, 7, 4, g), val(o.id, '_Index', FH.idx, 7, 4, i));
        return ['ID', o.id, FH.id];
      };
      for (const [g, i] of missing) {
        const it = add({ k: 'o', n: '', p: e.arr.id, ch: 851843460, c: 'chainsaw.GimmickManager.SystemSaveItem', f: [] });
        it.f.push(ctx(it.id, g, i));
        const acc = add({ k: 'a', n: 'Accessories', p: it.id, fh: FH.acc, et: 0x11, esz: 8, cnt: 1, fl: 1, items: [] });
        it.f.push(['Accessories', acc.id, FH.acc]);
        const r = add({ k: 'o', n: '0', p: acc.id, ch: 1549452999, c: 'chainsaw.GmSrRamon.SrRamonData', f: [] });
        acc.items.push(r.id);
        r.f.push(ctx(r.id, g, i), val(r.id, 'IsBroken', FH.brk, 2, 1, 1));
        e.arr.items.push(it.id); e.arr.cnt += 1; changed++;
      }
      const out = serialize(S.parsed, S.buf);
      const parsed = parse(out.buf);
      if (parsed.trailer !== S.parsed.trailer) throw new Error('Internal error: the file tail changed');
      S.buf = out.buf; S.parsed = parsed;
    }
  } else throw new Error('Unknown figures action');
  return { ok: true, changed, ...worldFigures(S) };
}

function profileUnlocks(S) {
  const gr = sec(S, 'GameRecordManager.SaveData');
  const gc = sec(S, 'GuiCostumeManager.SystemSaveData');
  const sg = sec(S, 'ShootingGalleryManager.SystemSaveData');
  if (!gr && !gc && !sg) return null;
  const out = {};
  const countRecordList = (arrN, skipZeroId) => {
    if (!arrN || !arrN.items) return null;
    let total = 0, unlocked = 0;
    for (const nid of arrN.items) {
      const el = F(S, S.parsed.nodes[nid], 'ElementData');
      if (!el) continue;
      const idN = F(S, el, '_RecordID');
      if (skipZeroId && idN && Number(readValue(S.buf, idN)) <= 0) continue;
      const uN = F(S, el, '_IsUnlock');
      if (!uN) continue;
      total++;
      if (Number(readValue(S.buf, uN)) > 0) unlocked++;
    }
    return { total, unlocked, locked: total - unlocked };
  };
  if (gr) {
    out.challengesMain = countRecordList(F(S, gr, 'SaveRecordList'), true);
    out.challengesSw = countRecordList(F(S, gr, 'SaveRecordList_Cp11'), false);
    const exArr = F(S, gr, 'SaveRecordExShopList');
    if (exArr && exArr.items) {
      let total = 0, unlocked = 0, bought = 0;
      for (const nid of exArr.items) {
        const el = F(S, S.parsed.nodes[nid], 'ElementData');
        if (!el) continue;
        const bidN = F(S, el, '_BonusID');
        const bid = bidN ? Number(readValue(S.buf, bidN)) : -1;
        if (!VALID_EXSHOP_IDS.has(bid)) continue;
        const uN = F(S, el, '_IsUnlock'), bN = F(S, el, '_IsBuy');
        if (!uN) continue;
        total++;
        if (Number(readValue(S.buf, uN)) > 0) unlocked++;
        // Game modes (0, 1) have no _IsBuy purchase state
        if (bid === 0 || bid === 1 ? Number(readValue(S.buf, uN)) > 0 : (bN && Number(readValue(S.buf, bN)) > 0)) bought++;
      }
      out.exShop = { total, unlocked, bought, locked: total - unlocked, unbought: total - bought };
    }
  }
  if (gc) {
    const countCos = (field, validSet) => {
      const arr = F(S, gc, field);
      if (!arr || !arr.items) return null;
      let total = 0, unlocked = 0;
      for (const nid of arr.items) {
        const o = S.parsed.nodes[nid];
        const idN = F(S, o, '_ID'), uN = F(S, o, '_IsUnlock');
        const id = idN ? Number(readValue(S.buf, idN)) : 0;
        if (!uN || !validSet.has(id)) continue;
        total++;
        if (Number(readValue(S.buf, uN)) > 0) unlocked++;
      }
      return { total, unlocked, locked: total - unlocked };
    };
    out.costumes = countCos('saveCostumeDatas', VALID_COSTUME_IDS);
    out.accessories = countCos('saveAccessoryDatas', VALID_ACCESSORY_IDS);
  }
  if (sg) {
    const arr = F(S, sg, 'ScoreDatas');
    if (arr && arr.items) {
      let total = 0, cleared = 0, sRank = 0, allCoins = 0;
      for (const nid of arr.items) {
        const o = S.parsed.nodes[nid];
        total++;
        const cl = F(S, o, 'IsClear') && Number(readValue(S.buf, F(S, o, 'IsClear'))) > 0;
        const rk = F(S, o, 'BestRank') ? Number(readValue(S.buf, F(S, o, 'BestRank'))) : 3;
        const cn = F(S, o, 'IsAllCoin') && Number(readValue(S.buf, F(S, o, 'IsAllCoin'))) > 0;
        if (cl) cleared++;
        if (cl && rk === 0) sRank++;
        if (cn) allCoins++;
      }
      out.gallery = { total, cleared, sRank, allCoins };
    }
  }
  out.newMarks = countStuckNewMarks(S);
  return out;
}

function setProfileUnlocks(S, kind, action) {
  const gr = sec(S, 'GameRecordManager.SaveData');
  const gc = sec(S, 'GuiCostumeManager.SystemSaveData');
  const sg = sec(S, 'ShootingGalleryManager.SystemSaveData');
  const setF = (o, k, v) => {
    const n = F(S, o, k);
    if (!n || !isEditable(n)) return false;
    if (String(readValue(S.buf, n)) === String(v)) return false;
    writeValue(S.buf, n, String(v));
    return true;
  };
  let changed = 0;
  if (kind === 'newMarks' && action === 'clear') {
    changed += clearProfileNewMarks(S, true);
  } else if (kind === 'exShop') {
    const arr = gr && F(S, gr, 'SaveRecordExShopList');
    if (!arr || !arr.items) throw new Error('Extra Content Shop data not found');
    for (const nid of arr.items) {
      const el = F(S, S.parsed.nodes[nid], 'ElementData');
      if (!el) continue;
      const bidN = F(S, el, '_BonusID');
      const bid = bidN ? Number(readValue(S.buf, bidN)) : -1;
      if (!VALID_EXSHOP_IDS.has(bid)) continue;
      let ch = false;
      if (action === 'unlock-all') {
        if (setF(el, '_IsUnlock', 1)) ch = true;
        setF(el, '_IsNewMark', 0);
      } else if (action === 'buy-all') {
        if (setF(el, '_IsUnlock', 1)) ch = true;
        if (bid !== 0 && bid !== 1 && setF(el, '_IsBuy', 1)) ch = true;
        setF(el, '_IsNewMark', 0);
      } else if (action === 'reset-all') {
        if (setF(el, '_IsUnlock', 0)) ch = true;
        if (setF(el, '_IsBuy', 0)) ch = true;
        setF(el, '_IsNewMark', 0);
      } else throw new Error('Unknown action');
      if (ch) changed++;
    }
    // Sync only real earnable GuiCostumeManager costumes & accessories so RE4 keeps them unlocked without spawning invisible NEW dots
    if (action === 'buy-all' && gc) {
      for (const [field, validSet] of [['saveCostumeDatas', VALID_COSTUME_IDS], ['saveAccessoryDatas', VALID_ACCESSORY_IDS]]) {
        const carr = F(S, gc, field);
        if (!carr || !carr.items) continue;
        for (const nid of carr.items) {
          const o = S.parsed.nodes[nid];
          const idN = F(S, o, '_ID');
          const id = idN ? Number(readValue(S.buf, idN)) : 0;
          if (!validSet.has(id)) continue;
          if (setF(o, '_IsUnlock', 1)) changed++;
          setF(o, '_IsNewMark', 0);
        }
      }
    }
    changed += clearProfileNewMarks(S, false);
  } else if (kind === 'challengesMain' || kind === 'challengesSw') {
    const field = kind === 'challengesMain' ? 'SaveRecordList' : 'SaveRecordList_Cp11';
    const arr = gr && F(S, gr, field);
    if (!arr || !arr.items) throw new Error('Challenges data not found');
    const on = action === 'unlock-all' ? 1 : action === 'reset-all' ? 0 : null;
    if (on === null) throw new Error('Unknown action');
    for (const nid of arr.items) {
      const el = F(S, S.parsed.nodes[nid], 'ElementData');
      if (!el) continue;
      const idN = F(S, el, '_RecordID');
      if (kind === 'challengesMain' && idN && Number(readValue(S.buf, idN)) <= 0) continue;
      if (setF(el, '_IsUnlock', on)) {
        setF(el, '_IsNotice', 0);
        changed++;
      }
    }
  } else if (kind === 'costumes' || kind === 'accessories') {
    const field = kind === 'costumes' ? 'saveCostumeDatas' : 'saveAccessoryDatas';
    const validSet = kind === 'costumes' ? VALID_COSTUME_IDS : VALID_ACCESSORY_IDS;
    const arr = gc && F(S, gc, field);
    if (!arr || !arr.items) throw new Error('Costume/Accessory data not found');
    const on = action === 'unlock-all' ? 1 : action === 'reset-all' ? 0 : null;
    if (on === null) throw new Error('Unknown action');
    for (const nid of arr.items) {
      const o = S.parsed.nodes[nid];
      const idN = F(S, o, '_ID');
      const id = idN ? Number(readValue(S.buf, idN)) : 0;
      if (!validSet.has(id)) continue;
      if (setF(o, '_IsUnlock', on)) changed++;
      setF(o, '_IsNewMark', 0);
    }
    const shopIds = kind === 'costumes' ? SHOP_COSTUMES : SHOP_ACCESSORIES;
    const shop = gr && F(S, gr, 'SaveRecordExShopList');
    for (const nid of (shop && shop.items) || []) {
      const el = F(S, S.parsed.nodes[nid], 'ElementData');
      const bidN = el && F(S, el, '_BonusID');
      if (!bidN || !shopIds.has(Number(readValue(S.buf, bidN)))) continue;
      const u = setF(el, '_IsUnlock', on), bought = setF(el, '_IsBuy', on);
      if (u || bought) changed++;
      setF(el, '_IsNewMark', 0);
    }
    changed += clearProfileNewMarks(S, false);
  } else if (kind === 'gallery') {
    const arr = sg && F(S, sg, 'ScoreDatas');
    if (!arr || !arr.items) throw new Error('Profile Shooting Gallery data not found');
    for (const nid of arr.items) {
      const o = S.parsed.nodes[nid];
      let ch = false;
      if (action === 's-rank-all') {
        if (setF(o, 'IsClear', 1)) ch = true;
        if (setF(o, 'BestRank', 0)) ch = true;
        if (setF(o, 'IsAllCoin', 1)) ch = true;
        const hsN = F(S, o, 'HighScore');
        if (hsN && Number(readValue(S.buf, hsN)) < 10000 && setF(o, 'HighScore', 10000)) ch = true;
      } else if (action === 'reset-all') {
        if (setF(o, 'IsClear', 0)) ch = true;
        if (setF(o, 'BestRank', 3)) ch = true;
        if (setF(o, 'IsAllCoin', 0)) ch = true;
        if (setF(o, 'HighScore', 0)) ch = true;
      } else throw new Error('Unknown action');
      if (ch) changed++;
    }
  } else {
    throw new Error('Unknown profile unlock category');
  }
  dropLockedOutfits(S);
  return { ok: true, changed, profileUnlocks: profileUnlocks(S), profileRewards: profileRewards(S) };
}

// Which file a decrypted save is: 'profile' (data00-1.bin), 'main' or 'separateWays' (a slot), 'slot' (a slot of an unknown campaign), null (neither)
function saveKind(S) {
  if (sec(S, 'GameRecordManager.SaveData')) return 'profile';
  if (!sec(S, 'CampaignManager.GameData')) return null;
  const f = INV.files(S); // the list of documents differs by campaign from the very start, before any chapter is finished
  if (f && f.items.length) return f.items.some((x) => x.id >= 600 && x.id < 10000) ? 'separateWays' : 'main';
  return 'slot';
}

// The profile numbers with the Extra Content Shop counted as in the unlocker: only entries that can really be bought
function profile(S) {
  const p = INV.profile(S);
  const u = p && profileUnlocks(S);
  return u && u.exShop ? { ...p, exShop: u.exShop } : p;
}

// ---- 8. Case Loadout Export / Import (.json) -------------------------------
function exportLoadout(S, isSw) {
  const invs = INV.model(S);
  const c = invs[0];
  if (!c) throw new Error('No attaché case found in this slot');
  const ov = INV.overview(S);
  const weapons = [];
  const items = [];
  for (const it of c.items) {
    const id = String(it.itemId.value);
    if (it.cat === 'weapon') {
      const upg = {};
      if (it.upg) for (const u of it.upg) upg[u.key] = Number(u.level.value);
      weapons.push({ itemId: id, name: it.name, upg });
    } else if (it.cat !== 'throw' || ['277075456', '277077056', '277078656', '277080256', '277081856', '277083456'].includes(id)) {
      items.push({ itemId: id, name: it.name, cat: it.cat, count: it.count ? Number(it.count.value) : 1 });
    }
  }
  return {
    format: 're4-loadout-v1',
    campaign: isSw ? 'separateWays' : 'main',
    exportedAt: new Date().toISOString(),
    caseSize: c.size ? Number(c.size.value) : null,
    caseSkin: ov.caseSkin || null,
    weapons,
    items,
  };
}

function importLoadout(S, loadout, isSw) {
  if (!loadout || loadout.format !== 're4-loadout-v1') throw new Error('Invalid loadout file (expected re4-loadout-v1 JSON)');
  const wantCamp = isSw ? 'separateWays' : 'main';
  if (loadout.campaign && loadout.campaign !== wantCamp) {
    throw new Error('Campaign mismatch: this loadout is from ' + (loadout.campaign === 'separateWays' ? 'Separate Ways' : 'Main Story') + ' and cannot be imported into the other campaign.');
  }
  let weaponsAdded = 0, weaponsUpgraded = 0, itemsAdded = 0, skipped = 0;
  // Enlarge case if needed
  const m0 = INV.model(S)[0];
  if (m0 && m0.size && Number.isInteger(loadout.caseSize) && loadout.caseSize > Number(m0.size.value)) {
    try { INV.setCaseSize(S, Math.min(4, loadout.caseSize)); } catch { /* ignore */ }
  }
  if (loadout.caseSkin && INV.CASE_SKIN_NAMES[loadout.caseSkin]) {
    try { INV.setCaseSkin(S, loadout.caseSkin); } catch { /* ignore */ }
  }
  const libIds = new Set(INV.libraryList(isSw).map((w) => String(w.itemId)));
  for (const w of (loadout.weapons || [])) {
    const wid = String(w.itemId);
    let where = null, idx = -1;
    const curCase = INV.model(S)[0];
    if (curCase) idx = curCase.items.findIndex((it) => String(it.itemId.value) === wid);
    if (idx >= 0) where = 0;
    else {
      const st = INV.storage(S) || [];
      idx = st.findIndex((it) => String(it.itemId.value) === wid);
      if (idx >= 0) where = 'storage';
    }
    if (where === null && libIds.has(wid)) {
      try {
        if (INV.STORAGE_ONLY.has(wid)) {
          INV.libraryToStorage(S, wid, isSw);
          const st = INV.storage(S) || [];
          idx = st.length - 1; where = 'storage';
        } else {
          try {
            INV.addWeaponFromLibrary(S, wid, isSw);
            const cur = INV.model(S)[0];
            idx = cur.items.length - 1; where = 0;
          } catch {
            // Case full -> fall back to Storage!
            INV.libraryToStorage(S, wid, isSw);
            const st = INV.storage(S) || [];
            idx = st.length - 1; where = 'storage';
          }
        }
        weaponsAdded++;
      } catch { skipped++; continue; }
    } else if (where === null) {
      skipped++; continue;
    }
    if (w.upg && where !== null && idx >= 0) {
      let upgChanged = false;
      for (const [k, lv] of Object.entries(w.upg)) {
        try { INV.setUpgrade(S, where, idx, k, Number(lv)); upgChanged = true; } catch { /* ignore unsupported stat */ }
      }
      if (upgChanged) weaponsUpgraded++;
    }
  }
  for (const it of (loadout.items || [])) {
    const id = String(it.itemId);
    if (!INV.CATALOG[id]) { skipped++; continue; }
    try {
      INV.addItem(S, { itemId: id, count: Math.max(1, Number(it.count) || 1) });
      itemsAdded++;
    } catch { skipped++; }
  }
  const changed = weaponsAdded + weaponsUpgraded + itemsAdded;
  return { ok: true, changed, weaponsAdded, weaponsUpgraded, itemsAdded, skipped };
}

// ---- 9. Challenge Run Tracker & Fixer (GameRecordManager.GameSaveData) -----
const MAIN_CHALLENGES = [
  { key: 'frugalist', paramId: 8, recordId: 'Record_095' },       // No recovery items
  { key: 'minimalist', paramId: 9, recordId: 'Record_096' },      // Handguns & knives only
  { key: 'silentStranger', paramId: 10, recordId: 'Record_097' }, // Never talk to the Merchant
  { key: 'proAgent', paramId: 11, recordId: 'Record_103' },       // Professional without bonus weapons
];
const SW_CHALLENGES = [
  { key: 'swNoHeal', paramId: 20, recordId: 'Record_247' },       // No Herbs, No Problem
  { key: 'swMinimalist', paramId: 21, recordId: 'Record_248' },   // Enough to Get the Job Done
  { key: 'swNoMerchant', paramId: 22, recordId: 'Record_249' },   // No Time to Shop
];

function challengeRun(S, isSw) {
  const gr = sec(S, 'GameRecordManager.GameSaveData');
  const arr = gr && F(S, gr, 'GameSaveRecordList');
  if (!arr || !arr.items || !arr.items.length) return null;
  const byParam = new Map();
  for (const nid of arr.items) {
    const o = S.parsed.nodes[nid];
    const idN = F(S, o, '_RecordParamID');
    const unN = F(S, o, '_Unattainable');
    const ctN = F(S, o, '_Count');
    if (!idN || !unN || !ctN) continue;
    byParam.set(Number(readValue(S.buf, idN)), { unN, ctN });
  }
  const gs = INV.gameStats(S);
  const sw = isSw === true || (gs && gs.mode === 'separateWays');
  const defs = sw ? SW_CHALLENGES : MAIN_CHALLENGES;
  const items = [];
  for (const def of defs) {
    const entry = byParam.get(def.paramId);
    if (!entry) continue;
    const unattainable = Number(readValue(S.buf, entry.unN));
    const count = Number(readValue(S.buf, entry.ctN));
    items.push({
      key: def.key,
      paramId: def.paramId,
      recordId: def.recordId,
      violated: unattainable > 0 || count > 0,
      unattainable,
      count,
    });
  }
  if (!items.length) return null;
  const violatedCount = items.filter((x) => x.violated).length;
  return { mode: sw ? 'separateWays' : 'main', total: items.length, intact: items.length - violatedCount, violated: violatedCount, items };
}

function fixChallengeRun(S, key, isSw) {
  const gr = sec(S, 'GameRecordManager.GameSaveData');
  const arr = gr && F(S, gr, 'GameSaveRecordList');
  if (!arr || !arr.items) throw new Error('Challenge run tracking data not found in this save');
  const gs = INV.gameStats(S);
  const sw = isSw === true || (gs && gs.mode === 'separateWays');
  const defs = sw ? SW_CHALLENGES : MAIN_CHALLENGES;
  const wanted = key === 'all' ? defs : defs.filter((d) => d.key === key);
  if (!wanted.length) throw new Error('Unknown challenge key: ' + key);
  const paramIds = new Set(wanted.map((d) => d.paramId));
  let changed = 0;
  for (const nid of arr.items) {
    const o = S.parsed.nodes[nid];
    const idN = F(S, o, '_RecordParamID');
    if (!idN || !paramIds.has(Number(readValue(S.buf, idN)))) continue;
    const unN = F(S, o, '_Unattainable');
    const ctN = F(S, o, '_Count');
    let ch = false;
    if (unN && isEditable(unN) && Number(readValue(S.buf, unN)) !== 0) { writeValue(S.buf, unN, '0'); ch = true; }
    if (ctN && isEditable(ctN) && Number(readValue(S.buf, ctN)) !== 0) { writeValue(S.buf, ctN, '0'); ch = true; }
    if (ch) changed++;
  }
  return { ok: true, changed, challengeRun: challengeRun(S, sw) };
}

// ---- 10. Run Stats Editor (GameStatsManager: Deaths, Damage, Kills, Accuracy)
function runStats(S) {
  const gs = sec(S, 'GameStatsManager.GameSaveData');
  if (!gs) return null;
  const og = F(S, gs, '_OngoingSave');
  const hist = F(S, gs, '_CurrentChapterStatsHistorySave');
  if (!og) return null;
  const readN = (o, k) => { const n = o && F(S, o, k); return n ? Number(readValue(S.buf, n)) : 0; };
  let deaths = readN(og, '_Death');
  let damage = readN(og, '_DamageCount');
  let kills = readN(og, '_KillCount');
  let hitAttempt = readN(og, '_HitAttempt');
  let hitSuccess = readN(og, '_HitSuccess');
  const chapters = hist && hist.items ? hist.items.length : 0;
  if (hist && hist.items) {
    for (const nid of hist.items) {
      const ch = S.parsed.nodes[nid];
      deaths += readN(ch, '_Death');
      damage += readN(ch, '_DamageCount');
      kills += readN(ch, '_KillCount');
      hitAttempt += readN(ch, '_HitAttempt');
      hitSuccess += readN(ch, '_HitSuccess');
    }
  }
  const accuracy = hitAttempt > 0 ? Math.min(100, Math.round((100 * hitSuccess) / hitAttempt)) : null;
  return { deaths, damage, kills, hitSuccess, hitAttempt, accuracy, chapters };
}

function setRunStats(S, opts) {
  const gs = sec(S, 'GameStatsManager.GameSaveData');
  const og = gs && F(S, gs, '_OngoingSave');
  const hist = gs && F(S, gs, '_CurrentChapterStatsHistorySave');
  if (!og) throw new Error('Run statistics section not found in this save');
  const chNodes = (hist && hist.items ? hist.items : []).map((nid) => S.parsed.nodes[nid]);
  const setF = (o, k, v) => {
    const n = o && F(S, o, k);
    if (!n || !isEditable(n)) return false;
    if (String(readValue(S.buf, n)) === String(v)) return false;
    writeValue(S.buf, n, String(v));
    return true;
  };
  let changed = 0;
  const setAggregate = (field, rawVal, maxVal, label) => {
    if (rawVal === undefined || rawVal === null || rawVal === '') return;
    const v = Math.trunc(Number(rawVal));
    if (!Number.isInteger(v) || v < 0 || v > maxVal) throw new Error(`${label} must be between 0 and ${maxVal}`);
    // The form always sends every field: an unchanged total is left alone. A changed one keeps the history of the chapters:
    // more goes to the current chapter, less is taken from the current chapter first and then from the latest ones.
    const nodes = [og, ...chNodes.slice().reverse()].map((o) => F(S, o, field)).filter((n) => n && isEditable(n));
    const vals = nodes.map((n) => Number(readValue(S.buf, n)));
    let diff = v - vals.reduce((a, x) => a + x, 0);
    for (let i = 0; i < nodes.length && diff !== 0; i++) {
      const next = diff > 0 ? vals[i] + diff : Math.max(0, vals[i] + diff);
      diff -= next - vals[i];
      if (next !== vals[i]) { writeValue(S.buf, nodes[i], String(next)); changed++; }
    }
  };
  setAggregate('_Death', opts.deaths, 99999, 'Deaths');
  setAggregate('_DamageCount', opts.damage, 999999, 'Damage taken');
  setAggregate('_KillCount', opts.kills, 999999, 'Kills');

  if (opts.accuracy !== undefined && opts.accuracy !== null && opts.accuracy !== '') {
    const pct = Number(opts.accuracy);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) throw new Error('Accuracy must be between 0 and 100');
    const allNodes = [...chNodes, og];
    let totalAtt = 0;
    for (const o of allNodes) {
      const aN = F(S, o, '_HitAttempt');
      if (aN) totalAtt += Number(readValue(S.buf, aN));
    }
    const now = runStats(S).accuracy;
    if (now !== null && now === pct) {
      // unchanged (the form shows the rounded value): keep the exact hits
    } else if (totalAtt === 0 && pct > 0) {
      if (setF(og, '_HitAttempt', 100)) changed++;
      if (setF(og, '_HitSuccess', Math.round(pct))) changed++;
    } else {
      for (const o of allNodes) {
        const aN = F(S, o, '_HitAttempt');
        if (!aN) continue;
        const att = Number(readValue(S.buf, aN));
        const want = Math.min(att, Math.max(0, Math.round((att * pct) / 100)));
        if (setF(o, '_HitSuccess', want)) changed++;
      }
    }
  }
  return { ok: true, changed, runStats: runStats(S) };
}

// ---- 11. The Mercenaries Editor (data00-1.bin -> AdditionalManager) --------
const MERC_STAGES = [
  { id: 0, key: 'village', name: 'Village' },
  { id: 1, key: 'castle', name: 'Castle' },
  { id: 2, key: 'island', name: 'Island' },
  { id: 3, key: 'docks', name: 'The Docks' },
];
const MERC_CHARAS = [
  { id: 0, key: 'leon', name: 'Leon' },
  { id: 1, key: 'leonPinstripe', name: 'Leon (Pinstripe)' },
  { id: 2, key: 'luis', name: 'Luis' },
  { id: 3, key: 'krauser', name: 'Krauser' },
  { id: 4, key: 'hunk', name: 'HUNK' },
  { id: 5, key: 'ada', name: 'Ada' },
  { id: 6, key: 'adaDress', name: 'Ada (Dress)' },
  { id: 7, key: 'wesker', name: 'Wesker' },
];
const MERC_RANK_LABELS = { '-1': '—', 0: 'C', 1: 'B', 2: 'A', 3: 'S', 4: 'S+', 5: 'S++' };
// Scores typed by hand stop here: enough for S++ (1,000,000), but well below the best real runs (about 2,200,000), so an edited score cannot top the online leaderboards.
// A higher score the player already has is kept.
const MERC_SCORE_MAX = 1500000;
const MERC_RANK_PRESETS = {
  0: { score: 25000, combo: 15 },
  1: { score: 60000, combo: 25 },
  2: { score: 120000, combo: 40 },
  3: { score: 250000, combo: 60 },
  4: { score: 550000, combo: 110 },
  5: { score: 1050000, combo: 150 },
};

const MERC_DEFAULT_CHARAS = [0, 5]; // Leon & Ada are unlocked by default
const MERC_UNLOCKABLE_CHARAS = [2, 3, 4, 7, 1, 6]; // Luis, Krauser, HUNK, Wesker, Leon Pinstripe, Ada Dress
const MERC_DEFAULT_STAGES = [0]; // Village is unlocked by default
const MERC_UNLOCKABLE_STAGES = [1, 2, 3]; // Castle, Island, The Docks
const MERC_FIGURE_BONUS_IDS = [426, 427, 428, 429, 430]; // CP12_Figure000..004

function mercenariesInfoNode(S) {
  const am = sec(S, 'AdditionalManager.SystemSaveData');
  const sd = am && F(S, am, 'SaveData');
  return sd ? F(S, sd, 'InfoSaveData') : null;
}

function mercenariesHighScoresNode(S) {
  const am = sec(S, 'AdditionalManager.SystemSaveData');
  const sd = am && F(S, am, 'SaveData');
  const rs = sd && F(S, sd, 'ResultSaveData');
  const hs = rs && F(S, rs, 'HighScores');
  if (!hs || !hs.items || hs.items.length < 32) return null;
  return hs;
}

function readInt32Array(S, arrN) {
  if (!arrN || arrN.k !== 'a' || arrN.blob || arrN.esz !== 4 || !arrN.cnt) return [];
  const out = [];
  for (let i = 0; i < arrN.cnt; i++) out.push(S.buf.readInt32LE(arrN.off + i * 4));
  return out;
}

function writeInfoInt32Arrays(S, updates) {
  const info = mercenariesInfoNode(S);
  if (!info) return false;
  let dirty = false;
  for (const [field, vals] of Object.entries(updates)) {
    const arrN = F(S, info, field);
    if (!arrN || arrN.k !== 'a' || arrN.blob || arrN.esz !== 4) continue;
    const cur = readInt32Array(S, arrN);
    if (cur.length === vals.length && cur.every((v, i) => v === vals[i])) continue;
    const buf = Buffer.alloc(vals.length * 4);
    vals.forEach((v, i) => buf.writeInt32LE(v, i * 4));
    arrN.cnt = vals.length;
    arrN.data = buf;
    dirty = true;
  }
  if (!dirty) return false;
  const out = serialize(S.parsed, S.buf);
  const parsed = parse(out.buf);
  if (parsed.trailer !== S.parsed.trailer) throw new Error('Internal error: the file tail changed');
  S.buf = out.buf;
  S.parsed = parsed;
  return true;
}

function mercenariesRewardsStatus(S) {
  const gr = sec(S, 'GameRecordManager.SaveData');
  const exArr = gr && F(S, gr, 'SaveRecordExShopList');
  const gc = sec(S, 'GuiCostumeManager.SystemSaveData');
  const exById = new Map();
  if (exArr && exArr.items) {
    for (const nid of exArr.items) {
      const el = F(S, S.parsed.nodes[nid], 'ElementData');
      const bidN = el && F(S, el, '_BonusID');
      if (bidN) exById.set(Number(readValue(S.buf, bidN)), el);
    }
  }
  const isBought = (bid) => {
    const el = exById.get(bid);
    if (!el) return false;
    const uN = F(S, el, '_IsUnlock'), bN = F(S, el, '_IsBuy');
    return !!(uN && Number(readValue(S.buf, uN)) > 0 && bN && Number(readValue(S.buf, bN)) > 0);
  };
  let rpdGui = true;
  if (gc) {
    const cArr = F(S, gc, 'saveCostumeDatas');
    if (cArr && cArr.items) {
      for (const nid of cArr.items) {
        const o = S.parsed.nodes[nid];
        const idN = F(S, o, '_ID'), uN = F(S, o, '_IsUnlock');
        if (idN && Number(readValue(S.buf, idN)) === 300) { rpdGui = !!(uN && Number(readValue(S.buf, uN)) > 0); break; }
      }
    }
  }
  const handcannon = isBought(7);
  const rpd = isBought(424) && rpdGui;
  const figuresOwned = MERC_FIGURE_BONUS_IDS.filter((id) => isBought(id)).length;
  const figuresTotal = MERC_FIGURE_BONUS_IDS.length;
  return { handcannon, rpd, figuresOwned, figuresTotal, allOwned: handcannon && rpd && figuresOwned === figuresTotal };
}

function unlockMercenariesRewardsInPlace(S, which) {
  const gr = sec(S, 'GameRecordManager.SaveData');
  const exArr = gr && F(S, gr, 'SaveRecordExShopList');
  const gc = sec(S, 'GuiCostumeManager.SystemSaveData');
  const setF = (o, k, v) => {
    const n = o && F(S, o, k);
    if (!n || !isEditable(n)) return false;
    if (String(readValue(S.buf, n)) === String(v)) return false;
    writeValue(S.buf, n, String(v));
    return true;
  };
  const bonusIds = new Set();
  if (which === 'all' || which === 'handcannon') bonusIds.add(7);
  if (which === 'all' || which === 'rpd') bonusIds.add(424);
  if (which === 'all') for (const id of MERC_FIGURE_BONUS_IDS) bonusIds.add(id);
  let changed = 0;
  if (exArr && exArr.items) {
    for (const nid of exArr.items) {
      const el = F(S, S.parsed.nodes[nid], 'ElementData');
      const bidN = el && F(S, el, '_BonusID');
      if (!bidN || !bonusIds.has(Number(readValue(S.buf, bidN)))) continue;
      let ch = false;
      if (setF(el, '_IsUnlock', 1)) ch = true;
      if (setF(el, '_IsBuy', 1)) ch = true;
      if (ch) { setF(el, '_IsNewMark', 0); changed++; }
    }
  }
  if (gc && (which === 'all' || which === 'rpd')) {
    const cArr = F(S, gc, 'saveCostumeDatas');
    if (cArr && cArr.items) {
      for (const nid of cArr.items) {
        const o = S.parsed.nodes[nid];
        const idN = F(S, o, '_ID');
        const cid = idN ? Number(readValue(S.buf, idN)) : 0;
        if (cid === 300) {
          if (setF(o, '_IsUnlock', 1)) changed++;
          setF(o, '_IsNewMark', 0);
        }
      }
    }
  }
  return changed;
}

function mercenaries(S) {
  const hs = mercenariesHighScoresNode(S);
  const info = mercenariesInfoNode(S);
  if (!hs && !info) return null;
  const cells = [];
  let cleared = 0, sCount = 0, sPlusCount = 0, sPlusPlusCount = 0;
  const stagesWithS = new Set();
  for (let stage = 0; stage < MERC_STAGES.length; stage++) {
    for (let chara = 0; chara < MERC_CHARAS.length; chara++) {
      const idx = stage * MERC_CHARAS.length + chara;
      let active = false, rank = -1, score = 0, maxCombo = 0;
      if (hs) {
        const o = S.parsed.nodes[hs.items[idx]];
        const g = (k) => { const n = F(S, o, k); return n ? Number(readValue(S.buf, n)) : -1; };
        const rawRank = g('Rank');
        const rawScore = g('Score');
        active = g('Stage') >= 0 && g('Character') >= 0 && rawRank >= 0;
        rank = active ? rawRank : -1;
        score = active && rawScore >= 0 && rawScore < 2000000000 ? rawScore : 0;
        maxCombo = active ? Math.max(0, g('MaxCombo')) : 0;
      }
      if (active) cleared++;
      if (rank >= 3) { sCount++; stagesWithS.add(stage); }
      if (rank >= 4) sPlusCount++;
      if (rank >= 5) sPlusPlusCount++;
      cells.push({
        idx, stage, chara,
        cleared: active,
        rank,
        rankLabel: MERC_RANK_LABELS[String(rank)] || '—',
        score,
        maxCombo,
      });
    }
  }
  const unlockedCharaSet = new Set(MERC_DEFAULT_CHARAS);
  const unlockedStageSet = new Set(MERC_DEFAULT_STAGES);
  if (info) {
    for (const v of readInt32Array(S, F(S, info, 'UnlockCharaKinds'))) if (v >= 0 && v < MERC_CHARAS.length) unlockedCharaSet.add(v);
    for (const v of readInt32Array(S, F(S, info, 'UnlockStageKinds'))) if (v >= 0 && v < MERC_STAGES.length) unlockedStageSet.add(v);
  }
  const unlockedCharas = [...unlockedCharaSet].sort((a, b) => a - b);
  const unlockedStages = [...unlockedStageSet].sort((a, b) => a - b);
  const rewards = mercenariesRewardsStatus(S);
  return {
    hasHighScores: !!hs,
    hasInfo: !!info,
    stages: MERC_STAGES,
    characters: MERC_CHARAS,
    unlockedCharas,
    unlockedStages,
    allCharasUnlocked: unlockedCharas.length === MERC_CHARAS.length,
    allStagesUnlocked: unlockedStages.length === MERC_STAGES.length,
    rewards,
    total: cells.length,
    cleared,
    sCount,
    sPlusCount,
    sPlusPlusCount,
    handcannonReady: stagesWithS.size >= 3 || rewards.handcannon,
    rpdReady: sPlusCount === cells.length || rewards.rpd,
    cells,
    scoreMax: MERC_SCORE_MAX,
  };
}

function setMercenaries(S, opts) {
  const info = mercenariesInfoNode(S);
  const hs0 = mercenariesHighScoresNode(S);
  if (!hs0 && !info) throw new Error('The Mercenaries save section not found in this profile');
  const setF = (o, k, v) => {
    const n = F(S, o, k);
    if (!n || !isEditable(n)) return false;
    if (String(readValue(S.buf, n)) === String(v)) return false;
    writeValue(S.buf, n, String(v));
    return true;
  };
  const unlockRoster = (stageIds, charaIds) => {
    const curInfo = mercenariesInfoNode(S);
    if (!curInfo) return 0;
    const curC = readInt32Array(S, F(S, curInfo, 'UnlockCharaKinds'));
    const curS = readInt32Array(S, F(S, curInfo, 'UnlockStageKinds'));
    const nextC = [...curC];
    for (const id of charaIds) if (!MERC_DEFAULT_CHARAS.includes(id) && !nextC.includes(id)) nextC.push(id);
    const nextS = [...curS];
    for (const id of stageIds) if (!MERC_DEFAULT_STAGES.includes(id) && !nextS.includes(id)) nextS.push(id);
    const dispC = [...new Set([...MERC_DEFAULT_CHARAS, ...nextC])];
    const dispS = [...new Set([...MERC_DEFAULT_STAGES, ...nextS])];
    const added = (nextC.length - curC.length) + (nextS.length - curS.length);
    const rebuilt = writeInfoInt32Arrays(S, {
      UnlockCharaKinds: nextC,
      UnlockStageKinds: nextS,
      DispNewCharaKinds: dispC,
      DispNewStageKinds: dispS,
    });
    return rebuilt ? Math.max(1, added) : 0;
  };
  const writeCell = (stage, chara, rank, scoreOverride, comboOverride, upgradeOnly) => {
    const hs = mercenariesHighScoresNode(S);
    if (!hs) throw new Error('HighScores table is not initialized yet — launch The Mercenaries once or use the Characters, Stages & Rewards unlockers above.');
    const idx = stage * MERC_CHARAS.length + chara;
    const o = S.parsed.nodes[hs.items[idx]];
    if (!o) throw new Error('Invalid Mercenaries cell');
    const curRankN = F(S, o, 'Rank');
    const curStageN = F(S, o, 'Stage');
    const curScoreN = F(S, o, 'Score');
    const curComboN = F(S, o, 'MaxCombo');
    const curActive = curStageN && Number(readValue(S.buf, curStageN)) >= 0 && curRankN && Number(readValue(S.buf, curRankN)) >= 0;
    const curRank = curActive ? Number(readValue(S.buf, curRankN)) : -1;
    const curScore = curActive && curScoreN ? Number(readValue(S.buf, curScoreN)) : 0;
    const curCombo = curActive && curComboN ? Number(readValue(S.buf, curComboN)) : 0;
    let ch = false;
    if (rank < 0) {
      if (setF(o, 'Stage', -1)) ch = true;
      if (setF(o, 'Character', -1)) ch = true;
      if (setF(o, 'Score', -1)) ch = true;
      if (setF(o, 'Rank', -1)) ch = true;
      if (setF(o, 'MaxCombo', 0)) ch = true;
      if (setF(o, 'SendRanking', 0)) ch = true;
      return ch;
    }
    if (upgradeOnly && curRank >= rank) return false;
    const preset = MERC_RANK_PRESETS[rank] || MERC_RANK_PRESETS[3];
    if (scoreOverride !== undefined && scoreOverride !== null && scoreOverride !== '' && Number(scoreOverride) > Math.max(MERC_SCORE_MAX, curScore)) {
      throw new Error('The score can be at most ' + Math.max(MERC_SCORE_MAX, curScore).toLocaleString('en-US'));
    }
    const targetScore = scoreOverride !== undefined && scoreOverride !== null && scoreOverride !== ''
      ? Math.max(0, Math.trunc(Number(scoreOverride)))
      : (upgradeOnly ? Math.max(curScore, preset.score) : preset.score);
    const targetCombo = comboOverride !== undefined && comboOverride !== null && comboOverride !== ''
      ? Math.max(0, Math.min(150, Math.trunc(Number(comboOverride))))
      : (upgradeOnly ? Math.max(curCombo, preset.combo) : preset.combo);
    if (!Number.isFinite(targetScore) || !Number.isFinite(targetCombo)) throw new Error('Invalid score or combo');
    if (setF(o, 'Stage', stage)) ch = true;
    if (setF(o, 'Character', chara)) ch = true;
    if (setF(o, 'Rank', rank)) ch = true;
    if (setF(o, 'Score', targetScore)) ch = true;
    if (setF(o, 'MaxCombo', targetCombo)) ch = true;
    // Scores the game wrote itself carry SendRanking 1. It is also 1 on scores the player refused to send, so 1 does not mean "sent". The game asks before it sends anything when the leaderboards are opened, with 0 and with 1 (checked), so the window asks to refuse there.
    if (ch) setF(o, 'SendRanking', 0);
    return ch;
  };

  let changed = 0;
  const action = opts.action;
  if (action === 'unlock-roster') {
    changed += unlockRoster(MERC_UNLOCKABLE_STAGES, MERC_UNLOCKABLE_CHARAS);
  } else if (action === 'unlock-rewards') {
    changed += unlockMercenariesRewardsInPlace(S, 'all');
  } else if (action === 'unlock-everything') {
    changed += unlockRoster(MERC_UNLOCKABLE_STAGES, MERC_UNLOCKABLE_CHARAS);
    changed += unlockMercenariesRewardsInPlace(S, 'all');
  } else if (action === 'toggle-chara') {
    const cid = Number(opts.chara);
    if (!MERC_UNLOCKABLE_CHARAS.includes(cid)) throw new Error('This character is unlocked by default');
    const curInfo = mercenariesInfoNode(S);
    if (!curInfo) throw new Error('Mercenaries InfoSaveData not found');
    const curC = readInt32Array(S, F(S, curInfo, 'UnlockCharaKinds'));
    const has = curC.includes(cid);
    const nextC = has ? curC.filter((x) => x !== cid) : [...curC, cid];
    const dispC = [...new Set([...MERC_DEFAULT_CHARAS, ...nextC])];
    if (writeInfoInt32Arrays(S, { UnlockCharaKinds: nextC, DispNewCharaKinds: dispC })) changed = 1;
  } else if (action === 'toggle-stage') {
    const sid = Number(opts.stage);
    if (!MERC_UNLOCKABLE_STAGES.includes(sid)) throw new Error('Village is unlocked by default');
    const curInfo = mercenariesInfoNode(S);
    if (!curInfo) throw new Error('Mercenaries InfoSaveData not found');
    const curS = readInt32Array(S, F(S, curInfo, 'UnlockStageKinds'));
    const has = curS.includes(sid);
    const nextS = has ? curS.filter((x) => x !== sid) : [...curS, sid];
    const dispS = [...new Set([...MERC_DEFAULT_STAGES, ...nextS])];
    if (writeInfoInt32Arrays(S, { UnlockStageKinds: nextS, DispNewStageKinds: dispS })) changed = 1;
  } else if (action === 'set-cell') {
    const stage = Number(opts.stage), chara = Number(opts.chara), rank = Number(opts.rank);
    if (!Number.isInteger(stage) || stage < 0 || stage >= MERC_STAGES.length) throw new Error('Invalid stage');
    if (!Number.isInteger(chara) || chara < 0 || chara >= MERC_CHARAS.length) throw new Error('Invalid character');
    if (!Number.isInteger(rank) || rank < -1 || rank > 5) throw new Error('Invalid rank (-1..5)');
    if (rank >= 0) changed += unlockRoster([stage], [chara]);
    if (writeCell(stage, chara, rank, opts.score, opts.maxCombo, false)) changed++;
  } else if (action === 'all-s' || action === 'all-s-plus' || action === 'all-s-plus-plus') {
    const targetRank = action === 'all-s' ? 3 : action === 'all-s-plus' ? 4 : 5;
    changed += unlockRoster(MERC_UNLOCKABLE_STAGES, MERC_UNLOCKABLE_CHARAS);
    if (mercenariesHighScoresNode(S)) {
      for (let s = 0; s < MERC_STAGES.length; s++) {
        for (let c = 0; c < MERC_CHARAS.length; c++) {
          if (writeCell(s, c, targetRank, undefined, undefined, true)) changed++;
        }
      }
    }
    changed += unlockMercenariesRewardsInPlace(S, targetRank >= 4 ? 'all' : 'handcannon');
  } else if (action === 'unlock-handcannon') {
    changed += unlockRoster([1, 2], []);
    if (mercenariesHighScoresNode(S)) {
      for (const s of [0, 1, 2]) {
        if (writeCell(s, 0, 3, undefined, undefined, true)) changed++;
      }
    }
    changed += unlockMercenariesRewardsInPlace(S, 'handcannon');
  } else if (action === 'reset-all') {
    if (mercenariesHighScoresNode(S)) {
      for (let s = 0; s < MERC_STAGES.length; s++) {
        for (let c = 0; c < MERC_CHARAS.length; c++) {
          if (writeCell(s, c, -1, undefined, undefined, false)) changed++;
        }
      }
    }
  } else {
    throw new Error('Unknown Mercenaries action');
  }
  return { ok: true, changed, mercenaries: mercenaries(S), profileRewards: profileRewards(S), profileUnlocks: profileUnlocks(S) };
}

// ---- 12. New Game <-> New Game+ (Playthrough) Switcher ---------------------
function clearedGuidsNode(S) {
  const cm = sec(S, 'CampaignManager.GameData');
  const mc = cm && F(S, cm, '_MainCampaignGameClearInfo');
  const g = mc && F(S, mc, '_ClearedCampaignGuids');
  return g && g.k === 'a' && g.et === 16 && g.esz === 16 ? g : null;
}

function playthrough(S) {
  const g = clearedGuidsNode(S);
  if (!g) return null;
  const clears = g.cnt || 0;
  return {
    clears,
    playthrough: clears + 1,
    isNgPlus: clears > 0,
  };
}

// Updates the single-digit playthrough number inside the UTF-16 trailer subtitle (fixed-length 1-char replacement, zero shift).
function patchTrailerPlaythroughDigit(buf, parsedEnd, oldNum, newNum) {
  if (oldNum === newNum || oldNum < 1 || oldNum > 9 || newNum < 1 || newNum > 9) return;
  const tail = buf.subarray(parsedEnd);
  const text = tail.toString('utf16le');
  // Matches localized labels like "Playthrough: 2", "Прохождений: 2", "Durchlauf: 2", etc. right before the language line.
  const re = new RegExp(`(:\\s*)${oldNum}(\\s*[\\r\\n\\u0000])`, 'g');
  const matches = [...text.matchAll(re)];
  // Only patch the last occurrence in the trailer (playthrough line sits at the end right before Language)
  if (!matches.length) return;
  const m = matches[matches.length - 1];
  const charPos = m.index + m[1].length;
  const byteOff = parsedEnd + charPos * 2;
  if (byteOff + 2 <= buf.length && buf.readUInt16LE(byteOff) === 0x30 + oldNum) {
    buf.writeUInt16LE(0x30 + newNum, byteOff);
  }
}

function setPlaythrough(S, ngPlus) {
  const g = clearedGuidsNode(S);
  if (!g) throw new Error('Playthrough / NG+ data not found in this save');
  const wantClears = ngPlus ? 1 : 0;
  const oldClears = g.cnt || 0;
  if ((wantClears === 0 && oldClears === 0) || (wantClears > 0 && oldClears > 0)) {
    return { ok: true, changed: 0, playthrough: playthrough(S) };
  }
  const oldPt = oldClears + 1;
  g.cnt = wantClears;
  g.data = wantClears === 0 ? Buffer.alloc(0) : crypto.randomBytes(16 * wantClears);
  const out = serialize(S.parsed, S.buf);
  const parsed = parse(out.buf);
  if (parsed.trailer !== S.parsed.trailer) throw new Error('Internal error: the file tail changed');
  patchTrailerPlaythroughDigit(out.buf, parsed.end, oldPt, wantClears + 1);
  S.buf = out.buf;
  S.parsed = parsed;
  return { ok: true, changed: 1, playthrough: playthrough(S) };
}

// ---- 13. Selective Profile Reward Unlocker (data00-1.bin) ------------------
// Verified from RE4 Remake chainsaw.ExShopBonusID + GuiCostumeManager.SystemSaveData.
const PROFILE_REWARDS = [
  // Special perk accessories (Main Story - Leon)
  { bonusId: 57, guiAccId: 1020, group: 'perks', key: 'rw_catEars' },
  { bonusId: 54, guiAccId: 1017, group: 'perks', key: 'rw_chickenHat' },
  { bonusId: 44, guiAccId: 1007, group: 'perks', key: 'rw_gasMask' },
  { bonusId: 56, guiAccId: 1019, group: 'perks', key: 'rw_deerAntlers' },
  { bonusId: 55, guiAccId: 1018, group: 'perks', key: 'rw_wolfTail' },
  // Bonus weapons (Main Story)
  { bonusId: 6, group: 'weapons', key: 'rw_chicagoSweeper' },
  { bonusId: 7, group: 'weapons', key: 'rw_handcannon' },
  { bonusId: 8, group: 'weapons', key: 'rw_primalKnife' },
  // Key costumes & modes (Main Story)
  { bonusId: 29, guiCostumeId: 112, group: 'costumes', key: 'rw_ashleyArmor' },
  { bonusId: 19, guiCostumeId: 104, group: 'costumes', key: 'rw_leonPinstripe' },
  { bonusId: 424, guiCostumeId: 300, group: 'costumes', key: 'rw_leonRpd' },
  { bonusId: 0, group: 'costumes', key: 'rw_proMain' },
  { bonusId: 1, group: 'costumes', key: 'rw_proSw' },
  // Separate Ways rewards (Ada)
  { bonusId: 358, group: 'sw', key: 'rw_swChicago' },
  { bonusId: 359, group: 'sw', key: 'rw_swEliteKnife' },
  { bonusId: 382, group: 'sw', key: 'rw_swCatSet' },
  { bonusId: 381, group: 'sw', key: 'rw_swChickenHat' },
  { bonusId: 380, group: 'sw', key: 'rw_swWolfSet' },
  { bonusId: 383, group: 'sw', key: 'rw_swBearHat' },
  { bonusId: 379, group: 'sw', key: 'rw_swCountessSet' },
];

function profileRewards(S) {
  const gr = sec(S, 'GameRecordManager.SaveData');
  const exArr = gr && F(S, gr, 'SaveRecordExShopList');
  if (!exArr || !exArr.items) return null;
  const gc = sec(S, 'GuiCostumeManager.SystemSaveData');
  const exById = new Map();
  for (const nid of exArr.items) {
    const el = F(S, S.parsed.nodes[nid], 'ElementData');
    if (!el) continue;
    const bidN = F(S, el, '_BonusID');
    if (!bidN) continue;
    exById.set(Number(readValue(S.buf, bidN)), el);
  }
  const cosById = new Map(), accById = new Map();
  if (gc) {
    const cArr = F(S, gc, 'saveCostumeDatas');
    if (cArr && cArr.items) for (const nid of cArr.items) {
      const o = S.parsed.nodes[nid], idN = F(S, o, '_ID');
      if (idN) cosById.set(Number(readValue(S.buf, idN)), o);
    }
    const aArr = F(S, gc, 'saveAccessoryDatas');
    if (aArr && aArr.items) for (const nid of aArr.items) {
      const o = S.parsed.nodes[nid], idN = F(S, o, '_ID');
      if (idN) accById.set(Number(readValue(S.buf, idN)), o);
    }
  }
  const items = [];
  for (const def of PROFILE_REWARDS) {
    const el = exById.get(def.bonusId);
    if (!el) continue;
    const uN = F(S, el, '_IsUnlock'), bN = F(S, el, '_IsBuy');
    const unlocked = uN ? Number(readValue(S.buf, uN)) > 0 : false;
    const bought = bN ? Number(readValue(S.buf, bN)) > 0 : false;
    let guiUnlocked = null;
    const wantCosIds = def.guiCostumeIds || (def.guiCostumeId ? [def.guiCostumeId] : null);
    if (wantCosIds && cosById.has(wantCosIds[0])) {
      const n = F(S, cosById.get(wantCosIds[0]), '_IsUnlock');
      guiUnlocked = n ? Number(readValue(S.buf, n)) > 0 : false;
    } else if (def.guiAccId && accById.has(def.guiAccId)) {
      const n = F(S, accById.get(def.guiAccId), '_IsUnlock');
      guiUnlocked = n ? Number(readValue(S.buf, n)) > 0 : false;
    }
    items.push({
      bonusId: def.bonusId,
      key: def.key,
      group: def.group,
      unlocked,
      bought,
      owned: def.group === 'costumes' && (def.bonusId === 0 || def.bonusId === 1) ? unlocked : (unlocked && bought && (guiUnlocked === null || guiUnlocked)),
    });
  }
  return items.length ? { total: items.length, owned: items.filter((x) => x.owned).length, items } : null;
}

function setProfileReward(S, bonusId, mode) {
  const bid = Number(bonusId);
  const def = PROFILE_REWARDS.find((x) => x.bonusId === bid);
  if (!def) throw new Error('Unknown profile reward ID: ' + bonusId);
  const gr = sec(S, 'GameRecordManager.SaveData');
  const exArr = gr && F(S, gr, 'SaveRecordExShopList');
  if (!exArr || !exArr.items) throw new Error('Extra Content Shop data not found');
  const gc = sec(S, 'GuiCostumeManager.SystemSaveData');
  const setF = (o, k, v) => {
    const n = o && F(S, o, k);
    if (!n || !isEditable(n)) return false;
    if (String(readValue(S.buf, n)) === String(v)) return false;
    writeValue(S.buf, n, String(v));
    return true;
  };
  let targetEl = null;
  for (const nid of exArr.items) {
    const el = F(S, S.parsed.nodes[nid], 'ElementData');
    const bidN = el && F(S, el, '_BonusID');
    if (bidN && Number(readValue(S.buf, bidN)) === bid) { targetEl = el; break; }
  }
  if (!targetEl) throw new Error('Reward entry not present in this profile');
  let changed = 0;
  const isModeOnly = bid === 0 || bid === 1;
  if (mode === 'buy' || mode === 'unlock') {
    if (setF(targetEl, '_IsUnlock', 1)) changed++;
    if (mode === 'buy' && !isModeOnly && setF(targetEl, '_IsBuy', 1)) changed++;
    if (changed) setF(targetEl, '_IsNewMark', 0);
  } else if (mode === 'lock') {
    if (setF(targetEl, '_IsUnlock', 0)) changed++;
    if (setF(targetEl, '_IsBuy', 0)) changed++;
    setF(targetEl, '_IsNewMark', 0);
  } else {
    throw new Error('Unknown reward action');
  }
  // Sync linked GuiCostumeManager entry so RE4 keeps the costume/accessory active immediately
  const wantCosIds = def.guiCostumeIds || (def.guiCostumeId ? [def.guiCostumeId] : null);
  if (gc && (wantCosIds || def.guiAccId) && (mode === 'buy' || mode === 'lock')) {
    const field = wantCosIds ? 'saveCostumeDatas' : 'saveAccessoryDatas';
    const wantSet = new Set(wantCosIds || [def.guiAccId]);
    const arr = F(S, gc, field);
    if (arr && arr.items) {
      for (const nid of arr.items) {
        const o = S.parsed.nodes[nid];
        const idN = F(S, o, '_ID');
        if (idN && wantSet.has(Number(readValue(S.buf, idN)))) {
          if (setF(o, '_IsUnlock', mode === 'buy' ? 1 : 0)) { setF(o, '_IsNewMark', 0); changed++; }
        }
      }
    }
  }
  if (changed && mode === 'buy') changed += clearProfileNewMarks(S, false);
  dropLockedOutfits(S);
  return { ok: true, changed, profileRewards: profileRewards(S), profileUnlocks: profileUnlocks(S) };
}

// ---- 15. Crafting Recipes Unlocker (inv[1]) --------------------------------
const SW_RECIPE_IDS = [
  '124321600', '124323200', '124324800', '124326400',
  '124336000', '124337600',
  '124353600', '124355200', '124356800', '124358400',
  '124360000', '124361600', '124363200', '124364800', '124366400', '124368000',
];
const MAIN_RECIPE_IDS = [
  '124321600', '124323200', '124324800', '124326400', '124328000',
  '124329600', '124331200', '124332800', '124334400',
  '124336000', '124337600',
  '124353600', '124355200', '124356800', '124358400',
  '124360000', '124361600', '124363200', '124364800', '124366400', '124368000',
];

function craftingRecipes(S, isSw) {
  const m1 = INV.model(S)[1];
  if (!m1) return null;
  const ownedSet = new Set((m1.items || []).map((x) => String(x.itemId.value)));
  const ids = isSw ? SW_RECIPE_IDS : MAIN_RECIPE_IDS;
  const items = ids.map((id) => ({
    id,
    name: (INV.CATALOG[id] && INV.CATALOG[id].n) || ('Recipe #' + id),
    owned: ownedSet.has(id),
  }));
  const owned = items.filter((x) => x.owned).length;
  return { owned, total: items.length, missing: items.length - owned, items };
}

function unlockAllRecipes(S, isSw) {
  const cur = craftingRecipes(S, isSw);
  if (!cur) throw new Error('Recipe inventory not found in this save');
  const missing = cur.items.filter((x) => !x.owned);
  let added = 0;
  for (const r of missing) {
    INV.addItem(S, { itemId: r.id, count: 1 });
    added++;
  }
  return { ok: true, changed: added, added, recipes: craftingRecipes(S, isSw) };
}

// ---- 16. In-Slot Orange NEW Dots Cleaner (NewMarkGuiManagerGameSaveData) ---
// The Merchant's upgrade dots: one NewMarkRequest_InGameShopCustom per weapon and kind of upgrade, named by
// the hashes of the item ("it_wp4000_00_0") and the kind. The game adds them for every weapon when the
// Merchant opens, so a slot of the first chapter has none. Kinds per weapon as in real saves; weapons that
// the Merchant cannot upgrade are not listed.
const UPGRADE_KINDS = (() => {
  const A = 'AttackUp', M = 'AmmoMaxUp', R = 'ReloadSpeed', F = 'Rapid', out = {};
  for (const n of [4000, 4001, 4002, 4003, 4004, 4100, 4101, 4102, 4400, 4401, 4500, 4501, 4502, 4600, 6000, 6001, 6100, 6103, 6105, 6112, 6113, 6114]) out[n] = [A, M, R, F];
  for (const n of [4200, 4201, 4202, 4402, 6101, 6104]) out[n] = [A, M, R];
  for (const n of [5000, 5001, 5006, 6107]) out[n] = [A, 'Strength'];
  for (const n of [4701, 6108]) out[n] = [A];
  out[6102] = [A, R];
  return out;
})();
const upgradeKey = (o, S) => readValue(S.buf, F(S, o, 'ItemIdHash')) + ':' + readValue(S.buf, F(S, o, 'CustomCategoryHash'));

// Upgrade dots of the weapons in the case and storage that the game has not added yet
function missingUpgradeMarks(S, reqs) {
  const have = new Set();
  for (const nid of reqs.items) { const o = S.parsed.nodes[nid]; if (o.c && o.c.endsWith('NewMarkRequest_InGameShopCustom')) have.add(upgradeKey(o, S)); }
  const out = [], inv = INV.model(S) || [];
  for (const it of [...((inv[0] && inv[0].items) || []), ...(INV.storage(S) || [])]) {
    if (it.cls !== 'WeaponItem') continue;
    const no = 4000 + (Number(it.itemId.value) - 274835456) / 1600;
    for (const kind of UPGRADE_KINDS[no] || []) {
      const a = hashText('it_wp' + no + '_00_0') | 0, b = hashText(kind) | 0;
      if (!have.has(a + ':' + b)) { have.add(a + ':' + b); out.push([a, b]); }
    }
  }
  return out;
}

function slotNewMarks(S) {
  const nm = sec(S, 'NewMarkGuiManagerGameSaveData');
  const reqs = nm && F(S, nm, 'Requests');
  if (!reqs || !reqs.items) return null;
  let unread = 0;
  for (const nid of reqs.items) {
    const chk = F(S, S.parsed.nodes[nid], '_IsChecked');
    if (chk && Number(readValue(S.buf, chk)) === 0) unread++;
  }
  return { total: reqs.items.length, unread: unread + missingUpgradeMarks(S, reqs).length };
}

function clearSlotNewMarks(S) {
  const nm = sec(S, 'NewMarkGuiManagerGameSaveData');
  const reqs = nm && F(S, nm, 'Requests');
  if (!reqs || !reqs.items) throw new Error('In-slot NewMark data not found');
  let changed = 0;
  for (const nid of reqs.items) {
    const chk = F(S, S.parsed.nodes[nid], '_IsChecked');
    if (chk && isEditable(chk) && Number(readValue(S.buf, chk)) === 0) {
      writeValue(S.buf, chk, '1');
      changed++;
    }
  }
  changed += insertUpgradeMarks(S, reqs, missingUpgradeMarks(S, reqs));
  return { ok: true, changed, slotNewMarks: slotNewMarks(S) };
}

function insertUpgradeMarks(S, reqs, missing) {
  if (!missing.length || reqs.k !== 'a' || reqs.et !== 0x11) return 0;
  const nodes = S.parsed.nodes;
  const val = (p, n, fh, tag, sz, v) => { const data = Buffer.alloc(sz); data.writeIntLE(v, 0, sz); const id = nodes.length; nodes.push({ k: 'v', n, p, id, fh, tag, sz, data }); return [n, id, fh]; };
  for (const [item, kind] of missing) {
    const o = { k: 'o', n: '', p: reqs.id, id: nodes.length, ch: 2156230312, c: 'chainsaw.NewMarkRequest_InGameShopCustom', f: [] };
    nodes.push(o);
    o.f.push(val(o.id, 'ItemIdHash', 109565202, 8, 4, item), val(o.id, 'CustomCategoryHash', 1457091437, 8, 4, kind), val(o.id, '_IsChecked', NM_CHK_FH, 2, 1, 1));
    reqs.items.push(o.id); reqs.cnt += 1;
  }
  const out = serialize(S.parsed, S.buf);
  const parsed = parse(out.buf);
  if (parsed.trailer !== S.parsed.trailer) throw new Error('Internal error: the file tail changed');
  S.buf = out.buf; S.parsed = parsed;
  return missing.length;
}

// Ids of the weapons in the case and storage
const ownWeapons = (S) => new Set([...(((INV.model(S) || [])[0] || {}).items || []), ...(INV.storage(S) || [])].filter((i) => i.cls === 'WeaponItem').map((i) => Number(i.itemId.value)));

// Weapons that were just added: their upgrade dots are marked as seen, all other dots stay
function markWeaponsSeen(S, before) {
  const nm = sec(S, 'NewMarkGuiManagerGameSaveData');
  const reqs = nm && F(S, nm, 'Requests');
  const added = [...ownWeapons(S)].filter((id) => !before.has(id));
  if (!reqs || !reqs.items || !added.length) return 0;
  const names = new Set(added.map((id) => hashText('it_wp' + (4000 + (id - 274835456) / 1600) + '_00_0') | 0));
  let changed = 0;
  for (const nid of reqs.items) {
    const o = S.parsed.nodes[nid];
    if (!o.c || !o.c.endsWith('NewMarkRequest_InGameShopCustom') || !names.has(Number(readValue(S.buf, F(S, o, 'ItemIdHash'))))) continue;
    const chk = F(S, o, '_IsChecked');
    if (Number(readValue(S.buf, chk)) === 0) { writeValue(S.buf, chk, '1'); changed++; }
  }
  return changed + insertUpgradeMarks(S, reqs, missingUpgradeMarks(S, reqs).filter(([item]) => names.has(item)));
}

// ---- 17. Compare Two Save Slots Snapshot -----------------------------------
function compareSnapshot(S, isSw) {
  const ov = INV.overview(S) || {};
  const invs = INV.model(S) || [];
  const st = INV.storage(S) || [];
  const qs = INV.quests(S) || [];
  const fl = INV.files(S);
  const tr = INV.treasures(S);
  const cast = castellans(S);
  const cr = challengeRun(S, isSw);
  const rs = runStats(S);
  const pt = playthrough(S);
  const hp = playerHealth(S);
  const gr = gameRank(S);
  const eq = INV.equippedInfo(S);
  const rec = craftingRecipes(S, isSw);
  const toWpn = (it, loc) => ({
    name: it.name || ('Item #' + it.itemId.value),
    itemId: String(it.itemId.value),
    loc,
    equipped: !!it.equipped,
    ammo: it.ammo ? Number(it.ammo.value) : null,
    upg: it.upg ? it.upg.filter((u) => u.key !== 'excl').map((u) => Number(u.level.value)).join('/') : '',
    excl: !!(it.upg && it.upg.some((u) => u.key === 'excl' && Number(u.level.value) > 0)),
  });
  const weapons = [
    ...((invs[0] && invs[0].items) || []).filter((x) => x.cls === 'WeaponItem').map((x) => toWpn(x, 'case')),
    ...st.filter((x) => x.cls === 'WeaponItem').map((x) => toWpn(x, 'storage')),
  ];
  const questsDone = qs.filter((q) => q.subs.length && q.subs.every((s) => s.completed && Number(s.completed.value) === 1)).length;
  return {
    name: S.name,
    isSw: !!isSw,
    chapter: ov.slotInfo && ov.slotInfo.chapter != null ? Number(ov.slotInfo.chapter) : null,
    difficulty: ov.difficultyName || (ov.difficulty ? String(ov.difficulty.value) : '—'),
    ptas: ov.ptas ? Number(ov.ptas.value) : 0,
    spinel: ov.spinel ? Number(ov.spinel.value) : 0,
    playTime: ov.playTime ? Number(ov.playTime.value) : 0,
    saveCount: ov.saveCount ? Number(ov.saveCount.value) : 0,
    isNgPlus: pt ? pt.isNgPlus : null,
    playthrough: pt ? pt.playthrough : null,
    health: hp || [],
    daRank: gr ? gr.rank : null,
    castellans: cast ? { done: cast.destroyed, total: cast.total } : null,
    requests: { done: questsDone, total: qs.length },
    files: fl ? { unlocked: fl.unlocked, total: fl.total } : null,
    treasures: tr ? { held: ((invs[3] && invs[3].items) || []).length, obtained: (tr.obtained || []).length } : null,
    recipes: rec ? { owned: rec.owned, total: rec.total } : null,
    equipped: eq ? { primary: eq.primary ? eq.primary.name : null, knife: eq.knife ? eq.knife.name : null } : null,
    runStats: rs || null,
    challengeRun: cr ? { violated: cr.violated, total: cr.items.length, items: cr.items.map((x) => ({ key: x.key, label: x.label, ok: x.ok })) } : null,
    weapons,
  };
}

// ---- 14. Pre-save diff descriptions for all new sections -------------------
function describeExtraChanges(S, O) {
  const out = [];
  const hO = playerHealth(O), hN = playerHealth(S);
  if (hO && hN) {
    for (const n of hN) {
      const o = hO.find((x) => x.index === n.index);
      if (!o) continue;
      if (o.hp !== n.hp || o.maxHp !== n.maxHp) {
        out.push({ icon: 'heal', text: `${n.name} health: ${o.hp}/${o.maxHp} → ${n.hp}/${n.maxHp}` });
      }
    }
  }
  const ptO = playthrough(O), ptN = playthrough(S);
  if (ptO && ptN && ptO.playthrough !== ptN.playthrough) {
    out.push({ icon: 'clock', text: `Playthrough mode: ${ptO.isNgPlus ? 'New Game+ (#' + ptO.playthrough + ')' : 'New Game (#1)'} → ${ptN.isNgPlus ? 'New Game+ (#' + ptN.playthrough + ')' : 'New Game (#1)'}` });
  }
  const chO = challengeRun(O), chN = challengeRun(S);
  if (chO && chN) {
    const fixed = [];
    for (const n of chN.items) {
      const o = chO.items.find((x) => x.key === n.key);
      if (o && (o.violated !== n.violated || o.count !== n.count)) fixed.push(n.key);
    }
    if (fixed.length) out.push({ icon: 'shield', text: `Challenge Run tracker reset: ${fixed.join(', ')}` });
  }
  const rsO = runStats(O), rsN = runStats(S);
  if (rsO && rsN) {
    const parts = [];
    if (rsO.deaths !== rsN.deaths) parts.push(`Deaths ${rsO.deaths}→${rsN.deaths}`);
    if (rsO.damage !== rsN.damage) parts.push(`Damage ${rsO.damage}→${rsN.damage}`);
    if (rsO.kills !== rsN.kills) parts.push(`Kills ${rsO.kills}→${rsN.kills}`);
    if (rsO.hitSuccess !== rsN.hitSuccess || rsO.hitAttempt !== rsN.hitAttempt) parts.push(`Accuracy ${rsO.accuracy ?? '—'}%→${rsN.accuracy ?? '—'}%`);
    if (parts.length) out.push({ icon: 'tools', text: 'Run stats: ' + parts.join(', ') });
  }
  const rO = gameRank(O), rN = gameRank(S);
  if (rO && rN && (rO.actionPoint !== rN.actionPoint || rO.itemPoint !== rN.itemPoint)) {
    out.push({ icon: 'tools', text: `Dynamic difficulty (DA): Rank ${rO.rank} (${rO.actionPoint}/${rO.itemPoint}) → Rank ${rN.rank} (${rN.actionPoint}/${rN.itemPoint})` });
  }
  const cO = castellans(O), cN = castellans(S);
  if (cO && cN && cO.destroyed !== cN.destroyed) {
    out.push({ icon: 'star', text: `Clockwork Castellans: ${cO.destroyed} → ${cN.destroyed} of 16 destroyed` });
  }
  const eqO = charms(O).equipped, eqN = charms(S).equipped;
  if (eqN.some((e, i) => eqO[i] && eqO[i].id !== e.id)) {
    const line = (l) => l.map((e) => e.name || 'empty').join(', ');
    out.push({ icon: 'charm', text: `Charms on the case: ${line(eqO)} → ${line(eqN)}` });
  }
  const gO = gallery(O), gN = gallery(S);
  if (gO && gN && (gO.unlocked !== gN.unlocked || gO.sRanks !== gN.sRanks || gO.allMedals !== gN.allMedals)) {
    out.push({ icon: 'trophy', text: `Shooting Gallery: ${gO.sRanks} → ${gN.sRanks} S-ranks, ${gO.allMedals} → ${gN.allMedals} all-skulls` });
  }
  const mO = merchantUpgrades(O), mN = merchantUpgrades(S);
  if (mO && mN && mO.unlocked !== mN.unlocked) {
    out.push({ icon: 'tools', text: `Merchant upgrade caps: ${mO.unlocked} → ${mN.unlocked} of ${mN.total} at Lv. 5` });
  }
  const oO = outfits(O), oN = outfits(S);
  if (oO && oN) {
    const parts = oN.cells.filter((c, i) => c.id !== oO.cells[i].id).map((c) => `${c.who} ${c.type === 'costume' ? 'costume' : 'accessory'}: ${c.name}`);
    if (parts.length) out.push({ icon: 'star', text: 'Outfits: ' + parts.join(', ') });
  }
  const wO = worldFigures(O), wN = worldFigures(S);
  if (wO && wN && wO.broken !== wN.broken) out.push({ icon: 'star', text: `Clockwork Castellans in the levels: ${wO.broken} → ${wN.broken} broken` });
  const pO = profileUnlocks(O), pN = profileUnlocks(S);
  if (pO && pN) {
    if (pO.exShop && pN.exShop && (pO.exShop.unlocked !== pN.exShop.unlocked || pO.exShop.bought !== pN.exShop.bought)) {
      out.push({ icon: 'star', text: `Extra Content Shop: ${pO.exShop.unlocked}→${pN.exShop.unlocked} unlocked, ${pO.exShop.bought}→${pN.exShop.bought} purchased` });
    }
    if (pO.challengesMain && pN.challengesMain && pO.challengesMain.unlocked !== pN.challengesMain.unlocked) {
      out.push({ icon: 'trophy', text: `Main Story Challenges: ${pO.challengesMain.unlocked} → ${pN.challengesMain.unlocked} of ${pN.challengesMain.total}` });
    }
    if (pO.challengesSw && pN.challengesSw && pO.challengesSw.unlocked !== pN.challengesSw.unlocked) {
      out.push({ icon: 'trophy', text: `Separate Ways Challenges: ${pO.challengesSw.unlocked} → ${pN.challengesSw.unlocked} of ${pN.challengesSw.total}` });
    }
    if (pO.costumes && pN.costumes && pO.costumes.unlocked !== pN.costumes.unlocked) {
      out.push({ icon: 'star', text: `Costumes: ${pO.costumes.unlocked} → ${pN.costumes.unlocked} of ${pN.costumes.total}` });
    }
    if (pO.accessories && pN.accessories && pO.accessories.unlocked !== pN.accessories.unlocked) {
      out.push({ icon: 'star', text: `Accessories: ${pO.accessories.unlocked} → ${pN.accessories.unlocked} of ${pN.accessories.total}` });
    }
    if (pO.gallery && pN.gallery && (pO.gallery.sRank !== pN.gallery.sRank || pO.gallery.allCoins !== pN.gallery.allCoins)) {
      out.push({ icon: 'trophy', text: `Profile Shooting Gallery: ${pO.gallery.sRank} → ${pN.gallery.sRank} S-ranks` });
    }
    if (pO.newMarks && pN.newMarks && (pO.newMarks.dirtyUnused !== pN.newMarks.dirtyUnused || pO.newMarks.unreadMarks !== pN.newMarks.unreadMarks)) {
      out.push({ icon: 'check', text: `Cleared stuck NEW badges / unused profile slots (${pO.newMarks.dirtyUnused}→${pN.newMarks.dirtyUnused} unused, ${pO.newMarks.unreadMarks}→${pN.newMarks.unreadMarks} marks)` });
    }
  }
  const nmO = slotNewMarks(O), nmN = slotNewMarks(S);
  if (nmO && nmN && nmO.unread !== nmN.unread) {
    out.push({ icon: 'check', text: `Slot NEW badges cleared: ${nmO.unread} → ${nmN.unread} unread` });
  }
  const isSwSlot = Number((/^data(\d+)Slot\.bin$/.exec(S.name || '') || [])[1]) >= 100;
  const recO = craftingRecipes(O, isSwSlot), recN = craftingRecipes(S, isSwSlot);
  if (recO && recN && recO.owned !== recN.owned) {
    out.push({ icon: 'book', text: `Crafting recipes: ${recO.owned} → ${recN.owned} of ${recN.total}` });
  }
  const mcO = mercenaries(O), mcN = mercenaries(S);
  if (mcO && mcN) {
    if (mcO.unlockedCharas.length !== mcN.unlockedCharas.length || mcO.unlockedStages.length !== mcN.unlockedStages.length) {
      out.push({ icon: 'star', text: `The Mercenaries roster: ${mcO.unlockedCharas.length}→${mcN.unlockedCharas.length}/8 characters, ${mcO.unlockedStages.length}→${mcN.unlockedStages.length}/4 stages` });
    }
    let diffCells = 0;
    for (let i = 0; i < mcN.cells.length; i++) {
      const a = mcO.cells[i], b = mcN.cells[i];
      if (a.rank !== b.rank || a.score !== b.score || a.maxCombo !== b.maxCombo) diffCells++;
    }
    if (diffCells) {
      out.push({ icon: 'trophy', text: `The Mercenaries: ${diffCells} score entries updated (${mcO.sPlusCount}→${mcN.sPlusCount} S+ / ${mcN.total})` });
    }
  }
  return out;
}

module.exports = {
  saveKind, profile,
  playerHealth, setPlayerHealth,
  gameRank, setGameRank,
  castellans, setCastellans,
  worldFigures, setWorldFigures,
  outfits, setOutfit, OUTFIT_CELLS,
  gallery, setGallery,
  charms, setCharm, addAllMissingCharms,
  merchantUpgrades, unlockMerchantUpgrades,
  profileUnlocks, setProfileUnlocks,
  exportLoadout, importLoadout,
  challengeRun, fixChallengeRun,
  runStats, setRunStats,
  mercenaries, setMercenaries,
  playthrough, setPlaythrough,
  profileRewards, setProfileReward,
  craftingRecipes, unlockAllRecipes,
  slotNewMarks, clearSlotNewMarks, ownWeapons, markWeaponsSeen, UPGRADE_KINDS,
  compareSnapshot,
  describeExtraChanges,
  SILVER_TOKEN_ID, GOLD_TOKEN_ID,
  MERC_STAGES, MERC_CHARAS, MERC_RANK_LABELS,
};
