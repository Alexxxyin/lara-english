// 會動的三花貓：每個動作是一張 3x3 的連續畫格（ChatGPT 畫），依序播放。
// 每個動作停留 3～4 秒後自動換下一個；點一下貓咪會馬上換另一個動作。
(function () {
  const ACTIONS = [
    { id: 'roll', name: '趴著翻滾' },
    { id: 'yawn', name: '打哈欠' },
    { id: 'tail', name: '玩自己的尾巴' },
    { id: 'butterfly', name: '撲蝴蝶', keepY: true },
    { id: 'belly', name: '翻肚' },
    { id: 'pawsup', name: '四腳朝天' },
    { id: 'stretch', name: '伸懶腰' },
    { id: 'groom', name: '洗臉' },
    { id: 'wave', name: '揮手打招呼' },
    { id: 'knead', name: '踩奶' },
    { id: 'sleep', name: '縮成一團睡覺' },
    { id: 'scratch', name: '抓抓耳朵' },
    { id: 'yarn', name: '玩毛線球' },
    { id: 'fish', name: '吃小魚乾' },
    { id: 'tilt', name: '歪頭' },
    { id: 'walk', name: '走路', hidden: true }, // 房間裡走去地毯用（2026-12-02），不在平常輪播裡
    { id: 'hop', name: '跳出／跳進貓窩', hidden: true, keepY: true },
    { id: 'pyarn', name: '玩毛線球', hidden: true }, // 房間裡玩地上的玩具（2026-12-02），畫格裡的玩具跟商店的一樣
    { id: 'pwand', name: '玩逗貓棒', hidden: true },
    { id: 'pfish', name: '吃小魚乾零食', hidden: true },
    { id: 'pblanket', name: '在小毯子上踩奶', hidden: true },
    { id: 'pbell', name: '玩鈴鐺球', hidden: true }, // 聖誕玩具（2026-12-03），畫格裡是聖誕版的玩具
    { id: 'pcane', name: '玩拐杖糖逗貓棒', hidden: true },
    { id: 'pginger', name: '咬薑餅人', hidden: true },
    { id: 'pxblanket', name: '在聖誕小毯子上踩奶', hidden: true },
    { id: 'kneadrug', name: '在地毯上踩踩', hidden: true }
  ];
  window.CAT_HAVE = ['walk', 'hop', 'pyarn', 'pwand', 'pfish', 'pblanket', 'kneadrug', 'pbell', 'pcane', 'pginger', 'pxblanket']; // 已經畫好的房間專用動作（ChatGPT 畫完一組就加進來）
  const FPS = 6;
  const sheets = {};
  // 頭上配件（2026-12-02）：window.CAT_ACC = 'acc-bow' 之類，所有貓咪都戴。
  // heads.json＝每個動作每一格兩隻耳朵中間的位置 x,y、兩耳距離 w、頭歪的角度 a（格子座標），沒有的動作（翻滾、翻肚、四腳朝天）戴配件時不做。
  // k＝配件寬度是兩耳距離的幾倍，dy＝配件底部往下放多少（兩耳距離的倍數）
  const ACC = { 'acc-bow': { k: 0.9, dy: 0.2 }, 'acc-crown': { k: 0.85, dy: 0.22 }, 'acc-strawberry': { k: 1.08, dy: 0.24 }, 'acc-party': { k: 0.7, dy: 0.22 } };
  let HEADS = null; const accImg = {};
  fetch('img/cat/anim/heads.json').then(r => r.json()).then(j => { HEADS = j; }).catch(() => {});
  function accOn() { const id = window.CAT_ACC; if (!id || !ACC[id] || !HEADS) return null; if (!accImg[id]) { accImg[id] = new Image(); accImg[id].src = `img/myroom/${id}.webp`; } return accImg[id].complete && accImg[id].naturalWidth ? id : null; }

  // 讀取畫格，找出每格裡貓咪的範圍，之後把每格對齊（底部、左右置中），播放時才不會跳動
  function loadSheet(id) {
    if (sheets[id]) return sheets[id];
    sheets[id] = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const W = img.naturalWidth, cell = Math.floor(W / 3);
        const c = document.createElement('canvas'); c.width = W; c.height = W;
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
        const frames = [];
        for (let k = 0; k < 9; k++) {
          const x0 = (k % 3) * cell, y0 = Math.floor(k / 3) * cell;
          const d = g.getImageData(x0, y0, cell, cell).data;
          let minX = cell, minY = cell, maxX = -1, maxY = -1;
          const m = Math.floor(cell * 0.02); // 忽略格子最外圈，避免鄰格的殘線
          for (let y = m; y < cell - m; y += 2) for (let x = m; x < cell - m; x += 2) {
            const i = (y * cell + x) * 4;
            if (d[i + 3] > 40 && (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235 || d[i + 3] < 250)) {
              if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
            }
          }
          if (maxX < 0) { minX = 0; minY = 0; maxX = cell - 1; maxY = cell - 1; }
          frames.push({ x: x0 + minX, y: y0 + minY, w: maxX - minX + 1, h: maxY - minY + 1 });
        }
        resolve({ img, cell, frames });
      };
      img.onerror = reject;
      img.src = `img/cat/anim/${id}.webp`;
    });
    return sheets[id];
  }

  function CatPlayer(box, opts) {
    opts = opts || {};
    let list = (opts.actions ? ACTIONS.filter(a => opts.actions.includes(a.id)) : ACTIONS).filter(a => !a.hidden);
    if (window.CAT_READY) {
      const f = list.filter(a => window.CAT_READY.includes(a.id));
      list = f.length ? f : ACTIONS.filter(a => window.CAT_READY.includes(a.id));
    }
    if (opts.only) list = ACTIONS.filter(a => a.id === opts.only); // 收藏頁指定看某個動作
    const canvas = document.createElement('canvas');
    canvas.className = 'cat-canvas';
    box.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let cur = null, sheet = null, frame = 0, timer = null, switchAt = 0, idx = Math.floor(Math.random() * list.length), manual = false; // manual：房間程式自己指定畫哪一格（跳進跳出貓窩，畫格和位置用同一個時鐘）

    function size() {
      const dpr = window.devicePixelRatio || 1; // 用 clientWidth，不受彈出動畫的縮放影響
      canvas.width = Math.round((box.clientWidth || 120) * dpr); canvas.height = Math.round((box.clientHeight || 120) * dpr);
    }
    // 對齊方式：左右維持畫格裡原本的位置（貓本來就會移動）；
    // 上下預設以腳底對齊（ChatGPT 每排的地面高度常不一樣），會跳的動作（keepY）保留原本高度。
    function draw() {
      if (!sheet) return;
      const fr = sheet.frames, cell = sheet.cell, f = fr[frame], W = canvas.width, H = canvas.height;
      const rel = fr.map((q, k) => ({ x: q.x - (k % 3) * cell, y: q.y - Math.floor(k / 3) * cell, w: q.w, h: q.h }));
      const L = Math.min(...rel.map(q => q.x)), R = Math.max(...rel.map(q => q.x + q.w));
      let T, B;
      if (cur.keepY) { T = Math.min(...rel.map(q => q.y)); B = Math.max(...rel.map(q => q.y + q.h)); }
      else { T = 0; B = Math.max(...rel.map(q => q.h)); }
      const room = accOn() ? 0.78 : 0.94; // 戴配件時上面留空間，配件才不會被切掉
      // fixed：房間裡的貓咪每個動作都用同一個比例畫（不然走路、伸懶腰這種寬的動作會被縮小，看起來忽大忽小）
      const s = opts.fixed ? W / cell : Math.min(W * 0.94 / (R - L), H * room / (B - T));
      const ox = (W - (R - L) * s) / 2, oy = H * 0.97 - (B - T) * s;
      const r = rel[frame];
      const dx = ox + (r.x - L) * s;
      const dy = cur.keepY ? oy + (r.y - T) * s : oy + (B - r.h) * s;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(sheet.img, f.x, f.y, f.w, f.h, dx, dy, f.w * s, f.h * s);
      const acc = accOn(), hd = acc && HEADS[cur.id] && HEADS[cur.id].f[frame];
      if (hd) {
        const hx = (frame % 3) * cell + hd.x, hy = Math.floor(frame / 3) * cell + hd.y, A = ACC[acc], im = accImg[acc];
        const aw = hd.w * A.k * s, ah = aw * im.naturalHeight / im.naturalWidth;
        ctx.save(); ctx.translate(dx + (hx - f.x) * s, dy + (hy - f.y) * s); ctx.rotate(hd.a * Math.PI / 180);
        ctx.drawImage(im, -aw / 2, hd.w * A.dy * s - ah, aw, ah); ctx.restore();
      }
    }
    async function play(i, hold, only) {
      manual = false;
      if (only) cur = only; else { idx = (i + list.length) % list.length; cur = list[idx]; }
      if (!only && accOn() && !HEADS[cur.id]) { const ok = list.filter(a => HEADS[a.id]); if (ok.length) { cur = ok[Math.floor(Math.random() * ok.length)]; idx = list.indexOf(cur); } } // 戴配件時不做翻滾、翻肚、四腳朝天
      sheet = await loadSheet(cur.id); frame = 0;
      switchAt = performance.now() + (hold || 3000 + Math.random() * 1000); // hold：要停在這個動作多久（貓咪在地毯上睡覺）
      draw();
    }
    function tick() {
      if (!sheet || manual) return;
      frame = (frame + 1) % 9; draw();
      if (performance.now() > switchAt && frame === 0) next();
    }
    function next() {
      if (list.length < 2) { switchAt = performance.now() + 3500; return; }
      let j; do { j = Math.floor(Math.random() * list.length); } while (j === idx);
      play(j);
    }
    canvas.addEventListener('click', () => { // 搭配 CSS touch-action: manipulation，連點每一下都會收到
      if (window.FX && window.FX_SOUND_ON !== false) FX.sound('meow');
      canvas.classList.remove('cat-boop'); void canvas.offsetWidth; canvas.classList.add('cat-boop');
      next();
      if (opts.onTap) opts.onTap(cur);
    });
    const onResize = () => { size(); draw(); };
    size(); window.addEventListener('resize', onResize);
    play(idx);
    timer = setInterval(tick, 1000 / FPS);
    const base = list;
    return { pool(ids) { const f = base.filter(a => ids.includes(a.id)); list = f.length ? f : base; idx = Math.max(0, list.indexOf(cur)); }, has: id => !!(window.CAT_HAVE || []).includes(id), stop() { clearInterval(timer); window.removeEventListener('resize', onResize); }, next, play(id, hold) { const i = list.findIndex(a => a.id === id); if (i >= 0) play(i, hold); else { const a = ACTIONS.find(x => x.id === id); if (a) play(0, hold, a); } }, list, get action() { return cur; },
      // 房間跳進跳出貓窩用：drive 先載好畫格、停掉自動換格；frameTo 指定第幾格；box 算某一格貓咪實際畫出來的範圍（畫布寬的比例）
      async drive(id) { const a = ACTIONS.find(x => x.id === id); if (!a) return false; const sh = await loadSheet(id); manual = true; cur = a; sheet = sh; frame = 0; draw(); return true; },
      frameTo(k) { if (!manual || !sheet) return; k = Math.max(0, Math.min(8, k)); if (k !== frame) { frame = k; draw(); } },
      box(k) { if (!sheet) return null; const fr = sheet.frames, cell = sheet.cell, W = canvas.width; const rel = fr.map((q, j) => ({ x: q.x - (j % 3) * cell, w: q.w })); const L = Math.min(...rel.map(q => q.x)), R = Math.max(...rel.map(q => q.x + q.w)); const s = opts.fixed ? W / cell : W * 0.94 / (R - L), ox = (W - (R - L) * s) / 2, r = rel[k]; return { x0: (ox + (r.x - L) * s) / W, x1: (ox + (r.x - L + r.w) * s) / W }; } };
  }

  window.CatPlayer = CatPlayer;
  window.CAT_ACTIONS = ACTIONS;
})();
