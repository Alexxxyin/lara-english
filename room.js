// 我的房間：佈置家具、小魚乾商店、MOJO 盲盒、公仔展示架（2026-12 加）
// 畫面由 app.js 的 route() 呼叫 LaraRoom.page()；共用的東西從 window.LaraApp 拿。
(function () {
  'use strict';
  let D = null; // data/room.json
  const A = () => window.LaraApp;
  const IMG = id => `img/myroom/${id}.webp`;

  // ---------- 房間裡每個位置（座標是 900x600 的房間圖上的 px，會換成 %） ----------
  // cx：水平中心；top 或 bottom：上緣或下緣；h：高度
  const SLOTS = {
    wall: { name: '壁紙' },
    floor: { name: '地板' },
    window: { name: '窗戶', cx: 400, top: 46, h: 200 },
    view: { name: '窗外景色' },
    curtain: { name: '窗簾', cx: 400, top: 30, h: 236 },
    lamp: { name: '燈', cx: 245, top: 0, h: 100 },
    walldeco1: { name: '牆上裝飾（左）', list: 'walldeco', cx: 120, top: 60, h: 100 },
    walldeco2: { name: '牆上裝飾（右）', list: 'walldeco', cx: 640, top: 34, h: 90 },
    bed: { name: '床', cx: 170, bottom: 548, h: 230 },
    cabinet: { name: '櫃子', cx: 805, bottom: 530, h: 310 },
    table: { name: '小桌子', cx: 640, bottom: 532, h: 120 },
    deco1: { name: '桌上擺設（左）', list: 'deco', cx: 612, bottom: 420, h: 70 },
    deco2: { name: '桌上擺設（右）', list: 'deco', cx: 672, bottom: 420, h: 70 },
    rug: { name: '地毯', cx: 450, bottom: 592, h: 86 },
    plant: { name: '盆栽', cx: 335, bottom: 560, h: 130 },
    catbed: { name: '貓窩', cx: 585, bottom: 588, h: 84 }
  };
  const ORDER = ['wall', 'floor', 'window', 'curtain', 'lamp', 'walldeco1', 'walldeco2', 'bed', 'cabinet', 'table', 'deco1', 'deco2', 'rug', 'plant', 'catbed'];
  // 個別東西的大小微調（有些東西天生比較扁或比較寬）
  const SIZE = { 'string-lights': { top: 4, h: 56, cx: 400 }, chandelier: { h: 120 }, blinds: { top: 46, h: 150 }, futon: { h: 120 }, 'bunk-bed': { h: 290 }, 'canopy-bed': { h: 280 }, 'cloud-bed': { h: 170 }, 'single-bed': { h: 190 },
    'round-table': { h: 130 }, painting: { h: 96 }, poster: { h: 120 }, wreath: { h: 110 }, 'wall-clock': { h: 96 }, 'striped-rug': { h: 70 }, 'cardboard-box': { h: 80 }, 'cat-house': { h: 120 }, 'cat-cushion': { h: 70 } };
  const SHELF = { cx: 625, top: 168, w: 200 }; // 公仔展示架
  const DEFAULT = { wall: 'plain-wallpaper', floor: 'wooden-floor', window: 'square-window', view: 'garden-view', curtain: 'white-curtain', lamp: 'pendant-lamp', bed: 'single-bed', cabinet: 'wardrobe', table: 'bedside-table', catbed: 'cardboard-box' };

  function R() {
    const S = A().S;
    if (!S.myroom) S.myroom = { own: [], eq: {}, figs: [], shelf: [] };
    const r = S.myroom;
    D.items.filter(i => i.free).forEach(i => { if (!r.own.includes(i.id)) r.own.push(i.id); });
    Object.keys(DEFAULT).forEach(k => { if (!(k in r.eq)) r.eq[k] = DEFAULT[k]; });
    return r;
  }
  const item = id => D.items.find(i => i.id === id) || D.figures.find(i => i.id === id);
  const pct = (v, of) => (v / of * 100).toFixed(2) + '%';

  // 很熟的字（錯題本「已經很熟」：box ≥ 4）
  function box4() { const S = A().S, W = A().WORDS; return Object.keys(W).filter(f => S.words[f] && S.words[f].box >= 4).length; }
  // 一章的每個字都到過很熟
  function chapterDone(no) { const S = A().S; const L = A().chUnits(no); if (!L.length) return null; return L.every(u => u.words.every(w => { const x = S.words[w.f]; return x && Math.max(x.best || 0, x.box) >= 4; })); }
  function needText(n) { if (n.box4) return `很熟 ${n.box4} 個字解鎖`; if (n.ch) return chapterDone(n.ch) === null ? `第 ${n.ch} 章上線後解鎖` : `學完第 ${n.ch} 章解鎖`; return ''; }
  function needMet(n) { if (n.box4) return box4() >= n.box4; if (n.ch) return chapterDone(n.ch) === true; return false; }
  // 學到就送：檢查一次，送過的放進 own（之後掉級也不收回）；回傳這次新送的
  function grantUnlocks() {
    const r = R(), got = [];
    D.items.filter(i => i.need && !r.own.includes(i.id) && needMet(i.need)).forEach(i => { r.own.push(i.id); got.push(i); });
    D.figures.filter(f => f.need && f.ready !== false && !r.figs.includes(f.id) && needMet(f.need) && hasImg(f.id)).forEach(f => { r.figs.push(f.id); if (r.shelf.length < 6) r.shelf.push(f.id); got.push(f); });
    if (got.length) A().save();
    return got;
  }
  const READY = new Set();
  function hasImg(id) { return READY.has(id); }

  // ---------- 畫房間 ----------
  function place(id, slot) {
    const s = Object.assign({}, SLOTS[slot], SIZE[id] || {});
    const st = [`left:${pct(s.cx, 900)}`, `height:${pct(s.h, 600)}`];
    st.push(s.top != null ? `top:${pct(s.top, 600)}` : `bottom:${pct(600 - s.bottom, 600)}`);
    return st.join(';');
  }
  // 房間的圖層（給房間頁、結算畫面、收藏頁共用）。tap=true 時每件東西都能點
  function layers(tap, edit) {
    const r = R(), eq = r.eq, h = [];
    h.push(`<img class="mr-wall" src="${IMG(eq.wall)}" alt="">`, `<img class="mr-floor" src="${IMG(eq.floor)}" alt="">`, '<i class="mr-base"></i>');
    if (eq.window) {
      const win = eq.window;
      h.push(`<div class="mr-win" style="${place(win, 'window')}"><img class="mr-win-frame" src="${IMG(win)}" alt=""><span class="mr-view" style="-webkit-mask-image:url(img/myroom/${win}-mask.png);mask-image:url(img/myroom/${win}-mask.png);background-image:url(${IMG(eq.view)})"></span><img class="mr-win-frame top" src="${IMG(win)}" alt=""></div>`);
    }
    ORDER.forEach(slot => {
      if (slot === 'wall' || slot === 'floor' || slot === 'window') return;
      const id = eq[slot];
      if (id) h.push(`<img class="mr-it${tap ? ' tap' : ''}" data-it="${id}" data-slot="${slot}" style="${place(id, slot)}" src="${IMG(id)}" alt="">`);
      if (edit && (SLOTS[slot].cx != null)) h.push(`<button class="mr-slot${id ? '' : ' empty'}" data-edit="${slot}" style="${place(id || '', slot)}"><span>${SLOTS[slot].name}</span></button>`);
    });
    if (edit) { h.push(`<button class="mr-slot wide" data-edit="wall" style="left:50%;top:1%;height:7%"><span>壁紙／窗外</span></button>`, `<button class="mr-slot wide" data-edit="floor" style="left:50%;bottom:1%;height:7%"><span>地板</span></button>`); }
    if (r.figs.length) {
      const L = r.shelf.filter(id => r.figs.includes(id)).slice(0, 6);
      h.push(`<div class="mr-shelf" style="left:${pct(SHELF.cx, 900)};top:${pct(SHELF.top, 600)};width:${pct(SHELF.w, 900)}">
        <div class="mr-figs">${L.map(id => `<img class="${tap ? 'tap' : ''}" data-it="${id}" src="${IMG(id)}" alt="">`).join('')}</div>
        <img class="mr-shelf-board" src="${IMG('figure-shelf')}" alt=""></div>`);
    }
    return h.join('');
  }

  // ---------- 單字小卡 ----------
  function wordCard(id) {
    const it = item(id); if (!it) return;
    const m = sheet(`
      <div class="mr-word"><img src="${IMG(id)}" alt=""><div><b>${A().esc(it.en)}</b><span class="kk">${A().esc(it.kk || '')}<span class="pos-tag">${A().esc(it.pos)}</span></span><span class="zh">${A().esc(it.zh)}</span></div></div>
      <div class="pair"><button class="btn" data-play>播放</button><button class="btn ghost" data-slow>慢速</button></div>
      ${it.slot ? `<button class="btn ghost" data-change style="width:100%">換一個${A().esc(slotOf(id) ? SLOTS[slotOf(id)].name : '')}</button>` : ''}`);
    m.querySelector('[data-play]').onclick = () => A().say(it.en, false, true);
    m.querySelector('[data-slow]').onclick = () => A().say(it.en, true, true);
    const c = m.querySelector('[data-change]'); if (c) c.onclick = () => { close(m); chooser(slotOf(id)); };
    A().say(it.en, false, true);
  }
  function slotOf(id) { const eq = R().eq; return Object.keys(eq).find(k => eq[k] === id); }
  function sheet(html) {
    const m = document.createElement('div'); m.className = 'mr-sheet-bg';
    m.innerHTML = `<div class="mr-sheet"><i class="grab"></i>${html}<button class="btn ghost mr-close" style="width:100%">關閉</button></div>`;
    document.body.appendChild(m);
    m.onclick = e => { if (e.target === m) close(m); };
    m.querySelector('.mr-close').onclick = () => close(m);
    return m;
  }
  function close(m) { m.remove(); }

  // ---------- 換家具 ----------
  function listFor(slot) { const k = SLOTS[slot].list || slot; return D.items.filter(i => i.slot === k); }
  function chooser(slot) {
    if (slot === 'wall') return chooserMulti([['wall', '壁紙'], ['view', '窗外景色']]);
    const r = R(), cur = r.eq[slot], optional = !DEFAULT[slot];
    const L = listFor(slot);
    const m = sheet(`<h3 class="mr-h">換${A().esc(SLOTS[slot].name)}</h3>
      <div class="mr-grid">${optional ? `<button class="mr-opt${!cur ? ' on' : ''}" data-pick=""><span class="mr-none">不放</span><small>${!cur ? '使用中' : '&nbsp;'}</small></button>` : ''}
      ${L.map(i => optHtml(i, cur === i.id || (SLOTS[slot].list && cur === i.id))).join('')}</div>`);
    bindOpts(m, slot);
  }
  function chooserMulti(pairs) {
    const r = R();
    const m = sheet(pairs.map(([slot, name]) => `<h3 class="mr-h">${name}</h3><div class="mr-grid" data-for="${slot}">${listFor(slot).map(i => optHtml(i, r.eq[slot] === i.id)).join('')}</div>`).join(''));
    m.querySelectorAll('[data-for]').forEach(g => bindOpts(m, g.dataset.for, g));
  }
  function optHtml(i, on) {
    const r = R(), own = r.own.includes(i.id);
    const tag = on ? '使用中' : own ? '已擁有' : i.need ? needText(i.need) : `${i.price} 隻`;
    const lock = !own && i.need;
    return `<button class="mr-opt${on ? ' on' : ''}${lock ? ' lock' : ''}" data-pick="${i.id}"><img src="${IMG(i.id)}" alt=""><b>${A().esc(i.zh)}</b><small>${A().esc(tag)}</small></button>`;
  }
  function bindOpts(m, slot, root) {
    (root || m).querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
      const id = b.dataset.pick, r = R();
      if (!id) { delete r.eq[slot]; A().save(); close(m); return refresh(); }
      const it = item(id);
      if (r.own.includes(id)) { putOn(slot, id); close(m); refresh(); A().say(it.en, false, true); return; }
      if (it.need) return A().toast(needText(it.need));
      close(m); buy(it, slot);
    });
  }
  // 牆上／桌上兩格選同一件時，另一格清掉
  function putOn(slot, id) {
    const r = R();
    Object.keys(r.eq).forEach(k => { if (k !== slot && r.eq[k] === id && SLOTS[k].list) delete r.eq[k]; });
    r.eq[slot] = id; A().save();
  }

  // ---------- 買東西 ----------
  function goalLine(after) {
    const g = A().myGoal(after);
    return g ? `<div class="mr-row muted"><span>我的目標：${A().esc(g.name)}</span><span>${after >= g.cost ? '夠換了' : '還差 ' + (g.cost - after) + ' 隻'}</span></div>` : '';
  }
  function buy(it, slot) {
    const S = A().S, after = S.fish - it.price, ok = after >= 0;
    const m = sheet(`
      <div class="mr-buy"><img src="${IMG(it.id)}" alt=""><b>${A().esc(it.en)}</b><span class="muted">${A().esc(it.kk || '')}　${A().esc(it.zh)}</span></div>
      <div class="mr-box">
        <div class="mr-row"><span>價錢</span><b class="pink">${it.price} 隻小魚乾</b></div>
        ${ok ? `<div class="mr-row"><span>買了之後還剩</span><b>${after} 隻</b></div>${goalLine(after)}` : `<div class="mr-row"><span>還差</span><b class="pink">${-after} 隻</b></div>`}
      </div>
      <div class="pair"><button class="btn ghost" data-no>再想想</button><button class="btn" data-yes ${ok ? '' : 'disabled'}>${ok ? '買下來' : '小魚乾不夠'}</button></div>`);
    m.querySelector('.mr-close').remove();
    m.querySelector('[data-no]').onclick = () => close(m);
    m.querySelector('[data-yes]').onclick = () => {
      if (!ok) return;
      const r = R(); S.fish -= it.price; r.own.push(it.id); (r.bought = r.bought || []).push({ id: it.id, t: Date.now() });
      if (slot) putOn(slot, it.id); A().save();
      close(m); A().snd('complete'); setTimeout(() => A().snd('fish'), 600);
      refresh(); A().toast(`買好了！${it.zh} 放進房間了`);
      setTimeout(() => A().say(it.en, false, true), 300);
    };
  }

  // ---------- 盲盒 ----------
  function seriesOf(no) { return D.figures.filter(f => f.series === no); }
  function currentSeries() {
    const r = R();
    return D.series.find(s => s.ready && seriesOf(s.no).some(f => !r.figs.includes(f.id))) || null;
  }
  function draw() {
    const S = A().S, r = R(), s = currentSeries();
    if (!s) return A().toast('下一彈還在準備中，敬請期待');
    if (S.fish < D.price) return A().toast(`小魚乾不夠，還差 ${D.price - S.fish} 隻`);
    const left = seriesOf(s.no).filter(f => !r.figs.includes(f.id));
    const f = left[Math.floor(Math.random() * left.length)];
    S.fish -= D.price; r.figs.push(f.id); if (r.shelf.length < 6) r.shelf.push(f.id); A().save();
    const m = document.createElement('div'); m.className = 'mr-open';
    m.innerHTML = `<div class="mr-open-card"><div class="mr-box-anim"><img class="mr-bx" src="${IMG('blind-box')}" alt=""><img class="mr-fig" src="${IMG(f.id)}" alt=""></div>
      <div class="mr-open-txt"><b>${A().esc(f.zh)}</b><span>${A().esc(f.en)}　${A().esc(f.kk)}</span><small>第 ${s.no} 彈「${A().esc(s.name)}」${seriesOf(s.no).filter(x => r.figs.includes(x.id)).length} / ${seriesOf(s.no).length}</small></div>
      <button class="btn" style="width:100%">${r.shelf.includes(f.id) ? '放上展示架了！' : '好'}</button></div>`;
    document.body.appendChild(m);
    A().snd('correct');
    setTimeout(() => { m.classList.add('opened'); A().snd('complete'); setTimeout(() => A().snd('fish'), 500); A().say(f.en, false, true); }, 1300);
    m.querySelector('button').onclick = () => { m.remove(); refresh(); };
  }

  // ---------- 頁面 ----------
  let tab = 'room', editing = false;
  function refresh() { page(tab); }
  function page(t) {
    if (!D) return load().then(() => page(t));
    tab = t || 'room';
    const S = A().S, r = R(), got = grantUnlocks();
    const tabs = [['room', '我的房間'], ['shop', '商店'], ['box', '盲盒'], ['figs', '公仔櫃']];
    let body = '';
    if (tab === 'room') {
      body = `
        <div class="mr-room${editing ? ' editing' : ''}" id="mrRoom">${layers(!editing, editing)}<div class="mr-cat" id="mrCat"></div></div>
        <p class="muted" style="font-size:12px;text-align:center">${editing ? '點虛線框就能換；換好按「完成」' : '點房間裡的東西，看它的英文'}</p>
        <div class="pair"><button class="btn${editing ? '' : ' ghost'}" id="mrEdit">${editing ? '完成' : '佈置'}</button><button class="btn ghost" data-go="#room/shop">商店</button></div>
        <div class="mr-stats card"><span>家具單字 <b>${r.own.filter(id => !item(id).free).length}</b> / ${D.items.filter(i => !i.free).length}</span><span>公仔 <b>${r.figs.length}</b> / ${D.figures.length}</span><span>很熟 <b>${box4()}</b> 個字</span></div>
        ${S.room === 'my' ? '' : `<button class="btn ghost" id="mrUse" style="width:100%">把我的房間用在結算畫面</button>`}
        <div class="collect-head"><b>我的收藏</b><span>碗、單字圖鑑、貓咪動作、房間背景都在這裡</span></div>
        <div class="mr-links"><button data-go="#collect/bowl">我的碗</button><button data-go="#collect/words">單字圖鑑</button><button data-go="#collect/cats">貓咪動作</button><button data-go="#collect/rooms">房間背景</button></div>`;
    } else if (tab === 'shop') {
      const groups = [['房間', ['wall', 'floor', 'window', 'view', 'curtain', 'lamp']], ['家具', ['bed', 'cabinet', 'table', 'catbed']], ['擺設', ['deco', 'walldeco', 'rug', 'plant']]];
      const NAMES = { wall: '壁紙', floor: '地板', window: '窗戶', view: '窗外景色', curtain: '窗簾', lamp: '燈', bed: '床', cabinet: '櫃子', table: '小桌子', catbed: '貓窩', deco: '桌上擺設', walldeco: '牆上裝飾', rug: '地毯', plant: '盆栽' };
      body = `<p class="muted" style="font-size:13px">買了會直接放進房間，每一件都是英文單字。</p>` + groups.map(([g, ks]) => `<div class="collect-ch">${g}</div>` + ks.map(k => `
        <div class="card"><div class="collect-unit"><b>${NAMES[k]}</b></div><div class="mr-grid">${D.items.filter(i => i.slot === k && !i.free).map(i => shopCard(i)).join('')}</div></div>`).join('')).join('');
    } else if (tab === 'box') {
      const s = currentSeries();
      body = `
        <div class="card mr-boxcard"><img src="${IMG('blind-box')}" alt=""><div><b>${s ? `第 ${s.no} 彈「${A().esc(s.name)}」` : '目前的盲盒都抽完了'}</b><span class="muted">${s ? `一次 ${D.price} 隻小魚乾，抽到的一定是還沒有的` : '下一彈還在準備中'}</span></div></div>
        <button class="btn" id="mrDraw" style="width:100%" ${s && S.fish >= D.price ? '' : 'disabled'}>${s ? (S.fish >= D.price ? `抽一個（${D.price} 隻）` : `還差 ${D.price - S.fish} 隻`) : '敬請期待'}</button>
        ${D.series.map(se => { const L = seriesOf(se.no), n = L.filter(f => r.figs.includes(f.id)).length; return `
          <div class="card"><div class="collect-unit"><b>第 ${se.no} 彈 ${A().esc(se.name)}</b><span>${se.ready ? `${n} / ${L.length}` : '即將推出'}</span></div>
          <div class="mr-figgrid">${L.map(f => figCell(f)).join('')}</div></div>`; }).join('')}
        <div class="card"><div class="collect-unit"><b>特別款（學習解鎖，不用抽）</b></div><div class="mr-figgrid">${seriesOf(0).map(f => figCell(f, true)).join('')}</div></div>`;
    } else {
      const own = D.figures.filter(f => r.figs.includes(f.id));
      body = `<div class="collect-head"><b>已收集 ${own.length} / ${D.figures.length}</b><span>點公仔可以放上或拿下展示架（最多 6 隻），長按看英文</span></div>
        <div class="card"><div class="mr-figgrid big">${own.map(f => `<button class="mr-fc on${r.shelf.includes(f.id) ? ' shelf' : ''}" data-shelf="${f.id}"><img src="${IMG(f.id)}" alt=""><b>${A().esc(f.zh)}</b><small>${r.shelf.includes(f.id) ? '在展示架上' : '&nbsp;'}</small></button>`).join('') || '<p class="muted">還沒有公仔，去「盲盒」抽一個吧</p>'}</div></div>`;
    }
    A().render(`
      <div class="hello"><h1 style="font-size:24px;font-weight:900">房間</h1><span class="pill purple fish-pill" data-fish><img src="img/fish/fish.webp" alt="">小魚乾 <span data-count="${S.fish}">${S.fish}</span></span></div>
      <div class="seg collect-tabs">${tabs.map(([id, n]) => `<button data-mtab="${id}" class="${tab === id ? 'on' : ''}">${n}</button>`).join('')}</div>
      ${body}`, 'collect');
    const v = document.getElementById('view');
    v.querySelectorAll('[data-mtab]').forEach(b => b.onclick = () => { editing = false; location.hash = b.dataset.mtab === 'room' ? '#room' : '#room/' + b.dataset.mtab; });
    v.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { location.hash = b.dataset.go; });
    v.querySelectorAll('.tap[data-it]').forEach(b => b.onclick = () => wordCard(b.dataset.it));
    v.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => chooser(b.dataset.edit));
    const e = v.querySelector('#mrEdit'); if (e) e.onclick = () => { editing = !editing; refresh(); };
    const u = v.querySelector('#mrUse'); if (u) u.onclick = () => { S.room = 'my'; A().save(); A().toast('結算畫面會用妳的房間'); refresh(); };
    const c = v.querySelector('#mrCat'); if (c) A().addCat(c);
    v.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const it = item(b.dataset.buy); if (R().own.includes(it.id)) { const sl = it.slot === 'deco' ? 'deco1' : it.slot === 'walldeco' ? 'walldeco1' : it.slot; putOn(sl, it.id); A().toast('放進房間了'); return refresh(); } if (it.need) return A().toast(needText(it.need)); buy(it, it.slot === 'deco' ? 'deco1' : it.slot === 'walldeco' ? 'walldeco1' : it.slot); });
    v.querySelectorAll('[data-fig]').forEach(b => b.onclick = () => { const f = item(b.dataset.fig); if (r.figs.includes(f.id)) wordCard(f.id); else A().toast(f.need ? needText(f.need) : '抽盲盒才會拿到喔'); });
    v.querySelectorAll('[data-shelf]').forEach(b => {
      let t = null;
      b.onpointerdown = () => { t = setTimeout(() => { t = 'long'; wordCard(b.dataset.shelf); }, 550); };
      b.onpointerup = b.onpointerleave = () => { if (t && t !== 'long') clearTimeout(t); };
      b.onclick = () => { if (t === 'long') { t = null; return; } const id = b.dataset.shelf, L = r.shelf; const i = L.indexOf(id); if (i >= 0) L.splice(i, 1); else { if (L.length >= 6) return A().toast('展示架最多放 6 隻，先拿下一隻'); L.push(id); } A().save(); refresh(); };
    });
    const d = v.querySelector('#mrDraw'); if (d) d.onclick = draw;
    if (got.length) setTimeout(() => A().toast('學習解鎖：' + got.map(x => x.zh).join('、')), 400);
  }
  function shopCard(i) {
    const r = R(), own = r.own.includes(i.id), on = Object.values(r.eq).includes(i.id);
    return `<button class="mr-opt${on ? ' on' : ''}${!own && i.need ? ' lock' : ''}" data-buy="${i.id}"><img src="${IMG(i.id)}" alt=""><b>${A().esc(i.en)}</b><span class="zh">${A().esc(i.zh)}</span><small>${on ? '使用中' : own ? '已擁有，點一下放進房間' : i.need ? needText(i.need) : i.price + ' 隻'}</small></button>`;
  }
  function figCell(f, special) {
    const r = R(), on = r.figs.includes(f.id), ok = hasImg(f.id);
    return `<button class="mr-fc${on ? ' on' : ''}" data-fig="${f.id}">${ok ? `<img src="${IMG(f.id)}" alt="">` : '<span class="mr-q">？</span>'}<b>${on ? A().esc(f.zh) : '？？？'}</b>${special && !on ? `<small>${needText(f.need)}</small>` : ''}</button>`;
  }

  function load() {
    return fetch('data/room.json?v=' + A().APP_VERSION).then(r => r.json()).then(j => {
      D = j;
      // 有畫好的圖才算數（還沒畫的公仔顯示「？」）
      return fetch('img/myroom/list.json?v=' + A().APP_VERSION).then(r => r.json()).then(L => { L.forEach(x => READY.add(x)); }).catch(() => {});
    });
  }
  window.LaraRoom = { page, layers: () => (D ? layers(false, false) : ''), load, ready: () => !!D, box4: () => box4() };
})();
