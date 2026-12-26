'use strict';
// v1.3.0 UI renderers:
//   - Overview extras: Player Health (HP / Max HP), Dynamic Difficulty (DA), Clockwork Castellans (16/16), Merchant Lv.5 upgrades
//   - Charms & Shooting Gallery tab: Equipped charms, LotteryTable gacha info, Silver/Gold Tokens, 32-charm manager, 12-stage Shooting Gallery
//   - Profile Unlocker (data00-1.bin): Extra Content Shop, Challenges, Costumes, Accessories, Profile Shooting Gallery
//   - Readable Files tab labels (15 Radio Comms, 19+7 Request notes, Village/Castle/Island region badges)
//   - Case Loadout Export / Import (.json)

// ---- Readable Files tab labels ---------------------------------------------
const RADIO_NAMES_EN = {
  10001: 'Comms Log: Hunnigan #1 (Hunter\'s Lodge)',
  10002: 'Comms Log: Hunnigan #2 (Village)',
  10003: 'Comms Log: Hunnigan #3 (Church / Luis)',
  10004: 'Comms Log: Hunnigan #4 (Luis Sera / Umbrella)',
  10005: 'Comms Log: Hunnigan #5',
  10006: 'Comms Log: Hunnigan #6',
  10007: 'Comms Log: Hunnigan #7',
  10008: 'Comms Log: Hunnigan #8',
  10009: 'Comms Log: Hunnigan #9',
  10010: 'Comms Log: Luis #1',
  10011: 'Comms Log: Hunnigan #10',
  10012: 'Comms Log: Luis #2',
  10013: 'Comms Log: Ada #1',
  10014: 'Comms Log: Ada #2',
  10015: 'Comms Log: Ada #3',
};
const RADIO_NAMES_RU = {
  10001: 'Запись: Ханниган №1 (Охотничий домик)',
  10002: 'Запись: Ханниган №2 (Деревня)',
  10003: 'Запись: Ханниган №3 (Церковь / Луис)',
  10004: 'Запись: Ханниган №4 (Луис Серра / Амбрелла)',
  10005: 'Запись: Ханниган №5',
  10006: 'Запись: Ханниган №6',
  10007: 'Запись: Ханниган №7',
  10008: 'Запись: Ханниган №8',
  10009: 'Запись: Ханниган №9',
  10010: 'Запись: Луис №1',
  10011: 'Запись: Ханниган №10',
  10012: 'Запись: Луис №2',
  10013: 'Запись: Ада №1',
  10014: 'Запись: Ада №2',
  10015: 'Запись: Ада №3',
};

function fileDocLabel(id, cat) {
  const isRu = typeof I18N !== 'undefined' && I18N.lang() === 'ru';
  if (cat === 'radio') {
    const map = isRu ? RADIO_NAMES_RU : RADIO_NAMES_EN;
    if (map[id]) return map[id];
    if (id >= 10101 && id < 20000) return (isRu ? 'Separate Ways · Радио #' : 'Separate Ways · Radio #') + (id - 10100);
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

// ---- Overview Extras: Health, DA Rank, Clockwork Castellans, Merchant Lv.5 -
function renderOverviewExtras(root) {
  // 1. Player Health (HP / Max HP)
  if (data.health && data.health.length) {
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = '<h3>' + ic('heal') + esc(t('healthTitle')) + '</h3>';
    const grid = document.createElement('div'); grid.className = 'splus-grid';
    for (const p of data.health) {
      const pct = p.maxHp ? Math.min(100, Math.round((100 * p.hp) / p.maxHp)) : 0;
      const box = document.createElement('div'); box.className = 'splus-box';
      box.innerHTML = '<div class="rowtop"><span><b>' + esc(p.name) + '</b></span><span class="tag ' + (p.hp >= p.maxHp ? 'st-done' : '') + '">' + fmt(p.hp) + ' / ' + fmt(p.maxHp) + ' HP</span></div>' +
        '<div class="bar" style="margin-bottom:10px"><i style="width:' + pct + '%;background:' + (pct < 35 ? 'var(--danger)' : pct < 70 ? 'var(--warn)' : 'var(--ok)') + '"></i></div>';
      const row = document.createElement('div'); row.className = 'splus-edit';
      const hpIn = document.createElement('input'); hpIn.type = 'number'; hpIn.min = '1'; hpIn.max = '5000'; hpIn.value = p.hp; hpIn.title = 'HP';
      const sep = document.createElement('span'); sep.className = 'dim'; sep.textContent = '/';
      const maxIn = document.createElement('input'); maxIn.type = 'number'; maxIn.min = '100'; maxIn.max = '5000'; maxIn.value = p.maxHp; maxIn.title = 'Max HP';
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
    card.append(grid);
    card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('healthNote')) + '</p>');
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

// ---- Charms & Shooting Gallery Tab -----------------------------------------
function renderExtrasTab(root) {
  const ch = data.charms;
  const gal = data.gallery;
  if (!ch && !gal) { root.innerHTML = '<div class="empty">' + esc(t('nothingFound')) + '</div>'; return; }

  // 1. Charms & Tokens
  if (ch) {
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = '<h3>' + ic('charm') + esc(t('charmsTitle')) + '</h3>';
    const eqHtml = ch.equipped.length
      ? '<div class="metrics" style="margin-bottom:12px">' +
          ch.equipped.map((e) => '<div class="metric"><b>' + esc(e.name || '—') + '</b><span>' + esc(t('charmSlot', { n: e.slot })) + '</span></div>').join('') +
          '<div class="metric"><b>' + ch.owned + ' / ' + ch.total + '</b><span>' + esc(t('charmsOwned')) + '</span></div>' +
          '<div class="metric"><b>' + ch.silverTokens + ' / ' + ch.goldTokens + '</b><span>' + esc(t('tokensCount')) + '</span></div>' +
        '</div>'
      : '';
    card.insertAdjacentHTML('beforeend', eqHtml);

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
        ch.lottery.map((lt) => '<div class="metric"><b class="mono" style="font-size:13px">' + lt.pulls + ' ' + esc(t('gachaPulls')) + '</b><span>' + esc(lt.combo) + ' · seed 0x' + lt.seed.toString(16).toUpperCase() + '</span></div>').join('') +
        '</div>';
      card.insertAdjacentHTML('beforeend', lHtml);
    }
    card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('charmsNote')) + '</p>');

    // Searchable 32-charm list
    const q = document.createElement('input'); q.placeholder = t('searchCharmsPlaceholder'); q.value = ui.charmQ || ''; q.style.marginBottom = '8px';
    const holder = document.createElement('div');
    const drawCharms = () => {
      const ql = (ui.charmQ || '').trim().toLowerCase();
      const rows = ch.items.filter((x) => !ql || x.name.toLowerCase().includes(ql) || x.id.includes(ql));
      holder.innerHTML = '';
      const tbl = document.createElement('table');
      tbl.innerHTML = '<tr><th>' + esc(t('charmColName')) + '</th><th style="width:140px">' + esc(t('tutorialColStatus')) + '</th><th style="width:110px"></th></tr>';
      for (const it of rows) {
        const tr = document.createElement('tr');
        const badges = (it.equipped ? ' <span class="tag st-done">EQ</span>' : '') + (it.dlc ? ' <span class="tag">DLC</span>' : '');
        tr.innerHTML = '<td><b>' + esc(it.name) + '</b>' + badges + ' <span class="dim mono" style="font-size:11px">#' + it.id + '</span></td>' +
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
  card.append(tbl);
  card.insertAdjacentHTML('beforeend', '<p class="note">' + esc(t('profileUnlockerNote')) + '</p>');
  root.append(card);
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

// ---- SteamID Save Re-sign (Account Transfer) Modal -------------------------
function openResignModal() {
  const m = document.createElement('div'); m.className = 'modal on';
  const d = document.createElement('div'); d.className = 'dlg'; d.style.width = 'min(560px,100%)';
  const files = (cfg && cfg.files) ? cfg.files : [];
  const slotOpts = '<option value="">' + esc(t('resignDownloadOpt')) + '</option>' +
    files.map((f) => '<option value="' + esc(f.name) + '">' + esc(t('resignInstallOpt', { name: slotTitle(f.name) + ' (' + f.name + ')' })) + '</option>').join('');
  d.innerHTML =
    '<header><h3 style="margin:0">' + ic('key') + esc(t('resignTitle')) + '</h3><span class="sp"></span><button class="sm ghost icon" id="rsClose">' + ic('close') + '</button></header>' +
    '<div class="body">' +
      '<p class="note" style="margin-top:0">' + esc(t('resignDesc')) + '</p>' +
      '<div class="dropzone" id="rsDrop" style="cursor:pointer">' + esc(t('resignDropHint')) + '</div>' +
      '<input type="file" id="rsFile" accept=".bin" style="display:none">' +
      '<div class="grid" style="margin-top:12px">' +
        '<label class="f"><span>' + esc(t('resignFromLabel')) + '</span><input class="mono" id="rsFrom" placeholder="76561198... or 123456789"></label>' +
        '<label class="f"><span>' + esc(t('resignToLabel')) + '</span><input class="mono" id="rsTo" placeholder="' + esc(t('resignToPlaceholder')) + '"></label>' +
      '</div>' +
      '<label class="f" style="margin-top:10px"><span>' + esc(t('resignOutputLabel')) + '</span><select id="rsTarget">' + slotOpts + '</select></label>' +
      '<p class="note" id="rsStatus" style="margin-bottom:0"></p>' +
    '</div>' +
    '<footer><span class="sp"></span><button id="rsCancel">' + esc(t('cancel')) + '</button><button class="pri" id="rsGo" disabled>' + ic('key') + esc(t('resignGoBtn')) + '</button></footer>';
  m.append(d); document.body.append(m);
  let pickedFile = null, pickedBase64 = null;
  const close = () => m.remove();
  const drop = d.querySelector('#rsDrop'), fileIn = d.querySelector('#rsFile'), fromIn = d.querySelector('#rsFrom'), toIn = d.querySelector('#rsTo'), targetSel = d.querySelector('#rsTarget'), goBtn = d.querySelector('#rsGo'), stEl = d.querySelector('#rsStatus');
  const syncBtn = () => { goBtn.disabled = !(pickedBase64 && fromIn.value.trim()); };
  const readPicked = async (f) => {
    if (!f) return;
    const buf = new Uint8Array(await f.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
    pickedFile = f; pickedBase64 = btoa(bin);
    drop.textContent = f.name + ' (' + fmtSize(f.size) + ')';
    stEl.textContent = '';
    syncBtn();
  };
  drop.onclick = () => fileIn.click();
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) readPicked(e.dataTransfer.files[0]); };
  fileIn.onchange = () => { if (fileIn.files[0]) readPicked(fileIn.files[0]); };
  fromIn.oninput = syncBtn;
  targetSel.onchange = () => { toIn.disabled = !!targetSel.value; };
  d.querySelector('#rsClose').onclick = close;
  d.querySelector('#rsCancel').onclick = close;
  m.onclick = (e) => { if (e.target === m) close(); };
  goBtn.onclick = async () => {
    goBtn.disabled = true; stEl.textContent = t('resignWorking');
    try {
      const targetSlot = targetSel.value;
      const run = (force) => api('resign', { data: pickedBase64, fileName: pickedFile.name, fromSteamId: fromIn.value.trim(), toSteamId: targetSlot ? '' : toIn.value.trim(), targetSlot, force });
      let r = await run(false);
      if (r.running) {
        if (!(await sure(t('gameRunningTitle'), t('gameRunningWriteText'), t('writeAnyway'), { danger: true }))) { syncBtn(); stEl.textContent = ''; return; }
        r = await run(true);
      }
      if (r.installed) {
        toast(t('toastResignInstalled', { name: slotTitle(r.targetSlot) }), 'ok');
        close();
        await loadFiles(); loadSummaries();
        if (cur === r.targetSlot) openFile(r.targetSlot);
      } else {
        const raw = atob(r.data);
        const bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        const blob = new Blob([bytes], { type: 'application/octet-stream' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = r.fileName; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
        toast(t('toastResignDownloaded', { name: r.fileName }), 'ok');
        close();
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
});
