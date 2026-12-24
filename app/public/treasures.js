'use strict';
// "Treasures" tab: inventory sell value estimate + obtained types + world pickup statistics, with 3D treasure icons.

function treasurePill(name, count) {
  const art = typeof itemArt === 'function' ? itemArt(name, 'treasure', [1, 1]).svg : null;
  const icon = art ? '<span class="tr-ic">' + art + '</span>' : '';
  return '<span class="tr-pill">' + icon + '<span>' + esc(name) + (count > 1 ? ' ×' + count : '') + '</span></span>';
}

function renderTreasures(root) {
  const tr = data.treasures;
  const warn = document.createElement('div'); warn.className = 'card';
  warn.innerHTML = '<h3>' + ic('treasure') + esc(t('tabTreasures')) + ' <span class="tag" style="margin-left:10px">approximate statistics</span></h3>' +
    '<p class="note" style="margin:0">' + esc(t('treasuresNote')) + '</p>';
  root.append(warn);

  // --- total Merchant sell value of treasures currently in the Treasures inventory (with inlaid gems)
  const trInv = data.inventories && data.inventories[3];
  if (trInv && trInv.items && trInv.items.length && typeof treasureSellValue === 'function') {
    let totalVal = 0, totalItems = 0;
    for (const it of trInv.items) {
      const cnt = it.count ? Math.max(1, Number(it.count.value)) : 1;
      const v = treasureSellValue(it.itemId.value, it.sockets).total;
      totalVal += v * cnt; totalItems += cnt;
    }
    const valCard = document.createElement('div'); valCard.className = 'card';
    const row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;gap:12px;flex-wrap:wrap';
    row.innerHTML = '<span>' + ic('coin') + esc(t('treasuresValTotal')) + '</span>' +
      '<b class="mono" style="font-size:20px;color:var(--brass)">' + fmt(totalVal) + ' PTAS</b>' +
      '<span class="dim">(' + totalItems + ' pcs.)</span><span class="sp"></span>';
    if (trInv.items.some((i) => i.sockets && i.sockets.length) && typeof optimizeAllTreasures === 'function') {
      const btn = document.createElement('button'); btn.className = 'sm pri'; btn.innerHTML = ic('star') + esc(t('bestGemsAll')); btn.title = t('bestGemsAllTitle');
      btn.onclick = () => optimizeAllTreasures();
      row.append(btn);
    }
    valCard.append(row);
    root.append(valCard);
  }

  // --- reliable: item types ever obtained
  const ty = document.createElement('div'); ty.className = 'card';
  const total = tr.types.got.length + tr.types.missing.length;
  ty.innerHTML = '<h3>' + ic('check') + esc(t('treasuresObtained', { got: tr.types.got.length, total })) + '</h3>';
  if (tr.types.missing.length) {
    const p = document.createElement('div'); p.innerHTML = '<div class="dim" style="font-size:12px;margin-bottom:6px">' + esc(t('treasuresNever')) + '</div>';
    for (const n of tr.types.missing.slice().sort()) p.insertAdjacentHTML('beforeend', treasurePill(n, 1));
    ty.append(p);
  } else ty.insertAdjacentHTML('beforeend', '<div class="dim">' + esc(t('treasuresAllGot')) + '</div>');
  ty.insertAdjacentHTML('beforeend', '<p class="note">This is the item "encyclopedia": it shows the type, but not where it was picked up or how many.</p>');
  root.append(ty);

  // --- approximate: pickups per area group
  const card = document.createElement('div'); card.className = 'card';
  card.innerHTML = '<h3>' + ic('grid') + esc(t('treasuresWorld', { n: tr.total })) + '</h3>';
  if (!tr.groups.length) card.insertAdjacentHTML('beforeend', '<div class="dim">' + esc(t('treasuresNone')) + '</div>');
  for (const g of tr.groups) {
    const box = document.createElement('div'); box.style.cssText = 'padding:10px 0;border-top:1px solid var(--line)';
    const title = g.label ? esc(g.label) + (g.confidence === 'likely' ? ' <span class="tag" title="The area name is inferred, not read from the file">probably</span>' : '') : 'Area #' + g.group;
    box.innerHTML = '<div class="iname">' + title + ' <span class="dim mono" style="font-weight:400">· group ' + g.group + '</span> <span class="tag st-done" style="margin-left:6px">' + g.count + ' pcs.</span></div>';
    const names = document.createElement('div'); names.style.marginTop = '6px';
    for (const [n, c] of Object.entries(g.names).sort((a, b) => a[0].localeCompare(b[0]))) names.insertAdjacentHTML('beforeend', treasurePill(n, c));
    box.append(names);
    if (g.guide) {
      const det = document.createElement('details'); det.style.marginTop = '6px';
      det.innerHTML = '<summary class="dim" style="cursor:pointer;font-size:12px">Comparison with the guide (' + g.guide.total + ' treasures)</summary>';
      const body = document.createElement('div'); body.style.cssText = 'font-size:12px;margin-top:6px';
      const list = (arr) => arr.map((x) => treasurePill(x.name, x.n)).join('');
      body.innerHTML = '<div class="dim">In the guide list but missing (or fewer) in the records:</div>' + (g.guide.missing.length ? list(g.guide.missing) : '<div>—</div>') +
        '<div class="dim" style="margin-top:6px">More in the records than in the guide:</div>' + (g.guide.extra.length ? list(g.guide.extra) : '<div>—</div>') +
        '<p class="note">The comparison is approximate: the records also include treasures from other sources (enemy drops, crates), so differences do not mean that something was missed. ' + esc(g.guide.note || '') + '</p>';
      det.append(body); box.append(det);
    }
    card.append(box);
  }
  root.append(card);
}
