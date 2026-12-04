// 我的房間：佈置家具、小魚乾商店、MOJO 盲盒、公仔櫃（2026-12 加）
// 畫面由 app.js 的 route() 呼叫 LaraRoom.page()；共用的東西從 window.LaraApp 拿。
(function () {
  'use strict';
  let D = null; // data/room.json
  const A = () => window.LaraApp;
  const IMG = id => `img/myroom/${id}.webp`;
  const esc = s => A().esc(s);

  // ---------- 房間裡每個位置（900x600 的房間上的 px，會換成 %）----------
  // 牆 0～330、地板 330～600。靠牆的家具底部貼著牆角線、畫小一點；前面的東西放低、畫大一點，才有前後的空間感。
  // cx：水平中心；top 或 bottom：上緣或下緣；h：高度；sh：腳下影子的寬度（沒有就不畫影子）
  const WALL_H = 330;
  const SLOTS = {
    window: { cx: 400, top: 48, h: 185 },
    curtain: { cx: 400, top: 34, h: 212 },
    lamp: { cx: 668, top: 0, h: 86 },
    walldeco: { cx: 585, top: 108, h: 84 }, // 床上方的牆讓給公仔層架（Alex 2026-12-01），牆上裝飾移到窗戶右邊
    cabinet: { cx: 770, bottom: 362, h: 262, sh: 170 }, // 2026-12-03 往左一點（Alex：聖誕樹、壁爐也放這格）
    table: { cx: 766, bottom: 546, h: 120, sh: 140 }, // 2026-12-03 小桌從靠牆搬到紙箱右邊、櫃子前面（Alex：桌子矮，擋到聖誕樹也沒關係）
    deco: { cx: 766, bottom: 450, h: 68 }, // 桌上擺設跟著小桌走（實際高度看 geo() 依桌子算）
    plant: { cx: 548, bottom: 358, h: 96 },
    cattree: { cx: 612, bottom: 362, h: 140 }, // 貓跳台放在原本單獨那盆盆栽的位置、衣櫃左邊（Alex 2026-12-03）；畫成只有兩層的矮款（不是整個縮小），頂端在牆上裝飾（底 192）下面，不擋到畫 // 盆栽下面不畫陰影（Alex 2026-12-03：不要盆栽下面那圈咖啡色）
    rug: { cx: 200, bottom: 505, h: 128 }, // 床拿掉了，原本床的位置改放地毯，三花貓會自己走去上面休息（Alex 2026-12-02）
    pillow: { cx: 842, bottom: 398, h: 104 }, // 抱枕放衣櫃右邊（Alex 2026-12-04，集點卡送的）
    catbed: { cx: 470, bottom: 548, h: 140, sh: 210 } // 貓窩在房間中間偏後，三花貓坐在裡面（Alex 2026-12-02）
  };
  // 貓窩：前片疊在貓咪前面（紙箱、坐墊切下半、貓屋挖掉門洞）。cut＝前片從圖的多高開始（比例），cat＝貓咪大小（貓窩寬的幾倍）、feet＝貓腳在貓窩的多高（比例）
  // rim＝箱口（前片上緣）在圖的多高：跳進跳出時貓咪的腳要高過這裡才換前後層（Alex 2026-12-03：跳進跳出破圖，要 0.1 秒逐格看）
  // behind：前片是整個屋子（貓屋），貓咪從屋子後面繞進門洞，整段跳都在前片後面，起跳和落地的地方離屋子遠一點不重疊
  const NEST = { 'cardboard-box': { h: 158, head: 0.02, rim: 0.405 }, 'cat-cushion': { h: 146, head: 0.08, rim: 0.551 }, 'cat-house': { h: 250, head: 0.53, clip: 0.895, behind: true }, 'gift-box': { h: 150, head: 0.04, dx: -44, side: -1, rim: 0.363 },
    // 聖誕帽：帽子形的小窩，前片挖掉帽洞，貓咪坐在洞裡（跟貓屋一樣從後面進出）；雪橇：前片＝整台雪橇去掉坐墊，只從左邊（前端低）進出，右邊椅背太高
    'santa-hat-bed': { h: 215, head: 0.284, dx: -23, behind: true }, 'sleigh-bed': { h: 140, head: -0.264, dx: 2, side: -1, rim: 0.2 } }; // 禮物盒：盒子在圖的左邊，蓋子在右邊，貓咪坐左邊的盒子裡；side：-1＝一律從左邊跳進跳出（從右邊會穿過蓋子，看起來被切掉，Alex 2026-12-03） // 貓屋：貓咪在門洞後面，只露出頭，身體被屋子擋住（clip＝屋身底部）
  // 貓咪玩具：買了幾個就擺幾個，圍在貓咪旁邊的地板上（Alex 2026-12-02）
  // 2026-12-03 小桌搬到右前方，右邊兩個位置拿掉，只留左邊兩個（Alex：玩具可以有很多種，自己挑哪兩個擺出來）
  const TOYPOS = [{ cx: 255, bottom: 592 }, { cx: 110, bottom: 575 }]; // 離貓窩遠一點，貓窩前面留一條走道
  // 個別東西的大小微調（有些東西天生比較扁或比較高）
  const SIZE = { 'cardboard-box': { h: 158 }, 'cat-cushion': { h: 146 }, 'cat-house': { h: 250, sh: 260 }, 'toy-yarn': { h: 46 }, 'toy-wand': { h: 52 }, 'toy-fish': { h: 54 }, 'toy-blanket': { h: 50 }, 'string-lights': { cx: 400, top: 6, h: 48 }, chandelier: { h: 100 }, blinds: { top: 48, h: 140 }, futon: { h: 112, sh: 300 }, 'bunk-bed': { h: 262 }, 'canopy-bed': { h: 250 }, 'cloud-bed': { h: 160 },
    'round-table': { h: 132 }, painting: { h: 80 }, poster: { h: 100 }, wreath: { h: 96 }, 'wall-clock': { h: 84 }, 'striped-rug': { h: 114 }, cactus: { h: 84 }, dresser: { h: 230 },
    // 聖誕節專區（2026-12-03）
    'classic-tree': { h: 280, sh: 190 }, 'snowy-tree': { h: 280, sh: 190 }, 'candy-tree': { h: 280, sh: 190 },
    'brick-fireplace': { h: 210, sh: 230 }, 'stone-fireplace': { h: 210, sh: 230 }, 'wooden-fireplace': { h: 210, sh: 230 },
    'tablecloth-table': { h: 128 }, 'christmas-lights': { cx: 400, top: 6, h: 44 }, 'star-lamp': { h: 100 },
    'christmas-wreath': { h: 92 }, stocking: { h: 92 }, mistletoe: { h: 92 }, 'snowflake-rug': { h: 120 }, 'gift-box': { h: 150, sh: 230 },
    'santa-hat-bed': { h: 215, sh: 250 }, 'sleigh-bed': { h: 140, sh: 210 }, 'bell-lamp': { h: 100 }, 'log-table': { h: 110 }, 'candy-cane-table': { h: 118 },
    'christmas-tree-rug': { h: 112 }, 'gingerbread-rug': { h: 112 }, // 這兩塊畫成立著的，圖已經壓扁成鋪在地上
    'toy-bell-ball': { h: 44 }, 'toy-candy-cane': { h: 54 }, 'toy-gingerbread': { h: 50 }, 'toy-xmas-blanket': { h: 50 } };
  // 桌面在桌子圖的多高（從底往上算的比例），桌上擺設放在桌面上
  const TABLE_TOP = { 'bedside-table': 0.92, 'round-table': 0.96, 'tablecloth-table': 0.86, 'log-table': 0.68, 'candy-cane-table': 0.9 };
  // 公仔櫃下面的地上放兩組盆栽，一組 3 個同款，兩組可以選不同款（Alex 2026-12-03）：plant2＝左組、plant3＝右組，選的是「盆栽」那一類的東西，大小跟原本的盆栽一樣、站在同一條線上
  const PGROUP = { plant2: [64, 128, 192], plant3: [296, 360, 424] }, SRC = { plant2: 'plant', plant3: 'plant' }, srcSlot = k => SRC[k] || k;
  const SHOP_ONLY = { plant: 1, pot: 1 }, useSlot = k => SHOP_ONLY[k] ? 'plant2' : k; // 盆栽、花盆圖案只在商店買，房間裡在「盆栽左組／右組」裡面選
  const POTKEY = { plant2: 'pot2', plant3: 'pot3' }; // 花盆圖案每一組各自選（Alex 2026-12-03：不然不知道換的是左邊還右邊）
  const POTABLE = new Set(['potted-plant', 'cactus']); // 可以換花盆的盆栽（聖誕盆栽的盆子固定）
  const putSlot = it => it.slot === 'pot' ? (!R().eq.pot2 ? 'pot2' : !R().eq.pot3 ? 'pot3' : 'pot2') : it.slot !== 'plant' ? it.slot : !R().eq.plant2 ? 'plant2' : !R().eq.plant3 ? 'plant3' : 'plant2'; // 買了（或在商店點已經有的）盆栽：先放空的那一組 // 盆栽只在商店買，房間裡放在左組、右組（單獨一盆拿掉了）
  const DRAW = ['rug', 'curtain', 'lamp', 'walldeco', 'cattree', 'figshelf', 'plant2', 'plant3', 'cabinet', 'pillow', 'table', 'deco', 'catbed']; // 床不畫了（Alex 2026-12-02：貓咪睡貓窩就好） // 由後往前畫
  // 「我的家具」的分類（slot＝放在哪個位置）
  const CATS = [['wall', '壁紙'], ['floor', '地板'], ['window', '窗戶'], ['view', '窗外'], ['curtain', '窗簾'], ['lamp', '燈'], ['cabinet', '櫃子'], ['cattree', '貓跳台'], ['table', '桌子'], ['deco', '桌上擺設'], ['walldeco', '牆上裝飾'], ['figshelf', '展示櫃'], ['rug', '地毯'], ['plant', '盆栽'], ['plant2', '盆栽左組'], ['plant3', '盆栽右組'], ['pot', '花盆圖案'], ['catbed', '貓窩'], ['toy', '貓咪玩具'], ['pillow', '抱枕']]; // 頭上配件 acc 先拿掉（Alex 2026-12-03：玩玩具時配件不會跟著動，先簡單一點），資料和畫格頭位置留著，之後要再開加回這裡
  const CAT_NAME = Object.fromEntries(CATS);
  const STAMP_ONLY = { pillow: 1 }; // 只能從集點卡拿到的分類，商店不列
  const DEFAULT = { wall: 'plain-wallpaper', floor: 'wooden-floor', window: 'square-window', view: 'garden-view', curtain: 'white-curtain', lamp: 'pendant-lamp', bed: 'single-bed', cabinet: 'wardrobe', table: 'bedside-table', rug: 'striped-rug', catbed: 'cardboard-box' };

  function R() {
    const S = A().S;
    if (!S.myroom) S.myroom = { own: [], eq: {}, figs: [] };
    const r = S.myroom;
    // 好幾間房間（Alex 2026-12-02）：家具買一次每間都能用（own 共用），每間有自己的名字和擺設 eq。
    // r.eq 永遠指向「現在住的」那一間（r.cur），舊存檔的 eq 搬進第一間「我的房間」。
    if (!r.rooms) { r.rooms = [{ name: '我的房間', eq: r.eq || {} }]; r.cur = 0; }
    if (!(r.cur >= 0 && r.cur < r.rooms.length)) r.cur = 0;
    if (Object.getOwnPropertyDescriptor(r, 'eq') && Object.getOwnPropertyDescriptor(r, 'eq').enumerable) delete r.eq;
    if (!Object.getOwnPropertyDescriptor(r, 'eq')) Object.defineProperty(r, 'eq', { get() { return r.rooms[r.cur].eq; }, configurable: true, enumerable: false });
    // 玩具每間各自擺（Alex 2026-12-02：新房間只有紙箱）。舊存檔：第一間放所有買過的玩具
    r.rooms.forEach((x, i) => { if (!x.toys) x.toys = i ? [] : D.items.filter(t => t.slot === 'toy' && r.own.includes(t.id) && !(r.hideToys || []).includes(t.id)).map(t => t.id); });
    if (!r.toy2) { r.rooms.forEach(x => { const k = x.toys.filter(id => r.own.includes(id)).slice(0, TOYPOS.length); x.toys.splice(0, x.toys.length, ...k); }); r.toy2 = 1; } // 2026-12-03 玩具位置剩 2 個：舊存檔擺了 3、4 個的留前兩個（只整理一次，陣列原地改，別的地方拿著的參照才不會失效）
    const acc = r.rooms[r.cur].eq.acc; r.rooms.forEach(x => { if (acc) x.eq.acc = acc; else delete x.eq.acc; }); // 頭上配件每間都一樣
    r.rooms.forEach(x => { if (x.eq.pot) { x.eq.pot2 = x.eq.pot2 || x.eq.pot; x.eq.pot3 = x.eq.pot3 || x.eq.pot; delete x.eq.pot; } }); // 花盆圖案改成每組各選（舊的一個套到兩組）
    r.rooms.forEach(x => { if (x.eq.plant) { if (!x.eq.plant2) x.eq.plant2 = x.eq.plant; delete x.eq.plant; } }); // 2026-12-03 單獨一盆的盆栽拿掉（Alex），放過的搬到「盆栽左組」
    r.own = [...new Set(r.own)]; // 不重複（曾經出現同一件買兩次）
    D.items.filter(i => i.free).forEach(i => { if (!r.own.includes(i.id)) r.own.push(i.id); });
    if (!r.shelfInit) { if (!r.own.includes('display-shelf')) r.own.push('display-shelf'); if (!('figshelf' in r.eq)) r.eq.figshelf = 'display-shelf'; r.shelfInit = 1; } // 公仔層架（2026-12-01 加）：舊存檔也直接放上
    if (!r.init) { Object.keys(DEFAULT).forEach(k => { if (!(k in r.eq)) r.eq[k] = DEFAULT[k]; }); r.init = 1; } // 只在第一次放預設家具；之後收起來的就保持空著
    if (!r.rugInit) { // 2026-12-02 床拿掉、送基本款地毯（Alex）：買過的床退小魚乾，買過條紋地毯的也退（現在免費）
      const paid = (r.bought || []).map(b => b.id);
      let back = 0;
      D.items.filter(i => i.slot === 'bed' && i.price && r.own.includes(i.id)).forEach(i => { back += i.price; r.own = r.own.filter(x => x !== i.id); });
      if (paid.includes('striped-rug')) back += 150;
      delete r.eq.bed;
      if (!r.eq.rug) r.eq.rug = 'striped-rug';
      if (back) { S.fish = (S.fish || 0) + back; r.refund = back; }
      r.rugInit = 1; A().save();
    }
    return r;
  }
  const item = id => D.items.find(i => i.id === id) || D.figures.find(i => i.id === id);
  const pct = (v, of) => (v / of * 100).toFixed(2) + '%';

  // ---------- 聖誕節專區（Alex 2026-12-03）----------
  // 12 月才開、到 12/31；買過的永遠留著，沒買的 1/1 下架，明年 12 月再開。倒數只放在商店的聖誕專區。
  const isLocal = () => { const h = location.hostname; return h === 'localhost' || h === '127.0.0.1' || h.startsWith('192.168.'); };
  function xmasLeft() { // 還有幾天（12/31 當天是 0）；不是 12 月回傳 -1。本機測試加 ?xmas=off 可以看下架後的樣子
    if (isLocal() && /[?&]xmas=off\b/.test(location.search)) return -1;
    const n = new Date(); return n.getMonth() === 11 ? 31 - n.getDate() : -1;
  }
  const xmasOpen = () => xmasLeft() >= 0;
  const xmasLeftText = () => { const n = xmasLeft(); return n > 0 ? `還有 ${n} 天` : '今天是最後一天'; };
  const sellable = i => !i.free && !i.stamp && (!i.season || xmasOpen()); // 現在商店買得到的（抱枕是集點卡送的，不賣）

  // 很熟的字（錯題本「已經很熟」：box ≥ 4）
  function box4() { const S = A().S, W = A().WORDS; return Object.keys(W).filter(f => S.words[f] && S.words[f].box >= 4).length; }
  // 一章的每個字都到過很熟（null＝這章還沒上線）
  function chapterDone(no) { const S = A().S; const L = A().chUnits(no); if (!L.length) return null; return L.every(u => u.words.every(w => { const x = S.words[w.f]; return x && Math.max(x.best || 0, x.box) >= 4; })); }
  function needText(n) { if (n.box4) return `很熟 ${n.box4} 個字解鎖`; if (n.ch) return chapterDone(n.ch) === null ? `第 ${n.ch} 章上線後解鎖` : `學完第 ${n.ch} 章解鎖`; return ''; }
  function needMet(n) { if (n.box4) return box4() >= n.box4; if (n.ch) return chapterDone(n.ch) === true; return false; }
  // 學到就送：送過的放進 own（之後掉級也不收回）；回傳這次新送的
  function grantUnlocks() {
    const r = R(), got = [];
    D.items.filter(i => i.need && !r.own.includes(i.id) && needMet(i.need)).forEach(i => { r.own.push(i.id); got.push(i); });
    D.figures.filter(f => f.need && !r.figs.includes(f.id) && needMet(f.need) && READY.has(f.id)).forEach(f => { r.figs.push(f.id); got.push(f); });
    if (got.length) A().save();
    return got;
  }
  const READY = new Set(); // 有畫好圖的東西（img/myroom/list.json）
  // 分頁和大按鈕的小插圖：ChatGPT 畫好的 ui-*.webp；還沒畫好先用家具圖代替
  const UI_TEMP = { 'tab-room': 'cat-house', 'tab-shop': 'round-table', 'tab-box': 'blind-box', 'tab-figs': 'mojo-carrot', edit: 'potted-plant', shop: 'cardboard-box' };
  function uiImg(k) { return IMG(READY.has('ui-' + k) ? 'ui-' + k : UI_TEMP[k]); }

  // ---------- 畫房間 ----------
  function geo(id, slot) {
    const g = Object.assign({}, SLOTS[slot], SIZE[id] || {});
    if (slot === 'deco') { const tid = R().eq.table; if (tid) { const tg = geo(tid, 'table'); g.cx = tg.cx; g.bottom = tg.bottom - tg.h * (TABLE_TOP[tid] || 0.92); } }
    return g;
  }
  function place(g) {
    const st = [`left:${pct(g.cx, 900)}`, `height:${pct(g.h, 600)}`];
    st.push(g.top != null ? `top:${pct(g.top, 600)}` : `bottom:${pct(600 - g.bottom, 600)}`);
    return st.join(';');
  }
  // 房間的圖層（房間頁、結算畫面、收藏頁共用）。tap：每件東西都能點
  // 公仔展示櫃（床上方的牆，Alex 2026-12-01 選「一個大長方形壓克力罩」）：Lara 自己挑 3 隻放進去。
  // 罩子圖的玻璃是半透明的，公仔畫在罩子後面，看起來像被罩住。GLASS＝玻璃在圖上的範圍（比例）
  const SHOW_N = 3;
  const CASE = { x0: 12, x1: 282, bottom: 230, ratio: 198 / 390 };
  const GLASS = { x0: 0.0564, x1: 0.9436, y0: 0.1162, y1: 0.7374 };
  function showList() { const r = R(); return (r.show || []).filter(f => r.figs.includes(f) && READY.has(f)).slice(0, SHOW_N); }
  function shelfHtml(id, t) {
    const w = CASE.x1 - CASE.x0, h = w * CASE.ratio, sw = (GLASS.x1 - GLASS.x0) / SHOW_N;
    const figs = showList().map((f, i) => `<img class="mr-sfig${t}" data-k="f-${f}" data-it="${f}" src="${IMG(f)}" alt="" style="left:${(GLASS.x0 + sw * (i + 0.5)) * 100}%;bottom:${(1 - GLASS.y1) * 100 + 0.5}%;max-width:${sw * 88}%;max-height:${(GLASS.y1 - GLASS.y0) * 90}%">`).join('');
    return `<div class="mr-shelf${t}" data-k="shelf" data-it="${id}" style="left:${pct(CASE.x0, 900)};width:${pct(w, 900)};top:${pct(CASE.bottom - h, 600)};height:${pct(h, 600)}">${figs}<img class="mr-case" data-k="case" src="${IMG(id)}" alt=""></div>`;
  }
  function layers(tap) {
    const r = R(), eq = r.eq, h = [];
    const t = tap ? ' tap' : '';
    // 壁紙縮小花紋、蓋一層淡淡的白，才不會搶走前面家具的風采（Alex 2026-12-01）
    // 沒有壁紙／地板＝水泥牆、水泥地板（新房間一開始的樣子，Alex 2026-12-02）
    h.push(`<div class="mr-wall${t}${eq.wall ? '' : ' bare'}" data-k="wall"${eq.wall ? ` data-it="${eq.wall}"` : ''} style="background-image:url(${eq.wall ? IMG(eq.wall) : IMG('concrete-wall')})"></div><i class="mr-veil" data-k="veil"></i>`,
      `<div class="mr-floor${t}${eq.floor ? '' : ' bare'}" data-k="floor"${eq.floor ? ` data-it="${eq.floor}"` : ''} style="background-image:url(${eq.floor ? IMG(eq.floor) : IMG('concrete-floor')})"></div>`, '<i class="mr-base" data-k="base"></i><i class="mr-corner" data-k="corner"></i>');
    if (eq.window) {
      const w = eq.window, v = eq.view ? `background-image:url(${IMG(eq.view)})` : 'background:#CFE8F6';
      h.push(`<div class="mr-win${t}" data-k="win" data-it="${w}" style="${place(geo(w, 'window'))}"><img class="mr-win-frame" src="${IMG(w)}" alt=""><span class="mr-view" style="-webkit-mask-image:url(img/myroom/${w}-mask.png);mask-image:url(img/myroom/${w}-mask.png);${v}"></span><img class="mr-win-frame top" src="${IMG(w)}" alt=""></div>`);
    }
    DRAW.forEach(slot => {
      const id = eq[slot]; if (!id) return;
      if (slot === 'figshelf') return h.push(shelfHtml(id, t));
      if (PGROUP[slot]) { const pot = eq[POTKEY[slot]], src = pot && READY.has(id + '--' + pot) ? id + '--' + pot : id; return PGROUP[slot].forEach((cx, n) => h.push(`<img class="mr-it${t}" data-k="pg-${slot}-${n}" data-it="${id}" data-slot="${slot}" style="${place(Object.assign(geo(id, 'plant'), { cx }))}" src="${IMG(src)}" alt="">`)); } // 盆子：選了花樣就用那張圖（聖誕盆栽沒有，維持原本的盆子）
      const g = geo(id, slot);
      if (g.sh && g.bottom != null) h.push(`<i class="mr-sh" data-k="sh-${slot}" style="left:${pct(g.cx, 900)};top:${pct(g.bottom - 9, 600)};width:${pct(g.sh, 900)}"></i>`);
      h.push(`<img class="mr-it${t}" data-k="it-${slot}" data-it="${id}" data-slot="${slot}" style="${place(g)}" src="${IMG(id)}" alt="">`);
      if (slot === 'catbed' && NEST[id]) h.push(`<img class="mr-it mr-front${t}" data-k="front-${id}" data-it="${id}" style="${place(g)}" src="${IMG(id + '-front')}" alt="">`);
    });
    // 玩具：買了幾個擺幾個
    toysHere().map(item).filter(Boolean).forEach((it, k) => {
      const g = Object.assign({ h: 50 }, TOYPOS[k], SIZE[it.id] || {});
      h.push(`<i class="mr-sh" data-k="tsh-${it.id}" style="left:${pct(g.cx, 900)};top:${pct(g.bottom - 8, 600)};width:${pct(64, 900)}"></i><img class="mr-it mr-toy${t}" data-k="toy-${it.id}" data-it="${it.id}" style="${place(g)}" src="${IMG(it.id)}" alt="">`);
    });
    return h.join('');
  }

  // 三花貓的位置：有貓窩就坐在貓窩裡，沒有就站在房間中間
  function toysHere() { const r = R(); return r.rooms[r.cur].toys.filter(id => r.own.includes(id)).slice(0, TOYPOS.length); }
  // 三花貓在房間裡的大小：不管在貓窩、地板、地毯都一樣大（Alex 2026-12-02：箱子裡很大、走到地毯變小很怪）
  // CAT＝貓咪畫布的寬（房間 px），坐著的貓大約佔畫布高的 0.72
  const CAT = 172, CAT_H = CAT * 0.72;
  function catBox(cx, feet, clipY) {
    const top = feet - CAT * 0.97, clip = clipY != null && clipY < top + CAT ? `clip-path:inset(0 0 ${((top + CAT - clipY) / CAT * 100).toFixed(1)}% 0)` : 'clip-path:none';
    return `left:${pct(cx, 900)};top:${pct(top, 600)};bottom:auto;width:${pct(CAT, 900)};${clip}`;
  }
  // 坐在貓窩裡：只露出頭和一點點身體，下半身在窩裡面（head＝貓頭頂在貓窩圖的多高；clip＝貓窩底，超過的切掉）
  function catStyle() {
    const id = R().eq.catbed, n = NEST[id];
    if (!n) return catBox(450, 560);
    const g = geo(id, 'catbed'), top = g.bottom - n.h;
    return catBox(g.cx + (n.dx || 0), top + n.h * n.head + CAT_H, top + n.h * (n.clip || 1));
  }
  // ---------- 三花貓自己在房間裡生活（Alex 2026-12-02）----------
  // 像真的貓：在貓窩待一下 → 跳出來落在貓窩旁的地板 → 連續做 2～3 件事（去地毯睡覺／玩地上的玩具／在地板坐坐）→ 走回貓窩旁 → 跳進去坐好
  // 走路會繞過貓窩：從貓窩前面（畫面下面）走，不會從貓窩上面踩過去
  // 走路 walk、跳 hop、玩玩具 p* 是 ChatGPT 畫的；walk、hop 面向右邊，往左時左右翻過來
  // LIFE：時間設定（毫秒），想改節奏改這裡
  const LIFE = {
    nest: [8000, 12000],     // 在貓窩待多久才出來（8～12 秒隨機）
    firstOut: [5000, 8000],  // 打開房間後第一次出來
    chain: [2, 3],           // 出來一次連續做幾件事
    toy: 7000,               // 玩一個玩具多久
    knead: 2400,             // 在地毯上踩踩
    sleep: 12000,            // 在地毯上睡多久
    stretch: 2400,           // 睡醒伸懶腰
    sit: 5000,               // 在地板上坐一下
    speed: 120               // 走路速度（房間 px／秒）
  };
  const HOP_MS = 1500;
  // 在窩裡、地板上坐著時會做的動作（躺下、翻滾那些在窩裡看起來很怪，不做；舊的玩玩具動作畫的是別的玩具，也不做）
  const SIT_ACTS = ['wave', 'yawn', 'tilt', 'groom', 'scratch', 'tail'];
  // 玩具 → 玩它的動作（畫格裡有那個玩具，玩的時候地上的玩具先藏起來）；dx＝貓咪站在玩具右邊多遠（貓咪寬的倍數）
  const TOYPLAY = { 'toy-yarn': { act: 'pyarn', dx: 0.22 }, 'toy-wand': { act: 'pwand', dx: 0.22 }, 'toy-fish': { act: 'pfish', dx: 0.22 }, 'toy-blanket': { act: 'pblanket', dx: 0 },
    // 聖誕玩具：ChatGPT 照原本玩具的動作重畫，畫格裡是聖誕版的玩具（Alex 2026-12-03：畫格裡的玩具一定要跟地上的一樣）
    'toy-bell-ball': { act: 'pbell', dx: 0.22 }, 'toy-candy-cane': { act: 'pcane', dx: 0.22 }, 'toy-gingerbread': { act: 'pginger', dx: 0.22 }, 'toy-xmas-blanket': { act: 'pxblanket', dx: 0 } };
  // 貓窩的範圍（貓咪腳不能踩進這個範圍，不然看起來像踩在貓窩上）
  function nestZone() {
    const id = R().eq.catbed, n = NEST[id]; if (!n) return null;
    const g = geo(id, 'catbed'), w = n.h * (NEST_AR[id] || 1.3);
    return { x0: g.cx - w / 2 - 28, x1: g.cx + w / 2 + 28, cx: g.cx, front: Math.min(g.bottom + 30, 590), bottom: g.bottom };
  }
  const P = (x, y, clip) => ({ x, y, clip });
  function nestPt() {
    const id = R().eq.catbed, n = NEST[id];
    if (!n) return P(450, 560);
    const g = geo(id, 'catbed'), top = g.bottom - n.h;
    return P(g.cx + (n.dx || 0), top + n.h * n.head + CAT_H, top + n.h * (n.clip || 1));
  }
  function nestSide() { const n = NEST[R().eq.catbed]; return n && n.side || 0; } // 有些貓窩只能從一邊進出
  // 跳出來落地的地方：貓窩左邊或右邊。貓屋（behind）：離屋子遠一點，貓咪站在那裡完全不會跟屋子重疊（HOP_HALF＝跳的畫格貓咪最寬的一邊離畫布中線多遠）
  const HOP_HALF = 0.4 * CAT;
  function sidePt(side) {
    const z = nestZone(); if (!z) return nestPt();
    const id = R().eq.catbed, n = NEST[id];
    if (n.behind) { const g = geo(id, 'catbed'), w = n.h * (NEST_AR[id] || 1.3), x = side < 0 ? g.cx - w / 2 - HOP_HALF - 8 : g.cx + w / 2 + HOP_HALF + 8; return P(Math.max(75, Math.min(825, x)), z.bottom - 4); }
    return P(side < 0 ? z.x0 - 12 : z.x1 + 12, z.bottom - 4);
  }
  // ---------- 跳進跳出貓窩（Alex 2026-12-03：要 0.1 秒逐格看，不能破圖）----------
  // 跳的畫格和位置用同一個時鐘一格一格算（不再各跑各的計時器）；什麼時候躲到前片後面，看貓咪那一格有沒有碰到前片：
  // 只在「完全沒碰到前片」的那一刻換前後層，所以換的瞬間畫面不會變。跳的高度要讓腳高過箱口，才會有這一刻。
  const FRONT_PROF = {}; // 前片每一直行最上面有顏色的地方（圖高的比例）
  function frontProf() {
    const id = R().eq.catbed; if (!NEST[id]) return null;
    if (FRONT_PROF[id]) return FRONT_PROF[id].tops ? FRONT_PROF[id] : null;
    const rec = FRONT_PROF[id] = {}, im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'), w = c.width = im.naturalWidth, h = c.height = im.naturalHeight, x = c.getContext('2d');
      x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, w, h).data, tops = new Float32Array(w);
      for (let i = 0; i < w; i++) { let j = 0; while (j < h && d[(j * w + i) * 4 + 3] < 40) j++; tops[i] = j / h; }
      rec.tops = tops;
    };
    im.src = IMG(id + '-front');
    return null;
  }
  // 貓咪（腳在 x, feet；b＝這一格貓咪畫出來的左右範圍）有沒有碰到前片；前片還沒載好就當作有碰到
  function hitsFront(x, feet, b, flip) {
    const f = frontProf(); if (!f || !b) return true;
    const id = R().eq.catbed, n = NEST[id], g = geo(id, 'catbed'), w = n.h * (NEST_AR[id] || 1.3), left = g.cx - w / 2, top = g.bottom - n.h, W = f.tops.length;
    const x0 = x + ((flip ? 1 - b.x1 : b.x0) - 0.5) * CAT, x1 = x + ((flip ? 1 - b.x0 : b.x1) - 0.5) * CAT;
    for (let rx = Math.max(x0, left); rx <= Math.min(x1, left + w); rx += 1) {
      const tp = f.tops[Math.min(W - 1, Math.floor((rx - left) / w * W))];
      if (tp < 1 && top + tp * n.h < feet + 3) return true;
    }
    return false;
  }
  const HOP_AIR = [2 / 9, 7 / 9]; // hop.webp：第 3 格離地、第 7 格落地
  function hopPlan(a, b, dir) {
    const id = R().eq.catbed, n = NEST[id];
    if (!n) return { a, b, dir, apex: Math.min(a.y, b.y) - 30, flip: b.x < a.x - 2, clipY: null, hx: [0, 0], sw: 0, none: true }; // 沒有貓窩：在地板上跳一下，一直在前面
    const g = geo(id, 'catbed'), w = n.h * (NEST_AR[id] || 1.3), top = g.bottom - n.h;
    const apex = n.rim != null ? top + n.h * n.rim - 10 : Math.min(a.y, b.y) - 30; // 最高點：腳高過箱口 10px
    return { a, b, dir, apex, flip: b.x < a.x - 2, clipY: n.clip ? top + n.h * n.clip : null, hx: [g.cx - w / 2, g.cx + w / 2], sw: 1 };
  }
  function hopPose(pl, t) {
    const k = Math.min(8, Math.floor(t * 9)), u = Math.max(0, Math.min(1, (t - HOP_AIR[0]) / (HOP_AIR[1] - HOP_AIR[0])));
    const H = Math.max(0, (pl.a.y + pl.b.y) / 2 - pl.apex);
    return { k, x: pl.a.x + (pl.b.x - pl.a.x) * u, y: pl.a.y + (pl.b.y - pl.a.y) * u - 4 * H * u * (1 - u) };
  }
  // 換前後層的時間：第一個完全沒碰到前片的時刻（跳進去：從這時起在前片後面；跳出來：從這時起在前片前面）
  function hopSwitch(pl) {
    if (pl.none) return pl.dir === 'in' ? 1 : 0;
    for (let i = 0; i <= 300; i++) { const t = i / 300, q = hopPose(pl, t); if (!hitsFront(q.x, q.y, roomCat.box(q.k), pl.flip)) return t; }
    if (isLocal()) console.warn('貓咪跳' + (pl.dir === 'in' ? '進' : '出') + R().eq.catbed + '：找不到不碰前片的時刻');
    return 1;
  }
  function hopDraw(pl, t, el) {
    const q = hopPose(pl, t), behind = pl.dir === 'in' ? t >= pl.sw : t < pl.sw;
    roomCat.frameTo(q.k);
    let clip = 'none'; // 貓屋：在屋子後面時，屋底下（兩根柱子中間）不能露出腳
    if (behind && pl.clipY != null) {
      const L = q.x - CAT / 2, T = q.y - CAT * 0.97, X0 = ((pl.hx[0] - L) / CAT * 100).toFixed(1), X1 = ((pl.hx[1] - L) / CAT * 100).toFixed(1), Y = (pl.clipY - T) / CAT * 100;
      if (Y < 100) clip = `polygon(0 0,100% 0,100% 100%,${X1}% 100%,${X1}% ${Y.toFixed(1)}%,${X0}% ${Y.toFixed(1)}%,${X0}% 100%,0 100%)`;
    }
    el.style.cssText = catBox(q.x, q.y) + `;transition:none;clip-path:${clip}`;
    el.classList.toggle('mr-up', !behind);
    el.classList.toggle('mr-left', pl.flip);
    return { k: q.k, x: q.x, y: q.y, behind };
  }
  function rugPt() { const id = R().eq.rug; if (!id) return null; const g = geo(id, 'rug'); return P(g.cx, g.bottom - g.h * 0.3); }
  function toyPt(id) { const k = toysHere().indexOf(id); if (k < 0) return null; const g = Object.assign({}, TOYPOS[k], SIZE[id] || {}); return P(g.cx + ((TOYPLAY[id] || {}).dx || 0) * CAT, g.bottom); }
  function sitPt() { // 地板上隨便一個地方，但不在貓窩上面或後面
    const z = nestZone();
    for (let i = 0; i < 30; i++) { const p = P(110 + Math.random() * 680, 420 + Math.random() * 165); if (!blocked(p.x, p.y)) return p; }
    return P(150, 560);
  }
  const ptStyle = p => catBox(p.x, p.y, p.clip);
  // 走路不能經過的地方：貓窩（含後面）、地上的玩具（Alex 2026-12-02：踩過貓窩、毛線球看起來像 bug）
  // 貓咪的腳在 (x, y)；玩具的範圍是玩具左右各 50、玩具底往上 65 到往下 14（再近就會畫在玩具上面）
  function blocked(x, y, skip) {
    const z = nestZone();
    if (z && x > z.x0 && x < z.x1 && y < z.front - 10) return true;
    const tid = R().eq.table; // 小桌在地板右前方：桌子和桌子後面都不能走（不然貓咪會畫在桌子上面）
    if (tid) { const tg = geo(tid, 'table'); if (Math.abs(x - tg.cx) < tg.h * 0.6 + 24 && y < tg.bottom + 14) return true; }
    return toysHere().some((id, k) => { if (id === skip) return false; const t = TOYPOS[k]; return Math.abs(x - t.cx) < 50 && y > t.bottom - 65 && y < t.bottom + 14; });
  }
  // 從 a 走到 b：在地板上用格子找一條不經過貓窩和玩具的路，再把能直走的地方拉直
  function route(a, b, skip) {
    const G = 10, X0 = 70, X1 = 830, Y0 = 400, Y1 = 592;
    const free = (x, y) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1 && !blocked(x, y, skip);
    const clear = (p, q) => { const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 2); for (let i = 1; i < n; i++) { const t = i / n; if (blocked(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, skip)) return false; } return true; };
    if (clear(a, b)) return [b];
    const W = Math.floor((X1 - X0) / G) + 1, H = Math.floor((Y1 - Y0) / G) + 1;
    const cell = p => [Math.max(0, Math.min(W - 1, Math.round((p.x - X0) / G))), Math.max(0, Math.min(H - 1, Math.round((p.y - Y0) / G)))];
    const pos = (i, j) => P(X0 + i * G, Y0 + j * G);
    const [si, sj] = cell(a), [gi, gj] = cell(b), key = (i, j) => j * W + i;
    const dist = new Map([[key(si, sj), 0]]), prev = new Map(), open = [[0, si, sj]];
    let found = false;
    while (open.length) {
      open.sort((p, q) => p[0] - q[0]); const [, i, j] = open.shift();
      if (i === gi && j === gj) { found = true; break; }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        const q = pos(ni, nj); if (!(ni === gi && nj === gj) && (!free(q.x, q.y) || !clear(pos(i, j), q))) continue;
        const d = dist.get(key(i, j)) + Math.hypot(di, dj), k = key(ni, nj);
        if (d < (dist.has(k) ? dist.get(k) : Infinity)) { dist.set(k, d); prev.set(k, key(i, j)); open.push([d + Math.hypot(gi - ni, gj - nj), ni, nj]); }
      }
    }
    if (!found) return [b];
    const cells = []; for (let k = key(gi, gj); k !== undefined; k = prev.get(k)) cells.unshift(pos(k % W, Math.floor(k / W)));
    cells[cells.length - 1] = b;
    const path = []; let from = a, i = 0; // 拉直：從目前的點，跳到最遠一個能直走到的點
    while (i < cells.length) { let j = cells.length - 1; while (j > i && !clear(from, cells[j])) j--; path.push(cells[j]); from = cells[j]; i = j + 1; }
    return path;
  }
  let lifeT = null, life = null;
  function catLife(el) {
    clearTimeout(lifeT);
    let where = 'nest', busy = false, last = '', cur = nestPt(), todo = 0;
    const alive = () => document.body.contains(el) && !editing;
    const later = (ms, f) => { lifeT = setTimeout(() => { if (alive()) f(); }, ms); };
    const rnd = ([a, b]) => a + Math.random() * (b - a);
    const sit = () => roomCat && roomCat.pool(SIT_ACTS);
    sit();
    frontProf(); // 先載好前片的形狀
    // 走一段（地板上一律在貓窩前片前面）
    const step = (p, ms, done) => {
      if (Math.abs(p.x - cur.x) > 2) el.classList.toggle('mr-left', p.x < cur.x);
      el.classList.add('mr-moving', 'mr-up');
      if (roomCat) roomCat.play('walk', ms + 400);
      void el.offsetWidth; // 跳完是 transition:none，先讓瀏覽器記住目前位置，走路才會滑過去
      el.style.cssText = ptStyle(p) + `;transition-duration:${ms}ms`;
      cur = p;
      setTimeout(() => { el.classList.remove('mr-moving'); if (alive()) done(); }, ms);
    };
    // 跳進跳出貓窩：每一格都照時間算位置、畫格、前後層
    const hop = (b, dir, done) => {
      const pl = hopPlan(cur, b, dir);
      roomCat.drive('hop').then(() => {
        if (!alive()) return;
        pl.sw = hopSwitch(pl);
        const t0 = performance.now();
        const f = now => { if (!alive()) return; const t = Math.min(1, (now - t0) / HOP_MS); hopDraw(pl, t, el); if (t < 1) requestAnimationFrame(f); else { cur = b; done(); } };
        requestAnimationFrame(f);
      });
    };
    const walkTo = (b, done, skip) => {
      const path = route(cur, b, skip);
      const next = () => { const p = path.shift(); if (!p) return done(); const ms = Math.max(700, Math.hypot(p.x - cur.x, p.y - cur.y) / LIFE.speed * 1000); step(p, ms, next); };
      next();
    };
    const out = (target, done) => { if (where !== 'nest') return done(); const side = nestSide() || (target && target.x > nestPt().x ? 1 : -1); hop(sidePt(side), 'out', () => { where = 'floor'; done(); }); };
    const home = () => {
      const side = nestSide() || (cur.x > nestPt().x ? 1 : -1);
      walkTo(sidePt(side), () => hop(nestPt(), 'in', () => { el.style.cssText = ptStyle(nestPt()); el.classList.remove('mr-up', 'mr-left'); where = 'nest'; busy = false; sit(); roomCat.next(); later(rnd(LIFE.nest), go); }));
    };
    const toyEls = id => [...document.querySelectorAll(`#mrRoom [data-k="toy-${id}"], #mrRoom [data-k="tsh-${id}"]`)];
    // 玩玩具：從旁邊直接走到玩的位置，一到就開始玩（Alex 2026-12-03：走到旁邊停一下、再往上撲一下很不自然）：
    // 到的那一刻地上的玩具藏起來、換成玩的畫格（畫格裡有玩具），不停頓、不跳。玩完玩具放回來，走回旁邊。全程不淡出淡入
    const doToy = (id, done) => {
      const p = toyPt(id); if (!p) return done();
      const t = TOYPOS[toysHere().indexOf(id)];
      const near = [P(t.cx + CAT * 0.62, t.bottom + 2), P(t.cx - CAT * 0.62, t.bottom + 2), P(t.cx + CAT * 0.3, Math.min(t.bottom + 30, 592))].find(q => q.x > 70 && q.x < 830 && !blocked(q.x, q.y, id)) || P(t.cx + CAT * 0.62, t.bottom + 2); // 停在玩具旁邊：右邊、左邊、前面，哪邊空著就停哪邊
      walkTo(near, () => step(p, Math.max(500, Math.hypot(p.x - near.x, p.y - near.y) / LIFE.speed * 1000), () => { // 旁邊 → 玩的位置，接著走不停
        const tp = TOYPLAY[id] || {}, own = tp.act && roomCat.has(tp.act);
        el.classList.remove('mr-left'); // 玩的畫格是正面的，不翻
        if (own) toyEls(id).forEach(e => e.classList.add('mr-hide'));
        roomCat.play(own ? tp.act : item(id).act, LIFE.toy);
        later(LIFE.toy, () => { toyEls(id).forEach(e => e.classList.remove('mr-hide')); walkTo(near, done, id); });
      }));
    };
    const doRug = done => walkTo(rugPt(), () => {
      roomCat.play(roomCat.has('kneadrug') ? 'kneadrug' : 'tilt', LIFE.knead);
      later(LIFE.knead, () => { roomCat.play('sleep', LIFE.sleep); later(LIFE.sleep, () => { roomCat.play('stretch', LIFE.stretch); later(LIFE.stretch, done); }); });
    });
    const doSit = done => walkTo(sitPt(), () => { sit(); roomCat.next(); later(LIFE.sit, done); });
    const choose = () => {
      const L = (rugPt() ? ['rug'] : []).concat(toysHere().map(id => 'toy:' + id), ['sit']).filter(x => x !== last);
      return L[Math.floor(Math.random() * L.length)];
    };
    const target = pick => pick === 'rug' ? rugPt() : pick === 'sit' ? null : toyPt(pick.slice(4));
    const run = pick => { last = pick; todo--; const done = () => todo > 0 ? run(choose()) : home(); pick === 'rug' ? doRug(done) : pick === 'sit' ? doSit(done) : doToy(pick.slice(4), done); };
    // 出來一次連續做 2～3 件事，做完才回貓窩
    if (isLocal()) window.__roomDbg = { out: () => { clearTimeout(lifeT); busy = true; out(P(900, 500), () => {}); }, home: () => { clearTimeout(lifeT); busy = true; home(); }, outL: () => { clearTimeout(lifeT); busy = true; out(P(0, 500), () => {}); }, hin: side => { clearTimeout(lifeT); busy = true; const q = sidePt(side); el.style.cssText = ptStyle(q); cur = q; where = 'floor'; hop(nestPt(), 'in', () => {}); },
      // 停在跳的某一刻（t＝0～1）：dir 'in'／'out'，side -1 左、1 右；回傳那一格的位置和前後層
      hopAt: async (dir, side, t) => { clearTimeout(lifeT); busy = true; frontProf(); await roomCat.drive('hop'); const s = sidePt(side), n = nestPt(), pl = dir === 'in' ? hopPlan(s, n, 'in') : hopPlan(n, s, 'out'); pl.sw = hopSwitch(pl); return Object.assign(hopDraw(pl, t, el), { sw: pl.sw }); },
      toy: id => { clearTimeout(lifeT); busy = true; where = 'floor'; cur = P(300, 560); el.style.cssText = ptStyle(cur); todo = 1; run('toy:' + id); } }; // 本機測試用：逐格看跳進跳出
    const go = () => { if (busy) return; busy = true; todo = Math.round(rnd(LIFE.chain)); const pick = choose(); out(target(pick), () => run(pick)); };
    life = { playToy(id) { if (busy || !alive()) return false; clearTimeout(lifeT); busy = true; todo = 1; const pick = 'toy:' + id; out(toyPt(id), () => run(pick)); return true; } };
    later(rnd(LIFE.firstOut), go);
  }
  const NEST_AR = { 'cardboard-box': 360 / 254, 'cat-cushion': 360 / 272, 'cat-house': 356 / 360, 'gift-box': 360 / 234, 'santa-hat-bed': 360 / 291, 'sleigh-bed': 360 / 254 }; // 寬／高

  // ---------- 貓咪玩具：點了三花貓做對應的動作，順便唸玩具的英文 ----------
  let roomCat = null;
  function playToy(it) {
    if (life) life.playToy(it.id); // 點地上的玩具：貓咪有空就跑過去玩
    A().say(it.en, false, true);
    A().toast(`${it.en}　${it.zh}`);
  }

  // ---------- 房間名字（新增房間、改名字共用）----------
  function nameBox(title, val, done) {
    const m = document.createElement('div'); m.className = 'fx-modal';
    m.innerHTML = `<div class="fx-modal-card mr-namebox"><b>${esc(title)}</b><input type="text" maxlength="12" value="${esc(val)}"><div class="mr-namebtns"><button type="button" data-no>取消</button><button type="button" data-yes>好</button></div></div>`;
    document.body.appendChild(m);
    const inp = m.querySelector('input'), close = () => m.remove();
    m.querySelector('[data-no]').onclick = close; m.onclick = e => { if (e.target === m) close(); };
    m.querySelector('[data-yes]').onclick = () => { const n = inp.value.trim(); if (!n) return A().toast('取一個名字吧'); close(); done(n); };
    setTimeout(() => { inp.focus(); inp.select(); }, 50);
  }

  // ---------- 單字小卡 ----------
  function wordCard(id) {
    const it = item(id); if (!it) return;
    const m = sheet(`
      <div class="mr-word"><img src="${IMG(id)}" alt=""><div><b>${esc(it.en)}</b><span class="kk">${esc(it.kk || '')}<span class="pos-tag">${esc(it.pos)}</span></span><span class="zh">${esc(it.zh)}</span></div></div>
      <div class="pair"><button class="btn" data-play>播放</button><button class="btn ghost" data-slow>慢速</button></div>
      ${it.slot ? `<button class="btn ghost" data-change style="width:100%">換一個${esc(CAT_NAME[it.slot])}</button>` : ''}`);
    m.querySelector('[data-play]').onclick = () => A().say(it.en, false, true);
    m.querySelector('[data-slow]').onclick = () => A().say(it.en, true, true);
    const c = m.querySelector('[data-change]'); if (c) c.onclick = () => { m.remove(); editing = true; cat = useSlot(it.slot); refresh(); };
    A().say(it.en, false, true);
  }
  function sheet(html) {
    const m = document.createElement('div'); m.className = 'mr-sheet-bg';
    m.innerHTML = `<div class="mr-sheet"><i class="grab"></i>${html}<button class="btn ghost mr-close" style="width:100%">關閉</button></div>`;
    document.body.appendChild(m);
    m.onclick = e => { if (e.target === m) m.remove(); };
    m.querySelector('.mr-close').onclick = () => m.remove();
    return m;
  }

  // ---------- 佈置：我的家具 ----------
  // 分類按鈕的小圖：目前房間裡用的那件（沒放就用這類的第一件、淡淡的）
  const SWATCH = ['wall', 'floor', 'view'];
  function catThumb(k, forShop) {
    const r = R(), L = D.items.filter(i => i.slot === srcSlot(k));
    const toyOwn = k === 'toy' && L.find(i => r.own.includes(i.id)); // 玩具不用換上，有買就亮
    const id = forShop ? (L.find(i => !i.free) || L[0]).id : (toyOwn ? toyOwn.id : (r.eq[k] || L[0].id)), dim = !forShop && !r.eq[k] && !toyOwn;
    if (k === 'pillow' && !forShop) { // 抱枕：只用拿到的當小圖；一個都沒有就是剪影，不露出還沒拿到的樣子
      const got = r.eq.pillow || (L.find(i => r.own.includes(i.id)) || {}).id;
      return got ? `<img class="${r.eq.pillow ? '' : 'dim'}" src="${IMG(got)}" alt="">` : `<img class="sil" src="${IMG(L[0].id)}" alt="">`;
    }
    return SWATCH.includes(k) ? `<i class="th${dim ? ' dim' : ''}" style="background-image:url(${IMG(id)})"></i>` : `<img class="${dim ? 'dim' : ''}" src="${IMG(id)}" alt="">`;
  }
  function catsHtml(attr, cur, forShop) {
    return `<div class="mr-catgrid">${CATS.filter(([k]) => forShop ? !SRC[k] && !STAMP_ONLY[k] : !SHOP_ONLY[k]).map(([k, n]) => `<button ${attr}="${k}" class="${cur === k ? 'on' : ''}">${catThumb(k, forShop)}<span>${n}</span></button>`).join('')}</div>`;
  }
  // 展示櫃裡要放哪 3 隻：從已經有的公仔裡挑，點一下放進去、再點一下拿出來
  function showPicker() {
    const r = R(), on = showList(), mine = D.figures.filter(f => r.figs.includes(f.id) && READY.has(f.id));
    return `<div class="collect-unit" style="margin-top:6px"><b>放進展示櫃的公仔</b><span>${on.length} / ${SHOW_N}</span></div>
      ${mine.length ? `<p class="muted" style="font-size:12px;margin:0">點一下放進去，再點一次拿出來，最多 ${SHOW_N} 隻</p>
      <div class="mr-figgrid">${mine.map(f => `<button class="mr-fc pick${on.includes(f.id) ? ' sel' : ''}" data-show="${f.id}"><img src="${IMG(f.id)}" alt=""><b>${esc(f.zh)}</b>${on.includes(f.id) ? '<small>展示中</small>' : ''}</button>`).join('')}</div>`
      : '<p class="muted" style="font-size:13px;text-align:center">還沒有公仔，去「盲盒」抽一個吧</p>'}`;
  }
  // 盆栽左組／右組裡面選這一組的花盆圖案：原本的米白盆＋買過的花盆圖案
  function potPicker() {
    const r = R(), k = POTKEY[cat], id = r.eq[cat], mine = D.items.filter(i => i.slot === 'pot' && r.own.includes(i.id)), cur = r.eq[k] || '';
    const head = `<div class="collect-unit" style="margin-top:6px"><b>這一組的花盆圖案</b></div>`;
    if (id && !POTABLE.has(id)) return head + '<p class="muted" style="font-size:13px;margin:0">這一組是聖誕盆栽，花盆是固定的，不能換</p>';
    return head + `<div class="mr-grid">${[{ id: '', en: 'plain pot', zh: '原本的米白盆' }].concat(mine).map(p => `<button class="mr-opt${cur === p.id ? ' on' : ''}" data-pot="${p.id}"><img src="${IMG(p.id || 'pot-plain')}" alt=""><b>${esc(p.en)}</b><small>${cur === p.id ? '使用中' : esc(p.zh)}</small></button>`).join('')}</div>
      ${mine.length ? '' : '<p class="muted" style="font-size:12px;margin:0">商店的「花盆圖案」可以買可愛的花盆</p>'}`;
  }
  function inventoryHtml() {
    const r = R(), L = D.items.filter(i => i.slot === srcSlot(cat)), mine = L.filter(i => r.own.includes(i.id)), more = L.filter(i => !r.own.includes(i.id) && !i.free && !i.season && !i.stamp).length;
    return `<div class="mr-inv card">
      ${catsHtml('data-cat', cat)}
      <p class="muted" style="font-size:12px;margin:0">點一下換上，再點一次就收起來</p>
      <div class="mr-grid">
        ${mine.map(i => { const on = cat === 'toy' ? toysHere().includes(i.id) : r.eq[cat] === i.id; return `<button class="mr-opt${on ? ' on' : ''}" data-use="${i.id}"><img src="${IMG(i.id)}" alt=""><b>${esc(i.en)}</b><small>${on ? (cat === 'toy' ? '在房間裡' : '使用中') : esc(i.zh)}</small></button>`; }).join('')}
      </div>
      ${mine.length ? '' : `<p class="muted" style="font-size:13px;text-align:center">${cat === 'pillow' ? '集點卡蓋到 Day5、Day10…就會拿到抱枕' : '這一類還沒有東西'}</p>`}
      ${cat === 'pillow' && L.length > mine.length ? `<p class="muted" style="font-size:12px;margin:0;text-align:center">還有 ${L.length - mine.length} 個抱枕，集點卡會送</p>` : ''}
      ${cat === 'figshelf' ? showPicker() : ''}
      ${POTKEY[cat] ? potPicker() : ''}
      ${more ? `<button class="btn ghost" data-shop="${srcSlot(cat)}" style="width:100%">商店還有 ${more} 件${esc(CAT_NAME[srcSlot(cat)])}</button>` : ''}
    </div>`;
  }

  // ---------- 買東西 ----------
  function goalLine(after) {
    const g = A().myGoal(after);
    return g ? `<div class="mr-row muted"><span>我的目標：${esc(g.name)}</span><span>${after >= g.cost ? '夠換了' : '還差 ' + (g.cost - after) + ' 隻'}</span></div>` : '';
  }
  function buy(it) {
    const S = A().S, after = S.fish - it.price, ok = after >= 0;
    const m = sheet(`
      <div class="mr-buy"><img src="${IMG(it.id)}" alt=""><b>${esc(it.en)}</b><span class="muted">${esc(it.kk || '')}　${esc(it.zh)}</span></div>
      <div class="mr-box">
        <div class="mr-row"><span>價錢</span><b class="pink">${it.price} 隻小魚乾</b></div>
        ${ok ? `<div class="mr-row"><span>買了之後還剩</span><b>${after} 隻</b></div>${goalLine(after)}` : `<div class="mr-row"><span>還差</span><b class="pink">${-after} 隻</b></div>`}
      </div>
      <div class="pair"><button class="btn ghost" data-no>再想想</button><button class="btn" data-yes ${ok ? '' : 'disabled'}>${ok ? '買下來' : '小魚乾不夠'}</button></div>`);
    m.querySelector('.mr-close').remove();
    m.querySelector('[data-no]').onclick = () => m.remove();
    m.querySelector('[data-yes]').onclick = () => {
      if (!ok) return;
      if (it.season && !xmasOpen()) { m.remove(); return A().toast('聖誕節專區明年 12 月再開'); }
      const r = R(); S.fish -= it.price; if (!r.own.includes(it.id)) r.own.push(it.id); (r.bought = r.bought || []).push({ id: it.id, t: Date.now() });
      if (it.slot === 'toy') { const T = r.rooms[r.cur].toys; if (!T.includes(it.id) && toysHere().length < TOYPOS.length) T.push(it.id); }
      else r.eq[putSlot(it)] = it.id;
      A().save();
      m.remove(); A().snd('complete'); setTimeout(() => A().snd('fish'), 600);
      A().toast(`買好了！${it.zh}放進房間了`);
      setTimeout(() => A().say(it.en, false, true), 300);
      refresh();
    };
  }

  // ---------- 盲盒 ----------
  function seriesOf(no) { return D.figures.filter(f => f.series === no); }
  // 盲盒：6 彈混在一起抽（Alex 2026-12-01），抽到的一定是還沒有的；特別款（series 0）不用抽
  function poolLeft() { const r = R(), ok = new Set(D.series.filter(s => s.ready).map(s => s.no)); return D.figures.filter(f => ok.has(f.series) && !r.figs.includes(f.id)); }
  // 開盲盒（Alex 2026-12-01 選 A）：從小貨架挑一盒 → 點盒子搖 3 下 → 盒蓋彈開、公仔跳出來
  // → 英文單字卡、三花貓開心、這一彈收集進度、放進展示櫃。小魚乾一按「抽一個」就扣，挑哪一盒結果都一樣。
  // 盒子各部分在原圖上的大小（關著的盒子 288x298 當基準）：盒身往下 34、盒蓋在最上面
  // 紫色星星盲盒（Alex 2026-12-01 選第 4 款）：三個對齊的畫格 關著／撕開／打開，加一條撕下來的紙條。STRIP＝紙條在畫格上的位置（比例）
  const STRIP = 'left:42.05%;width:15.91%;top:10.12%;height:30.12%'; // 封條在盒頂中間的接縫上（Alex 2026-12-01：真的盲盒是撕上面）
  // 彩帶：打開時從盒子噴出來（飄久一點），之後在框裡一直慢慢飄下來，直到關掉（Alex 2026-12-01）
  const CONF = ['#F48FB1', '#CE93D8', '#FFCC80', '#A5D6A7', '#90CAF9', '#FFF59D'];
  function confPiece(i) { const d = document.createElement('i'); d.className = 'mr-conf'; d.style.background = CONF[i % CONF.length]; if (i % 3 === 0) d.style.borderRadius = '50%'; return d; }
  function party(m, from) {
    const b = from.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height * 0.25;
    for (let i = 0; i < 46; i++) {
      const d = confPiece(i); d.style.left = cx + 'px'; d.style.top = cy + 'px'; m.appendChild(d);
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 120 + Math.random() * 150;
      const dx = Math.cos(ang) * v, dy = Math.sin(ang) * v, rot = (Math.random() - 0.5) * 900, t = 2600 + Math.random() * 1200;
      d.animate([
        { transform: 'translate(-50%,-50%) rotate(0) scale(0.6)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${rot / 3}deg) scale(1)`, opacity: 1, offset: 0.3 },
        { transform: `translate(calc(-50% + ${dx * 1.4}px), calc(-50% + ${dy + 260}px)) rotate(${rot}deg) scale(1)`, opacity: 1, offset: 0.85 },
        { transform: `translate(calc(-50% + ${dx * 1.5}px), calc(-50% + ${dy + 300}px)) rotate(${rot}deg) scale(1)`, opacity: 0 }
      ], { duration: t, delay: Math.random() * 150, easing: 'cubic-bezier(.2,.6,.5,1)', fill: 'forwards' });
      setTimeout(() => d.remove(), t + 300);
    }
    // 之後一直飄的彩帶（在框的後面，不會擋到字）
    const st = m.querySelector('.mr-stage'), rain = document.createElement('div'); rain.className = 'mr-rain'; st.prepend(rain);
    let k = 0;
    const tick = setInterval(() => {
      if (!m.isConnected) return clearInterval(tick);
      const d = confPiece(k++), H = st.offsetHeight, sway = (Math.random() - 0.5) * 60, t = 3200 + Math.random() * 1800;
      d.style.left = (Math.random() * 100) + '%'; d.style.top = '-14px'; rain.appendChild(d);
      d.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${sway}px, ${H / 2}px) rotate(${180 + Math.random() * 180}deg)`, offset: 0.5 }, { transform: `translate(${-sway / 2}px, ${H + 30}px) rotate(${360 + Math.random() * 360}deg)` }],
        { duration: t, easing: 'linear', fill: 'forwards' });
      setTimeout(() => d.remove(), t + 100);
    }, 170);
  }
  function draw() {
    const S = A().S, r = R(), left = poolLeft();
    if (!left.length) return A().toast('全部的公仔都收集完了！');
    if (S.fish < D.price) return A().toast(`小魚乾不夠，還差 ${D.price - S.fish} 隻`);
    const f = left[Math.floor(Math.random() * left.length)], s = D.series.find(x => x.no === f.series);
    S.fish -= D.price; r.figs.push(f.id);
    const autoShow = showList().length < SHOW_N;
    if (autoShow) r.show = showList().concat(f.id); // 展示櫃還有空位就直接放進去
    A().save();
    const m = document.createElement('div'); m.className = 'mr-open';
    const boxes = [0, 1, 2, 3, 4, 5].map(i => `<button class="mr-pbox" data-pick="${i}" style="left:${[22, 50, 78][i % 3]}%;top:${i < 3 ? 42 : 79}%"><img src="${IMG('ub-closed')}" alt=""></button>`).join('');
    m.innerHTML = `<div class="mr-stage">
      <div class="mr-stage-top">MOJO 盲盒</div>
      <div class="mr-pick"><b>挑一盒吧</b><div class="mr-shelfbox"><img src="${IMG('box-shelf')}" alt="">${boxes}</div></div>
      <div class="mr-unbox" hidden>
        <div class="mr-ub"><img class="ub-f ub-closed" src="${IMG('ub-closed')}" alt=""><img class="ub-f ub-torn" src="${IMG('ub-torn')}" alt=""><img class="ub-f ub-open" src="${IMG('ub-open')}" alt=""><img class="ub-strip" src="${IMG('ub-strip')}" alt="" style="${STRIP}"><div class="ub-figwrap"><img class="ub-fig" src="${IMG(f.id)}" alt=""></div></div>
        <p class="mr-hint">點盒子，把上面的封條撕掉</p>
      </div>
      <div class="mr-after"></div>
    </div>`;
    document.body.appendChild(m);
    const ub = m.querySelector('.mr-ub');
    // ① 挑一盒：其他的淡掉，選的那盒放大移到中間
    // 第一下：那一盒晃一晃（選它）；再點同一盒：拿下來。點別盒就換選那一盒（Alex 2026-12-01）
    let sel = null;
    m.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
      if (m.classList.contains('picked')) return;
      if (sel !== b) {
        if (sel) sel.classList.remove('sel', 'wig');
        sel = b; b.classList.add('sel'); b.classList.remove('wig'); void b.offsetWidth; b.classList.add('wig');
        window.FX && FX.pop(1); m.querySelector('.mr-pick > b').textContent = '再點一次，就拿這一盒';
        return;
      }
      m.classList.add('picked'); b.classList.add('chosen'); window.FX && FX.pop(4);
      setTimeout(() => { m.querySelector('.mr-pick').hidden = true; m.querySelector('.mr-unbox').hidden = false; }, 450);
    });
    // ② 點兩下打開：第 1 下用力搖，第 2 下打開（Alex 2026-12-01）
    let taps = 0;
    ub.onclick = () => {
      if (taps >= 2) return;
      taps++;
      // 第一下：從中間撕開，紙條飛走、盒子抖一下；第二下：上面兩片蓋子打開（Alex 2026-12-01）
      if (taps < 2) { ub.classList.add('torn'); window.FX && FX.pop(5); m.querySelector('.mr-hint').textContent = '再點一下，打開盒蓋！'; return; }
      openIt();
    };
    function openIt() {
      m.querySelector('.mr-hint').textContent = '';
      ub.classList.add('opened'); A().snd('complete');
      setTimeout(() => { party(m, ub); A().hearts && A().hearts(ub, m); }, 120);
      setTimeout(() => { A().say(f.en, false, true); m.querySelector('.mr-stage-top').textContent = `第 ${s.no} 彈「${s.name}」`; }, 700);
      setTimeout(after, 650);
    }
    // ③ 開完：單字卡、收集進度、展示櫃、按鈕
    function after() {
      const L = seriesOf(s.no), n = L.filter(x => r.figs.includes(x.id)).length, again = poolLeft().length && S.fish >= D.price;
      const box = m.querySelector('.mr-after');
      box.innerHTML = `
        <div class="mr-ucard"><div class="ribbon"><span>${esc(f.zh)}</span></div><b>${esc(f.en)}</b><span class="kk">${esc(f.kk || '')}<span class="pos-tag">${esc(f.pos || '')}</span></span>
          <div class="pair"><button class="btn small" data-play>播放</button><button class="btn small ghost" data-slow>慢速</button></div></div>
        <div class="mr-prog"><div>${L.map(x => `<img class="${x.id === f.id ? 'new' : r.figs.includes(x.id) ? 'on' : ''}" src="${IMG(x.id)}" alt="">`).join('')}</div><small>第 ${s.no} 彈收集 ${n} / ${L.length}${n === L.length ? '，這一彈收集完成了！' : ''}</small></div>
        <div class="mr-showline">${autoShow ? '已經放進牆上的展示櫃了' : `<button class="btn small warm" data-toshow>放進展示櫃</button>`}</div>
        <div class="pair mr-open-btn"><button class="btn ghost" data-ok>好</button><button class="btn" data-again ${again ? '' : 'disabled'}>${again ? '再抽一個' : '小魚乾不夠'}</button></div>`;
      m.classList.add('done');
      box.querySelector('[data-play]').onclick = () => A().say(f.en, false, true);
      box.querySelector('[data-slow]').onclick = () => A().say(f.en, true, true);
      const ts = box.querySelector('[data-toshow]');
      if (ts) ts.onclick = () => { // 展示櫃滿了：選一隻換下來
        const cur = showList();
        box.querySelector('.mr-showline').innerHTML = `<small>換掉哪一隻？</small><div class="mr-swap">${cur.map(id => `<button data-swap="${id}"><img src="${IMG(id)}" alt=""><b>${esc(item(id).zh)}</b></button>`).join('')}</div>`;
        box.querySelectorAll('[data-swap]').forEach(b => b.onclick = () => {
          r.show = showList().map(id => id === b.dataset.swap ? f.id : id); A().save();
          box.querySelector('.mr-showline').textContent = `換好了，${f.zh}放進展示櫃了`;
        });
      };
      box.querySelector('[data-ok]').onclick = () => { m.remove(); refresh(); };
      box.querySelector('[data-again]').onclick = () => { m.remove(); refresh(); draw(); };
    }
  }

  // ---------- 頁面 ----------
  let tab = 'room', editing = false, cat = 'wall', shopCat = null;
  // 在同一頁裡換東西時，畫面停在原本的位置，不跳回最上面（Alex 2026-12-01）
  // 佈置時只換房間圖和「我的家具」清單，不整頁重畫（iPhone 整頁重畫會跳到最上面）
  function refresh() {
    const v = document.getElementById('view'), y = window.scrollY;
    const room = v.querySelector('#mrRoom'), inv = v.querySelector('.mr-inv');
    if (tab === 'room' && editing && room && inv) {
      v.style.minHeight = Math.max(v.offsetHeight, parseFloat(v.style.minHeight) || 0) + 'px'; // 撐住高度，換成東西少的分類時頁面不會變短往上跳
      const nr = document.createElement('div'); nr.innerHTML = layers(true); morphKids(room, nr);
      const tmp = document.createElement('div'); tmp.innerHTML = inventoryHtml(); morph(inv, tmp.firstElementChild);
      bind();
      if (window.scrollY !== y) window.scrollTo(0, y);
      return;
    }
    const h = Math.max(v.offsetHeight, parseFloat(v.style.minHeight) || 0);
    page(tab);
    v.style.minHeight = h + 'px'; // 內容變短時先撐住高度，畫面才不會被往上拉
    window.scrollTo(0, y);
  }
  // 只換有變的地方：一樣的圖片節點留著不動，畫面才不會整個閃一下（Alex 2026-12-01 手機上回報）
  function morph(a, b) {
    if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.replaceWith(b); return b; }
    if (a.nodeType === 3) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return a; }
    if (a.nodeType !== 1) return a;
    [...a.attributes].forEach(x => { if (!b.hasAttribute(x.name)) a.removeAttribute(x.name); });
    [...b.attributes].forEach(x => { if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value); });
    morphKids(a, b);
    return a;
  }
  function morphKids(a, b) {
    const ac = [...a.childNodes], bc = [...b.childNodes], key = n => n.nodeType === 1 ? n.getAttribute('data-k') : null;
    let out;
    if (bc.some(key)) { // 房間的每一層用 data-k 對應（家具收起來或多一件時，其他的不受影響）
      const old = new Map(ac.filter(key).map(n => [key(n), n]));
      out = bc.map(n => { const o = key(n) && old.get(key(n)); if (!o) return n; old.delete(key(n)); return morph(o, n); });
    } else if (ac.length === bc.length) { out = ac.map((n, i) => morph(n, bc[i])); }
    else out = bc;
    if (out.length !== a.childNodes.length || out.some((n, i) => a.childNodes[i] !== n)) a.replaceChildren(...out);
  }
  function bind() {
    const v = document.getElementById('view'), S = A().S, r = R();
    v.querySelectorAll('[data-mtab]').forEach(b => b.onclick = () => { location.hash = b.dataset.mtab === 'room' ? '#room' : '#room/' + b.dataset.mtab; });
    v.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { location.hash = b.dataset.go; });
    v.querySelectorAll('#mrRoom .tap[data-it]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      if (!editing) { const it = item(b.dataset.it); if (it && it.act) return playToy(it); return wordCard(b.dataset.it); }
      if (b.classList.contains('mr-sfig')) { cat = 'figshelf'; refresh(); return; }
      const it = item(b.dataset.it); cat = SRC[b.dataset.slot] ? b.dataset.slot : useSlot(it.slot); refresh(); // 點盆栽組就打開那一組
      setTimeout(() => { const p = document.querySelector('.mr-inv'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 50);
    });
    v.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { cat = b.dataset.cat; refresh(); });
    v.querySelectorAll('[data-use]').forEach(b => b.onclick = () => {
      const id = b.dataset.use; // 點正在用的那件＝收起來
      if (cat === 'toy') { // 玩具：點一下擺進這間，再點一次收起來，一間最多 4 個
        const T = r.rooms[r.cur].toys;
        if (toysHere().includes(id)) T.splice(T.indexOf(id), 1);
        else { if (toysHere().length >= TOYPOS.length) return A().toast(`一間最多擺 ${TOYPOS.length} 個玩具，先點一個收起來`); T.push(id); A().say(item(id).en, false, true); }
        A().save(); return refresh();
      }
      if (r.eq[cat] === id) delete r.eq[cat]; else { r.eq[cat] = id; A().say(item(id).en, false, true); }
      if (cat === 'acc') window.CAT_ACC = r.eq.acc || ''; // 換上／拿下頭上配件，所有貓咪馬上跟著換
      A().save(); refresh();
    });
    v.querySelectorAll('[data-pot]').forEach(b => b.onclick = () => {
      const k = POTKEY[cat], id = b.dataset.pot; if (!k) return;
      if (id) { r.eq[k] = id; A().say(item(id).en, false, true); } else delete r.eq[k];
      A().save(); refresh();
    });
    v.querySelectorAll('[data-show]').forEach(b => b.onclick = () => {
      const id = b.dataset.show; r.show = showList();
      if (r.show.includes(id)) r.show = r.show.filter(x => x !== id);
      else if (r.show.length >= SHOW_N) return A().toast(`最多放 ${SHOW_N} 隻，先點一隻拿出來`);
      else { r.show.push(id); A().say(item(id).en, false, true); }
      A().save(); refresh();
    });
    v.querySelectorAll('[data-shop]').forEach(b => b.onclick = () => { shopCat = b.dataset.shop; location.hash = '#room/shop'; });
    v.querySelectorAll('[data-scat]').forEach(b => b.onclick = () => { shopCat = shopCat === b.dataset.scat ? null : b.dataset.scat; refresh(); });
    const e = v.querySelector('#mrEdit'); if (e) e.onclick = () => { editing = !editing; refresh(); };
    v.querySelectorAll('[data-room]').forEach(b => b.onclick = () => { const i = +b.dataset.room; if (i === R().cur) return; R().cur = i; R(); A().save(); refresh(); });
    const nr = v.querySelector('[data-newroom]'); if (nr) nr.onclick = () => nameBox('新房間的名字', '房間 ' + (R().rooms.length + 1), n => {
      const r2 = R(), acc = r2.eq.acc; r2.rooms.push({ name: n, toys: [], eq: Object.assign({ catbed: 'cardboard-box' }, acc ? { acc } : {}) }); r2.cur = r2.rooms.length - 1; A().save();
      A().toast('新房間蓋好了，按「佈置」放家具吧'); refresh(); });
    const rn = v.querySelector('#mrRename'); if (rn) rn.onclick = () => nameBox('房間的名字', R().rooms[R().cur].name, n => { R().rooms[R().cur].name = n; A().save(); refresh(); });
    const c = v.querySelector('#mrCat'); roomCat = c ? A().addCat(c, { fixed: true }) : null; clearTimeout(lifeT); life = null; if (c) catLife(c);
    v.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
      const it = item(b.dataset.buy);
      if (R().own.includes(it.id)) {
        if (it.slot === 'toy') { const T = R().rooms[R().cur].toys; if (toysHere().includes(it.id)) return A().toast('已經在房間裡了'); if (toysHere().length >= TOYPOS.length) return A().toast(`一間最多擺 ${TOYPOS.length} 個玩具，去「佈置」收起一個再換`); T.push(it.id); }
        else R().eq[putSlot(it)] = it.id;
        A().save(); A().toast('換上了'); return refresh();
      }
      if (it.season && !xmasOpen()) return A().toast('聖誕節專區明年 12 月再開');
      if (it.need) return A().toast(needText(it.need));
      buy(it);
    });
    v.querySelectorAll('[data-fig]').forEach(b => b.onclick = () => { const f = item(b.dataset.fig); if (r.figs.includes(f.id)) wordCard(f.id); else A().toast(f.need ? needText(f.need) : '抽盲盒才會拿到喔'); });
    const d = v.querySelector('#mrDraw'); if (d) d.onclick = draw;
  }
  function page(t) {
    if (!D) return load().then(() => page(t));
    if (t !== tab) editing = false;
    tab = t || 'room';
    const S = A().S, r = R(), got = grantUnlocks();
    const tabs = [['room', '我的房間'], ['shop', '商店'], ['box', '盲盒'], ['figs', '公仔櫃']];
    let body = '';
    if (tab === 'room') {
      body = `
        ${editing ? `<p class="mr-editing-name">正在佈置：<b>${esc(r.rooms[r.cur].name)}</b></p>` : `<div class="mr-rooms">${r.rooms.map((x, i) => `<button data-room="${i}" class="${i === r.cur ? 'on' : ''}">${esc(x.name)}</button>`).join('')}<button data-newroom>新增房間</button></div>`}
        <div class="mr-room${editing ? ' editing' : ''}" id="mrRoom">${layers(true)}${editing ? '' : `<div class="mr-cat" id="mrCat" style="${catStyle()}"></div>`}</div>
        ${editing ? `<p class="muted mr-tip">點房間裡的東西，或在下面選分類，再點要換上的家具</p>
          <button class="btn" id="mrEdit" style="width:100%">佈置好了</button>${inventoryHtml()}` : `
        <p class="muted mr-tip">點房間裡的東西，看它的英文。三花貓住在妳選的這一間，結算畫面也會用這一間</p>
        <div class="mr-big2"><button id="mrEdit"><img src="${uiImg('edit')}" alt="">佈置</button><button data-go="#room/shop"><img src="${uiImg('shop')}" alt="">商店</button></div>
        <div class="mr-stats card"><span>家具單字 <b>${r.own.filter(id => item(id) && !item(id).free && CAT_NAME[item(id).slot]).length}</b> / ${D.items.filter(i => !i.free && CAT_NAME[i.slot] && (sellable(i) || r.own.includes(i.id))).length}</span><span>公仔 <b>${r.figs.length}</b> / ${D.figures.length}</span><span>很熟 <b>${box4()}</b> 個字</span></div>
        <button class="btn ghost" id="mrRename" style="width:100%">幫「${esc(r.rooms[r.cur].name)}」改名字</button>
        <div class="collect-head"><b>我的收藏</b><span>碗、單字圖鑑、貓咪動作都在這裡</span></div>
        <div class="mr-links"><button class="c1" data-go="#collect/bowl">我的碗</button><button class="c2" data-go="#collect/words">單字圖鑑</button><button class="c3" data-go="#collect/cats">貓咪動作</button></div>`}`;
    } else if (tab === 'shop') {
      const ks = CATS.map(c => c[0]);
      body = `<p class="muted" style="font-size:13px">買了會直接放進房間，每一件都是英文單字。</p>
        ${xmasOpen() ? xmasBanner() : ''}
        ${catsHtml('data-scat', shopCat, true)}` +
        (shopCat ? [shopCat] : ks).map(k => { const L = D.items.filter(i => i.slot === k && !i.free && !i.season && !i.stamp); return L.length ? `
        <div class="card" id="shop-${k}"><div class="collect-unit"><b>${CAT_NAME[k]}</b></div><div class="mr-grid">${L.map(shopCard).join('')}</div></div>` : ''; }).join('');
    } else if (tab === 'xmas') {
      body = xmasPage();
    } else if (tab === 'box') {
      const s = poolLeft().length;
      body = `
        <div class="card mr-boxcard"><img src="${IMG('ub-closed')}" alt=""><div><b>${s ? `MOJO 盲盒（還有 ${s} 隻沒抽到）` : '全部的公仔都收集完了'}</b><span class="muted">${s ? `${D.series.length} 彈混在一起，一次 ${D.price} 隻小魚乾，抽到的一定是還沒有的` : '好厲害！'}</span></div></div>
        <button class="btn" id="mrDraw" style="width:100%" ${s && S.fish >= D.price ? '' : 'disabled'}>${s ? (S.fish >= D.price ? `抽一個（${D.price} 隻）` : `還差 ${D.price - S.fish} 隻`) : '收集完成'}</button>
        ${D.series.map(se => { const L = seriesOf(se.no), n = L.filter(f => r.figs.includes(f.id)).length; return `
          <div class="card"><div class="collect-unit"><b>第 ${se.no} 彈 ${n ? esc(se.name) : "？？？"}</b><span>${se.ready ? `${n} / ${L.length}` : '即將推出'}</span></div>
          <div class="mr-figgrid">${L.map(f => figCell(f)).join('')}</div></div>`; }).join('')}
        <div class="card"><div class="collect-unit"><b>特別款（學習解鎖，不用抽）</b></div><div class="mr-figgrid">${seriesOf(0).map(f => figCell(f, true)).join('')}</div></div>`;
    } else {
      body = `<div class="collect-head"><b>已收集 ${r.figs.length} / ${D.figures.length}</b><span>點公仔可以聽它的英文</span></div>
        <div class="mr-cab">${D.series.concat([{ no: 0, name: '特別款', ready: true }]).filter(se => seriesOf(se.no).some(f => r.figs.includes(f.id))).map(se => `
          <div class="mr-cab-title">${se.no ? `第 ${se.no} 彈 ` : ''}${esc(se.name)}</div>
          <div class="mr-cab-shelf">${seriesOf(se.no).map(f => r.figs.includes(f.id) ? `<button class="mr-cab-fig" data-fig="${f.id}"><img src="${IMG(f.id)}" alt=""><b>${esc(f.zh)}</b></button>` : `<span class="mr-cab-fig empty"><i>？</i></span>`).join('')}</div>`).join('') || '<p class="mr-cab-empty">還沒有公仔，去「盲盒」抽一個吧</p>'}</div>`;
    }
    A().render(`
      <div class="hello"><h1 style="font-size:24px;font-weight:900">房間</h1><span class="pill purple fish-pill" data-fish><img src="img/fish/fish.webp" alt="">小魚乾 <span data-count="${S.fish}">${S.fish}</span></span></div>
      <div class="mr-tabs">${tabs.map(([id, n]) => `<button data-mtab="${id}" class="${tab === id || (tab === 'xmas' && id === 'shop') ? 'on' : ''}"><img src="${uiImg('tab-' + id)}" alt=""><span>${n}</span></button>`).join('')}</div>
      ${body}`, 'collect');
    bind();
    if (got.length) setTimeout(() => A().toast('學習解鎖：' + got.map(x => x.zh).join('、')), 400);
    if (r.refund) { const n = r.refund; delete r.refund; A().save(); setTimeout(() => A().toast(`床拿掉了、條紋地毯改成免費送妳，之前買的退還 ${n} 隻小魚乾`), 900); }
  }
  // 商店上方的聖誕大卡（Alex 2026-12-03 選 A：點進去才是專區頁）
  function xmasItems() { return D.items.filter(i => i.season === 'xmas'); }
  function xmasBanner() {
    return `<button class="xm-banner" data-go="#room/xmas">
      <img class="xm-bells" src="${IMG('jingle-bells')}" alt="">
      <span class="xm-row"><img class="xm-art" src="${IMG('classic-tree')}" alt="">
        <span class="xm-txt"><b>聖誕節專區</b><span>${xmasItems().length} 件聖誕家具，每個分類都有</span><span class="xm-when"><span>12/31 前都買得到</span><i class="xm-left">${xmasLeftText()}</i></span></span></span>
      <i class="xm-stripe"></i></button>`;
  }
  const XGROUP = { cabinet: '聖誕樹、壁爐' };
  function xmasPage() {
    const r = R(), L = xmasItems(), got = L.filter(i => r.own.includes(i.id)).length, open = xmasOpen();
    const groups = CATS.map(c => c[0]).filter(k => L.some(i => i.slot === k));
    return `<button class="btn ghost small xm-back" data-go="#room/shop">回商店</button>
      <div class="xm-head">
        <img class="xm-mist" src="${IMG('mistletoe')}" alt="">
        <div class="xm-title"><b>聖誕節專區</b>${open ? `<i class="xm-left">${xmasLeftText()}</i>` : ''}</div>
        <p>${open ? '12/31 前都買得到。買過的會一直留在「我的家具」，沒買到的明年 12 月還會再回來。' : '今年的聖誕節專區結束了，明年 12 月會再回來。買過的都在「我的家具」裡。'}</p>
        <div class="xm-foot"><span class="xm-got">已收集 ${got} / ${L.length}</span><img src="${IMG('jingle-bells')}" alt=""></div>
        <i class="xm-stripe"></i>
      </div>
      ${groups.map((k, n) => { const G = L.filter(i => i.slot === k); return `
      <div class="card xm-sec ${n % 2 ? 'r' : 'g'}"><div class="collect-unit"><b class="xm-tag">${XGROUP[k] || CAT_NAME[k]}</b><span>${G.length} 件</span></div><div class="mr-grid">${G.map(i => open || r.own.includes(i.id) ? shopCard(i) : `<span class="mr-opt off"><img src="${IMG(i.id)}" alt=""><b>${esc(i.en)}</b><span class="zh">${esc(i.zh)}</span><small>明年 12 月</small></span>`).join('')}</div></div>`; }).join('')}
      <i class="xm-stripe"></i>`;
  }
  function shopCard(i) {
    const r = R(), own = r.own.includes(i.id), on = i.slot === 'toy' ? toysHere().includes(i.id) : Object.values(r.eq).includes(i.id);
    return `<button class="mr-opt${on ? ' on' : ''}${!own && i.need ? ' lock' : ''}" data-buy="${i.id}"><img src="${IMG(i.id)}" alt=""><b>${esc(i.en)}</b><span class="zh">${esc(i.zh)}</span><small>${on ? (i.slot === 'toy' ? '在房間裡' : '使用中') : own ? '已擁有，點一下換上' : i.need ? needText(i.need) : i.price + ' 隻'}</small></button>`;
  }
  function figCell(f, special) {
    const r = R(), on = r.figs.includes(f.id), ok = READY.has(f.id);
    return `<button class="mr-fc${on ? ' on' : ''}" data-fig="${f.id}">${ok ? `<img src="${IMG(f.id)}" alt="">` : '<span class="mr-q">？</span>'}<b>${on ? esc(f.zh) : '？？？'}</b>${special && !on ? `<small>${needText(f.need)}</small>` : ''}</button>`;
  }

  function load() {
    return fetch('data/room.json?v=' + A().APP_VERSION).then(r => r.json()).then(j => {
      D = j;
      return fetch('img/myroom/list.json?v=' + A().APP_VERSION).then(r => r.json()).then(L => { L.forEach(x => READY.add(x)); }).catch(() => {});
    }).then(testAll).then(() => { R(); window.CAT_ACC = ''; }); // R() 會把舊存檔換成好幾間房間的格式；頭上配件先不戴
  }
  // 測試用（Alex 2026-12-01）：本機測試網址加 ?testall → 小魚乾 9999、商店每件家具都放進「我的家具」。
  // 只在 localhost／127.0.0.1／192.168.x 有用，正式網站（github.io）不會觸發。
  function testAll() {
    if (!isLocal() || !/[?&]testall\b/.test(location.search)) return;
    const S = A().S, r = R();
    S.fish = Math.max(S.fish || 0, 9999);
    D.items.forEach(i => { if (!i.stamp && !r.own.includes(i.id)) r.own.push(i.id); }); // 抱枕是集點卡送的，不放
    A().save();
  }
  // 集點卡送抱枕（app.js 呼叫）：放進 own，直接換上新的（舊的在佈置「抱枕」可以換回來）。回傳 false＝已經有了
  function grantPillow(id) {
    if (!D) return false;
    const r = R(), it = item(id); if (!it) return false;
    if (r.own.includes(id)) return false;
    r.own.push(id); r.eq.pillow = id;
    A().save(); return true;
  }
  const stampItems = () => (D ? D.items.filter(i => i.stamp) : []);
  const ownsItem = id => !!D && R().own.includes(id);
  window.LaraRoom = { grantPillow, stampItems, ownsItem, _route: (a, b, skip) => route(a, b, skip), _blocked: blocked, _xmasLeft: xmasLeft, _geo: geo, _toypos: TOYPOS, page, layers: () => (D ? layers(false) : ''), load, ready: () => !!D };
})();
