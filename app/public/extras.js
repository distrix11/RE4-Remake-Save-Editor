'use strict';
// v1.3.0 UI renderers:
//   - Overview extras: Player Health (HP / Max HP), Dynamic Difficulty (DA), Clockwork Castellans (16/16), Merchant Lv.5 upgrades
//   - Charms & Shooting Gallery tab: Equipped charms, LotteryTable gacha info, Silver/Gold Tokens, 32-charm manager, 12-stage Shooting Gallery
//   - Profile Unlocker (data00-1.bin): Extra Content Shop, Challenges, Costumes, Accessories, Profile Shooting Gallery
//   - Readable Files tab labels (15 Radio Comms, 19+7 Request notes, Village/Castle/Island region badges)
//   - Case Loadout Export / Import (.json)

// ---- Readable Files tab labels ---------------------------------------------
function fileDocLabel(id, cat) {
  if (cat === 'radio') {
    const k = 'radio' + id;
    const translated = t(k);
    if (translated !== k) return translated;
    if (id >= 10101 && id < 20000) return t('radioSwEntry', { n: id - 10100 });
    return '';
  }
  if (cat === 'quest' && cfg && cfg.questInfo) {
    const qid = id >= 20100 ? String(id - 9100) : String(id - 10000);
    if (cfg.questInfo[qid] && cfg.questInfo[qid].n) return cfg.questInfo[qid].n;
  }
  if (cat === 'story') {
    if (id >= 600) return t('regionSw');
    if (id <= 31) return t('regionVillage');
    if (id <= 67) return t('regionCastle');
    return t('regionIsland');
  }
  return '';
}

// ---- Overview: body armor (its durability runs to 1000; at 0 the game marks it as broken)
function armorBox(ar) {
  const box = document.createElement('div'); box.className = 'splus-box';
  const pct = ar.has ? Math.min(100, Math.round((100 * ar.durability) / ar.max)) : 0, broken = ar.has && ar.durability <= 0;
  const say = async (route, body, text) => {
    try {
      const r = await api(route, { name: cur, ...body });
      applyFresh(r); setButtons(); render();
      if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
      toast(text, r.changed ? 'ok' : '');
    } catch (e) { toast(e.message, 'err'); }
  };
  box.innerHTML = '<div class="rowtop"><span><b>' + ic('shield') + esc(t('armorTitle')) + '</b></span><span class="tag ' + (pct === 100 ? 'st-done' : broken ? 'st-part' : '') + '">' +
    (!ar.has ? '—' : broken ? esc(t('armorBroken')) : fmt(ar.durability) + ' / ' + fmt(ar.max)) + '</span></div>' +
    '<div class="bar hpbar"><i style="width:' + pct + '%;background:' + (pct < 35 ? 'var(--danger)' : pct < 70 ? 'var(--warn)' : 'linear-gradient(90deg,#5d86a8,#9cc4e0)') + '"></i></div>' +
    '<div class="hpcap"><span>' + (ar.has ? '' : esc(t('toastArmorNone'))) + '</span><span>' + fmt(ar.max) + '</span></div>';
  const row = document.createElement('div'); row.className = 'splus-edit';
  if (ar.has) {
    const inp = document.createElement('input'); inp.type = 'number'; inp.min = '1'; inp.max = String(ar.max); inp.value = ar.durability; inp.title = t('colDurability');
    const bSet = document.createElement('button'); bSet.className = 'sm'; bSet.textContent = t('applyBtn');
    bSet.onclick = () => say('armor', { action: 'set', value: inp.value }, t('toastArmorSet', { n: inp.value }));
    const bFix = document.createElement('button'); bFix.className = 'sm pri'; bFix.innerHTML = ic('tools') + esc(t('repairArmor')); bFix.title = t('repairArmorTitle'); bFix.disabled = pct === 100;
    bFix.onclick = () => say('repair-armor', {}, t('toastArmorRepaired'));
    row.append(inp, bSet, bFix);
  } else {
    const bAdd = document.createElement('button'); bAdd.className = 'sm pri'; bAdd.innerHTML = ic('plus') + esc(t('armorAddBtn'));
    bAdd.onclick = () => say('armor', { action: 'add' }, t('toastArmorAdded'));
    row.append(bAdd);
  }
  box.append(row);
  return box;
}

// ---- Overview: player health and quick actions
function renderHealthCard(root) {
  if (data.health && data.health.length) {
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = '<h3>' + ic('heal') + esc(t('healthTitle')) + '</h3>';
    const grid = document.createElement('div'); grid.className = 'splus-grid';
    for (const p of data.health) {
      const pct = p.maxHp ? Math.min(100, Math.round((100 * p.hp) / p.maxHp)) : 0;
      // the bar runs to the most the game gives: health now, then the empty part of the present maximum, then what can still be gained
      const scale = Math.max(p.cap || 0, p.maxHp, p.hp, 1), part = (v) => (100 * Math.max(0, v)) / scale, room = Math.max(0, (p.cap || 0) - p.maxHp);
      const box = document.createElement('div'); box.className = 'splus-box';
      box.innerHTML = '<div class="rowtop"><span><b>' + esc(p.name) + '</b></span><span class="tag ' + (p.hp >= p.maxHp ? 'st-done' : '') + '">' + fmt(p.hp) + ' / ' + fmt(p.maxHp) + ' HP</span></div>' +
        '<div class="bar hpbar"><i style="width:' + part(p.hp) + '%;background:' + (pct < 35 ? 'var(--danger)' : pct < 70 ? 'var(--warn)' : 'var(--ok)') + '"></i><i class="lost" style="width:' + part(p.maxHp - p.hp) + '%"></i>' + (room ? '<i class="room" style="width:' + part(room) + '%"></i>' : '') + '</div>' +
        '<div class="hpcap"><span>' + esc(room ? t('healthRoom', { n: fmt(room) }) : '') + '</span><span>' + fmt(p.cap) + '</span></div>';
      const row = document.createElement('div'); row.className = 'splus-edit';
      const hpIn = document.createElement('input'); hpIn.type = 'number'; hpIn.min = '1'; hpIn.max = '5000'; hpIn.value = p.hp; hpIn.title = 'HP';
      const sep = document.createElement('span'); sep.className = 'dim'; sep.textContent = '/';
      const maxIn = document.createElement('input'); maxIn.type = 'number'; maxIn.min = '100'; maxIn.max = '5000'; maxIn.value = p.maxHp; maxIn.title = t('healthTitle');
      const bSet = document.createElement('button'); bSet.className = 'sm'; bSet.textContent = t('applyBtn');
      bSet.onclick = async () => {
        try {
          const r = await api('health', { name: cur, index: p.index, hp: hpIn.value, maxHp: maxIn.value });
          applyFresh(r); setButtons(); render();
          if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
          toast(t('toastHealthUpdated', { name: p.name, hp: r.hp, maxHp: r.maxHp }), r.changed ? 'ok' : '');
        } catch (e) { toast(e.message, 'err'); }
      };
      const bHeal = document.createElement('button'); bHeal.className = 'sm'; bHeal.textContent = t('healthFullHeal');
      bHeal.disabled = p.hp >= p.maxHp;
      bHeal.onclick = async () => {
        try {
          const r = await api('health', { name: cur, index: p.index, action: 'heal' });
          applyFresh(r); setButtons(); render();
          if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
          toast(t('toastHealthUpdated', { name: p.name, hp: r.hp, maxHp: r.maxHp }), 'ok');
        } catch (e) { toast(e.message, 'err'); }
      };
      const bMax = document.createElement('button'); bMax.className = 'sm pri'; bMax.textContent = t('healthMaxCap', { cap: p.cap });
      bMax.disabled = p.hp >= p.cap && p.maxHp >= p.cap;
      bMax.onclick = async () => {
        try {
          const r = await api('health', { name: cur, index: p.index, action: 'max' });
          applyFresh(r); setButtons(); render();
          if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
          toast(t('toastHealthUpdated', { name: p.name, hp: r.hp, maxHp: r.maxHp }), 'ok');
        } catch (e) { toast(e.message, 'err'); }
      };
      row.append(hpIn, sep, maxIn, bSet, bHeal, bMax);
      box.append(row);
      grid.append(box);
    }
    if (data.armor) grid.append(armorBox(data.armor));
    card.append(grid);
    const prepBar = document.createElement('div'); prepBar.className = 'quick'; prepBar.style.marginTop = '10px';
    const bBoss = document.createElement('button'); bBoss.className = 'sm pri'; bBoss.innerHTML = ic('heal') + esc(t('bossPrepBtn')); bBoss.title = t('bossPrepTitle');
    bBoss.onclick = () => bossPrepDo();
    const bMaxW = document.createElement('button'); bMaxW.className = 'sm'; bMaxW.innerHTML = ic('star') + esc(t('maxWeaponsExclBtn')); bMaxW.title = t('maxWeaponsExclTitle');
    bMaxW.onclick = () => maxAllWeaponsExclDo();
    prepBar.append(bBoss, bMaxW);
    if (data.recipes && data.recipes.missing > 0) {
      const bRec = document.createElement('button'); bRec.className = 'sm'; bRec.innerHTML = ic('book') + esc(t('unlockRecipesBtn')) + ' (' + data.recipes.owned + '/' + data.recipes.total + ')'; bRec.title = t('unlockRecipesTitle');
      bRec.onclick = () => unlockRecipesDo();
      prepBar.append(bRec);
    }
    if (data.slotNewMarks && data.slotNewMarks.unread > 0) {
      const bNm = document.createElement('button'); bNm.className = 'sm'; bNm.innerHTML = ic('check') + esc(t('clearSlotNewMarksBtn', { n: data.slotNewMarks.unread })); bNm.title = t('clearSlotNewMarksTitle');
      bNm.onclick = () => clearSlotNewMarksDo();
      prepBar.append(bNm);
    }
    card.append(prepBar);
    card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('healthNote')) + '</p>');
    root.append(card);
  }
}

// ---- Playthrough tab: challenge runs, run stats, DA rank, Merchant Lv.5, castellans
function renderRunExtras(root) {
  // 0. Challenge Run Tracker & Fixer + Run Stats Editor
  if (data.challengeRun) {
    const cr = data.challengeRun;
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = '<h3>' + ic('shield') + esc(t('challengeRunTitle')) + '</h3>';
    const topBar = document.createElement('div'); topBar.className = 'toolbar'; topBar.style.margin = '0 0 10px';
    const badge = document.createElement('span');
    badge.className = 'tag ' + (cr.violated === 0 ? 'st-done' : 'st-part');
    badge.innerHTML = ic(cr.violated === 0 ? 'check' : 'warn') + esc(cr.intact + ' / ' + cr.total);
    topBar.append(badge);
    if (cr.violated > 0) {
      const bAll = document.createElement('button'); bAll.className = 'sm pri';
      bAll.innerHTML = ic('restore') + esc(t('challengeFixAllBtn', { n: cr.violated }));
      bAll.onclick = () => fixChallengeDo('all');
      topBar.append(bAll);
    } else {
      topBar.insertAdjacentHTML('beforeend', '<span class="dim" style="font-size:12px">' + esc(t('challengeAllIntact')) + '</span>');
    }
    card.append(topBar);

    for (const ch of cr.items) {
      const row = document.createElement('div'); row.className = 'chal-card-row';
      const statusTag = ch.violated
        ? '<span class="tag" style="color:#f0a79b;border-color:rgba(217,72,59,.55)">' + ic('warn') + esc(t('challengeViolated', { n: ch.count })) + '</span>'
        : '<span class="tag st-done">' + ic('check') + esc(t('challengeIntact')) + '</span>';
      row.innerHTML = '<div style="min-width:0;flex:1"><div><b>' + esc(t('chal_' + ch.key)) + '</b> ' + statusTag + '</div>' +
        '<div class="dim" style="font-size:12px;margin-top:2px">' + esc(t('chal_' + ch.key + '_desc')) + '</div></div>';
      const b = document.createElement('button'); b.className = 'sm' + (ch.violated ? '' : ' ghost');
      b.textContent = t('challengeFixBtn');
      b.disabled = !ch.violated;
      b.onclick = () => fixChallengeDo(ch.key);
      row.append(b);
      card.append(row);
    }
    card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('challengeNote')) + '</p>');
    root.append(card);
  }

  if (data.runStats) {
    const rs = data.runStats;
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = '<h3>' + ic('tools') + esc(t('runStatsEditTitle')) + '</h3>';
    const row = document.createElement('div'); row.className = 'splus-edit'; row.style.gap = '10px';
    const mkIn = (lbl, val, min, max) => {
      const wrap = document.createElement('label'); wrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--dim)';
      wrap.append(document.createTextNode(lbl));
      const inp = document.createElement('input'); inp.type = 'number'; inp.min = String(min); inp.max = String(max);
      inp.value = val !== null && val !== undefined ? String(val) : '';
      wrap.append(inp);
      return { wrap, inp };
    };
    const dIn = mkIn(t('deaths'), rs.deaths, 0, 99999);
    const dmgIn = mkIn(t('damageTaken'), rs.damage, 0, 999999);
    const kIn = mkIn(t('kills'), rs.kills, 0, 999999);
    const aIn = mkIn(t('accuracy') + ' %', rs.accuracy !== null ? rs.accuracy : '', 0, 100);
    const sendStats = async (payload) => {
      try {
        const r = await api('run-stats', { name: cur, ...payload });
        applyFresh(r); setButtons(); render();
        if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
        toast(t('toastRunStatsUpdated'), r.changed ? 'ok' : '');
      } catch (e) { toast(e.message, 'err'); }
    };
    const bApply = document.createElement('button'); bApply.className = 'sm pri'; bApply.textContent = t('applyBtn');
    bApply.onclick = () => sendStats({
      deaths: dIn.inp.value,
      damage: dmgIn.inp.value,
      kills: kIn.inp.value,
      accuracy: aIn.inp.value !== '' ? aIn.inp.value : undefined,
    });
    row.append(dIn.wrap, dmgIn.wrap, kIn.wrap, aIn.wrap, bApply);
    const quick = document.createElement('div'); quick.className = 'quick';
    const bZD = document.createElement('button'); bZD.className = 'sm'; bZD.textContent = t('runStatsZeroDeaths'); bZD.disabled = rs.deaths === 0;
    bZD.onclick = () => sendStats({ deaths: 0 });
    const bZDm = document.createElement('button'); bZDm.className = 'sm'; bZDm.textContent = t('runStatsZeroDamage'); bZDm.disabled = rs.damage === 0;
    bZDm.onclick = () => sendStats({ damage: 0 });
    const bAcc = document.createElement('button'); bAcc.className = 'sm'; bAcc.textContent = t('runStats100Acc'); bAcc.disabled = rs.accuracy === 100;
    bAcc.onclick = () => sendStats({ accuracy: 100 });
    quick.append(bZD, bZDm, bAcc);
    card.append(row, quick);
    card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('runStatsNote')) + '</p>');
    root.append(card);
  }

  // 2. Dynamic Difficulty (DA / Game Rank) + Merchant Upgrade Caps side-by-side
  if (data.gameRank || data.merchantUpgrades) {
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = '<h3>' + ic('tools') + esc(t('daMerchantTitle')) + '</h3>';
    const grid = document.createElement('div'); grid.className = 'splus-grid';
    if (data.gameRank) {
      const gr = data.gameRank;
      const box = document.createElement('div'); box.className = 'splus-box';
      box.innerHTML = '<div class="rowtop"><span class="dim">' + esc(t('daLabel')) + '</span><span class="tag">' + esc(t('daRankBadge', { n: gr.rank })) + '</span></div>' +
        '<div class="bar" style="margin-bottom:10px"><i style="width:' + Math.min(100, Math.round((100 * gr.actionPoint) / 11000)) + '%"></i></div>';
      const row = document.createElement('div'); row.className = 'splus-edit';
      const apLbl = document.createElement('span'); apLbl.className = 'dim'; apLbl.textContent = 'AP';
      const apIn = document.createElement('input'); apIn.type = 'number'; apIn.min = '0'; apIn.max = '11000'; apIn.value = gr.actionPoint; apIn.style.width = '84px';
      const ipLbl = document.createElement('span'); ipLbl.className = 'dim'; ipLbl.textContent = 'IP';
      const ipIn = document.createElement('input'); ipIn.type = 'number'; ipIn.min = '0'; ipIn.max = '11000'; ipIn.value = gr.itemPoint; ipIn.style.width = '84px';
      const applyDa = async (ap, ip) => {
        try {
          const r = await api('game-rank', { name: cur, actionPoint: ap, itemPoint: ip });
          applyFresh(r); setButtons(); render();
          toast(t('toastDaUpdated', { rank: r.rank, ap: r.actionPoint, ip: r.itemPoint }), r.changed ? 'ok' : '');
        } catch (e) { toast(e.message, 'err'); }
      };
      const bSet = document.createElement('button'); bSet.className = 'sm'; bSet.textContent = t('applyBtn');
      bSet.onclick = () => applyDa(apIn.value, ipIn.value);
      row.append(apLbl, apIn, ipLbl, ipIn, bSet);
      const presets = document.createElement('div'); presets.className = 'quick'; presets.style.marginTop = '8px';
      for (const [lbl, ap, ip] of [[t('daPresetLow'), 1000, 1000], [t('daPresetMid'), 5000, 5000], [t('daPresetHigh'), 10000, 10000]]) {
        const b = document.createElement('button'); b.className = 'sm'; b.textContent = lbl;
        b.onclick = () => applyDa(ap, ip);
        presets.append(b);
      }
      box.append(row, presets);
      box.insertAdjacentHTML('beforeend', '<p class="note" style="margin:8px 0 0">' + esc(t('daNote')) + '</p>');
      grid.append(box);
    }
    if (data.merchantUpgrades) {
      const mu = data.merchantUpgrades;
      const pct = mu.total ? Math.round((100 * mu.unlocked) / mu.total) : 0;
      const box = document.createElement('div'); box.className = 'splus-box';
      box.innerHTML = '<div class="rowtop"><span class="dim">' + esc(t('merchantCapTitle')) + '</span><span class="tag ' + (mu.remaining === 0 ? 'st-done' : '') + '">' + mu.unlocked + ' / ' + mu.total + '</span></div>' +
        '<div class="bar" style="margin-bottom:10px"><i style="width:' + pct + '%"></i></div>' +
        '<p class="note" style="margin:0 0 10px">' + esc(t('merchantCapNote')) + '</p>';
      const bUnlock = document.createElement('button'); bUnlock.className = 'sm pri'; bUnlock.innerHTML = ic('star') + esc(t('merchantCapBtn'));
      bUnlock.disabled = mu.remaining === 0;
      bUnlock.onclick = async () => {
        try {
          const r = await api('merchant-upgrades', { name: cur });
          applyFresh(r); setButtons(); render();
          if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
          toast(r.changed ? t('toastMerchantCapUnlocked', { n: r.changed }) : t('toastMerchantCapAlready'), r.changed ? 'ok' : '');
        } catch (e) { toast(e.message, 'err'); }
      };
      box.append(bUnlock);
      grid.append(box);
    }
    card.append(grid);
    root.append(card);
  }

  // 3. Clockwork Castellans (16/16 tracker by chapter)
  if (data.castellans) {
    const cs = data.castellans;
    const pct = Math.round((100 * cs.destroyed) / cs.total);
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = '<h3>' + ic('star') + esc(t('castellansTitle')) + '</h3>' +
      '<div class="toolbar" style="margin-bottom:8px"><span class="tag ' + (cs.remaining === 0 ? 'st-done' : '') + '">' + ic(cs.remaining === 0 ? 'check' : 'star') + esc(t('castellansProgress', { done: cs.destroyed, total: cs.total })) + '</span></div>' +
      '<div class="bar" style="margin-bottom:10px"><i style="width:' + pct + '%"></i></div>';
    const actBar = document.createElement('div'); actBar.className = 'toolbar'; actBar.style.margin = '0 0 10px';
    const bAll = document.createElement('button'); bAll.className = 'sm pri'; bAll.innerHTML = ic('check') + esc(t('castellansUnlockAll'));
    bAll.disabled = cs.remaining === 0;
    bAll.onclick = () => castellanDo('unlock-all');
    const bReset = document.createElement('button'); bReset.className = 'sm ghost'; bReset.innerHTML = ic('restore') + esc(t('resetAllFiles'));
    bReset.disabled = cs.destroyed === 0;
    bReset.onclick = () => castellanDo('reset-all');
    actBar.append(bAll, bReset);
    card.append(actBar);
    const chips = document.createElement('div'); chips.className = 'chips';
    for (const ch of cs.chapters) {
      const b = document.createElement('button');
      b.className = 'chip' + (ch.destroyed ? ' on' : '');
      b.innerHTML = ic(ch.destroyed ? 'check' : 'circle') + esc(t('chapterShort', { n: ch.chapter }));
      b.onclick = () => castellanDo('toggle', ch.bit);
      chips.append(b);
    }
    card.append(chips);
    card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('castellansNote')) + '</p>');
    root.append(card);
  }
}

async function castellanDo(action, bit) {
  try {
    const r = await api('castellans', { name: cur, action, bit });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
    toast(t('toastCastellansUpdated', { done: r.destroyed, total: r.total }), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

async function fixChallengeDo(key) {
  try {
    const r = await api('challenge-fix', { name: cur, key });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
    toast(t('toastChallengeFixed', { n: r.changed }), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

// What the charms do (checked against several public guides). [text, number, item]
const CHARM_EFFECT = {
  127200000: ['chEffCraft', 15, 'Handgun Ammo'], 127201600: ['chEffCraft', 15, 'Rifle Ammo'], 127203200: ['chEffCraft', 15, 'Shotgun Ammo'], 127204800: ['chEffCraft', 15, 'Submachine Gun Ammo'],
  127206400: ['chEffHeal', 30, 'Viper'], 127208000: ['chEffCraft', 15, 'Magnum Ammo'], 127209600: ['chEffCraft', 20, 'Rifle Ammo'], 127211200: ['chEffCraft', 20, 'Magnum Ammo'],
  127212800: ['chEffHeal', 40, 'Viper'], 127214400: ['chEffCraft', 20, 'Submachine Gun Ammo'], 127216000: ['chEffCraft', 20, 'Shotgun Ammo'], 127217600: ['chEffCraft', 20, 'Bolts'],
  127219200: ['chEffHeal', 10, 'Green Herb'], 127220800: ['chEffCraft', 30, 'Attachable Mine'], 127222400: ['chEffCraft', 15, 'Bolts'], 127224000: ['chEffCraft', 20, 'Handgun Ammo'],
  127225600: ['chEffResources', 40], 127227200: ['chEffKnife', 30], 127228800: ['chEffSellAmmo', 40], 127230400: ['chEffRocket', 20], 127232000: ['chEffUpgrade', 5],
  127233600: ['chEffHeal', 50, 'Green Herb'], 127235200: ['chEffSellWeapon', 20], 127236800: ['chEffArmor', 30], 127238400: ['chEffHeal', 100, 'Chicken Egg'], 127240000: ['chEffHeal', 100, 'Black Bass'],
  127241600: ['chEffSellHeal', 100], 127243200: ['chEffMelee', 20], 127244800: ['chEffSpeed', 8], 127246400: ['chEffPowder', 1],
  127360000: ['chEffHeal', 15, 'Green Herb'], 127361600: ['chEffCraft', 30, 'Handgun Ammo'], 126880000: ['chEffShields'],
};
const charmEffect = (id) => { const e = CHARM_EFFECT[id]; return e ? t(e[0], { n: e[1], item: e[2] }) : ''; };

// ---- Charms & Shooting Gallery Tab -----------------------------------------
function renderExtrasTab(root) {
  const ch = data.charms;
  const gal = data.gallery;
  if (!ch && !gal) { root.innerHTML = '<div class="empty">' + esc(t('nothingFound')) + '</div>'; return; }

  // 1. Charms & Tokens
  if (ch) {
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = '<h3>' + ic('charm') + esc(t('charmsTitle')) + '</h3>';
    // the 3 places on the case: owned charms, then those the editor adds on the way (a DLC charm has to be in the inventory already)
    const charmSelect = (e) => {
      const opt = (x) => '<option value="' + esc(x.id) + '"' + (x.id === e.id ? ' selected' : '') + ' data-name="' + esc(x.name) + '">' + esc(x.name + (charmEffect(x.id) ? ' — ' + charmEffect(x.id) : '')) + '</option>';
      const have = ch.items.filter((x) => x.owned || x.equipped), miss = ch.items.filter((x) => !x.owned && !x.equipped && !x.dlc);
      const lost = e.id && !ch.items.some((x) => x.id === e.id) ? [e] : [];
      return '<select data-charmslot="' + e.slot + '" aria-label="' + esc(t('charmSlot', { n: e.slot })) + '" style="width:100%">' +
        '<option value="">' + esc(t('emptyOpt')) + '</option>' + lost.map(opt).join('') +
        (have.length ? '<optgroup label="' + esc(t('charmOwnedTag')) + '">' + have.map(opt).join('') + '</optgroup>' : '') +
        (miss.length ? '<optgroup label="' + esc(t('charmMissingTag')) + '">' + miss.map(opt).join('') + '</optgroup>' : '') + '</select>';
    };
    if (ch.equipped.length) {
      const art = (e) => {
        const it = e.id && ch.items.find((x) => x.id === e.id);
        const svg = it && typeof itemArt === 'function' ? itemArt(it.name, 'charm', [1, 1], it.id).svg : null;
        return '<div class="charmart' + (e.id ? '' : ' none') + '">' + (svg || ic(e.id ? 'charm' : 'circle')) + '</div>';
      };
      const eq = document.createElement('div'); eq.className = 'card';
      eq.innerHTML = '<h3>' + ic('case') + esc(t('charmsCaseTitle')) + '</h3><div class="charmplaces">' +
        ch.equipped.map((e) => '<div class="charmplace">' + art(e) + '<div class="grow"><span>' + esc(t('charmSlot', { n: e.slot })) + '</span>' + charmSelect(e) + '<div class="charmeff">' + esc(e.id ? charmEffect(e.id) : '') + '</div></div></div>').join('') +
        '</div><p class="note">' + esc(t('charmEquipNote')) + '</p>';
      root.append(eq);
      eq.querySelectorAll('select[data-charmslot]').forEach((s) => {
        s.onchange = async () => {
          const slot = Number(s.dataset.charmslot), id = s.value, name = s.selectedOptions[0].dataset.name;
          try {
            const r = await api('charm-equip', { name: cur, slot, itemId: id || null });
            applyFresh(r); setButtons(); render();
            toast(id ? t('toastCharmOn', { name, n: slot }) : t('toastCharmOff', { n: slot }), 'ok');
          } catch (err) { toast(err.message, 'err'); render(); }
        };
      });
    }
    card.insertAdjacentHTML('beforeend', '<div class="metrics" style="margin-bottom:12px">' +
      '<div class="metric"><b>' + ch.owned + ' / ' + ch.total + '</b><span>' + esc(t('charmsOwned')) + '</span></div>' +
      '<div class="metric"><b>' + ch.silverTokens + ' / ' + ch.goldTokens + '</b><span>' + esc(t('tokensCount')) + '</span></div></div>');

    const bar = document.createElement('div'); bar.className = 'toolbar'; bar.style.margin = '0 0 10px';
    const bAllCharms = document.createElement('button'); bAllCharms.className = 'pri'; bAllCharms.innerHTML = ic('plus') + esc(t('addAllCharmsBtn', { n: ch.missingNonDlc }));
    bAllCharms.disabled = ch.missingNonDlc === 0;
    bAllCharms.onclick = async () => {
      try {
        const r = await api('charms-add-all', { name: cur });
        applyFresh(r); setButtons(); render();
        if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
        toast(t('toastCharmsAdded', { n: r.added }), r.changed ? 'ok' : '');
      } catch (e) { toast(e.message, 'err'); }
    };
    const bSilv = document.createElement('button'); bSilv.innerHTML = ic('plus') + esc(t('addSilverTokens'));
    bSilv.onclick = async () => {
      try { const r = await api('add', { name: cur, itemId: '119286400', count: 10 }); applyFresh(r); setButtons(); render(); toast(t('toastTokensAdded', { kind: 'Silver Token', n: 10 }), 'ok'); }
      catch (e) { toast(e.message, 'err'); }
    };
    const bGold = document.createElement('button'); bGold.innerHTML = ic('plus') + esc(t('addGoldTokens'));
    bGold.onclick = async () => {
      try { const r = await api('add', { name: cur, itemId: '119288000', count: 10 }); applyFresh(r); setButtons(); render(); toast(t('toastTokensAdded', { kind: 'Gold Token', n: 10 }), 'ok'); }
      catch (e) { toast(e.message, 'err'); }
    };
    bar.append(bAllCharms, bSilv, bGold);
    card.append(bar);

    if (ch.lottery && ch.lottery.length) {
      const lHtml = '<div class="metrics" style="margin-bottom:10px">' +
        ch.lottery.map((lt) => '<div class="metric" title="seed 0x' + lt.seed.toString(16).toUpperCase() + '"><b class="mono" style="font-size:13px">' + lt.pulls + ' ' + esc(t('gachaPulls')) + '</b><span>' + esc(lt.combo) + '</span></div>').join('') +
        '</div>';
      card.insertAdjacentHTML('beforeend', lHtml);
    }
    card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('charmsNote')) + '</p>');

    // Searchable 32-charm list
    const q = document.createElement('input'); q.placeholder = t('searchCharmsPlaceholder'); q.value = ui.charmQ || ''; q.style.marginBottom = '8px';
    const holder = document.createElement('div');
    const drawCharms = () => {
      const ql = (ui.charmQ || '').trim().toLowerCase();
      const rows = ch.items.filter((x) => !ql || x.name.toLowerCase().includes(ql) || x.id.includes(ql) || charmEffect(x.id).toLowerCase().includes(ql));
      holder.innerHTML = '';
      const tbl = document.createElement('table');
      tbl.innerHTML = '<tr><th>' + esc(t('charmColName')) + '</th><th class="hide-s">' + esc(t('charmColEffect')) + '</th><th style="width:140px">' + esc(t('tutorialColStatus')) + '</th><th style="width:110px"></th></tr>';
      for (const it of rows) {
        const tr = document.createElement('tr');
        const badges = (it.equipped ? ' <span class="tag st-done">' + ic('case') + esc(t('charmOnCaseTag')) + '</span>' : '') + (it.dlc ? ' <span class="tag">DLC</span>' : '');
        tr.innerHTML = '<td><b>' + esc(it.name) + '</b>' + badges + ' <span class="dim mono" style="font-size:11px">#' + it.id + '</span></td><td class="hide-s">' + esc(charmEffect(it.id)) + '</td>' +
          '<td><span class="tag ' + (it.owned ? 'st-done' : '') + '">' + ic(it.owned ? 'check' : 'circle') + esc(it.owned ? t('charmOwnedTag') : t('charmMissingTag')) + '</span></td>';
        const td = document.createElement('td'); td.className = 'acts';
        if (!it.owned) {
          const b = document.createElement('button'); b.className = 'sm'; b.textContent = t('addBtn');
          b.onclick = async () => {
            try { const r = await api('add', { name: cur, itemId: it.id, count: 1 }); applyFresh(r); setButtons(); render(); toast(t('toastCharmAdded', { name: it.name }), 'ok'); }
            catch (e) { toast(e.message, 'err'); }
          };
          td.append(b);
        }
        tr.append(td); tbl.append(tr);
      }
      holder.append(tbl);
    };
    q.oninput = () => { ui.charmQ = q.value; drawCharms(); };
    drawCharms();
    card.append(q, holder);
    root.append(card);
  }

  // 2. Shooting Gallery (12 stages)
  if (gal) {
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = '<h3>' + ic('trophy') + esc(t('galleryTitle')) + '</h3>' +
      '<div class="metrics" style="margin-bottom:12px">' +
        '<div class="metric"><b>' + gal.unlocked + ' / ' + gal.total + '</b><span>' + esc(t('galleryUnlocked')) + '</span></div>' +
        '<div class="metric"><b>' + gal.sRanks + ' / ' + gal.total + '</b><span>' + esc(t('gallerySRanks')) + '</span></div>' +
        '<div class="metric"><b>' + gal.allMedals + ' / ' + gal.total + '</b><span>' + esc(t('galleryAllSkulls')) + '</span></div>' +
      '</div>';
    const bar = document.createElement('div'); bar.className = 'toolbar'; bar.style.margin = '0 0 10px';
    const bS = document.createElement('button'); bS.className = 'pri'; bS.innerHTML = ic('star') + esc(t('gallerySRankAll'));
    bS.disabled = gal.sRanks === gal.total && gal.allMedals === gal.total;
    bS.onclick = () => galleryDo('s-rank-all');
    const bU = document.createElement('button'); bU.innerHTML = ic('check') + esc(t('galleryUnlockAll'));
    bU.disabled = gal.unlocked === gal.total;
    bU.onclick = () => galleryDo('unlock-all');
    const bR = document.createElement('button'); bR.className = 'ghost'; bR.innerHTML = ic('restore') + esc(t('resetAllFiles'));
    bR.disabled = gal.cleared === 0;
    bR.onclick = () => galleryDo('reset-all');
    bar.append(bS, bU, bR);
    card.append(bar);

    const tbl = document.createElement('table');
    tbl.innerHTML = '<tr><th style="width:90px">' + esc(t('galleryColStage')) + '</th><th style="width:100px">' + esc(t('galleryColRank')) + '</th><th>' + esc(t('galleryColScore')) + '</th><th style="width:120px">' + esc(t('galleryColSkulls')) + '</th><th style="width:140px"></th></tr>';
    for (const st of gal.stages) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td class="mono"><b>' + esc(st.label) + '</b></td>' +
        '<td><span class="tag ' + (st.cleared && st.rankCode === 0 ? 'st-done' : '') + '">' + esc(st.rank) + '</span></td>' +
        '<td class="mono">' + fmt(st.score) + '</td>' +
        '<td><span class="tag ' + (st.allMedals ? 'st-done' : '') + '">' + ic(st.allMedals ? 'check' : 'circle') + esc(st.allMedals ? t('yes') : '—') + '</span></td>';
      const td = document.createElement('td'); td.className = 'acts';
      const b1 = document.createElement('button'); b1.className = 'sm'; b1.textContent = 'S + ★';
      b1.disabled = st.cleared && st.rankCode === 0 && st.allMedals;
      b1.onclick = () => galleryDo('s-rank', st.idx);
      const b2 = document.createElement('button'); b2.className = 'sm ghost'; b2.textContent = t('resetBtn');
      b2.disabled = !st.cleared && st.score === 0;
      b2.onclick = () => galleryDo('reset', st.idx);
      td.append(b1, b2); tr.append(td); tbl.append(tr);
    }
    card.append(tbl);
    root.append(card);
  }
}

async function galleryDo(action, stage) {
  try {
    const r = await api('gallery', { name: cur, action, stage });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
    toast(t('toastGalleryUpdated', { n: r.changed }), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

// ---- Profile Unlocker (data00-1.bin) ---------------------------------------
function renderProfileUnlocks(root) {
  const pu = data.profileUnlocks;
  if (!pu) return;
  const card = document.createElement('div'); card.className = 'card';
  card.innerHTML = '<h3>' + ic('star') + esc(t('profileUnlockerTitle')) + '</h3>';
  const tbl = document.createElement('table');
  const addRow = (title, statText, done, buttons) => {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td><b>' + esc(title) + '</b></td><td style="width:190px"><span class="tag ' + (done ? 'st-done' : '') + '">' + ic(done ? 'check' : 'circle') + esc(statText) + '</span></td>';
    const td = document.createElement('td'); td.className = 'acts';
    for (const [label, kind, action, cls, disabled] of buttons) {
      const b = document.createElement('button'); b.className = 'sm' + (cls ? ' ' + cls : ''); b.textContent = label; b.disabled = !!disabled;
      b.onclick = () => profileUnlockDo(kind, action);
      td.append(b);
    }
    tr.append(td); tbl.append(tr);
  };
  if (pu.exShop) {
    addRow(t('exShopTitle'), pu.exShop.unlocked + ' / ' + pu.exShop.total + ' · ' + t('exShopBought') + ' ' + pu.exShop.bought, pu.exShop.unbought === 0, [
      [t('unlockAllBtn'), 'exShop', 'unlock-all', '', pu.exShop.locked === 0],
      [t('buyAllBtn'), 'exShop', 'buy-all', 'pri', pu.exShop.unbought === 0],
    ]);
  }
  if (pu.costumes) {
    addRow(t('costumesTitle'), pu.costumes.unlocked + ' / ' + pu.costumes.total, pu.costumes.locked === 0, [
      [t('unlockAllBtn'), 'costumes', 'unlock-all', 'pri', pu.costumes.locked === 0],
    ]);
  }
  if (pu.accessories) {
    addRow(t('accessoriesTitle'), pu.accessories.unlocked + ' / ' + pu.accessories.total, pu.accessories.locked === 0, [
      [t('unlockAllBtn'), 'accessories', 'unlock-all', 'pri', pu.accessories.locked === 0],
    ]);
  }
  if (pu.challengesMain) {
    addRow(t('challengesMain'), pu.challengesMain.unlocked + ' / ' + pu.challengesMain.total, pu.challengesMain.locked === 0, [
      [t('unlockAllBtn'), 'challengesMain', 'unlock-all', '', pu.challengesMain.locked === 0],
    ]);
  }
  if (pu.challengesSw) {
    addRow(t('challengesSw'), pu.challengesSw.unlocked + ' / ' + pu.challengesSw.total, pu.challengesSw.locked === 0, [
      [t('unlockAllBtn'), 'challengesSw', 'unlock-all', '', pu.challengesSw.locked === 0],
    ]);
  }
  if (pu.gallery) {
    addRow(t('profileGalleryTitle'), 'S: ' + pu.gallery.sRank + ' / ' + pu.gallery.total + ' · ★ ' + pu.gallery.allCoins, pu.gallery.sRank === pu.gallery.total && pu.gallery.allCoins === pu.gallery.total, [
      [t('gallerySRankAll'), 'gallery', 's-rank-all', '', pu.gallery.sRank === pu.gallery.total && pu.gallery.allCoins === pu.gallery.total],
    ]);
  }
  if (pu.newMarks) {
    const nm = pu.newMarks;
    const hasIssues = nm.dirtyUnused > 0 || nm.unreadMarks > 0;
    const stat = nm.dirtyUnused > 0
      ? t('newMarksDirtyStat', { unused: nm.dirtyUnused, marks: nm.unreadMarks })
      : (nm.unreadMarks > 0 ? t('newMarksUnreadStat', { marks: nm.unreadMarks }) : t('newMarksCleanStat'));
    addRow(t('newMarksRowTitle'), stat, !hasIssues, [
      [t('newMarksFixBtn'), 'newMarks', 'clear', nm.dirtyUnused > 0 ? 'pri' : '', !hasIssues],
    ]);
  }
  card.append(tbl);
  card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('profileUnlockerNote')) + '</p>');
  root.append(card);
  renderOutfits(root);
  renderWorldFigures(root);
  renderProfileRewards(root);
}

// Outfits chosen in the menu "Extra" of the game
function renderOutfits(root) {
  const of = data.outfits;
  if (!of) return;
  const card = document.createElement('div'); card.className = 'card';
  card.innerHTML = '<h3>' + ic('shield') + esc(t('outfitsTitle')) + '</h3><div class="toolbar" style="margin-bottom:8px"><span class="tag ' + (of.kept ? 'st-done' : '') + '">' + ic(of.kept ? 'check' : 'circle') + esc(t(of.kept ? 'outfitsKept' : 'outfitsNotKept')) + '</span></div>';
  if (!of.kept) {
    const b = document.createElement('button'); b.className = 'sm pri'; b.innerHTML = ic('check') + esc(t('outfitsKeep'));
    b.onclick = () => outfitDo(null, null);
    card.querySelector('.toolbar').append(b);
  }
  const who = [...new Set(of.cells.map((c) => c.who))];
  const sel = (w, type) => {
    const c = of.cells.find((x) => x.who === w && x.type === type);
    if (!c) return '—';
    const known = c.id === 0 || c.options.some((o) => o.id === c.id);
    return '<select data-outfit="' + c.cell + '" aria-label="' + esc((w === 'ashley' ? t('outfitsAshley') : t('mercChara_' + w)) + ', ' + t(type === 'costume' ? 'outfitsCostume' : 'outfitsAccessory')) + '" style="width:100%">' +
      '<option value="0"' + (c.id === 0 ? ' selected' : '') + '>' + esc(t(type === 'costume' ? 'outfitsDefault' : 'outfitsNone')) + '</option>' +
      (known ? '' : '<option value="' + c.id + '" selected disabled>' + esc(c.name) + '</option>') +
      c.options.map((o) => '<option value="' + o.id + '"' + (o.id === c.id ? ' selected' : '') + '>' + esc(o.name) + '</option>').join('') + '</select>';
  };
  card.insertAdjacentHTML('beforeend', '<table><thead><tr><th></th><th>' + esc(t('outfitsCostume')) + '</th><th>' + esc(t('outfitsAccessory')) + '</th></tr></thead><tbody>' +
    who.map((w) => '<tr><td><b>' + esc(w === 'ashley' ? t('outfitsAshley') : t('mercChara_' + w)) + '</b></td><td>' + sel(w, 'costume') + '</td><td>' + sel(w, 'accessory') + '</td></tr>').join('') + '</tbody></table>');
  card.querySelectorAll('select[data-outfit]').forEach((s) => { s.onchange = () => outfitDo(Number(s.dataset.outfit), Number(s.value)); });
  card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('outfitsNote')) + '</p>');
  root.append(card);
}

async function outfitDo(cell, id) {
  try {
    const r = await api('outfit', { name: cur, cell, id });
    applyFresh(r); setButtons(); render();
    toast(t('outfitsKept'), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); render(); }
}

// Clockwork Castellans in the levels: shared by all slots
function renderWorldFigures(root) {
  const wf = data.worldFigures;
  if (!wf) return;
  const card = document.createElement('div'); card.className = 'card';
  card.innerHTML = '<h3>' + ic('star') + esc(t('figuresTitle')) + '</h3><div class="toolbar" style="margin-bottom:8px"><span class="tag">' + esc(t('figuresProgress', { done: wf.broken, total: wf.total })) + '</span></div>';
  const bar = document.createElement('div'); bar.className = 'toolbar'; bar.style.margin = '0 0 10px';
  const btn = (icon, key, action, cls, off) => {
    const b = document.createElement('button'); b.className = 'sm ' + cls; b.innerHTML = ic(icon) + esc(t(key, { n: wf.known }));
    b.disabled = off; b.onclick = () => worldFiguresDo(action); bar.append(b);
  };
  btn('restore', 'figuresRestore', 'restore-all', 'pri', wf.broken === 0);
  btn('check', 'figuresBreak', 'break-all', 'ghost', wf.broken >= wf.known);
  card.append(bar);
  card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('figuresNote', { n: wf.known })) + '</p>');
  root.append(card);
}

async function worldFiguresDo(action) {
  try {
    const r = await api('world-figures', { name: cur, action });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
    toast(t('figuresProgress', { done: r.broken, total: r.total }), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

function renderProfileRewards(root) {
  const pr = data.profileRewards;
  if (!pr || !pr.items || !pr.items.length) return;
  const card = document.createElement('div'); card.className = 'card';
  card.innerHTML = '<h3>' + ic('gem') + esc(t('rewardsTitle')) + ' <span class="tag ' + (pr.owned === pr.total ? 'st-done' : '') + '" style="margin-left:8px">' + pr.owned + ' / ' + pr.total + '</span></h3>';
  const fbar = document.createElement('div'); fbar.className = 'toolbar'; fbar.style.margin = '0 0 10px';
  const chips = document.createElement('div'); chips.className = 'chips';
  const groups = [
    ['all', t('rewardsFilterAll')],
    ['perks', t('rewardsFilterPerks')],
    ['weapons', t('rewardsFilterWeapons')],
    ['costumes', t('rewardsFilterCostumes')],
    ['sw', t('rewardsFilterSw')],
  ];
  const activeGrp = ui.rewardGrp || 'all';
  const qIn = document.createElement('input');
  qIn.placeholder = t('rewardsSearchPh');
  qIn.value = ui.rewardQ || '';
  qIn.style.maxWidth = '280px';
  const holder = document.createElement('div');

  const draw = () => {
    const grp = ui.rewardGrp || 'all';
    const ql = (ui.rewardQ || '').trim().toLowerCase();
    const rows = pr.items.filter((it) => {
      if (grp !== 'all' && it.group !== grp) return false;
      if (!ql) return true;
      const nm = t(it.key).toLowerCase(), ds = t(it.key + '_desc').toLowerCase();
      return nm.includes(ql) || ds.includes(ql) || String(it.bonusId).includes(ql);
    });
    holder.innerHTML = '';
    if (!rows.length) { holder.innerHTML = '<div class="empty" style="padding:20px">' + esc(t('nothingFound')) + '</div>'; return; }
    const tbl = document.createElement('table');
    for (const it of rows) {
      const tr = document.createElement('tr');
      const isMode = it.bonusId === 0 || it.bonusId === 1;
      const stCls = it.owned ? 'st-done' : (it.unlocked ? 'st-part' : '');
      const stTxt = it.owned ? t('rewardsOwned') : (it.unlocked ? t('rewardsForSale') : t('rewardsLocked'));
      tr.innerHTML = '<td><div><b>' + esc(t(it.key)) + '</b></div><div class="dim" style="font-size:12px">' + esc(t(it.key + '_desc')) + '</div></td>' +
        '<td style="width:120px"><span class="tag ' + stCls + '">' + ic(it.owned ? 'check' : 'circle') + esc(stTxt) + '</span></td>';
      const td = document.createElement('td'); td.className = 'acts'; td.style.width = '160px';
      if (!it.owned) {
        const b = document.createElement('button'); b.className = 'sm pri'; b.textContent = isMode ? t('rewardsBtnUnlock') : t('rewardsBtnBuy');
        b.onclick = () => profileRewardDo(it, 'buy');
        td.append(b);
      } else {
        const b = document.createElement('button'); b.className = 'sm ghost'; b.textContent = t('rewardsBtnLock');
        b.onclick = () => profileRewardDo(it, 'lock');
        td.append(b);
      }
      tr.append(td);
      tbl.append(tr);
    }
    holder.append(tbl);
  };

  for (const [k, lbl] of groups) {
    const b = document.createElement('button');
    b.className = 'chip' + (activeGrp === k ? ' on' : '');
    b.textContent = lbl;
    b.onclick = () => {
      ui.rewardGrp = k;
      chips.querySelectorAll('.chip').forEach((el, idx) => el.classList.toggle('on', groups[idx][0] === k));
      draw();
    };
    chips.append(b);
  }
  qIn.oninput = () => { ui.rewardQ = qIn.value; draw(); };
  fbar.append(chips, qIn);
  card.append(fbar, holder);
  card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('rewardsNote')) + '</p>');
  draw();
  root.append(card);
}

async function profileRewardDo(it, mode) {
  try {
    const r = await api('profile-reward', { name: cur, bonusId: it.bonusId, mode });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
    toast(t('toastRewardUpdated', { name: t(it.key) }), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

async function profileUnlockDo(kind, action) {
  try {
    const r = await api('profile-unlocks', { name: cur, kind, action });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
    toast(r.changed ? t('toastProfileUnlocked', { n: r.changed }) : t('toastProfileAlready'), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

// ---- Case Loadout Export / Import (.json) ----------------------------------
async function exportCaseLoadout() {
  try {
    const r = await api('loadout-export', { name: cur });
    const blob = new Blob([JSON.stringify(r.loadout, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 're4-loadout-' + cur.replace(/\.bin$/i, '') + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(t('toastLoadoutExported', { w: r.loadout.weapons.length, i: r.loadout.items.length }), 'ok');
  } catch (e) { toast(e.message, 'err'); }
}

function importCaseLoadout() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    try {
      const loadout = JSON.parse(await f.text());
      const r = await api('loadout-import', { name: cur, loadout });
      applyFresh(r); setButtons(); render();
      if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
      toast(t('toastLoadoutImported', { w: r.weaponsAdded, u: r.weaponsUpgraded, i: r.itemsAdded, s: r.skipped }), r.changed ? 'ok' : '');
    } catch (e) { toast(e.message, 'err'); }
  };
  inp.click();
}

// ---- v1.6.0 Quick Actions: Equip Weapon/Knife, Unlock Recipes, Clear Slot NEW Dots, Compare Two Saves ----
async function equipWeaponDo(slot, idx) {
  try {
    const r = await api('equip-weapon', { name: cur, slot, idx });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.select();
    toast(idx < 0 ? t('toastUnequipped') : t('toastEquipped', { name: r.name || '' }), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

async function unlockRecipesDo() {
  try {
    const r = await api('unlock-recipes', { name: cur });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
    toast(r.added ? t('toastRecipesUnlocked', { n: r.added }) : t('toastRecipesAlready'), r.added ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

async function clearSlotNewMarksDo() {
  try {
    const r = await api('clear-slot-newmarks', { name: cur });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.select();
    toast(r.changed ? t('toastSlotNewMarksCleared', { n: r.changed }) : t('toastSlotNewMarksNone'), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

function openCompareModal() {
  const slots = ((cfg && cfg.files) || []).filter((f) => /Slot\.bin$/.test(f.name) || f.name === 'data000.bin');
  if (slots.length < 2) { toast(t('compareNeedTwo'), 'err'); return; }
  const m = document.createElement('div'); m.className = 'modal on';
  const d = document.createElement('div'); d.className = 'dlg'; d.style.width = 'min(880px,100%)';
  const opts = (def) => slots.map((f) => '<option value="' + esc(f.name) + '"' + (f.name === def ? ' selected' : '') + '>' + esc(slotTitle(f.name)) + ' (' + esc(f.name) + ')</option>').join('');
  const defA = cur && slots.some((s) => s.name === cur) ? cur : slots[0].name;
  const defB = (slots.find((s) => s.name !== defA) || slots[1]).name;
  d.innerHTML =
    '<header><h3 style="margin:0">' + ic('list') + esc(t('compareTitle')) + '</h3><span class="sp"></span><button class="sm ghost icon" id="cmpClose">' + ic('close') + '</button></header>' +
    '<div class="body">' +
      '<div class="grid" style="margin-bottom:12px">' +
        '<label class="f"><span>' + esc(t('compareSlotA')) + '</span><select id="cmpA">' + opts(defA) + '</select></label>' +
        '<label class="f"><span>' + esc(t('compareSlotB')) + '</span><select id="cmpB">' + opts(defB) + '</select></label>' +
      '</div>' +
      '<div id="cmpBody"><div class="empty">' + esc(t('compareLoading')) + '</div></div>' +
    '</div>' +
    '<footer><span class="sp"></span><button id="cmpDone">' + esc(t('close')) + '</button></footer>';
  m.append(d); document.body.append(m);
  const close = () => m.remove();
  d.querySelector('#cmpClose').onclick = close;
  d.querySelector('#cmpDone').onclick = close;
  m.onclick = (e) => { if (e.target === m) close(); };
  const selA = d.querySelector('#cmpA'), selB = d.querySelector('#cmpB'), body = d.querySelector('#cmpBody');

  const load = async () => {
    body.innerHTML = '<div class="empty">' + esc(t('compareLoading')) + '</div>';
    try {
      const r = await api('compare-slots', { slotA: selA.value, slotB: selB.value });
      const a = r.a, b = r.b;
      const fmtHp = (arr) => arr.length ? arr.map((p) => p.name + ': ' + fmt(p.hp) + '/' + fmt(p.maxHp)).join(' · ') : '—';
      const fmtEq = (eq) => eq ? ([eq.primary, eq.knife].filter(Boolean).join(' + ') || '—') : '—';
      const fmtPt = (x) => x.isNgPlus === null ? '—' : (x.isNgPlus ? t('ptNgPlus', { n: x.playthrough || 2 }) : t('ptNg'));
      const fmtCh = (c) => c ? (c.violated === 0 ? '✓ ' + c.total + '/' + c.total : (c.total - c.violated) + '/' + c.total + ' (' + c.violated + ' !)') : '—';
      const rows = [
        [t('achColChapter'), a.chapter != null ? (a.isSw ? 'SW ' : '') + t('chapterShort', { n: a.chapter }) : '—', b.chapter != null ? (b.isSw ? 'SW ' : '') + t('chapterShort', { n: b.chapter }) : '—'],
        [t('difficultyLabel'), a.difficulty, b.difficulty],
        [t('ptLabel'), fmtPt(a), fmtPt(b)],
        [t('playTime'), hours(a.playTime), hours(b.playTime)],
        [t('saves'), fmt(a.saveCount), fmt(b.saveCount)],
        [t('pesetas'), fmt(a.ptas) + ' PTAS', fmt(b.ptas) + ' PTAS'],
        [t('spinel'), fmt(a.spinel), fmt(b.spinel)],
        [t('healthTitle'), fmtHp(a.health), fmtHp(b.health)],
        [t('compareEquippedRow'), fmtEq(a.equipped), fmtEq(b.equipped)],
        [t('daLabel'), a.daRank != null ? t('daRankBadge', { n: a.daRank }) : '—', b.daRank != null ? t('daRankBadge', { n: b.daRank }) : '—'],
        [t('castellansTitle'), a.castellans ? a.castellans.done + '/' + a.castellans.total : '—', b.castellans ? b.castellans.done + '/' + b.castellans.total : '—'],
        [t('tabQuests'), a.requests.done + '/' + a.requests.total, b.requests.done + '/' + b.requests.total],
        [t('tabFiles'), a.files ? a.files.unlocked + '/' + a.files.total : '—', b.files ? b.files.unlocked + '/' + b.files.total : '—'],
        [t('compareRecipesRow'), a.recipes ? a.recipes.owned + '/' + a.recipes.total : '—', b.recipes ? b.recipes.owned + '/' + b.recipes.total : '—'],
        [t('deaths') + ' / ' + t('damageTaken') + ' / ' + t('kills'),
          a.runStats ? fmt(a.runStats.deaths) + ' / ' + fmt(a.runStats.damage) + ' / ' + fmt(a.runStats.kills) : '—',
          b.runStats ? fmt(b.runStats.deaths) + ' / ' + fmt(b.runStats.damage) + ' / ' + fmt(b.runStats.kills) : '—'],
        [t('challengeRunTitle'), fmtCh(a.challengeRun), fmtCh(b.challengeRun)],
      ];
      const trHtml = rows.map(([lbl, va, vb]) => {
        const diff = String(va) !== String(vb);
        return '<tr' + (diff ? ' style="background:color-mix(in srgb,var(--brass) 10%,transparent)"' : '') + '>' +
          '<td class="dim" style="width:28%">' + esc(lbl) + '</td>' +
          '<td style="width:36%' + (diff ? ';font-weight:600' : '') + '">' + esc(va) + '</td>' +
          '<td style="width:36%' + (diff ? ';font-weight:600' : '') + '">' + esc(vb) + '</td></tr>';
      }).join('');
      const wList = (ws) => ws.length
        ? ws.map((w) => '<div style="padding:3px 0;border-bottom:1px solid var(--line);font-size:12px">' +
            '<b>' + esc(w.name) + '</b>' +
            (w.equipped ? ' <span class="badge-snap">EQ</span>' : '') +
            (w.loc === 'storage' ? ' <span class="tag">' + esc(t('invStorage')) + '</span>' : '') +
            (w.upg ? ' <span class="upgsummary">' + esc(w.upg + (w.excl ? ' ★' : '')) + '</span>' : '') +
          '</div>').join('')
        : '<div class="dim">—</div>';
      body.innerHTML =
        '<table class="tbl"><thead><tr><th></th><th>' + esc(slotTitle(a.name)) + '</th><th>' + esc(slotTitle(b.name)) + '</th></tr></thead><tbody>' + trHtml + '</tbody></table>' +
        '<h4 style="margin:14px 0 8px">' + esc(t('compareWeaponsTitle')) + '</h4>' +
        '<div class="grid"><div>' + wList(a.weapons) + '</div><div>' + wList(b.weapons) + '</div></div>';
    } catch (e) { body.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; }
  };
  selA.onchange = load; selB.onchange = load;
  load();
}

// ---- v1.5.0 Quick Actions: Max All Weapons (+ Exclusive), Boss Prep, Full Backup ZIP ----
async function maxAllWeaponsExclDo() {
  try {
    const r = await api('upgrade-weapons', { name: cur, exclusive: true, includeStorage: true });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
    toast(r.changed ? t('toastMaxWeaponsExcl', { n: r.changed }) : t('toastMaxWeaponsAlready'), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

async function bossPrepDo() {
  try {
    const r = await api('boss-prep', { name: cur });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
    toast(r.changed ? t('toastBossPrepDone', { h: r.healed, a: r.armor, k: r.knives, s: r.stacks }) : t('toastBossPrepAlready'), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

async function exportAllSavesZip() {
  try {
    const res = await fetch('/api/export-all-zip');
    if (!res.ok) {
      let msg = t('backupExportFailed');
      try { const j = await res.json(); if (j && j.error) msg = j.error; } catch { /* ignore */ }
      throw new Error(msg);
    }
    const cd = res.headers.get('content-disposition') || '';
    const m = /filename="([^"]+)"/.exec(cd);
    const fname = m ? m[1] : ('RE4-saves-backup-' + new Date().toISOString().slice(0, 10) + '.zip');
    const blob = await res.blob();
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    if (typeof sfx !== 'undefined') sfx.save();
    toast(t('toastExportAllZipOk', { name: fname }), 'ok');
  } catch (e) { toast(e.message, 'err'); }
}

// ---- SteamID Save Re-sign (Account Transfer — Single & Batch) Modal --------
function openResignModal() {
  const m = document.createElement('div'); m.className = 'modal on';
  const d = document.createElement('div'); d.className = 'dlg'; d.style.width = 'min(580px,100%)';
  const files = (cfg && cfg.files) ? cfg.files : [];
  const hasSaveDir = !!(cfg && !cfg.noSaveDir);
  const singleOpts = '<option value="">' + esc(t('resignDownloadOpt')) + '</option>' +
    files.map((f) => '<option value="' + esc(f.name) + '">' + esc(t('resignInstallOpt', { name: slotTitle(f.name) + ' (' + f.name + ')' })) + '</option>').join('');
  const batchOpts = '<option value="zip">' + esc(t('resignBatchZipOpt')) + '</option>' +
    (hasSaveDir ? '<option value="install">' + esc(t('resignBatchInstallOpt')) + '</option>' : '');
  d.innerHTML =
    '<header><h3 style="margin:0">' + ic('key') + esc(t('resignTitle')) + '</h3><span class="sp"></span><button class="sm ghost icon" id="rsClose">' + ic('close') + '</button></header>' +
    '<div class="body">' +
      '<p class="note" style="margin-top:0">' + esc(t('resignDesc')) + '</p>' +
      '<div class="dropzone" id="rsDrop" style="cursor:pointer">' + esc(t('resignDropHintMulti')) + '</div>' +
      '<div id="rsList" class="note" style="margin:6px 0 0;max-height:92px;overflow:auto;font-family:var(--mono);font-size:11px"></div>' +
      '<input type="file" id="rsFile" accept=".bin" multiple style="display:none">' +
      '<div class="grid" style="margin-top:12px">' +
        '<label class="f"><span>' + esc(t('resignFromLabel')) + '</span><input class="mono" id="rsFrom" placeholder="76561198... or 123456789"></label>' +
        '<label class="f"><span>' + esc(t('resignToLabel')) + '</span><input class="mono" id="rsTo" placeholder="' + esc(t('resignToPlaceholder')) + '"></label>' +
      '</div>' +
      '<label class="f" style="margin-top:10px"><span>' + esc(t('resignOutputLabel')) + '</span><select id="rsTarget">' + singleOpts + '</select></label>' +
      '<p class="note" id="rsStatus" style="margin-bottom:0"></p>' +
    '</div>' +
    '<footer><span class="sp"></span><button id="rsCancel">' + esc(t('cancel')) + '</button><button class="pri" id="rsGo" disabled>' + ic('key') + esc(t('resignGoBtn')) + '</button></footer>';
  m.append(d); document.body.append(m);
  let picked = []; // Array<{ fileName, size, data }>
  const close = () => m.remove();
  const drop = d.querySelector('#rsDrop'), listEl = d.querySelector('#rsList'), fileIn = d.querySelector('#rsFile'), fromIn = d.querySelector('#rsFrom'), toIn = d.querySelector('#rsTo'), targetSel = d.querySelector('#rsTarget'), goBtn = d.querySelector('#rsGo'), stEl = d.querySelector('#rsStatus');
  const isBatch = () => picked.length > 1;
  const syncTargetUi = () => {
    const batch = isBatch();
    targetSel.innerHTML = batch ? batchOpts : singleOpts;
    toIn.disabled = batch ? (targetSel.value === 'install') : !!targetSel.value;
  };
  const syncBtn = () => { goBtn.disabled = !(picked.length > 0 && fromIn.value.trim()); };
  const readPicked = async (fileList) => {
    const arr = Array.from(fileList || []).filter((f) => f && /\.bin$/i.test(f.name));
    if (!arr.length) return;
    picked = [];
    for (const f of arr) {
      const buf = new Uint8Array(await f.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
      picked.push({ fileName: f.name, size: f.size, data: btoa(bin) });
    }
    const totalSz = picked.reduce((a, x) => a + x.size, 0);
    if (picked.length === 1) {
      drop.textContent = picked[0].fileName + ' (' + fmtSize(picked[0].size) + ')';
      listEl.textContent = '';
    } else {
      drop.textContent = t('resignBatchFiles', { n: picked.length, size: fmtSize(totalSz) });
      listEl.textContent = picked.map((x) => x.fileName).join(' · ');
    }
    stEl.textContent = '';
    syncTargetUi();
    syncBtn();
  };
  drop.onclick = () => fileIn.click();
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files && e.dataTransfer.files.length) readPicked(e.dataTransfer.files); };
  fileIn.onchange = () => { if (fileIn.files && fileIn.files.length) readPicked(fileIn.files); };
  fromIn.oninput = syncBtn;
  targetSel.onchange = () => { toIn.disabled = isBatch() ? (targetSel.value === 'install') : !!targetSel.value; };
  d.querySelector('#rsClose').onclick = close;
  d.querySelector('#rsCancel').onclick = close;
  m.onclick = (e) => { if (e.target === m) close(); };
  goBtn.onclick = async () => {
    goBtn.disabled = true;
    stEl.textContent = isBatch() ? t('resignBatchWorking', { n: picked.length }) : t('resignWorking');
    try {
      const downloadBase64 = (b64, name, mime) => {
        const raw = atob(b64);
        const bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        const blob = new Blob([bytes], { type: mime || 'application/octet-stream' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      };
      if (isBatch()) {
        const install = targetSel.value === 'install';
        const run = (force, dropEdits) => api('resign-batch', {
          files: picked.map((p) => ({ fileName: p.fileName, data: p.data })),
          fromSteamId: fromIn.value.trim(),
          toSteamId: install ? '' : toIn.value.trim(),
          install,
          force,
          dropEdits,
        });
        let forced = false;
        let r = await run(false, false);
        if (r.running) {
          if (!(await sure(t('gameRunningBanner'), t('gameRunningHint'), t('writeAnyway'), { danger: true }))) { syncBtn(); stEl.textContent = ''; return; }
          forced = true; r = await run(true, false);
        }
        if (r.dirty) {
          if (!(await sure(t('unsavedTitleDlg'), r.dirty.map((n) => t('unsavedLeaveText', { name: slotTitle(n) })).join('\n'), t('discardBtn'), { danger: true }))) { syncBtn(); stEl.textContent = ''; return; }
          r = await run(forced, true);
        }
        if (r.installed) {
          toast(t('toastResignBatchInstalled', { n: r.count }), 'ok');
          close();
          await loadFiles(); loadSummaries();
          if (cur && r.files && r.files.includes(cur)) openFile(cur);
        } else {
          downloadBase64(r.data, r.fileName, 'application/zip');
          toast(t('toastResignBatchDownloaded', { name: r.fileName, n: r.count }), 'ok');
          close();
        }
      } else {
        const targetSlot = targetSel.value;
        const p0 = picked[0];
        const run = (force, dropEdits) => api('resign', { data: p0.data, fileName: p0.fileName, fromSteamId: fromIn.value.trim(), toSteamId: targetSlot ? '' : toIn.value.trim(), targetSlot, force, dropEdits });
        let forced = false;
        let r = await run(false, false);
        if (r.running) {
          if (!(await sure(t('gameRunningBanner'), t('gameRunningHint'), t('writeAnyway'), { danger: true }))) { syncBtn(); stEl.textContent = ''; return; }
          forced = true; r = await run(true, false);
        }
        if (r.dirty) {
          if (!(await sure(t('unsavedTitleDlg'), r.dirty.map((n) => t('unsavedLeaveText', { name: slotTitle(n) })).join('\n'), t('discardBtn'), { danger: true }))) { syncBtn(); stEl.textContent = ''; return; }
          r = await run(forced, true);
        }
        if (r.installed) {
          toast(t('toastResignInstalled', { name: slotTitle(r.targetSlot) }), 'ok');
          close();
          await loadFiles(); loadSummaries();
          if (cur === r.targetSlot) openFile(r.targetSlot);
        } else {
          downloadBase64(r.data, r.fileName);
          toast(t('toastResignDownloaded', { name: r.fileName }), 'ok');
          close();
        }
      }
    } catch (e) {
      stEl.textContent = e.message;
      toast(e.message, 'err');
      syncBtn();
    }
  };
}
document.addEventListener('DOMContentLoaded', () => {
  const br = document.getElementById('bResign');
  if (br) br.onclick = () => { const mm = document.getElementById('moreMenu'); if (mm) mm.classList.remove('on'); openResignModal(); };
  const bcmp = document.getElementById('bCompare');
  if (bcmp) bcmp.onclick = () => { const mm = document.getElementById('moreMenu'); if (mm) mm.classList.remove('on'); openCompareModal(); };
  const bc = document.getElementById('bCmd');
  if (bc) bc.onclick = () => openCommandPalette();
});

// ---- The Mercenaries Tab (data00-1.bin) ------------------------------------
function renderMercenariesTab(root) {
  const mc = data.mercenaries;
  if (!mc) { root.innerHTML = '<div class="empty">' + esc(t('nothingFound')) + '</div>'; return; }

  // Card 1: Characters, Stages & Rewards Unlocker (works even before ever playing Mercenaries!)
  const rosterCard = document.createElement('div'); rosterCard.className = 'card';
  const rw = mc.rewards || { handcannon: false, rpd: false, figuresOwned: 0, figuresTotal: 5, allOwned: false };
  const allDone = mc.allCharasUnlocked && mc.allStagesUnlocked && rw.allOwned;
  rosterCard.innerHTML = '<h3>' + ic('star') + esc(t('mercRosterTitle')) + '</h3>';

  const rbar = document.createElement('div'); rbar.className = 'toolbar'; rbar.style.margin = '0 0 12px';
  const mkRBtn = (label, action, cls, disabled) => {
    const b = document.createElement('button'); b.className = cls || ''; b.innerHTML = ic('star') + esc(label); b.disabled = !!disabled;
    b.onclick = () => mercenariesDo({ action });
    return b;
  };
  rbar.append(
    mkRBtn(t('mercBtnUnlockEverything'), 'unlock-everything', 'pri', allDone),
    mkRBtn(t('mercBtnUnlockRoster'), 'unlock-roster', '', mc.allCharasUnlocked && mc.allStagesUnlocked),
    mkRBtn(t('mercBtnUnlockRewards'), 'unlock-rewards', '', rw.allOwned),
  );
  rosterCard.append(rbar);

  if (mc.hasInfo) {
    const unlockedC = new Set(mc.unlockedCharas);
    const unlockedS = new Set(mc.unlockedStages);
    const cLabel = document.createElement('div'); cLabel.className = 'dim'; cLabel.style.cssText = 'font-size:12px;margin:0 0 6px';
    cLabel.textContent = t('mercCharasLabel', { done: mc.unlockedCharas.length, total: mc.characters.length });
    const cChips = document.createElement('div'); cChips.className = 'chips'; cChips.style.marginBottom = '10px';
    for (const ch of mc.characters) {
      const isDef = ch.id === 0 || ch.id === 5;
      const on = unlockedC.has(ch.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (on ? ' on' : '');
      b.disabled = isDef;
      b.innerHTML = ic(on ? 'check' : 'circle') + esc(t('mercChara_' + ch.key)) + (isDef ? ' <span class="dim" style="font-size:10px;margin-left:4px">(' + esc(t('mercDefaultTag')) + ')</span>' : '');
      if (!isDef) b.onclick = () => mercenariesDo({ action: 'toggle-chara', chara: ch.id });
      cChips.append(b);
    }

    const sLabel = document.createElement('div'); sLabel.className = 'dim'; sLabel.style.cssText = 'font-size:12px;margin:0 0 6px';
    sLabel.textContent = t('mercStagesLabel', { done: mc.unlockedStages.length, total: mc.stages.length });
    const sChips = document.createElement('div'); sChips.className = 'chips'; sChips.style.marginBottom = '10px';
    for (const st of mc.stages) {
      const isDef = st.id === 0;
      const on = unlockedS.has(st.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (on ? ' on' : '');
      b.disabled = isDef;
      b.innerHTML = ic(on ? 'check' : 'circle') + esc(t('mercStage_' + st.key)) + (isDef ? ' <span class="dim" style="font-size:10px;margin-left:4px">(' + esc(t('mercDefaultTag')) + ')</span>' : '');
      if (!isDef) b.onclick = () => mercenariesDo({ action: 'toggle-stage', stage: st.id });
      sChips.append(b);
    }
    rosterCard.append(cLabel, cChips, sLabel, sChips);
  }
  rosterCard.insertAdjacentHTML('beforeend',
    '<div class="dim" style="font-size:13px;margin-top:4px">' + esc(t('mercRewardsSummary', {
      hc: rw.handcannon ? t('rewardsOwned') : t('rewardsLocked'),
      rpd: rw.rpd ? t('rewardsOwned') : t('rewardsLocked'),
      fig: rw.figuresOwned,
      figTot: rw.figuresTotal,
    })) + '</div>' +
    '<p class="note">' + esc(t('mercRosterNote')) + '</p>');
  root.append(rosterCard);

  // Card 2: High Scores & Ranks (4 x 8 grid)
  const card = document.createElement('div'); card.className = 'card';
  card.innerHTML = '<h3>' + ic('trophy') + esc(t('mercTitle')) + '</h3><p class="warnbox" role="note"><b>' + ic('warn') + esc(t('mercWarnTitle')) + '</b> ' + esc(t('mercWarn')) + '</p>';
  if (!mc.hasHighScores) {
    card.insertAdjacentHTML('beforeend', '<p class="note" style="margin-top:0">' + esc(t('mercNoHighScoresYet')) + '</p>');
    root.append(card);
    return;
  }
  card.insertAdjacentHTML('beforeend',
    '<div class="metrics" style="margin-bottom:12px">' +
      '<div class="metric"><b>' + mc.cleared + ' / ' + mc.total + '</b><span>' + esc(t('mercCleared')) + '</span></div>' +
      '<div class="metric"><b>' + mc.sPlusCount + ' / ' + mc.total + '</b><span>' + esc(t('mercSPlus')) + '</span></div>' +
    '</div>');

  const bar = document.createElement('div'); bar.className = 'toolbar'; bar.style.margin = '0 0 12px';
  const mkBtn = (label, action, cls, disabled) => {
    const b = document.createElement('button'); b.className = cls || ''; b.innerHTML = ic('star') + esc(label); b.disabled = !!disabled;
    b.onclick = () => mercenariesDo({ action });
    return b;
  };
  bar.append(
    mkBtn(t('mercBtnAllSPlus'), 'all-s-plus', 'pri', mc.sPlusCount === mc.total && allDone),
    mkBtn(t('mercBtnAllSPlusPlus'), 'all-s-plus-plus', '', mc.sPlusPlusCount === mc.total && allDone),
    mkBtn(t('mercBtnHandcannon'), 'unlock-handcannon', '', mc.handcannonReady),
  );
  const bReset = document.createElement('button'); bReset.className = 'ghost'; bReset.innerHTML = ic('restore') + esc(t('resetAllFiles'));
  bReset.disabled = mc.cleared === 0;
  bReset.onclick = async () => {
    if (await sure(t('mercTitle'), t('resetAllFiles') + '?', t('resetBtn'), { danger: true })) mercenariesDo({ action: 'reset-all' });
  };
  bar.append(bReset);
  card.append(bar);

  const wrap = document.createElement('div'); wrap.className = 'merc-wrap';
  const tbl = document.createElement('table'); tbl.className = 'merc-tbl';
  const head = document.createElement('tr');
  head.innerHTML = '<th>' + esc(t('mercColStage')) + '</th>' + mc.characters.map((c) => '<th>' + esc(t('mercChara_' + c.key)) + '</th>').join('');
  tbl.append(head);

  for (const st of mc.stages) {
    const tr = document.createElement('tr');
    const th = document.createElement('td'); th.innerHTML = '<b>' + esc(t('mercStage_' + st.key)) + '</b>';
    tr.append(th);
    for (const ch of mc.characters) {
      const cell = mc.cells[st.id * mc.characters.length + ch.id];
      const td = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'merc-cell' + (cell.rank >= 3 ? ' r' + cell.rank : '');
      const scText = cell.cleared ? (cell.score >= 1000000 ? (cell.score / 1e6).toFixed(2) + 'M' : Math.round(cell.score / 1000) + 'k') : '—';
      btn.innerHTML = '<b>' + esc(cell.rankLabel) + '</b><small>' + esc(scText) + '</small>';
      btn.title = t('mercStage_' + st.key) + ' · ' + t('mercChara_' + ch.key) + (cell.cleared ? ' · ' + fmt(cell.score) + ' (' + cell.maxCombo + ' combo)' : '');
      btn.onclick = () => openMercCellModal(st, ch, cell);
      td.append(btn);
      tr.append(td);
    }
    tbl.append(tr);
  }
  wrap.append(tbl);
  card.append(wrap);
  card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('mercNote')) + '</p>');
  root.append(card);
}

// Changing scores asks once per start of the editor: the game offers to send them to the online leaderboards.
let mercWarned = false;
const MERC_SCORE_ACTIONS = ['set-cell', 'all-s', 'all-s-plus', 'all-s-plus-plus', 'unlock-handcannon'];
async function mercenariesDo(payload) {
  if (!mercWarned && MERC_SCORE_ACTIONS.includes(payload.action) && !(payload.rank < 0)) {
    if (!(await sure(t('mercWarnTitle'), t('mercWarn') + ' ' + t('mercWarnAlt'), t('mercWarnOk')))) return;
    mercWarned = true;
  }
  try {
    const r = await api('mercenaries', { name: cur, ...payload });
    applyFresh(r); setButtons(); render();
    if (r.changed && typeof sfx !== 'undefined') sfx.upgrade();
    toast(r.changed ? t('toastMercUpdated', { n: r.changed }) : t('toastMercNoChange'), r.changed ? 'ok' : '');
  } catch (e) { toast(e.message, 'err'); }
}

function openMercCellModal(st, ch, cell) {
  const m = document.createElement('div'); m.className = 'modal on';
  const d = document.createElement('div'); d.className = 'dlg'; d.style.width = 'min(440px,100%)';
  const ranks = [[-1, '—'], [0, 'C'], [1, 'B'], [2, 'A'], [3, 'S'], [4, 'S+'], [5, 'S++']];
  const presets = { 0: [25000, 15], 1: [60000, 25], 2: [120000, 40], 3: [250000, 60], 4: [550000, 110], 5: [1050000, 150] };
  const top = Math.max(data.mercenaries.scoreMax, cell.cleared ? cell.score : 0);
  d.innerHTML =
    '<header><h3 style="margin:0">' + ic('trophy') + esc(t('mercCellEditTitle', { stage: t('mercStage_' + st.key), chara: t('mercChara_' + ch.key) })) + '</h3><span class="sp"></span><button class="sm ghost icon" id="mcClose">' + ic('close') + '</button></header>' +
    '<div class="body">' +
      '<label class="f"><span>' + esc(t('mercRankLabel')) + '</span><select id="mcRank">' + ranks.map(([v, l]) => '<option value="' + v + '"' + (cell.rank === v ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label>' +
      '<div class="grid" style="margin-top:10px">' +
        '<label class="f"><span>' + esc(t('mercScoreLabel')) + ' (0–' + fmt(top) + ')</span><input class="mono" type="number" id="mcScore" min="0" max="' + top + '" value="' + (cell.cleared ? cell.score : 0) + '"></label>' +
        '<label class="f"><span>' + esc(t('mercComboLabel')) + '</span><input class="mono" type="number" id="mcCombo" min="0" max="150" value="' + (cell.cleared ? cell.maxCombo : 0) + '"></label>' +
      '</div>' +
      '<p class="note">' + esc(t('mercScoreCap')) + '</p>' +
    '</div>' +
    '<footer><span class="sp"></span><button id="mcCancel">' + esc(t('cancel')) + '</button><button class="pri" id="mcSave">' + esc(t('applyBtn')) + '</button></footer>';
  m.append(d); document.body.append(m);
  const close = () => { document.removeEventListener('keydown', onKey, true); m.remove(); };
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
  document.addEventListener('keydown', onKey, true);
  const rkSel = d.querySelector('#mcRank'), scIn = d.querySelector('#mcScore'), cbIn = d.querySelector('#mcCombo');
  rkSel.onchange = () => {
    const r = Number(rkSel.value);
    if (r < 0) { scIn.value = '0'; cbIn.value = '0'; }
    else if (presets[r]) { scIn.value = String(presets[r][0]); cbIn.value = String(presets[r][1]); }
  };
  d.querySelector('#mcClose').onclick = close;
  d.querySelector('#mcCancel').onclick = close;
  m.onclick = (e) => { if (e.target === m) close(); };
  d.querySelector('#mcSave').onclick = async () => {
    const rank = Number(rkSel.value);
    if (Number(scIn.value) > top) { scIn.value = String(top); toast(t('mercScoreCap'), 'err'); scIn.focus(); return; }
    close();
    await mercenariesDo({ action: 'set-cell', stage: st.id, chara: ch.id, rank, score: rank < 0 ? 0 : scIn.value, maxCombo: rank < 0 ? 0 : cbIn.value });
  };
}

// ---- Custom Slot Notes (localStorage) --------------------------------------
const SLOT_NOTES_KEY = 'RE4_slot_notes';
function loadSlotNotes() {
  try { return JSON.parse(localStorage.getItem(SLOT_NOTES_KEY) || '{}') || {}; } catch { return {}; }
}
function getSlotNote(name) {
  return loadSlotNotes()[name] || '';
}
async function editSlotNote(name) {
  const notes = loadSlotNotes();
  const prev = notes[name] || '';
  const val = await askPrompt({
    title: t('slotNoteTitle'),
    text: t('slotNotePrompt', { name: slotTitle(name) }),
    value: prev,
    ok: t('renameSave'),
  });
  if (val === null) return;
  const trimmed = val.trim().slice(0, 60);
  if (trimmed) notes[name] = trimmed; else delete notes[name];
  try { localStorage.setItem(SLOT_NOTES_KEY, JSON.stringify(notes)); } catch { /* ignore */ }
  toast(trimmed ? t('toastSlotNoteSaved') : t('toastSlotNoteCleared'), 'ok');
  // Refresh dropdown label, start screen, or open overview
  const opt = [...$('#slot').options].find((o) => o.value === name);
  if (opt && cfg && cfg.files) {
    const f = cfg.files.find((x) => x.name === name);
    if (f) opt.textContent = optLabel(f);
  }
  if (!cur) showStart(); else render();
}

// ---- Command Palette (Ctrl+K) ----------------------------------------------
function buildPaletteCommands() {
  const list = [];
  const add = (group, icon, label, sub, keywords, run) => list.push({ group, icon, label, sub: sub || '', keywords: (label + ' ' + (sub || '') + ' ' + (keywords || '')).toLowerCase(), run });

  // 1. Tabs & Navigation
  if (cur) add(t('cmdGrpTabs'), 'home', t('allSlotsTitle'), '', 'home start slots', () => goHome());
  if (data && data.isSlot) {
    add(t('cmdGrpTabs'), 'coin', t('tabOverview'), '', 'money ptas spinel health', () => { tab = 'money'; render(); });
    add(t('cmdGrpTabs'), 'clock', t('tabRun'), '', 'playthrough challenges stats s+ rank difficulty castellans merchant', () => { tab = 'run'; render(); });
    add(t('cmdGrpTabs'), 'case', t('tabInventory'), t('viewList'), 'inventory weapons items ammo', () => { tab = 'inv'; ui.view = 'list'; render(); });
    add(t('cmdGrpTabs'), 'grid', t('tabInventory') + ' (' + t('viewCase') + ')', '', 'case 3d grid attache', () => { tab = 'inv'; ui.inv = 0; ui.view = '3d'; render(); });
    if (data.quests && data.quests.length) add(t('cmdGrpTabs'), 'quest', t('tabQuests'), '', 'merchant requests', () => { tab = 'quests'; render(); });
    if (data.treasures) add(t('cmdGrpTabs'), 'treasure', t('tabTreasures'), '', 'treasures gems', () => { tab = 'treasures'; render(); });
    if (data.files) add(t('cmdGrpTabs'), 'file', t('tabFiles'), '', 'files documents radio notes', () => { tab = 'files'; render(); });
    if (data.charms || data.gallery) add(t('cmdGrpTabs'), 'charm', t('tabExtras'), '', 'charms shooting gallery tokens', () => { tab = 'extras'; render(); });
    add(t('cmdGrpTabs'), 'trophy', t('tabAchievements'), '', 'achievements steam', () => { tab = 'achievements'; render(); });
    add(t('cmdGrpTabs'), 'tools', t('tabAdvanced'), '', 'tree raw fields', () => { tab = 'tree'; render(); });
  } else if (data && !data.isSlot) {
    if (data.profile) add(t('cmdGrpTabs'), 'star', t('tabProfile'), '', 'cp exshop costumes accessories', () => { tab = 'profile'; render(); });
    if (data.mercenaries) add(t('cmdGrpTabs'), 'trophy', t('tabMercenaries'), '', 'mercenaries ranks scores handcannon rpd', () => { tab = 'mercenaries'; render(); });
    if (data.tutorials) add(t('cmdGrpTabs'), 'book', t('tabTutorials'), '', 'tutorials lessons', () => { tab = 'tutorials'; render(); });
    add(t('cmdGrpTabs'), 'tools', t('tabFileData'), '', 'tree raw', () => { tab = 'tree'; render(); });
  }

  // 2. Quick Actions
  if (data && cur) {
    if (data.dirty) add(t('cmdGrpActions'), 'save', t('saveToGame'), 'Ctrl+S', 'write save', () => confirmSave('game'));
    if (data.undo) add(t('cmdGrpActions'), 'undo', t('undo'), 'Ctrl+Z', 'undo back', () => undo());
    if (data.redo) add(t('cmdGrpActions'), 'redo', t('redo'), 'Ctrl+Y', 'redo forward', () => redo());
    if (data.isSlot) {
      if (data.health && data.health.length) {
        const p0 = data.health[0];
        add(t('cmdGrpActions'), 'heal', t('healthFullHeal') + ' (' + p0.name + ')', p0.hp + '/' + p0.maxHp, 'heal hp health', async () => {
          const r = await api('health', { name: cur, index: p0.index, action: 'heal' });
          applyFresh(r); setButtons(); render(); toast(t('toastHealthUpdated', { name: p0.name, hp: r.hp, maxHp: r.maxHp }), 'ok');
        });
        add(t('cmdGrpActions'), 'heal', t('healthMaxCap', { cap: p0.cap }) + ' (' + p0.name + ')', '', 'max hp health', async () => {
          const r = await api('health', { name: cur, index: p0.index, action: 'max' });
          applyFresh(r); setButtons(); render(); toast(t('toastHealthUpdated', { name: p0.name, hp: r.hp, maxHp: r.maxHp }), 'ok');
        });
      }
      if (data.challengeRun && data.challengeRun.violated > 0) {
        add(t('cmdGrpActions'), 'shield', t('challengeFixAllBtn', { n: data.challengeRun.violated }), '', 'frugalist minimalist silent stranger challenge fix', () => fixChallengeDo('all'));
      }
      if (data.playthrough && data.playthrough.isNgPlus) {
        add(t('cmdGrpActions'), 'clock', t('ptToNgBtn'), '', 'ng+ new game s+ playthrough convert', async () => {
          const r = await api('playthrough', { name: cur, ngPlus: false });
          applyFresh(r); setButtons(); render(); toast(t('toastPtToNg'), r.changed ? 'ok' : '');
        });
      }
      if (data.runStats && data.runStats.deaths > 0) {
        add(t('cmdGrpActions'), 'tools', t('runStatsZeroDeaths'), '', 'deaths zero reset', async () => {
          const r = await api('run-stats', { name: cur, deaths: 0 }); applyFresh(r); setButtons(); render(); toast(t('toastRunStatsUpdated'), 'ok');
        });
      }
      if (data.charms && data.charms.missingNonDlc > 0) {
        add(t('cmdGrpActions'), 'charm', t('addAllCharmsBtn', { n: data.charms.missingNonDlc }), '', 'charms add all', async () => {
          const r = await api('charms-add-all', { name: cur }); applyFresh(r); setButtons(); render(); toast(t('toastCharmsAdded', { n: r.added }), 'ok');
        });
      }
      if (data.gallery && (data.gallery.sRanks < data.gallery.total || data.gallery.allMedals < data.gallery.total)) {
        add(t('cmdGrpActions'), 'trophy', t('gallerySRankAll'), '', 'shooting gallery s rank skulls', () => galleryDo('s-rank-all'));
      }
      add(t('cmdGrpActions'), 'star', t('maxWeaponsExclBtn'), '', 'max weapons exclusive upgrade all storage', () => maxAllWeaponsExclDo());
      add(t('cmdGrpActions'), 'heal', t('bossPrepBtn'), '', 'boss prep full restock heal armor knives ammo', () => bossPrepDo());
      if (data.recipes && data.recipes.missing > 0) {
        add(t('cmdGrpActions'), 'book', t('unlockRecipesBtn'), data.recipes.owned + '/' + data.recipes.total, 'crafting recipes unlock ammo grenade herb', () => unlockRecipesDo());
      }
      if (data.slotNewMarks && data.slotNewMarks.unread > 0) {
        add(t('cmdGrpActions'), 'check', t('clearSlotNewMarksBtn', { n: data.slotNewMarks.unread }), '', 'new dots orange badges clear slot', () => clearSlotNewMarksDo());
      }
      add(t('cmdGrpActions'), 'export', t('loadoutExportBtn'), '', 'export json build loadout', () => exportCaseLoadout());
      add(t('cmdGrpActions'), 'file', t('loadoutImportBtn'), '', 'import json build loadout', () => importCaseLoadout());
      add(t('cmdGrpActions'), 'edit', t('slotNoteTitle'), getSlotNote(cur) || t('slotNoteAdd'), 'note label rename slot', () => editSlotNote(cur));
    }
    if (!data.isSlot && data.mercenaries) {
      if (!(data.mercenaries.allCharasUnlocked && data.mercenaries.allStagesUnlocked && data.mercenaries.rewards && data.mercenaries.rewards.allOwned)) {
        add(t('cmdGrpActions'), 'star', t('mercBtnUnlockEverything'), '', 'mercenaries unlock characters stages rewards rpd handcannon', () => mercenariesDo({ action: 'unlock-everything' }));
      }
      if (data.mercenaries.hasHighScores && data.mercenaries.sPlusCount < data.mercenaries.total) {
        add(t('cmdGrpActions'), 'trophy', t('mercBtnAllSPlus'), '', 'mercenaries rpd leon s+', () => mercenariesDo({ action: 'all-s-plus' }));
      }
    }
    add(t('cmdGrpActions'), 'star', t('saveCheckpoint'), '', 'checkpoint snapshot backup', () => { const b = $('#bCheckpoint'); if (b) b.click(); });
  }
  add(t('cmdGrpActions'), 'list', t('compareBtn'), '', 'compare diff two slots saves', () => openCompareModal());
  add(t('cmdGrpActions'), 'export', t('exportAllZipBtn'), '', 'backup export all saves zip archive', () => exportAllSavesZip());
  add(t('cmdGrpActions'), 'key', t('resignBtn'), '', 'resign steamid transfer batch', () => openResignModal());
  add(t('cmdGrpActions'), 'restore', t('manageBackups'), '', 'backups restore', () => openBackups());
  add(t('cmdGrpActions'), 'tools', t('settingsHeader'), '', 'settings folder theme language', () => openSettings());

  // 3. Save Slots
  if (cfg && cfg.files) {
    for (const f of cfg.files) {
      const note = getSlotNote(f.name);
      const sub = [note, f.name].filter(Boolean).join(' · ');
      add(t('cmdGrpSlots'), f.name === 'data00-1.bin' ? 'star' : 'case', slotTitle(f.name), sub, 'slot open ' + f.name + ' ' + note, () => switchFile(f.name));
    }
  }

  // 4. Items & Weapons in current slot
  if (data && data.isSlot && data.inventories) {
    const seen = new Set();
    for (const inv of data.inventories) {
      for (const it of (inv.items || [])) {
        const nm = itemName(it) || ('Item #' + it.itemId.value);
        const key = inv.index + ':' + nm;
        if (seen.has(key)) continue;
        seen.add(key);
        add(t('cmdGrpItems'), it.cat || 'box', nm, invTitle(inv.index), 'item weapon ' + it.itemId.value, () => {
          tab = 'inv'; ui.inv = inv.index; ui.view = 'list'; ui.cat = 'all'; ui.q = nm; render();
        });
      }
    }
  }

  // 5. Themes & Language
  if (typeof window.setAppTheme === 'function') {
    for (const [id, key] of [['re4', 'themeRe4'], ['merchant', 'themeMerchant'], ['winter', 'themeWinter'], ['herb', 'themeHerb']]) {
      add(t('cmdGrpThemes'), 'star', t('theme') + ': ' + t(key), '', 'theme ' + id, () => { window.setAppTheme(id); toast(t(key), 'ok'); });
    }
  }
  if (typeof I18N !== 'undefined' && typeof I18N.languages === 'function') {
    for (const l of I18N.languages()) {
      add(t('cmdGrpThemes'), 'file', t('language') + ': ' + l.name, '', 'lang ' + l.code + ' ' + l.kw, () => I18N.setMode(l.code));
    }
  }
  return list;
}

function openCommandPalette() {
  if (document.getElementById('cmdModal')) return;
  const cmds = buildPaletteCommands();
  const m = document.createElement('div'); m.className = 'modal on'; m.id = 'cmdModal';
  const d = document.createElement('div'); d.className = 'dlg cmd-dlg';
  d.innerHTML =
    '<div class="cmd-bar">' + ic('search') + '<input id="cmdQ" autocomplete="off" placeholder="' + esc(t('cmdPlaceholder')) + '"><button class="sm ghost icon" id="cmdClose">' + ic('close') + '</button></div>' +
    '<div class="cmd-list" id="cmdList"></div>' +
    '<footer><span class="dim" style="font-size:12px">' + esc(t('cmdHint')) + '</span></footer>';
  m.append(d); document.body.append(m);

  const inp = d.querySelector('#cmdQ'), listEl = d.querySelector('#cmdList');
  let filtered = cmds, selIdx = 0;

  const close = () => { document.removeEventListener('keydown', onKey, true); m.remove(); };
  const runSel = () => {
    const item = filtered[selIdx];
    if (!item) return;
    close();
    Promise.resolve().then(() => item.run()).catch((e) => toast(e.message, 'err'));
  };
  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    const parts = q ? q.split(/\s+/) : [];
    filtered = parts.length ? cmds.filter((c) => parts.every((p) => c.keywords.includes(p))) : cmds;
    if (selIdx >= filtered.length) selIdx = Math.max(0, filtered.length - 1);
    listEl.innerHTML = '';
    if (!filtered.length) { listEl.innerHTML = '<div class="empty" style="padding:26px">' + esc(t('cmdEmpty')) + '</div>'; return; }
    let lastGrp = null;
    const shown = filtered.slice(0, 60);
    shown.forEach((c, idx) => {
      if (c.group !== lastGrp) {
        lastGrp = c.group;
        const g = document.createElement('div'); g.className = 'cmd-grp'; g.textContent = c.group;
        listEl.append(g);
      }
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'cmd-item' + (idx === selIdx ? ' on' : '');
      b.innerHTML = ic(c.icon) + '<span class="cm-main">' + esc(c.label) + '</span>' + (c.sub ? '<span class="cm-sub">' + esc(c.sub) + '</span>' : '');
      b.onmouseenter = () => { selIdx = idx; listEl.querySelectorAll('.cmd-item').forEach((el, j) => el.classList.toggle('on', j === selIdx)); };
      b.onclick = () => { selIdx = idx; runSel(); };
      listEl.append(b);
    });
    const active = listEl.querySelector('.cmd-item.on');
    if (active) active.scrollIntoView({ block: 'nearest' });
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); if (filtered.length) { selIdx = (selIdx + 1) % Math.min(filtered.length, 60); draw(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (filtered.length) { selIdx = (selIdx - 1 + Math.min(filtered.length, 60)) % Math.min(filtered.length, 60); draw(); } }
    else if (e.key === 'Enter') { e.preventDefault(); runSel(); }
  };
  document.addEventListener('keydown', onKey, true);
  inp.oninput = () => { selIdx = 0; draw(); };
  d.querySelector('#cmdClose').onclick = close;
  m.onclick = (e) => { if (e.target === m) close(); };
  draw();
  inp.focus();
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.code === 'KeyK') {
    e.preventDefault();
    if (document.getElementById('cmdModal')) document.getElementById('cmdModal').remove();
    else if (!dialogOpen()) openCommandPalette();
  }
});
