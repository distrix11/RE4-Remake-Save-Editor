'use strict';
// Static pseudo-3D attaché case drawn with CSS only (original artwork, no game assets). The case takes the look of the
// skin selected in the save. Click to select, drag to move/swap/merge (R rotates while dragging), right-click for actions or to add.
const CASE_SKINS = {
  124176000: { name: 'Silver', c1: '#c3cacf', c2: '#7b858c', edge: '#4f585e', trim: '#e9edf0', latch: '#d5dadd' },
  124177600: { name: 'Black', c1: '#3a3e42', c2: '#15171a', edge: '#0b0c0e', trim: '#5a6066', latch: '#8c949a' },
  124179200: { name: 'Leather', c1: '#8e2c26', c2: '#4c1311', edge: '#2e0b0a', trim: '#bd5a48', latch: '#c9ad6a', lining: '#3d1012' }, // red, as in the game
  124192000: { name: 'Gold', c1: '#f0d472', c2: '#a97d1f', edge: '#6b4e0f', trim: '#fff3b8', latch: '#fff0a8' },
  124193600: { name: 'Classic', c1: '#8b8559', c2: '#4b472c', edge: '#2c2917', trim: '#bdb685', latch: '#c9ad6a' },
};
const STACK_CAP_UI = { 'Handgun Ammo': 50, 'Rifle Ammo': 15, 'Shotgun Ammo': 12, 'Magnum Ammo': 4, 'Submachine Gun Ammo': 30, 'Gunpowder': 10 };
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- floating RE4 tooltip for Case view -----------------------------------------
let tipEl = null;
function hideCaseTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }
function showCaseTip(ev, it, inv) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'casetip'; document.body.append(tipEl); }
  const nm = itemName(it) || 'Item #' + it.itemId.value;
  const show = fieldsOf(it);
  const stats = [];
  if (show.ammo && it.ammo) stats.push(t('colAmmo') + ': ' + it.ammo.value);
  if (show.count && it.count) stats.push(t('colCount') + ': ' + it.count.value);
  if (show.durability && it.durability) stats.push(t('colDurability') + ': ' + it.durability.value + (it.maxDurability ? '/' + it.maxDurability : ''));
  if (it.upg) {
    const upgStr = it.upg.filter((u) => u.key !== 'excl').map((u) => u.level.value).join('/') + (it.upg.some((u) => u.key === 'excl' && Number(u.level.value)) ? ' ★' : '');
    stats.push(t('colUpgrades') + ': ' + upgStr);
  }
  if (it.quick) stats.push(t('quickSlot') + ': [' + it.quick + ']');

  let linkHtml = '';
  const byGuid = new Map(inv.items.filter((x) => x.guid).map((x) => [x.guid, x]));
  if (it.parts && it.parts.length) {
    const pNames = it.parts.map((g) => byGuid.get(g)).filter(Boolean).map((p) => itemName(p) || '#' + p.itemId.value);
    if (pNames.length) linkHtml = '<div class="ct-link">' + esc(t('fittedWith', { list: pNames.join(', ') })) + '</div>';
  } else if (it.fittedTo && byGuid.has(it.fittedTo)) {
    const host = byGuid.get(it.fittedTo);
    linkHtml = '<div class="ct-link">' + esc(t('fittedTo', { name: itemName(host) || '#' + host.itemId.value })) + '</div>';
  }

  tipEl.innerHTML =
    '<div class="ct-name"><span>' + esc(nm) + '</span>' + (it.equipped ? '<span class="badge-snap" style="margin:0">' + esc(t('equipped')) + '</span>' : '') + '</div>' +
    '<div class="ct-sub">' + esc(catName(it.cat)) + ' · ' + it.fp[1] + '×' + it.fp[0] + '</div>' +
    (stats.length ? '<div class="ct-stats">' + stats.map((s) => '<span>' + esc(s) + '</span>').join('') + '</div>' : '') +
    linkHtml;
  moveCaseTip(ev);
}
function moveCaseTip(ev) {
  if (!tipEl) return;
  const r = tipEl.getBoundingClientRect();
  const x = Math.min(innerWidth - r.width - 10, ev.clientX + 14);
  const y = ev.clientY + 18 + r.height > innerHeight ? Math.max(8, ev.clientY - r.height - 12) : ev.clientY + 18;
  tipEl.style.left = Math.max(8, x) + 'px';
  tipEl.style.top = y + 'px';
}
addEventListener('scroll', hideCaseTip, true);

// ---- keys for the selected item (or active drag) in the Case view ----------------
// Save coordinates: x = row on screen, y = column on screen.
const caseKeys = { cur: null, busy: false, dragRotate: null };
const KEY_STEP = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
document.addEventListener('keydown', async (e) => {
  if (e.code === 'KeyR' && caseKeys.dragRotate) { e.preventDefault(); caseKeys.dragRotate(); return; }
  const c = caseKeys.cur;
  if (!c || tab !== 'inv' || ui.view !== '3d' || !document.querySelector('.foam3d') || typing(e) || dialogOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  const it = c.inv.items.find((i) => i.idx === ui.sel && i.slot);
  if (!it) return;
  const step = KEY_STEP[e.key];
  if (!step && e.code !== 'KeyR' && e.key !== 'Delete' && e.key !== 'Escape') return;
  e.preventDefault();
  if (caseKeys.busy) return;
  caseKeys.busy = true;
  try {
    if (e.key === 'Escape') { ui.sel = null; if (c.refreshSel) c.refreshSel(); else render(); }
    else if (e.code === 'KeyR' && c.rotate) await c.rotate();
    else if (e.key === 'Delete' && c.remove) await c.remove();
    else if (step) { // the next free place in that direction
      const [dx, dy] = step; const [GW, GH] = c.inv.grid;
      for (let k = 1; k <= Math.max(GW, GH); k++) {
        const x = it.slot.x + dx * k, y = it.slot.y + dy * k;
        if (x < 0 || y < 0 || x + it.fp[0] > GW || y + it.fp[1] > GH) break;
        if (!c.fits(it, x, y, it.fp)) continue;
        sfx.move();
        await structural('move', { inv: c.inv.index, idx: it.idx, x, y }, t('toastMoved'));
        break;
      }
    }
  } finally { caseKeys.busy = false; }
});

// An item picture lies or stands by its own shape. In a box of the other shape (the item was turned) it is turned by 90 degrees,
// as in the game. The shape of a picture is known when it has loaded.
function turnToFit(inside, bw, bh) {
  const art = inside.firstElementChild; const img = art && (art.matches('img') ? art : art.querySelector('img.art'));
  if (!img || Math.max(bw, bh) < Math.min(bw, bh) * 1.2) return; // a square box: nothing to turn
  const apply = () => {
    const w = img.naturalWidth, h = img.naturalHeight; if (!w || !h) return;
    if (!((w > h * 1.15 && bh > bw) || (h > w * 1.15 && bw > bh))) return;
    const turned = document.createElement('div'); turned.className = 'turned'; turned.style.width = (bh - 4) + 'px'; turned.style.height = (bw - 4) + 'px';
    art.replaceWith(turned); turned.append(art);
  };
  if (img.complete) apply(); else img.addEventListener('load', apply, { once: true });
}

// Render the inner artwork + in-game badges (quick slot, equipped, ammo/count, durability bar, exclusive star) for a case cell.
function buildCellInner(it, bw, bh) {
  const nm = itemName(it) || '#' + it.itemId.value;
  const sfp = [bw, bh];
  const art = typeof itemArt === 'function' ? itemArt(nm, it.cat, sfp, it.itemId.value) : { svg: null };
  let inner;
  if (art.svg && art.turn) inner = `<div class="turned" style="width:${bh - 4}px;height:${bw - 4}px">${art.svg}</div>`;
  else if (art.svg) inner = art.svg;
  else inner = `<span class="fallback">${ic(it.cat || 'box')}</span>`;

  const show = fieldsOf(it);
  const qk = it.quick ? '<span class="qk">' + it.quick + '</span>' : '';
  const eq = it.equipped ? '<span class="eq">EQ</span>' : '';
  const hasExcl = !!(it.upg && it.upg.some((u) => u.key === 'excl' && Number(u.level.value) > 0));
  const star = hasExcl ? '<span class="star">★</span>' : '';
  let badge = '';
  if (show.ammo && it.ammo) {
    badge = '<span class="cn ammo">' + esc(it.ammo.value) + '</span>';
  } else if (it.count && Number(it.count.value) > 1) {
    badge = '<span class="cn">' + esc(it.count.value) + '</span>';
  }
  let dura = '';
  if (show.durability && it.durability && it.maxDurability) {
    const pct = clampN(Math.round((100 * Number(it.durability.value)) / it.maxDurability), 0, 100);
    const cls = pct <= 25 ? ' low' : pct <= 55 ? ' mid' : '';
    dura = '<span class="dura' + cls + '"><i style="width:' + pct + '%"></i></span>';
  }
  return { html: '<div class="in">' + inner + qk + eq + star + badge + dura + '</div>', art };
}

function drawCase3D(holder, inv) {
  hideCaseTip();
  const keepY = window.scrollY; holder.style.minHeight = holder.offsetHeight + 'px';
  holder.innerHTML = '';
  const [GW, GH] = inv.grid; const W = GH, H = GW;
  const skin = CASE_SKINS[data && data.overview && data.overview.caseSkin] || CASE_SKINS[124176000];
  const room = Math.min(860, (holder.clientWidth || 990) / 1.2 - 48);
  const clash = new Set(caseClashes().map((i) => i.idx));
  const cell = clampN(Math.floor(room / W), 22, 58), pad = 24;
  const w = W * cell + pad * 2, h = H * cell + pad * 2;
  const tilt = 34;
  const card = document.createElement('div'); card.className = 'card';
  const scene = document.createElement('div'); scene.className = 'scene3d';
  scene.style.height = Math.round(h * Math.cos(tilt * Math.PI / 180) + h * 0.3 + 52) + 'px';
  const box = document.createElement('div'); box.className = 'case3d';
  box.style.cssText = `width:${w}px;height:${h}px;--cell:${cell}px;--c1:${skin.c1};--c2:${skin.c2};--ce:${skin.edge};--ct:${skin.trim};--lining:${skin.lining || '#0b0c0e'};transform:rotateX(${tilt}deg)`;

  const lid = document.createElement('div'); lid.className = 'lid3d';
  lid.innerHTML = '<div class="lidpad"></div><div class="strap" style="top:30%"></div><div class="strap" style="top:60%"></div>';
  const shell = document.createElement('div'); shell.className = 'shell3d';
  const foam = document.createElement('div'); foam.className = 'foam3d';
  foam.style.cssText = `left:${pad}px;top:${pad}px;width:${W * cell}px;height:${H * cell}px`;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const hit = document.createElement('div'); hit.className = 'cellhit'; hit.dataset.c = c; hit.dataset.r = r;
    hit.style.cssText = `left:${c * cell}px;top:${r * cell}px;width:${cell}px;height:${cell}px`; foam.append(hit);
  }
  const ghost = document.createElement('div'); ghost.className = 'ghost3'; ghost.hidden = true; foam.append(ghost);
  const cellAt = (ev) => { const e = document.elementsFromPoint(ev.clientX, ev.clientY).find((n) => n.classList && n.classList.contains('cellhit')); return e ? [Number(e.dataset.c), Number(e.dataset.r)] : null; };
  const ovl3 = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const collisions = (it, x, y, fp) => inv.items.filter((o) => o !== it && o.slot && ovl3({ x, y, w: fp[0], h: fp[1] }, { x: o.slot.x, y: o.slot.y, w: o.fp[0], h: o.fp[1] }));
  const fits3 = (it, x, y, fp) => x >= 0 && y >= 0 && x + fp[0] <= GW && y + fp[1] <= GH && collisions(it, x, y, fp).length === 0;

  // Check whether dragged item `a` (with footprint `fpA`) can merge into or swap with single colliding item `b`
  const canMerge = (a, b) => {
    const cap = a.cat === 'ammo' && String(a.itemId.value) === String(b.itemId.value) ? STACK_CAP_UI[a.name] : 0;
    return !!(cap && cap > 1 && a.count && b.count && Number(b.count.value) < cap && Number(a.count.value) > 0);
  };
  const canSwap = (a, b, fpA) => {
    const others = inv.items.filter((o) => o.slot && o !== a && o !== b);
    const free = (x, y, ww, hh) => x >= 0 && y >= 0 && x + ww <= GW && y + hh <= GH &&
      !others.some((o) => ovl3({ x, y, w: ww, h: hh }, { x: o.slot.x, y: o.slot.y, w: o.fp[0], h: o.fp[1] }));
    for (let dx = 0; dx < fpA[0]; dx++) for (let dy = 0; dy < fpA[1]; dy++) {
      const ax = b.slot.x - dx, ay = b.slot.y - dy;
      if (!free(ax, ay, fpA[0], fpA[1])) continue;
      for (const fpB of [b.fp, [b.fp[1], b.fp[0]]]) {
        for (let bx0 = 0; bx0 < fpB[0]; bx0++) for (let by0 = 0; by0 < fpB[1]; by0++) {
          const bx = a.slot.x - bx0, by = a.slot.y - by0;
          if (free(bx, by, fpB[0], fpB[1]) && !ovl3({ x: ax, y: ay, w: fpA[0], h: fpA[1] }, { x: bx, y: by, w: fpB[0], h: fpB[1] })) return true;
        }
      }
    }
    return false;
  };

  // Linked attachment highlighting (on select or hover)
  const linkedSet = (it) => {
    const set = new Set();
    if (!it) return set;
    if (it.parts) for (const g of it.parts) set.add(g);
    if (it.fittedTo) set.add(it.fittedTo);
    return set;
  };
  let hoverItem = null;
  const applyLinked = () => {
    const selIt = inv.items.find((i) => i.idx === ui.sel && i.slot);
    const active = linkedSet(hoverItem || selIt);
    foam.querySelectorAll('.i3').forEach((n) => n.classList.toggle('linked', !!(n.dataset.guid && active.has(n.dataset.guid))));
  };

  const inspectorWrap = document.createElement('div');
  const refreshSelection = () => {
    foam.querySelectorAll('.i3').forEach((n) => n.classList.toggle('sel', Number(n.dataset.idx) === ui.sel));
    applyLinked();
    renderInspector(inspectorWrap, inv, fits3, refreshSelection);
  };

  foam.addEventListener('click', (e) => {
    if (e.target.closest('.i3')) return;
    if (ui.sel !== null) { ui.sel = null; refreshSelection(); }
  });
  if (inv.index === 0) foam.oncontextmenu = (e) => {
    if (e.target.closest('.i3')) return;
    const c = cellAt(e); if (!c) return;
    e.preventDefault(); hideCaseTip();
    const at = { x: c[1], y: c[0] };
    const bi = document.createElement('button'); bi.innerHTML = ic('plus') + esc(t('addItemHere')); bi.onclick = () => openAdd(at);
    const bw = document.createElement('button'); bw.innerHTML = ic('plus') + esc(t('addWeaponHere')); bw.onclick = () => openWeapons(at);
    caseMenu(e.clientX, e.clientY, t('emptyPlace'), [bi, bw]);
  };

  caseKeys.cur = { inv, fits: fits3, rotate: null, remove: null, menu: [], refreshSel: refreshSelection };
  const drawn = [];
  let usedCells = 0;
  for (const it of inv.items) {
    if (!it.slot) continue;
    usedCells += it.fp[0] * it.fp[1];
    const key = it.guid || it.itemId.value + ':' + it.idx;
    const el = document.createElement('div');
    el.dataset.idx = it.idx;
    if (it.guid) el.dataset.guid = it.guid;
    el.className = 'i3 c-' + (it.cat || 'other') + (ui.sel === it.idx ? ' sel' : '') + (clash.has(it.idx) ? ' clash' : '');
    const sfp = [it.fp[1], it.fp[0]];
    const bw = sfp[0] * cell, bh = sfp[1] * cell;
    el.style.cssText = `left:${it.slot.y * cell}px;top:${it.slot.x * cell}px;width:${bw}px;height:${bh}px`;
    const built = buildCellInner(it, bw, bh);
    el.innerHTML = built.html;
    if (it.cat !== 'weapon' && built.art.svg) turnToFit(el.querySelector('.in'), bw, bh);

    // Rich RE4 tooltip + linked attachment glow on hover
    el.addEventListener('pointerenter', (ev) => {
      if (caseKeys.dragRotate) return;
      hoverItem = it; applyLinked(); showCaseTip(ev, it, inv);
    });
    el.addEventListener('pointermove', (ev) => { if (!caseKeys.dragRotate) moveCaseTip(ev); });
    el.addEventListener('pointerleave', () => { hoverItem = null; applyLinked(); hideCaseTip(); });

    el.oncontextmenu = (e) => {
      e.preventDefault(); hideCaseTip();
      ui.sel = it.idx; sfx.select();
      refreshSelection();
      caseMenu(e.clientX, e.clientY, itemName(it) || 'Item #' + it.itemId.value, (caseKeys.cur && caseKeys.cur.menu) || []);
    };
    el.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      const sx = e.clientX, sy = e.clientY;
      let moved = false, fly = null, lastEv = e;
      let dragDir = it.dir, dragFp = it.fp.slice();
      const grab = cellAt(e) || [it.slot.y, it.slot.x];
      let off = [grab[0] - it.slot.y, grab[1] - it.slot.x];
      const target = (ev) => { const c = cellAt(ev); return c ? [c[1] - off[1], c[0] - off[0]] : null; };
      const evaluateDrop = (ev) => {
        const tPos = target(ev);
        if (!tPos) return { kind: 'none' };
        if (fits3(it, tPos[0], tPos[1], dragFp)) return { kind: 'ok', pos: tPos };
        // check swap or merge with single item under cursor/overlap
        const cols = collisions(it, tPos[0], tPos[1], dragFp);
        if (cols.length === 1) {
          const other = cols[0];
          if (canMerge(it, other)) return { kind: 'merge', other, pos: [other.slot.x, other.slot.y], fp: other.fp };
          if (canSwap(it, other, dragFp)) return { kind: 'swap', other, pos: [other.slot.x, other.slot.y], fp: other.fp };
        }
        return { kind: 'bad', pos: tPos };
      };
      const updateGhost = (ev) => {
        const drop = evaluateDrop(ev);
        if (drop.kind === 'none') { ghost.hidden = true; return; }
        ghost.hidden = false;
        ghost.className = 'ghost3 ' + drop.kind;
        const gfp = drop.fp || dragFp;
        ghost.style.cssText = `left:${drop.pos[1] * cell}px;top:${drop.pos[0] * cell}px;width:${gfp[1] * cell}px;height:${gfp[0] * cell}px`;
      };
      const positionFly = (ev) => {
        if (!fly) return;
        const fw = parseFloat(fly.style.width), fh = parseFloat(fly.style.height);
        fly.style.transform = `translate(${ev.clientX - fw / 2}px,${ev.clientY - fh / 2}px)`;
      };
      const rotateDuringDrag = () => {
        if (!moved || !fly) return;
        sfx.rotate();
        dragDir = dragDir % 2 === 1 ? 0 : 1;
        dragFp = [dragFp[1], dragFp[0]];
        off = [Math.min(off[1], dragFp[1] - 1), Math.min(off[0], dragFp[0] - 1)];
        const nW = dragFp[1] * cell, nH = dragFp[0] * cell;
        fly.style.width = nW + 'px'; fly.style.height = nH + 'px';
        const b2 = buildCellInner(it, nW, nH);
        fly.innerHTML = b2.html;
        if (it.cat !== 'weapon' && b2.art.svg) turnToFit(fly.querySelector('.in'), nW, nH);
        positionFly(lastEv);
        updateGhost(lastEv);
      };
      el.onpointermove = (ev) => {
        lastEv = ev;
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
        if (!moved) {
          moved = true; hideCaseTip(); el.classList.add('drag');
          fly = el.cloneNode(true); fly.className = 'i3 flying'; const rc = el.getBoundingClientRect();
          fly.style.cssText = `position:fixed;left:0;top:0;width:${rc.width}px;height:${rc.height}px;pointer-events:none;z-index:50;margin:0`;
          document.body.append(fly);
          caseKeys.dragRotate = rotateDuringDrag;
        }
        positionFly(ev);
        updateGhost(ev);
      };
      const finishDrag = async (ev, canceled) => {
        el.onpointermove = null; el.onpointerup = null; el.onpointercancel = null;
        caseKeys.dragRotate = null;
        el.classList.remove('drag'); ghost.hidden = true; if (fly) fly.remove();
        if (canceled) return;
        if (!moved) { ui.sel = it.idx; sfx.select(); refreshSelection(); return; }
        const drop = evaluateDrop(ev);
        const dirChanged = dragDir !== it.dir;
        if (drop.kind === 'none') return;
        if (drop.kind === 'merge' || drop.kind === 'swap') {
          try {
            const r = await api('swap', { name: cur, inv: inv.index, idxA: it.idx, idxB: drop.other.idx, ...(dirChanged ? { dirA: dragDir } : {}) });
            sfx.swap();
            applyFresh(r); ui.sel = null; setButtons(); render();
            toast(r.action === 'merged' ? t('toastMerged', { n: r.moved }) : t('toastSwapped'), 'ok');
          } catch (err) { sfx.err(); toast(err.message, 'err'); }
          return;
        }
        if (drop.kind === 'bad') { sfx.err(); toast('The item does not fit here or overlaps another one (sizes are estimates)', 'err'); return; }
        if (drop.pos[0] === it.slot.x && drop.pos[1] === it.slot.y && !dirChanged) return;
        ui.sel = it.idx;
        sfx.move();
        fx.caseDropped(key, drop.pos[1] * cell, drop.pos[0] * cell);
        await structural('move', { inv: inv.index, idx: it.idx, x: drop.pos[0], y: drop.pos[1], ...(dirChanged ? { dir: dragDir } : {}) }, dirChanged ? t('toastMoved') + ' & ' + t('toastRotated').toLowerCase() : t('toastMoved'));
      };
      el.onpointerup = (ev) => finishDrag(ev, false);
      el.onpointercancel = (ev) => finishDrag(ev, true);
    };
    foam.append(el);
    drawn.push({ key, el });
  }
  shell.append(foam);
  const latches = document.createElement('div'); latches.className = 'latches3d'; latches.style.setProperty('--cl', skin.latch);
  latches.innerHTML = '<i style="left:18%"></i><i style="left:50%"></i><i style="left:82%"></i>';
  box.append(lid, shell, latches); scene.append(box);

  // Top toolbar of Case view: concise hint + occupancy pill + Sort + Add weapon + Add item
  const totalCells = GW * GH;
  const occPct = totalCells ? Math.min(100, Math.round((100 * usedCells) / totalCells)) : 0;
  const tools = document.createElement('div'); tools.className = 'case-tools';
  tools.innerHTML = '<span class="hintline">' + t('caseHint', { skin: esc(skin.name) }) + '</span>' +
    '<span class="occ-pill" title="Case space used"><b>' + usedCells + '</b>/' + totalCells + ' (' + occPct + '%)</span>';
  if (inv.index === 0) {
    const sortBtn = document.createElement('button'); sortBtn.className = 'sm'; sortBtn.innerHTML = ic('sort') + esc(t('sortCase'));
    sortBtn.title = 'Pack the items to the left, grouped: weapons, throwables, healing, ammo, accessories, the rest. Undo with Ctrl+Z or "Undo".';
    sortBtn.onclick = () => { sfx.move(); structural('sort', { inv: inv.index }, t('toastSorted')); };
    const addW = document.createElement('button'); addW.className = 'sm'; addW.innerHTML = ic('plus') + esc(t('addWeapon'));
    addW.onclick = () => openWeapons();
    const addI = document.createElement('button'); addI.className = 'sm pri'; addI.innerHTML = ic('plus') + esc(t('addItem'));
    addI.onclick = () => openAdd();
    tools.append(sortBtn, addW, addI);
  }
  card.append(tools, scene, inspectorWrap);
  applyLinked();
  renderInspector(inspectorWrap, inv, fits3, refreshSelection);
  holder.append(card);
  holder.style.minHeight = ''; window.scrollTo(0, keepY);
  fx.caseDrawn(cur + '|' + inv.index, foam, lid, drawn);
}

// Structured 2-row inspector panel at the bottom of the Case view (rebuilt in place when selecting items)
function renderInspector(wrap, inv, fits3, refreshSelection) {
  wrap.innerHTML = '';
  const sel = inv.items.find((i) => i.idx === ui.sel && i.slot);
  const bar = document.createElement('div'); bar.className = 'selbar';
  if (!sel) {
    bar.innerHTML = '<span class="dim">' + esc(t('caseEmptySel')) + '</span>';
    caseKeys.cur.rotate = null; caseKeys.cur.remove = null; caseKeys.cur.menu = [];
    wrap.append(bar);
    return;
  }
  const nm = itemName(sel) || 'Item #' + sel.itemId.value;
  const byGuid = new Map(inv.items.filter((x) => x.guid).map((x) => [x.guid, x]));
  let linkNote = '';
  if (sel.parts && sel.parts.length) {
    const pNames = sel.parts.map((g) => byGuid.get(g)).filter(Boolean).map((p) => itemName(p) || '#' + p.itemId.value);
    if (pNames.length) linkNote = ' · ' + t('fittedWith', { list: pNames.join(', ') });
  } else if (sel.fittedTo && byGuid.has(sel.fittedTo)) {
    const host = byGuid.get(sel.fittedTo);
    linkNote = ' · ' + t('fittedTo', { name: itemName(host) || '#' + host.itemId.value });
  }

  const topRow = document.createElement('div'); topRow.className = 'seltop';
  const info = document.createElement('div');
  const upgSum = sel.upg ? sel.upg.filter((u) => u.key !== 'excl').map((u) => u.level.value).join('/') + (sel.upg.some((u) => u.key === 'excl' && Number(u.level.value)) ? ' ★' : '') : '';
  info.innerHTML = `<div class="iname">${esc(nm)}${sel.equipped ? '<span class="badge-snap" style="margin-left:6px">' + esc(t('equipped')) + '</span>' : ''}${upgSum ? `<span class="upgsummary">${esc(upgSum)}</span>` : ''}</div><div class="dim mono" style="font-size:11px">${esc(t('cellInfo', { id: sel.itemId.value, x: sel.slot.x, y: sel.slot.y, w: sel.fp[0], h: sel.fp[1] }))}${linkNote ? '<span style="color:var(--brass)">' + esc(linkNote) + '</span>' : ''}</div>`;
  topRow.append(info);

  const show = fieldsOf(sel);
  for (const [k, labelKey] of [['count', 'colCount'], ['ammo', 'colAmmo'], ['durability', 'colDurability']]) {
    if (!show[k] || !sel[k]) continue;
    const l = document.createElement('label'); l.className = 'f'; l.style.width = '110px'; l.innerHTML = '<span>' + esc(t(labelKey)) + '</span>';
    l.append(field(sel[k], { width: '100%' })); topRow.append(l);
  }
  if (inv.index === 0 && sel.cls === 'WeaponItem' && !/Knife/.test(sel.name || '') && !(sel.upg || []).some((u) => u.key === 'dura')) {
    const l = document.createElement('label'); l.className = 'f'; l.style.width = '160px'; l.innerHTML = '<span>' + esc(t('quickSlot')) + '</span>';
    const qs = document.createElement('select'); qs.style.width = '100%';
    const on = {}; for (const x of inv.items) if (x.quick) on[x.quick] = itemName(x) || 'Item #' + x.itemId.value;
    qs.innerHTML = '<option value="0">' + esc(t('noneOpt')) + '</option>' + [1, 2, 3, 4, 5, 6, 7, 8].map((k) => '<option value="' + k + '">' + k + (on[k] && k !== sel.quick ? ' (' + esc(on[k]) + ')' : '') + '</option>').join('');
    qs.value = String(sel.quick || 0);
    qs.title = 'The key 1-8 of this weapon in the game. What is on that key now moves off it.';
    qs.onchange = () => { sfx.select(); structural('quick-slot', { idx: sel.idx, key: Number(qs.value) }, qs.value === '0' ? 'Quick slot cleared' : nm + ' is on quick slot ' + qs.value); };
    l.append(qs); topRow.append(l);
  }

  const actRow = document.createElement('div'); actRow.className = 'selacts';
  const rot = document.createElement('button'); rot.className = 'sm'; rot.innerHTML = ic('rotate') + esc(t('rotate')); rot.title = 'Key: R';
  rot.onclick = () => {
    const nd = sel.dir % 2 === 1 ? 0 : 1; const nfp = [sel.fp[1], sel.fp[0]];
    if (!fits3(sel, sel.slot.x, sel.slot.y, nfp)) { sfx.err(); toast('The rotated item does not fit here', 'err'); return; }
    sfx.rotate();
    return structural('move', { inv: inv.index, idx: sel.idx, x: sel.slot.x, y: sel.slot.y, dir: nd }, t('toastRotated'));
  };
  let fu = null, ru = null, ub = null;
  const key = inv.index + ':' + sel.idx;
  if (sel.upg) {
    ub = document.createElement('button'); ub.className = 'sm' + (ui.upg[key] ? ' on' : ''); ub.innerHTML = ic('tools') + esc(t('upgrades'));
    ub.onclick = () => { sfx.select(); ui.upg[key] = !ui.upg[key]; refreshSelection(); };
    fu = document.createElement('button'); fu.className = 'sm'; fu.innerHTML = ic('star') + esc(t('fullUpgrade'));
    fu.onclick = () => { sfx.upgrade(); structural('upgrade-all', { inv: inv.index, idx: sel.idx, level: 4 }, 'Weapon fully upgraded'); };
    ru = document.createElement('button'); ru.className = 'sm ghost'; ru.innerHTML = ic('undo') + esc(t('resetUpgrades'));
    ru.onclick = () => { sfx.select(); structural('upgrade-all', { inv: inv.index, idx: sel.idx, level: 0 }, 'Upgrades reset'); };
  }
  const sb = inv.index === 0 && canStore(sel) && data.storage ? document.createElement('button') : null;
  if (sb) { sb.className = 'sm'; sb.innerHTML = ic('export') + esc(t('toStorage')); sb.onclick = () => { sfx.move(); ui.sel = null; return structural('to-storage', { idx: sel.idx }, nm + ' is in the storage now'); }; }
  let eqb = null;
  if (inv.index === 0 && sel.cls === 'WeaponItem' && data.equipped) {
    const isKnife = /Knife/.test(sel.name || '') || (sel.upg || []).some((u) => u.key === 'dura');
    const eqSlot = isKnife ? 1 : 0;
    eqb = document.createElement('button'); eqb.className = 'sm' + (sel.equipped ? ' on' : '');
    eqb.innerHTML = ic('weapon') + esc(sel.equipped ? t('unequipBtn') : t('equipBtn'));
    eqb.onclick = () => { if (typeof equipWeaponDo === 'function') equipWeaponDo(eqSlot, sel.equipped ? -1 : sel.idx); };
  }
  const dup = document.createElement('button'); dup.className = 'sm'; dup.innerHTML = ic('copy') + esc(t('copy'));
  dup.onclick = () => { sfx.select(); structural('dup', { inv: inv.index, idx: sel.idx }, 'Copy created'); };
  if (UNIQUE.includes(sel.cat)) { dup.disabled = true; dup.title = 'There is only one of these in the game: it cannot be copied'; }
  const del = document.createElement('button'); del.className = 'sm danger'; del.innerHTML = ic('trash') + esc(t('del')); del.title = 'Key: Delete';
  del.onclick = async () => { if (await confirmDelete(sel, nm)) { sfx.move(); ui.sel = null; return structural('remove', { inv: inv.index, idx: sel.idx }, 'Removed'); } };

  actRow.append(rot, ...(eqb ? [eqb] : []), ...(ub ? [ub, fu, ru] : []), ...(sb ? [sb] : []), dup, del);
  actRow.append(Object.assign(document.createElement('span'), { className: 'keys', textContent: t('caseKeysHint') }));
  bar.append(topRow, actRow);
  wrap.append(bar);

  caseKeys.cur.rotate = rot.onclick; caseKeys.cur.remove = del.onclick;
  caseKeys.cur.menu = [rot, fu, ru, ub, sb, dup, del].filter(Boolean);

  if ((sel.upg && ui.upg[key]) || (sel.sockets && sel.sockets.length)) {
    const tbl = document.createElement('table'); tbl.className = 'selmore';
    if (sel.upg && ui.upg[key]) tbl.append(upgRow(inv, sel));
    if (sel.sockets && sel.sockets.length) tbl.append(gemRow(inv, sel));
    wrap.append(tbl);
  }
}

// a small menu at the mouse with the buttons of the selected item (they keep their own actions and disabled state)
function caseMenu(x, y, title, buttons) {
  closeCaseMenu();
  const m = document.createElement('div'); m.className = 'ctxmenu'; m.id = 'ctxmenu';
  m.innerHTML = '<div class="ctxt">' + esc(title) + '</div>';
  for (const b of buttons) {
    const i = document.createElement('button'); i.innerHTML = b.innerHTML; i.disabled = b.disabled; i.title = b.title || '';
    if (b.classList.contains('danger')) i.className = 'danger';
    i.onclick = () => { closeCaseMenu(); b.click(); }; m.append(i);
  }
  document.body.append(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 4)) + 'px'; m.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 4)) + 'px';
  setTimeout(() => { addEventListener('pointerdown', ctxAway, true); addEventListener('keydown', ctxKey, true); addEventListener('scroll', closeCaseMenu, true); addEventListener('blur', closeCaseMenu); });
}
function ctxAway(e) { if (!e.target.closest('#ctxmenu')) closeCaseMenu(); }
function ctxKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closeCaseMenu(); } }
function closeCaseMenu() {
  const m = document.getElementById('ctxmenu'); if (m) m.remove();
  removeEventListener('pointerdown', ctxAway, true); removeEventListener('keydown', ctxKey, true); removeEventListener('scroll', closeCaseMenu, true); removeEventListener('blur', closeCaseMenu);
}
