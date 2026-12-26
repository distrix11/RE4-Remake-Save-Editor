'use strict';
// Extended save-editing features for v1.3.0+:
//   - Player Health (CharacterManager.GameSaveData -> PlayerBaseBackup _HP / _MaxHP)
//   - Dynamic Difficulty / DA (GameRankSystem.GameSaveData -> ActionPoint / ItemPoint)
//   - Clockwork Castellans (ScenarioFlagManager -> Doll001 bits 0..15)
//   - Shooting Gallery (ShootingGalleryManager.GameSaveData -> 12 stages)
//   - Charms & Gacha info (CharmManager.GameSaveData + catalog charms + tokens)
//   - Merchant upgrade-cap unlocker (InGameShopManager.GameSaveData -> InGameShopCustomUnlockSaveDatas)
//   - Profile unlocker (data00-1.bin -> ExShop, Challenges, Costumes, Accessories, Profile Shooting Gallery)
//   - Portable Case Loadout export / import (.json)
const { readValue, writeValue, isEditable } = require('./parser');
const INV = require('./inventory');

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

function castellans(S) {
  const gs = INV.gameStats(S);
  if (gs && gs.mode === 'separateWays') return null;
  const fl = dollFlagNode(S);
  if (!fl) return null;
  const word = S.buf.readUInt32LE(fl.off);
  const chapters = [];
  for (let i = 0; i < 16; i++) {
    chapters.push({ chapter: i + 1, bit: i, destroyed: ((word >>> i) & 1) === 1 });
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
    next = (old | 0xffff) >>> 0;
  } else if (action === 'reset-all') {
    next = (old & ~0xffff) >>> 0;
  } else if (action === 'toggle') {
    const b = Number(bit);
    if (!Number.isInteger(b) || b < 0 || b > 15) throw new Error('Invalid chapter index (0..15)');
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
const LOTTERY_COMBOS = ['3× Silver', '2× Silver + 1× Gold', '1× Silver + 2× Gold', '3× Gold'];

function charms(S) {
  const cm = sec(S, 'CharmManager.GameSaveData');
  const invs = INV.model(S);
  const ownedIds = new Set();
  if (invs[1] && invs[1].items) {
    for (const it of invs[1].items) {
      if (it.cat === 'charm') ownedIds.add(String(it.itemId.value));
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
        if (info) equippedSet.add(id);
        equipped.push({ slot: slotIdx + 1, id: info ? id : null, name: info ? info.n : null });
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
    .filter(([, v]) => v.c === 'charm')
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
        const uN = F(S, el, '_IsUnlock'), bN = F(S, el, '_IsBuy');
        if (!uN) continue;
        total++;
        if (Number(readValue(S.buf, uN)) > 0) unlocked++;
        if (bN && Number(readValue(S.buf, bN)) > 0) bought++;
      }
      out.exShop = { total, unlocked, bought, locked: total - unlocked, unbought: total - bought };
    }
  }
  if (gc) {
    const countCos = (field) => {
      const arr = F(S, gc, field);
      if (!arr || !arr.items) return null;
      let total = 0, unlocked = 0;
      for (const nid of arr.items) {
        const o = S.parsed.nodes[nid];
        const idN = F(S, o, '_ID'), uN = F(S, o, '_IsUnlock');
        if (!uN || (idN && Number(readValue(S.buf, idN)) === 0)) continue;
        total++;
        if (Number(readValue(S.buf, uN)) > 0) unlocked++;
      }
      return { total, unlocked, locked: total - unlocked };
    };
    out.costumes = countCos('saveCostumeDatas');
    out.accessories = countCos('saveAccessoryDatas');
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
  if (kind === 'exShop') {
    const arr = gr && F(S, gr, 'SaveRecordExShopList');
    if (!arr || !arr.items) throw new Error('Extra Content Shop data not found');
    for (const nid of arr.items) {
      const el = F(S, S.parsed.nodes[nid], 'ElementData');
      if (!el) continue;
      let ch = false;
      if (action === 'unlock-all') {
        if (setF(el, '_IsUnlock', 1)) ch = true;
        if (ch) setF(el, '_IsNewMark', 0);
      } else if (action === 'buy-all') {
        if (setF(el, '_IsUnlock', 1)) ch = true;
        if (setF(el, '_IsBuy', 1)) ch = true;
        if (ch) setF(el, '_IsNewMark', 0);
      } else if (action === 'reset-all') {
        if (setF(el, '_IsUnlock', 0)) ch = true;
        if (setF(el, '_IsBuy', 0)) ch = true;
        if (ch) setF(el, '_IsNewMark', 0);
      } else throw new Error('Unknown action');
      if (ch) changed++;
    }
    // In RE4 Remake, Extra Content Shop costumes & accessories require both ExShop _IsBuy=1 and GuiCostumeManager _IsUnlock=1
    if (action === 'buy-all' && gc) {
      for (const field of ['saveCostumeDatas', 'saveAccessoryDatas']) {
        const carr = F(S, gc, field);
        if (!carr || !carr.items) continue;
        for (const nid of carr.items) {
          const o = S.parsed.nodes[nid];
          const idN = F(S, o, '_ID');
          if (idN && Number(readValue(S.buf, idN)) === 0) continue;
          if (setF(o, '_IsUnlock', 1)) { setF(o, '_IsNewMark', 0); changed++; }
        }
      }
    }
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
    const arr = gc && F(S, gc, field);
    if (!arr || !arr.items) throw new Error('Costume/Accessory data not found');
    const on = action === 'unlock-all' ? 1 : action === 'reset-all' ? 0 : null;
    if (on === null) throw new Error('Unknown action');
    for (const nid of arr.items) {
      const o = S.parsed.nodes[nid];
      const idN = F(S, o, '_ID');
      if (idN && Number(readValue(S.buf, idN)) === 0) continue;
      if (setF(o, '_IsUnlock', on)) {
        setF(o, '_IsNewMark', 0);
        changed++;
      }
    }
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
  return { ok: true, changed, profileUnlocks: profileUnlocks(S) };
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

// ---- 9. Pre-save diff descriptions for all new sections --------------------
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
  const rO = gameRank(O), rN = gameRank(S);
  if (rO && rN && (rO.actionPoint !== rN.actionPoint || rO.itemPoint !== rN.itemPoint)) {
    out.push({ icon: 'tools', text: `Dynamic difficulty (DA): Rank ${rO.rank} (${rO.actionPoint}/${rO.itemPoint}) → Rank ${rN.rank} (${rN.actionPoint}/${rN.itemPoint})` });
  }
  const cO = castellans(O), cN = castellans(S);
  if (cO && cN && cO.destroyed !== cN.destroyed) {
    out.push({ icon: 'star', text: `Clockwork Castellans: ${cO.destroyed} → ${cN.destroyed} of 16 destroyed` });
  }
  const gO = gallery(O), gN = gallery(S);
  if (gO && gN && (gO.unlocked !== gN.unlocked || gO.sRanks !== gN.sRanks || gO.allMedals !== gN.allMedals)) {
    out.push({ icon: 'trophy', text: `Shooting Gallery: ${gO.sRanks} → ${gN.sRanks} S-ranks, ${gO.allMedals} → ${gN.allMedals} all-skulls` });
  }
  const mO = merchantUpgrades(O), mN = merchantUpgrades(S);
  if (mO && mN && mO.unlocked !== mN.unlocked) {
    out.push({ icon: 'tools', text: `Merchant upgrade caps: ${mO.unlocked} → ${mN.unlocked} of ${mN.total} at Lv. 5` });
  }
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
  }
  return out;
}

module.exports = {
  playerHealth, setPlayerHealth,
  gameRank, setGameRank,
  castellans, setCastellans,
  gallery, setGallery,
  charms, addAllMissingCharms,
  merchantUpgrades, unlockMerchantUpgrades,
  profileUnlocks, setProfileUnlocks,
  exportLoadout, importLoadout,
  describeExtraChanges,
  SILVER_TOKEN_ID, GOLD_TOKEN_ID,
};
