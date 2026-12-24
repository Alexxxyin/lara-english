// Lara 的英文學習網站：單頁程式，進度存在手機本機（localStorage）。
(function () {
  'use strict';
  const KEY = 'lara-english-v1';
  // 網站版本：每次更新要同時改這裡和 version.json（數字一樣），手機才會自動換新版
  const APP_VERSION = 74;
  const DAY = 86400000;
  const INTERVAL = [0, 1, 2, 4, 7, 15]; // 答對後隔幾天再出現（依熟練程度）
  const ROUND = 10;

  let UNITS = [], WORDS = {}, SENT = {}, DIALOGUES = [], KK = {}, DICT = {};
  // 情境對話的 ★ 片語（ph-…）和「這句一定要會」（mk-…）：不畫圖、不算單元進度，但跟單字一樣記熟練度、會進錯題本（Alex 2026-12-01）
  let EXTRA = {};
  function buildExtra() {
    EXTRA = {};
    DIALOGUES.forEach(d => {
      (d.phrases || []).forEach(p => { EXTRA[p.id] = Object.assign({ type: 'ph', unit: d.unit }, p); });
      if (d.must) EXTRA[d.must.id] = Object.assign({ type: 'mk', unit: d.unit }, d.must);
    });
  }
  const isItem = f => !!(WORDS[f] || EXTRA[f]);
  const itemOf = f => WORDS[f] || EXTRA[f];
  const sayOf = f => (EXTRA[f] && EXTRA[f].say) || itemOf(f).en;
  let S; // 存檔
  const view = document.getElementById('view');
  const nav = document.getElementById('nav');

  // ---------- 存檔 ----------
  function blank() {
    return { v: 1, words: {}, fish: 0, streak: { last: '', count: 0 }, doneUnits: [], rewards: [], redeemed: [], settings: { rate: 0.9, voice: '', sound: true, music: true } };
  }
  function load() {
    try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = blank(); }
    S.settings = Object.assign(blank().settings, S.settings || {});
    if (!S.firstUse) { S.firstUse = Date.now(); save(); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} if (window.LaraCloud) LaraCloud.dirty(); }
  function W(f) { return S.words[f] || (S.words[f] = { box: 0, due: 0, miss: 0, right: 0, known: false }); }

  function today(d) { const x = d ? new Date(d) : new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
  function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }

  // 每天第一次練習時更新連續天數，回傳是否該放特效
  function touchDay() {
    const t = today();
    if (S.streak.last === t) return false;
    const y = today(Date.now() - DAY);
    S.streak.count = S.streak.last === y ? S.streak.count + 1 : 1;
    S.streak.last = t;
    save();
    return S.streak.count >= 2;
  }
  function streakNow() {
    const t = today(), y = today(Date.now() - DAY);
    return (S.streak.last === t || S.streak.last === y) ? S.streak.count : 0;
  }

  function record(f, ok) {
    const w = W(f);
    if (ok) {
      w.right++; w.known = true;
      w.box = Math.min(w.box + 1, 5);
      w.best = Math.max(w.best || 0, w.box); // 到過的最高等級（房間的章節解鎖用）
      w.due = startOfToday() + INTERVAL[w.box] * DAY;
    } else {
      w.miss++; w.box = 0; w.due = Date.now();
    }
    w.last = Date.now();
    save();
    dayFx();
  }
  // 今天第一次練習：更新連續天數，連續 2 天以上就放特效
  // 也記下每天練了幾題（S.days，留最近 90 天），給 Alex 的後台看「最近哪幾天有練」
  function dayFx() {
    const t = today(); S.days = S.days || {}; S.days[t] = (S.days[t] || 0) + 1;
    const ks = Object.keys(S.days); if (ks.length > 90) ks.sort().slice(0, ks.length - 90).forEach(k => delete S.days[k]);
    save();
    if (touchDay()) streakFx();
    stampVisit(); // 今天第一次答題才蓋集點卡（等連續天數小卡關掉才跳出來）
  }
  function streakFx() { setTimeout(() => { FX.visual('streak', null, document.querySelector('[data-streak]') || document.body, S.streak.count); if (S.settings.sound) FX.sound('complete'); }, 600); }
  // 連續天數、集點卡：要答題才算今天有來（Alex 2026-12-09 改回來；12/4～12/9 曾經是點畫面就算，那段期間累積的天數照算）
  // ---------- 三花貓集點卡（Alex 2026-12-04）----------
  // 要連續來：每天第一次答題，貓咪腳印自動蓋在今天那一格；中間斷一天就從 Day1 重來；蓋滿 30 格換新的一張。
  // 每天 15 隻小魚乾；Day5／10／15／20／25 送角色抱枕（room.json 的 stamp: 5…25），已經有的換 60 隻小魚乾；
  // Day30 大禮包＝盲抽（stamp: 30 的五個抱枕，抽過的不再放進去），五個都有了就換 100 隻小魚乾。抱枕放房間衣櫃旁邊（room.js 的 pillow 位置）。
  // 集點卡上不露出 Day5～25 送什麼（只有右下角一個小禮包）；Day30 下面那排抱枕第一次抽之前是剪影，抽過之後就一直是彩色（Alex 2026-12-04）。
  const STAMP_FISH = 15, STAMP_DUP = 60, STAMP_ALL = 100;
  function stampN() { // 現在這張卡蓋到第幾格（今天或昨天有蓋才算；斷掉或昨天剛蓋滿＝0）
    const s = S.stamp; if (!s || !s.n) return 0;
    if (s.last === today()) return s.n;
    if (s.last === today(Date.now() - DAY) && s.n < 30) return s.n;
    return 0;
  }
  // 集點卡接上「連續天數」（Alex 2026-12-04）：上線前就累積的連續天數也算，只做一次（S.stamp.sync）。
  // 例：已經連續 12 天 → 直接蓋到 Day12，經過的 Day5、Day10 小禮包抱枕補送（每天的 15 隻小魚乾不補）；
  // 超過 30 天＝已經滿過一張卡：五個小禮包全補、再補一次大禮包盲抽。回傳補送的抱枕（沒有調整就回傳 null）
  function stampSync() {
    if (S.stamp.sync) return null;
    S.stamp.sync = 1;
    const k = streakNow(), stamped = S.stamp.last === today();
    const want = ((k - 1) % 30) + 1, cur = stamped ? S.stamp.n : stampN() + 1; // want＝今天應該在第幾格
    if (k <= 1 || want <= cur) { save(); return null; }
    if (stamped) S.stamp.n = want; else { S.stamp.n = want - 1; S.stamp.last = today(Date.now() - DAY); }
    const L = LaraRoom.stampItems(), full = k > 30, got = [];
    [5, 10, 15, 20, 25].filter(d => full || (stamped ? d <= want : d < want)).forEach(d => { const it = L.find(i => i.stamp === d); if (it && LaraRoom.grantPillow(it.id)) got.push(it); });
    if (full) S.stamp.cards = Math.floor((k - 1) / 30);
    if ((full || (stamped && want === 30)) && L.some(i => i.stamp === 30 && !LaraRoom.ownsItem(i.id))) S.stamp.pick = 1;
    save();
    return { days: k, items: got };
  }
  function stampVisit() {
    S.stamp = S.stamp || { n: 0, last: '' };
    if (!window.LaraRoom || !LaraRoom.ready()) return; // 房間資料還沒好，下次答題再蓋
    const retro = stampSync();
    if (S.stamp.last === today()) { if (retro) setTimeout(() => stampCard({ retro }), 800); return; } // 今天已經蓋過（上線當天先蓋了 Day1）：補好再給她看一次
    const n = stampN() + 1, L = LaraRoom.stampItems(), res = { n, fresh: true, fish: STAMP_FISH, newCard: S.stamp.n >= 30, retro }; // newCard：上一張集滿了，換新卡要有過場
    S.stamp.n = n; S.stamp.last = today();
    if (n % 5 === 0 && n < 30) {
      const it = L.find(i => i.stamp === n);
      if (it && LaraRoom.grantPillow(it.id)) res.gift = it; else { res.dup = it; res.fish += STAMP_DUP; }
    }
    if (n === 30) {
      S.stamp.cards = (S.stamp.cards || 0) + 1;
      if (L.some(i => i.stamp === 30 && !LaraRoom.ownsItem(i.id))) S.stamp.pick = 1; else { res.all = 1; res.fish += STAMP_ALL; }
    }
    addFish(res.fish); // 也會存檔
    // 連續天數小卡（0.6 秒後跳出）先看，按「好」關掉後才出現集點卡，兩個不要疊在一起
    const show = () => document.querySelector('.fx-modal') ? setTimeout(show, 300) : stampCard(res);
    setTimeout(show, 800);
  }
  function stampCells(n, fresh) {
    let h = '';
    for (let i = 1; i <= 30; i++) {
      if (i === 30) { h += `<div class="st-cell last${n === 30 ? ' got' : ''}"><span class="day">Day30</span><div class="in"><img class="gift" src="img/stamp/gift.webp" alt="">${n === 30 ? `<img class="paw gold${fresh ? ' new' : ''}" src="img/paw/paw-gold.webp" alt="">` : ''}</div></div>`; break; }
      const got = i <= n, box = i % 5 === 0;
      h += `<div class="st-cell r${Math.ceil(i / 6)}${got ? ' got' : ''}${i === n && fresh ? ' today' : ''}"><span class="day">Day${i}</span><div class="in">` +
        (got ? `<img class="paw${i === n && fresh ? ' new' : ''}" src="img/paw/paw-2.webp" alt="">` : `<small>+${STAMP_FISH}</small>`) +
        (box ? '<img class="mini" src="img/stamp/gift-small.webp" alt="">' : '') + '</div></div>';
    }
    return h;
  }
  function stampRetro(r) {
    if (!r.retro) return '';
    return `<p class="st-msg">妳已經連續來了 <b>${r.retro.days}</b> 天，集點卡也接著算！</p>` + (r.retro.items.length ? `<p class="st-msg">補送經過的小禮包：</p><div class="st-retro">${r.retro.items.map(i => `<span><img src="img/myroom/${i.id}.webp" alt=""><b>${esc(i.zh)}</b></span>`).join('')}</div><p class="st-note" style="margin-top:4px">都放進房間的「抱枕」了</p>` : '');
  }
  function stampMsg(r, n) {
    const pick = S.stamp && S.stamp.pick ? '<p class="st-msg">集滿 30 天了！打開大禮包抽一個抱枕吧</p>' : '';
    if (r.retro && !r.fresh) return stampRetro(r) + pick;
    if (!r.fresh) {
      if (pick) return pick;
      if (n >= 30) return '<p class="st-msg">這張集點卡集滿了！明天開始新的一張</p>';
      const nx = [5, 10, 15, 20, 25].find(d => d > n);
      if (nx) return `<p class="st-msg">再 ${nx - n} 天，就能打開<b>下一個小禮包</b></p>`;
      return `<p class="st-msg">再 ${30 - n} 天，就能打開<b>大禮包</b></p>`;
    }
    let h = stampRetro(r) + `<p class="st-msg">今天的腳印蓋好了！拿到小魚乾 <b>${STAMP_FISH}</b> 隻</p>`;
    if (r.gift) h += `<div class="st-gift"><img src="img/myroom/${r.gift.id}.webp" alt=""><b>小禮包裡是${esc(r.gift.zh)}！</b><span>放進房間的「抱枕」了，在衣櫃旁邊</span></div>`;
    if (r.dup) h += `<p class="st-msg">${esc(r.dup.zh)}已經有了，換成小魚乾 <b>${STAMP_DUP}</b> 隻</p>`;
    if (r.all) h += `<p class="st-msg">五個抱枕都有了，大禮包換成小魚乾 <b>${STAMP_ALL}</b> 隻</p>`;
    return h + pick;
  }
  // 集點卡畫面（自動跳出，或點首頁「連續天數」打開）
  function stampCard(r) {
    r = r || {};
    document.querySelectorAll('.st-bg').forEach(x => x.remove());
    const n = r.n || stampN(), m = document.createElement('div');
    m.className = 'mr-sheet-bg st-bg';
    const big = (window.LaraRoom ? LaraRoom.stampItems() : []).filter(i => i.stamp === 30), seen = S.stamp && S.stamp.seen;
    // 換新卡的過場（Alex 2026-12-04）：舊的那張蓋上「集滿」印章 → 往左飛走 → 新的一張從右邊滑進來 → 蓋 Day1
    const old = r.newCard ? `<div class="st-card st-old"><div class="st-top"><b>三花貓集點卡</b><span>連續 30 天</span></div><div class="st-grid">${stampCells(30, false)}</div><i class="st-done">集滿</i></div>` : '';
    m.innerHTML = `<div class="mr-sheet st-sheet"><i class="grab"></i>
      <div class="st-flip${r.newCard ? ' nc' : ''}">${old}<div class="st-card st-new">
        <div class="st-top"><b>三花貓集點卡</b><span>${r.newCard ? '新的一張！' : streakNow() ? `連續 ${streakNow()} 天` : '今天答一題就蓋 Day1'}</span></div>
        <div class="st-grid">${stampCells(n, r.fresh)}</div>
        ${stampMsg(r, n)}
        <div class="st-cap">Day30 大禮包：五個抱枕抽一個</div>
        <div class="st-pls${seen ? ' seen' : ''}">${big.map(i => `<span class="${LaraRoom.ownsItem(i.id) ? 'own' : ''}"><img src="img/myroom/${i.id}.webp" alt=""></span>`).join('')}</div>
        <p class="st-note">要連續來喔，中間斷一天會從 Day1 重新開始</p>
      </div></div>
      ${S.stamp && S.stamp.pick ? '<button class="btn" data-open style="width:100%">打開大禮包</button>' : ''}
      <button class="btn ghost" data-close style="width:100%">好</button></div>`;
    document.body.appendChild(m);
    m.onclick = e => { if (e.target === m) m.remove(); };
    m.querySelector('[data-close]').onclick = () => m.remove();
    const op = m.querySelector('[data-open]'); if (op) op.onclick = () => { m.remove(); stampDraw(); };
    if (r.newCard) { setTimeout(() => { if (S.settings.sound) FX.pop(1); }, 450); setTimeout(() => snd('complete'), 500); } // 「集滿」印章
    if (r.fresh) setTimeout(() => { if (S.settings.sound) FX.stamp(n === 30); }, r.newCard ? 2750 : n === 30 ? 650 : 380); // 腳印蓋下去：平常 Dry pop up，Day30 金色掌印 Fantasy game success
    if (r.gift) setTimeout(() => snd('complete'), 1100);
    // Day30 蓋好：看一下卡片，接著自動跳出大禮包動畫
    if (r.fresh && n === 30 && S.stamp.pick) setTimeout(() => { if (m.isConnected) { m.remove(); stampDraw(); } }, STAMP_FAST ? 100 : 2200);
  }
  // Day30 大禮包盲抽（Alex 2026-12-04）：剪影 → 變彩色 → 掉進大禮包 → 禮包交換位置、越換越快 → 點一個打開
  const STAMP_FAST = /selftest/.test(location.search); // 自我檢查跑快一點
  function stampDraw() {
    const pool = LaraRoom.stampItems().filter(i => i.stamp === 30 && !LaraRoom.ownsItem(i.id));
    if (!pool.length) { delete S.stamp.pick; save(); return; }
    const k = pool.length, sleep = ms => new Promise(res => setTimeout(res, STAMP_FAST ? 5 : ms));
    const pop = i => { if (S.settings.sound) FX.pop(i); };
    const order = pool.map(i => i.id).sort(() => Math.random() - 0.5); // 第幾個禮包裝哪一個
    const slotX = i => ((i + 0.5) / k * 100).toFixed(2) + '%';
    const m = document.createElement('div'); m.className = 'mr-sheet-bg st-bg st-draw-bg';
    m.innerHTML = `<div class="mr-sheet st-sheet st-draw"><i class="grab"></i>
      <div class="st-dhead"><b data-t>大禮包打開了！</b><span data-s>裡面有 ${k} 個抱枕</span></div>
      <div class="st-stage">
        <div class="st-dcat"></div>
        ${order.map((id, i) => `<img class="st-dp sil" data-dp="${i}" src="img/myroom/${id}.webp" alt="" style="left:${slotX(i)}">`).join('')}
        ${order.map((id, i) => `<button class="st-db" data-db="${i}" style="left:${slotX(i)}" disabled><img src="img/stamp/gift.webp" alt=""></button>`).join('')}
      </div>
      <button class="btn" data-ok style="width:100%;visibility:hidden">好</button></div>`;
    document.body.appendChild(m);
    const $t = m.querySelector('[data-t]'), $s = m.querySelector('[data-s]'), stage = m.querySelector('.st-stage'), $cat = m.querySelector('.st-dcat');
    const P = [...m.querySelectorAll('.st-dp')], B = [...m.querySelectorAll('.st-db')];
    const pos = order.map((_, i) => i); // 第 i 個禮包現在在哪一格
    let cat = null;
    const once = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
    (async () => {
      await sleep(400);
      // 1. 剪影一個一個彈出來（啵啵啵，一個比一個高）
      for (let i = 0; i < k; i++) { P[i].classList.add('on'); pop(i); await sleep(160); }
      await sleep(500);
      $t.textContent = '是誰呢？'; $s.textContent = '';
      await sleep(700);
      // 2. 一個一個變彩色，變的時候跳一下
      for (let i = 0; i < k; i++) { P[i].classList.remove('sil'); once(P[i], 'jump'); pop(i + 3); await sleep(330); }
      S.stamp.seen = 1; save();
      $t.textContent = '抱枕都出來了！'; $s.textContent = '看清楚它們跑進哪一個禮包';
      await sleep(1100);
      // 3. 禮包從下面彈上來，抱枕一個一個跳進去，禮包被壓扁一下
      B.forEach((b, i) => setTimeout(() => b.classList.add('show'), STAMP_FAST ? 0 : i * 90));
      await sleep(700);
      for (let i = 0; i < k; i++) {
        P[i].classList.add('in'); await sleep(420); once(B[i], 'land'); pop(6 - i);
      }
      $t.textContent = '放進禮包了'; $s.textContent = '三花貓也來看';
      if (window.CatPlayer) { $cat.classList.add('on'); cat = addCat($cat, { actions: ['tilt'] }); }
      await sleep(1300);
      // 4. 交換位置，越換越快
      if (k > 1) {
        $t.textContent = '眼睛跟好喔'; $s.textContent = '';
        const N = 40; // 越換越快，最後 0.055 秒換一次、同時兩組在換，眼睛追不上（Alex 2026-12-04）
        for (let s = 0; s < N; s++) {
          const dur = Math.max(55, Math.round(560 * Math.pow(0.88, s)));
          if (s === 10) $t.textContent = '越來越快！';
          if (s === 26) $t.textContent = '快到看不清楚了！';
          const slots = [...Array(k).keys()].sort(() => Math.random() - 0.5), pairs = s >= 20 && k >= 4 ? 2 : 1;
          for (let q = 0; q < pairs; q++) {
            const a = slots[q * 2], b = slots[q * 2 + 1];
            const ia = pos.indexOf(a), ib = pos.indexOf(b); pos[ia] = b; pos[ib] = a;
            [[ia, -1], [ib, 1]].forEach(([i, up]) => { const el = B[i]; el.style.transitionDuration = dur + 'ms'; el.style.left = slotX(pos[i]); el.style.setProperty('--dy', (up * 18) + 'px'); once(el, 'hop'); el.style.animationDuration = dur + 'ms'; el.style.zIndex = up < 0 ? 3 : 2; });
          }
          await sleep(dur + 15);
        }
      }
      $t.textContent = '挑一個禮包！'; $s.textContent = '點一下打開';
      B.forEach(b => { b.disabled = false; b.classList.add('ready'); b.style.animationDuration = ''; });
    })();
    B.forEach((b, i) => b.onclick = async () => {
      if (!b.classList.contains('ready')) return;
      B.forEach(x => { x.disabled = true; x.classList.remove('ready'); if (x !== b) x.classList.add('fade'); });
      const it = pool.find(x => x.id === order[i]);
      LaraRoom.grantPillow(it.id); delete S.stamp.pick; save();
      $t.textContent = '打開囉⋯'; $s.textContent = '';
      // 5. 禮包搖三下（越搖越大力），啵一聲打開、腳印往外噴
      once(b, 'pick'); pop(2); await sleep(400); pop(4); await sleep(400); pop(6); await sleep(450);
      b.classList.add('gone'); B.forEach(x => x.classList.add('gone'));
      const r = b.getBoundingClientRect(), sr = stage.getBoundingClientRect(), cx = r.left + r.width / 2 - sr.left, cy = r.top + r.height / 2 - sr.top;
      for (let j = 0; j < 10; j++) {
        const p = document.createElement('img'); p.className = 'st-burst'; p.src = 'img/paw/paw-2.webp'; p.alt = '';
        const ang = j / 10 * Math.PI * 2 + Math.random() * 0.4, dist = 70 + Math.random() * 60;
        p.style.left = cx + 'px'; p.style.top = cy + 'px';
        p.style.setProperty('--x', Math.cos(ang) * dist + 'px'); p.style.setProperty('--y', Math.sin(ang) * dist + 'px'); p.style.setProperty('--r', (Math.random() * 120 - 60) + 'deg');
        stage.appendChild(p); setTimeout(() => p.remove(), 1100);
      }
      // 6. 背景放射狀光芒轉起來，抱枕從禮包蹦到正中間、搖晃幾下，彩帶往外噴（Alex 2026-12-04）
      const rays = document.createElement('i'); rays.className = 'st-rays'; stage.appendChild(rays);
      const COLORS = ['#F7A9C2', '#FFD66B', '#9FD8B5', '#9CCBF0', '#C9B3EE', '#FFB38A'];
      for (let j = 0; j < 26; j++) {
        const c = document.createElement('i'); c.className = 'st-ribbon' + (j % 3 ? '' : ' curl');
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.6, dist = 110 + Math.random() * 90;
        c.style.background = COLORS[j % COLORS.length];
        c.style.setProperty('--x', Math.cos(ang) * dist + 'px'); c.style.setProperty('--y', Math.sin(ang) * dist + 'px');
        c.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg'); c.style.animationDelay = (0.35 + Math.random() * 0.15) + 's';
        stage.appendChild(c); setTimeout(() => c.remove(), 2600);
      }
      const w = document.createElement('img'); w.className = 'st-dwin'; w.src = `img/myroom/${it.id}.webp`; w.alt = '';
      w.style.setProperty('--fx', (cx - sr.width / 2) + 'px'); w.style.setProperty('--fy', (cy - 95) + 'px');
      stage.appendChild(w);
      snd('complete');
      $t.textContent = `抽到${it.zh}！`; $s.textContent = '放在房間衣櫃旁邊了';
      if (cat) { $cat.classList.add('end'); cat.play('wave', true); }
      const ok = m.querySelector('[data-ok]'); ok.style.visibility = 'visible'; ok.onclick = () => { if (cat) cat.stop(); m.remove(); };
    });
  }
  // 練習中答對的小魚乾先記著，結算畫面再一次放進碗裡
  // ---------- 收藏與解鎖 ----------
  // 用「學會幾個字、學完幾個單元」解鎖，不花小魚乾（小魚乾留給 Lara 換真實獎勵）
  const ROOMS = [
    { id: 'a', name: '粉紅客廳', need: 0 },
    { id: 'b', name: '淡紫臥室', need: 30 },
    { id: 'c', name: '小咖啡廳', need: 80 },
    { id: 'd', name: '薄荷廚房', need: 150 },
    { id: 'e', name: '陽台花園', need: 220 }
  ];
  const CAT_BASE = ['wave', 'yawn', 'tilt', 'groom', 'sleep']; // 一開始就有
  const CAT_UNLOCK = ['roll', 'butterfly', 'belly', 'pawsup', 'stretch', 'tail', 'knead', 'yarn', 'fish', 'scratch']; // 每學完一個單元解鎖一個
  function knownTotal() { return Object.keys(WORDS).filter(f => S.words[f] && S.words[f].known).length; }
  function unitsDone() { return UNITS.filter(unitDone).length; }
  function catsUnlocked() { return CAT_BASE.concat(CAT_UNLOCK.slice(0, unitsDone())); }
  function roomsUnlocked() { const k = knownTotal(); return ROOMS.filter(r => k >= r.need).map(r => r.id); }
  function syncCats() { window.CAT_READY = catsUnlocked(); }
  // 結算畫面、我的碗的房間背景：舊的 5 間是一張圖；「我的房間」是一層層疊起來的家具
  // 2026-12-02 起只用 Lara 自己佈置、現在住的那一間（Alex：畫死的 5 間房間背景拿掉）
  function roomStage(cls, id) {
    // nobed：結算畫面、我的碗有三花貓和碗站在前面，不畫貓窩（不然疊在一起很雜，Alex 2026-12-04 選）；房間頁和收藏小圖照常有貓窩
    if (window.LaraRoom && LaraRoom.ready()) return `<div class="room ${cls} my nobed"${id ? ` id="${id}"` : ''}>${LaraRoom.layers()}`;
    return `<div class="room ${cls} my"${id ? ` id="${id}"` : ''}>`;
  }
  function roomNow() {
    const q = (location.search.match(/room=([a-e]|my)/) || [])[1];
    if (q) return q;
    if (S.room === 'my') return 'my';
    return roomsUnlocked().includes(S.room) ? S.room : 'a';
  }
  // 找出剛解鎖、還沒告訴 Lara 的東西
  function newUnlocks() {
    S.seen = S.seen || { cats: CAT_BASE.slice(), rooms: ['a'] };
    const c = catsUnlocked().filter(x => !S.seen.cats.includes(x));
    const r = roomsUnlocked().filter(x => !S.seen.rooms.includes(x));
    S.seen.cats.push(...c); S.seen.rooms.push(...r);
    return { cats: c, rooms: r };
  }
  let earned = 0;
  function earn(n) { earned += n; }
  function addFish(n, fromEl) {
    S.fish += n; save();
    const badge = document.querySelector('[data-fish]');
    if (badge) { const c = badge.querySelector('[data-count]'); if (c) { c.dataset.count = S.fish; c.textContent = S.fish; } }
    if (fromEl) FX.visual('fish', null, fromEl, badge, n);
  }

  // 錯題本：答錯過、還沒練熟的字
  function weakList() { return Object.keys(S.words).filter(f => isItem(f) && (S.words[f].miss > 0 || S.words[f].unsure > 0) && S.words[f].box < 4); }
  function dueList() { const now = Date.now(); return weakList().filter(f => S.words[f].due <= now); }

  function unitOf(id) { return UNITS.find(u => u.id === id); }
  function knownCount(u) { return u.words.filter(w => S.words[w.f] && S.words[w.f].known).length; }
  function unitDone(u) { return knownCount(u) === u.words.length; }
  // 章節：照書本的章（第 1 章餐廳美食、第 2 章速食簡餐、第 5 章觀光旅遊）；units.json 每個單元有 ch
  const CHAPTERS = [
    { no: 1, zh: '餐廳美食', talk: '在餐廳說說看' },
    { no: 2, zh: '速食簡餐', talk: '點餐時說說看' },
    { no: 5, zh: '觀光旅遊', talk: '旅行時說說看' },
    { no: 6, zh: '商店購物', talk: '購物時說說看' },
    { no: 7, zh: '市場採買', talk: '逛市場時說說看' },
    { no: 8, zh: '流行時尚', talk: '逛街時說說看' },
    { no: 9, zh: '生活環境', talk: '在家時說說看' }
  ];
  function chOf(u) { return u.ch || 1; }
  function chUnits(no) { return UNITS.filter(u => chOf(u) === no); }
  function chInfo(no) { return CHAPTERS.find(c => c.no === no) || CHAPTERS[0]; }
  function curCh() { const c = S.chapter || 1; return CHAPTERS.some(x => x.no === c) && chUnits(c).length ? c : 1; }
  function currentUnit() { const L = chUnits(curCh()); return L.find(u => !unitDone(u)) || L[L.length - 1]; }
  function isDlg(u) { return u.id[0] === 'd'; }
  function unitLabel(u) {
    if (!isDlg(u)) return u.id;
    const i = chUnits(chOf(u)).filter(isDlg).indexOf(u);
    return '情境對話' + ('①②③④⑤⑥⑦⑧⑨'[i] || '');
  }
  function talkText(u) { return chInfo(chOf(u)).talk; }

  // 檢查單元是否剛完成，完成就發獎勵
  function checkUnitDone(u, el) {
    if (unitDone(u) && !S.doneUnits.includes(u.id)) {
      S.doneUnits.push(u.id); save();
      return true;
    }
    return false;
  }

  // ---------- 小工具 ----------
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 單字的中文：「（也可當作…）」整段一起換行，不會從中間斷開（第 9 章，2026-12-24）
  const zhH = s => esc(s).replace(/（([^（）]*也可當作)([^（）]*)）/, '<span class="zh-also"><span>（$1</span><span>$2）</span></span>');
  const img = f => `img/words/${f}.webp`;
  const kk = f => (KK[f] && KK[f].kk) || '';
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function pickOthers(f, pool, n) {
    const others = pool.filter(x => x !== f && WORDS[x].en.toLowerCase() !== WORDS[f].en.toLowerCase());
    const all = others.length >= n ? others : others.concat(Object.keys(WORDS).filter(x => x !== f && !others.includes(x)));
    return shuffle(all).slice(0, n);
  }
  function answers(f) { return WORDS[f].en.split('/').map(s => s.trim()); }
  function norm(s) { return String(s).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function sentenceFor(f) { return SENT[f] || null; }
  function keyOf(f) { const s = SENT[f]; return (s && s.key) || answers(f)[0]; }
  // 在句子裡找到這個字，回傳 [開始, 結束]；結束會延伸到整個單字（例如複數 s）
  function findKey(text, key) {
    const i = text.toLowerCase().indexOf(key.toLowerCase());
    if (i < 0) return null;
    let j = i + key.length;
    while (j < text.length && /[a-zA-Z]/.test(text[j])) j++;
    return [i, j];
  }
  function markIn(text, key) {
    const r = findKey(text, key);
    if (!r) return esc(text);
    return esc(text.slice(0, r[0])) + '<mark>' + esc(text.slice(r[0], r[1])) + '</mark>' + esc(text.slice(r[1]));
  }
  // 例句 → 每個單字都可以點（target 是這張卡的單字範圍，點了顯示單字卡本身的資料）
  const TOKEN = /[A-Za-zÀ-ÿ]+(?:['’][A-Za-z]+)?(?:-[A-Za-z]+)*/g;
  function tapWords(text, f) {
    const r = f ? findKey(text, keyOf(f)) : null;
    let out = '', last = 0, m, prev = '';
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(text))) {
      out += esc(text.slice(last, m.index));
      const inTarget = r && m.index >= r[0] && m.index < r[1];
      const w = m[0].toLowerCase().replace('’', "'");
      const sense = senseOf(w, prev);
      out += `<span class="tw${inTarget ? ' target' : ''}" data-w="${esc(w)}"${sense ? ` data-s="${esc(sense)}"` : ''}${inTarget ? ` data-f="${esc(f)}"` : ''}>${esc(m[0])}</span>`;
      last = m.index + m[0].length; prev = w;
    }
    return out + esc(text.slice(last));
  }
  // 同一個字形有兩種意思時（leaves＝葉子／出發），dict 另外放「字#意思」並寫 after：前一個字是這些時用這個意思
  function senseOf(w, prev) {
    for (const k in DICT) if (k.startsWith(w + '#') && (DICT[k].after || []).includes(prev)) return k;
    return '';
  }
  // 點單字跳出小卡：中文、英文、音標、發音、詞性
  function wordSheet(key, f, el, sense) {
    const d = DICT[sense] || DICT[key] || {};
    let head, kkTxt, pos, zh, note = d.note || '', speak, pic = '';
    if (f && WORDS[f]) {
      const w = WORDS[f];
      head = w.en; kkTxt = kk(f) || d.kk || ''; zh = w.zh; speak = answers(f)[0];
      pos = w.pos || (w.en.trim().includes(' ') ? '片語' : (d.pos || '')); note = '這張卡的單字'; pic = img(f);
    } else {
      // 標題顯示點到的那個字本身（點 best 就顯示 best），原形寫在說明裡
      head = (d.w && d.w.toLowerCase() === key) ? d.w : (el ? el.textContent : key); kkTxt = d.kk || ''; pos = d.pos || ''; zh = d.zh || '（字典裡還沒有這個字）'; speak = key;
    }
    document.querySelectorAll('.tw.on').forEach(x => x.classList.remove('on'));
    if (el) el.classList.add('on');
    const m = document.createElement('div'); m.className = 'word-sheet';
    m.innerHTML = `<div class="ws">
      <div class="ws-head">${pic ? `<img src="${pic}" alt="">` : ''}<span class="t"><b>${esc(head)}</b>${kkTxt ? `<span class="kk">${esc(kkTxt)}</span>` : ''}</span></div>
      <div class="ws-row">${pos ? `<span class="ws-pos">${esc(pos)}</span>` : ''}<span class="ws-zh">${zhH(zh)}</span></div>
      ${note ? `<span class="ws-note">${esc(note)}</span>` : ''}
      <div class="ws-btns"><button class="btn" data-ws="play" data-own-sound>播放</button><button class="btn ghost" data-ws="slow" data-own-sound>慢速</button><button class="btn soft" data-ws="close">關閉</button></div>
    </div>`;
    const close = () => { m.remove(); if (el) el.classList.remove('on'); };
    m.onclick = e => { if (e.target === m) close(); };
    m.querySelector('[data-ws="play"]').onclick = () => say(speak, false, true);
    m.querySelector('[data-ws="slow"]').onclick = () => say(speak, true, true);
    m.querySelector('[data-ws="close"]').onclick = close;
    document.body.appendChild(m);
    say(speak, false, true);
  }
  function bindTapWords(root) {
    (root || view).querySelectorAll('.tw').forEach(t => t.onclick = e => { e.stopPropagation(); wordSheet(t.dataset.w, t.dataset.f, t, t.dataset.s); });
  }
  // ---------- 備份 ----------
  async function backupNow() {
    const name = 'lara-english-backup-' + today() + '.json';
    const text = JSON.stringify(S, null, 1);
    let ok = false;
    try {
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Lara 英文備份' });
        ok = true;
      }
    } catch (e) { if (e && e.name === 'AbortError') return false; }
    if (!ok) {
      const blob = new Blob([text], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
    }
    S.lastBackup = Date.now(); S.backupSnooze = 0; save();
    toast('備份好了');
    return true;
  }
  // 首頁的「該備份囉」提醒 2026-12-03 拿掉（Alex：已經有雲端自動備份，不用再手動備份傳 LINE）。設定頁的匯出／匯入備份還在。
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 1800);
  }
  function snd(kind) { if (S.settings.sound) FX.sound(kind); }
  function syncSound() { window.FX_SOUND_ON = !!S.settings.sound; }

  // ---------- 發音 ----------
  let voices = [];
  // Mac／iPhone 內建的搞怪語音（機器人、唱歌、耳語⋯），不能拿來教發音
  const ODD_VOICES = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Eddy|Flo|Fred|Good News|Grandma|Grandpa|Jester|Junior|Kathy|Organ|Ralph|Reed|Rocko|Sandy|Shelley|Superstar|Trinoids|Whisper|Wobble|Zarvox)\b/i;
  function loadVoices() { voices = (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(v => /^en(-|_)/i.test(v.lang) && !ODD_VOICES.test(v.name)); }
  const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // iPhone 上「列出來但沒下載」的語音會沒聲音，所以只有 Lara 在設定裡自己選過才指定語音，
  // 否則交給手機用預設的英文語音。
  function pickVoice() {
    loadVoices(); // 每次都重新拿語音清單：iPhone 有時會換掉，用舊的語音物件可能沒聲音
    if (S.settings.voice) { const v = voices.find(v => v.name === S.settings.voice); if (v) return v; }
    const us = voices.filter(v => /en(-|_)US/i.test(v.lang));
    const by = re => us.find(v => re.test(v.name) && v.localService !== false);
    // iPhone 只用一定有裝的 Samantha（選到沒下載的語音會沒聲音）；電腦優先用高音質的自然女聲
    if (IS_IOS) return by(/^Samantha/) || null;
    return by(/^Ava/) || by(/^Zoe/) || by(/^Samantha/) || us.find(v => /Google US English/.test(v.name)) || us.find(v => v.localService) || null;
  }
  function defaultVoiceName() {
    const us = voices.filter(v => /en(-|_)US/i.test(v.lang));
    const d = us.find(v => v.default) || us[0] || voices[0];
    return d ? d.name : '';
  }

  // 發音紀錄（含音效）：最近 30 筆，設定頁「聲音測試」看得到，用來找 iPhone 偶爾沒聲音的原因
  const sayLog = [];
  function slog(m) { const t = new Date(); sayLog.push(`${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}.${String(t.getMilliseconds()).padStart(3, '0').slice(0, 1)} ${m}`); if (sayLog.length > 30) sayLog.shift(); }
  FX.log = slog;

  let sayTimer = null, autoT = null, current = null;
  // 自動唸（換卡、出題時），排在計時器裡；Lara 自己按發音時會被取消，不會蓋掉她要聽的
  function autoSay(text, ms) { preloadClip(text); clearTimeout(autoT); autoT = setTimeout(() => say(text), ms); }

  // 真正叫手機唸。retry：第一次完全沒反應時，不指定語音再試一次（只試一次）
  function speakNow(text, slow, retry) {
    const s = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(slow ? String(text).split(/\s+/).join(', ') : text);
    u.lang = 'en-US';
    const v = retry ? null : pickVoice(); if (v) u.voice = v;
    u.rate = slow ? 0.4 : S.settings.rate;
    u.volume = 1;
    // 一定要留住這個物件：iPhone 會把沒人參照的句子回收掉，唸到一半就斷或根本不唸
    const job = { u, text, slow, started: false, ended: false, at: Date.now() };
    current = job;
    u.onstart = () => {
      job.started = true; job.at = Date.now(); slog('開始 ' + text);
      // 唸太久還沒結束 → 多半是 iPhone 卡住（說在唸、其實沒聲音），記下來並清掉，下一次按才唸得出來
      const ms = (String(text).length * 90) / (slow ? 0.4 : S.settings.rate) + 2500;
      setTimeout(() => { if (current === job && !job.ended) { slog('唸太久，可能卡住，清掉 ' + text); job.ended = true; current = null; try { s.cancel(); } catch (e) {} } }, ms);
    };
    u.onend = () => { job.ended = true; if (current === job) current = null; };
    u.onerror = e => { job.ended = true; slog('錯誤 ' + (e.error || '') + ' ' + text); if (current === job) current = null; };
    if (s.paused) s.resume();
    s.speak(u);
    slog((retry ? '重試 ' : '唸 ') + text + (v ? ' / ' + v.name : ' / 預設語音'));
    // 1.5 秒內完全沒開始也沒結束、手機也沒在唸 → 卡住了，清掉重唸一次
    if (!retry) setTimeout(() => {
      if (current === job && !job.started && !job.ended && !s.speaking) { slog('沒反應，清掉重唸'); s.cancel(); setTimeout(() => speakNow(text, slow, true), 80); }
    }, 1500);
  }

  // ---------- 錄好的發音（audio/）----------
  // iPhone 的「朗讀」常常卡住沒聲音（說在唸、其實沒聲音），所以改播事先用 Mac 的 Ava 錄好的 mp3（工具/錄音.py）。
  // 找不到音檔、或音檔播不出來時，才改回手機朗讀（speakTTS）。
  let AUDIO = null; // 念法的 key → 檔名（audio/index.json）
  const audioKey = t => String(t).toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim();
  const clipUrl = t => { const n = AUDIO && AUDIO[audioKey(t)]; return n ? 'audio/' + n + '.mp3' : ''; };
  const voiceEl = new Audio(); voiceEl.preload = 'auto';
  let voiceOk = false, clipGen = 0, clipNow = null;
  const warmed = new Set();
  // 先把等一下會唸的音檔抓下來（瀏覽器會暫存），按下去比較快出聲
  function preloadClip(t) {
    const u = clipUrl(t); if (!u || warmed.has(u)) return;
    warmed.add(u); fetch(u).catch(() => warmed.delete(u));
  }
  // 第一次碰螢幕時，靜音播一下，iPhone 之後才會讓它自己播（換卡時自動唸）
  function unlockVoice(e) {
    if (voiceOk || voiceEl.__trying) return;
    if (e && e.target && e.target.closest && e.target.closest(SPEAKS)) return; // 第一下就是播放鍵：那次播放本身就會解鎖
    const u = clipUrl('lasagna'); if (!u) return;
    const g = clipGen;
    voiceEl.__trying = true; voiceEl.muted = true; voiceEl.src = u;
    const p = voiceEl.play();
    const done = ok => { if (g !== clipGen) return; voiceEl.__trying = false; voiceEl.muted = false; if (ok) { voiceOk = true; try { voiceEl.pause(); } catch (x) {} } };
    if (p && p.then) p.then(() => done(true)).catch(() => done(false)); else done(true);
  }
  function clipFail(why) {
    const c = clipNow; if (!c || c.done) return;
    c.done = true; slog('音檔播不出來（' + why + '），改用朗讀 ' + c.text);
    speakTTS(c.text, c.slow, true);
  }
  voiceEl.addEventListener('error', () => clipFail('讀不到檔案'));
  voiceEl.addEventListener('playing', () => { if (clipNow) clipNow.done = true; });
  function playClip(text, slow, u) {
    const g = ++clipGen;
    try { const s = window.speechSynthesis; if (s && (s.speaking || s.pending)) s.cancel(); } catch (e) {}
    voiceEl.__trying = false; voiceEl.muted = false;
    try { voiceEl.pause(); } catch (e) {}
    clipNow = { text, slow, done: false };
    const full = new URL(u, location.href).href;
    if (voiceEl.src !== full) voiceEl.src = u;
    try { voiceEl.currentTime = 0; } catch (e) {}
    const r = slow ? 0.6 : (S.settings.rate || 0.9) / 0.9;
    try { voiceEl.defaultPlaybackRate = r; voiceEl.playbackRate = r; voiceEl.preservesPitch = true; voiceEl.webkitPreservesPitch = true; } catch (e) {}
    voiceEl.volume = 1;
    slog('音檔 ' + text + (slow ? '（慢速）' : ''));
    const p = voiceEl.play();
    if (p && p.then) p.then(() => { if (g === clipGen) voiceOk = true; }).catch(e => { if (g === clipGen) clipFail(e && e.name || '被擋'); });
  }
  // now：Lara 自己按播放／慢速／點圖時傳 true
  function say(text, slow, now) {
    const u = clipUrl(text);
    if (!u) { slog('沒有音檔，用朗讀 ' + text); return speakTTS(text, slow, now); }
    clearTimeout(sayTimer);
    if (now) clearTimeout(autoT);
    // 自己按的：馬上播；自動唸的：等音效過去再播
    const wait = now ? 0 : Math.max(0, (FX.busyUntil || 0) - Date.now());
    if (wait) sayTimer = setTimeout(() => playClip(text, slow, u), wait); else playClip(text, slow, u);
  }
  function speakTTS(text, slow, now) {
    try {
      const s = window.speechSynthesis; if (!s) return;
      clearTimeout(sayTimer);
      if (now) clearTimeout(autoT);
      // 同一句剛開始唸（1 秒內又按）→ 當成連點，讓它唸完；超過 1 秒還在按，多半是 iPhone 卡住沒聲音，停掉重唸
      let stuck = false;
      if (current && current.text === text && !!current.slow === !!slow && s.speaking && !current.ended) {
        if (Date.now() - current.at < 1000) { slog('同一句正在唸，不重來 ' + text); return; }
        stuck = true; slog('又按了同一句，停掉重唸 ' + text);
      }
      const busy = s.speaking || s.pending;
      // 佇列卡住（有排隊、卻沒在唸）也先清掉
      if (busy) s.cancel();
      // 自己按的：沒東西在唸就當下立刻唸；有東西在唸就先停，隔 60 毫秒再唸（同一瞬間停又唸會被吃掉）
      // 自動唸的：等音效過去再唸
      const wait = now ? (stuck ? 250 : busy ? 60 : 0) : Math.max(busy ? 120 : 0, (FX.busyUntil || 0) - Date.now());
      if (wait) sayTimer = setTimeout(() => speakNow(text, slow), wait); else speakNow(text, slow);
    } catch (e) { slog('例外 ' + e.message); }
  }
  // 第一次碰螢幕時，在使用者手勢裡先唸一個聽不到的短字，iPhone 之後才會讓程式自動出聲
  let speechUnlocked = false;
  // 第一下就點了會唸東西的按鈕（單字圖、播放、慢速、例句單字⋯）：那個發音本身就能解鎖，不另外插一個字
  const SPEAKS = '[data-say], #p1, #p2, #ps, #lp, #ls, [data-line], .tw, [data-ws], #sndtest button, #tv';
  function unlockSpeech(e) {
    try {
      const s = window.speechSynthesis; if (!s || speechUnlocked) return;
      if (e && e.target && e.target.closest && e.target.closest(SPEAKS)) { speechUnlocked = true; return; }
      if (s.speaking || s.pending) return;
      speechUnlocked = true;
      const u = new SpeechSynthesisUtterance('a'); u.volume = 0; u.rate = 2; u.lang = 'en-US';
      window.__unlockUtt = u; // 留住物件，避免被回收後卡住佇列
      s.speak(u);
    } catch (e) {}
  }
  if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; setTimeout(loadVoices, 500); setTimeout(loadVoices, 1500); }

  // ---------- 畫面框架 ----------
  function setNav(on) {
    if (!on) { nav.hidden = true; return; }
    nav.hidden = false;
    nav.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.tab === on));
  }
  let cats = [];
  function addCat(el, opts) { if (el && window.CatPlayer) { const c = CatPlayer(el, opts); cats.push(c); return c; } }
  function render(html, tab, full) {
    cats.forEach(c => c.stop()); cats = [];
    syncCats();
    view.style.minHeight = '';
    view.innerHTML = `<div class="page${full ? ' full' : ''}">${html}</div>`;
    setNav(tab);
    window.scrollTo(0, 0);
  }
  function go(hash) { location.hash = hash; }
  function topBar(title, count, backTo) {
    return `<div class="top"><button class="back" data-back="${esc(backTo || '')}">返回</button><span class="title">${esc(title)}</span><span class="count">${count || ''}</span></div>`;
  }
  function bindBack(backTo) {
    const b = view.querySelector('[data-back]');
    if (b) b.onclick = () => { if (window.speechSynthesis) speechSynthesis.cancel(); stopMic(); go(b.dataset.back || backTo || '#home'); };
  }
  function ringSvg(done, total) {
    const C = 2 * Math.PI * 42, k = total ? done / total : 0;
    return `<svg viewBox="0 0 100 100" width="92" height="92" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="none" stroke="#FFE4EE" stroke-width="10"/>${k > 0 ? `<circle cx="50" cy="50" r="42" fill="none" stroke="#EC6A98" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(C * k).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/>` : ''}</svg>`;
  }
  function greet() { const h = new Date().getHours(); return h < 11 ? '早安' : h < 18 ? '午安' : '晚安'; }

  // ---------- 首頁 ----------
  function pageHome() {
    const u = currentUnit(), k = knownCount(u), n = u.words.length;
    const chL = chUnits(curCh()), doneN = chL.filter(unitDone).length, allN = chL.length;
    const due = dueList().length, st = streakNow();
    const fillName = isDlg(u) ? '情境對話' : '例句填空';
    render(`
      <div class="hello2">
        <h1>${greet()}，Lara</h1><p class="muted" style="font-size:14px">今天也來學一點英文</p>
      </div>
      <div class="home-chips">
        <button class="chip-btn streak" data-streak id="streakBtn"><b>${st}</b><span>連續天數/集點卡</span></button>
        <button class="chip-btn fish" data-fish data-go="#collect/bowl"><span class="chip-top"><img src="img/fish/fish.webp" alt=""><b data-count="${S.fish}">${S.fish}</b></span><span>小魚乾</span></button>
        <button class="chip-btn set" data-go="#settings">${hasNewLog() ? '<span class="bang">!</span>' : ''}<b>設定</b><span>${hasNewLog() ? '有新的更新' : '聲音、備份'}</span></button>
      </div>
      <div class="hero">
        <div class="txt">
          <span class="k">繼續學習・單元 ${esc(unitLabel(u))}</span>
          <h2>${esc(u.zh)}</h2>
          <span class="s">${esc(u.en)}・${n} 個單字</span>
          <button class="go" data-go="#flash/${u.id}">繼續學習</button>
        </div>
        <div class="cat" id="heroCat"><div class="cat-say" id="catSay"></div></div>
      </div>
      <div class="card prog">
        <div class="ring">${ringSvg(k, n)}<div class="c"><b>${k}<small>/${n}</small></b><span>這個單元</span></div></div>
        <div style="flex-grow:1;display:flex;flex-direction:column;gap:8px">
          <b style="font-size:15px;font-weight:900">第 ${curCh()} 章進度</b>
          <div class="bar" style="height:10px"><div style="width:${Math.round(doneN / allN * 100)}%"></div></div>
          <span style="font-size:12px;font-weight:800;color:var(--primary-ink)">學完 ${doneN} / ${allN} 個單元${doneN < allN ? '，慢慢來就好' : '，太厲害了'}</span>
        </div>
      </div>
      <h3 style="font-size:17px;font-weight:900">練習方式</h3>
      <div class="grid3">
        <button class="tile" style="--c:#FFE4EE" data-go="#flash/${u.id}"><b>單字卡</b><span>聽發音、翻面</span></button>
        <button class="tile" style="--c:#E2EEFF" data-go="#quiz/${u.id}"><b>翻字測驗</b><span>看中文選英文</span></button>
        <button class="tile" style="--c:#FFEEDD" data-go="#listen/${u.id}"><b>聽音測驗</b><span>聽聲音選圖</span></button>
        <button class="tile" style="--c:#E2F5EC" data-go="#spell/${u.id}"><b>拼字測驗</b><span>自己打出來</span></button>
        <button class="tile" style="--c:#FCE6EE" data-go="#speak/${u.id}"><b>口說跟讀</b><span>唸給手機聽</span></button>
        <button class="tile" style="--c:#FFF4CC" data-go="#fill/${u.id}"><b>${fillName}</b><span>${isDlg(u) ? talkText(u) : '把字放進句子'}</span></button>
      </div>
      ${cloudNewer ? `<div class="card backup-card">
        <div><b>雲端有妳之前的進度</b><p>雲端備份裡有 ${cloudNewer.known} 個學會的字、${cloudNewer.fish} 隻小魚乾，比這支手機多。要拿回來的話，到「設定 → 雲端備份」按「從雲端拿回進度」。</p></div>
        <div class="backup-btns"><button class="btn small" data-go="#settings">去設定</button></div>
      </div>` : ''}
      <div class="card row-card">
        <div><b style="font-size:15px;font-weight:900">錯題本</b><p class="muted" style="font-size:12px;margin-top:2px">${due ? `有 ${due} 個字該複習了` : weakList().length ? '今天沒有要複習的字' : '還沒有答錯的字'}</p></div>
        <button class="btn small warm" data-go="#review">去看看</button>
      </div>
    `, 'home');
    bindGo();
    addCat(view.querySelector('#heroCat'));
    const sb = view.querySelector('#streakBtn'); if (sb) sb.onclick = () => stampCard(); // 點「連續天數」打開集點卡（2026-12-04）
    // 點貓咪：頭上出現手寫小字（iPhone 剛打開時要點幾下才會喵，先告訴 Lara）
    const catCv = view.querySelector('#heroCat canvas'), bubble = view.querySelector('#catSay');
    if (catCv && bubble) catCv.addEventListener('click', () => {
      catTaps++;
      if (catTaps <= CAT_HINTS.length) bubble.textContent = CAT_HINTS[catTaps - 1];
      else { let j; do { j = Math.floor(Math.random() * CAT_LINES.length); } while (j === lastLine && CAT_LINES.length > 1); lastLine = j; bubble.textContent = CAT_LINES[j]; }
      bubble.classList.remove('show'); void bubble.offsetWidth; bubble.classList.add('show');
      clearTimeout(bubble.__t); bubble.__t = setTimeout(() => bubble.classList.remove('show'), 2400);
    });
  }
  // 首頁貓咪頭上的話（前 5 下是提示，之後隨機）；index.html 的手寫字型只下載這些字，改了文字要一起更新
  // 字體（昭源甜圓體 700）、顏色在 app.css 的 .cat-say；index.html 的字型網址只下載這些字，改了文字要一起更新
  // Alex 2026-11-27 打的句子：前 3 句是提示句（依序出現），之後隨機（不連續重複同一句）
  const CAT_HINTS = ["多點我幾下才會有聲音喔～", "多點我幾下才會有聲音喔～", "再點一下下就會喵喵叫囉～"];
  const CAT_LINES = ["喵～今天也要加油喔！", "摸摸頭好舒服～", "學完一輪，給我小魚乾好嗎？", "我在這裡陪妳背單字喔～", "妳今天好認真！", "要適當休息ㄛ～", "今天喝水了咪？", "有摸摸雪寶咪？", "想尿尿就去尿哦！", "今天也棒棒der ^ ^", "累了就睡一下ㄅ", "偶爾也要走出房間看看Alex喔"];
  let lastLine = -1;
  let catTaps = 0;
  function bindGo() { view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go)); }

  // ---------- 單元清單 ----------
  function pageUnits() {
    const cur = currentUnit(), ch = curCh(), L = chUnits(ch);
    const nW = L.reduce((a, u) => a + u.words.length, 0);
    render(`
      <div class="ch-tabs">${CHAPTERS.filter(c => chUnits(c.no).length).map(c => `<button class="ch-tab ${c.no === ch ? 'on' : ''}" data-ch="${c.no}"><b>第 ${c.no} 章</b><span>${esc(c.zh)}</span></button>`).join('')}</div>
      <div><h1 style="font-size:24px;font-weight:900">第 ${ch} 章 ${esc(chInfo(ch).zh)}</h1><p class="muted" style="font-size:13px;margin-top:2px">照書本順序・${L.length} 個單元・${nW} 個字・照自己的步調學</p></div>
      <div class="list">
        ${L.map(u => {
          const k = knownCount(u), n = u.words.length, done = k === n, now = u === cur;
          const cls = done ? 'done' : now ? 'now' : '';
          const st = done ? '學完了' : k ? `${k} / ${n}` : '還沒開始';
          return `<button class="unit ${cls}" data-go="#unit/${u.id}"><span class="no">${u.id[0] === 'd' ? '對話' : u.id}</span><span class="t"><b>${esc(u.zh)}</b><span>${esc(u.en)}・${n} 字</span></span><span class="status ${cls}">${st}</span></button>`;
        }).join('')}
      </div>
    `, 'units');
    bindGo();
    // 切換章節：首頁的「繼續學習」也會跟著換到這一章
    view.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { S.chapter = +b.dataset.ch; save(); pageUnits(); window.scrollTo(0, 0); });
  }

  // ---------- 單元內頁 ----------
  function pageUnit(id) {
    const u = unitOf(id); if (!u) return go('#units');
    const k = knownCount(u);
    render(`
      ${topBar(unitLabel(u), `${k}/${u.words.length}`, '#units')}
      <div><h1 style="font-size:24px;font-weight:900">${esc(u.zh)}</h1><p class="muted" style="font-size:13px">${esc(u.en)}・點圖片可以聽發音</p></div>
      <div class="grid3">
        <button class="tile" style="--c:#FFE4EE" data-go="#flash/${u.id}"><b>單字卡</b><span>聽發音、翻面</span></button>
        <button class="tile" style="--c:#E2EEFF" data-go="#quiz/${u.id}"><b>翻字測驗</b><span>看中文選英文</span></button>
        <button class="tile" style="--c:#FFEEDD" data-go="#listen/${u.id}"><b>聽音測驗</b><span>聽聲音選圖</span></button>
        <button class="tile" style="--c:#E2F5EC" data-go="#spell/${u.id}"><b>拼字測驗</b><span>自己打出來</span></button>
        <button class="tile" style="--c:#FCE6EE" data-go="#speak/${u.id}"><b>口說跟讀</b><span>唸給手機聽</span></button>
        <button class="tile" style="--c:#FFF4CC" data-go="#fill/${u.id}"><b>${isDlg(u) ? '情境對話' : '例句填空'}</b><span>${isDlg(u) ? talkText(u) : '把字放進句子'}</span></button>
      </div>
      <div class="words">
        ${u.words.map(w => `<button class="word ${S.words[w.f] && S.words[w.f].known ? 'known' : ''}" data-say="${esc(w.f)}"><img class="wimg" src="${img(w.f)}" alt="" loading="lazy"><b>${esc(w.en)}</b>${kk(w.f) ? `<i class="kk-s">${esc(kk(w.f))}</i>` : ''}<span>${zhH(w.zh)}</span></button>`).join('')}
      </div>
      ${isDlg(u) ? dialogueExtrasHtml(u) : ''}
    `, 'units');
    bindBack('#units'); bindGo(); bindExtras();
    view.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(WORDS[b.dataset.say].en, false, true));
  }

  // ---------- 單字卡 ----------
  // 單字卡一輪 10 個；同一次打開網站裡看過的字先不重複，全部看過才重來
  const flashSeen = {};
  function pageFlash(id) {
    const u = unitOf(id); if (!u) return go('#home');
    const seen = flashSeen[u.id] || (flashSeen[u.id] = new Set());
    const isKnown = f => S.words[f] && S.words[f].known;
    let pool = u.words.map(w => w.f).filter(f => !seen.has(f));
    if (!pool.length) { seen.clear(); pool = u.words.map(w => w.f); }
    const order = pool.filter(f => !isKnown(f)).concat(pool.filter(isKnown)).slice(0, ROUND);
    let i = 0, flipped = false, remembered = 0;
    function show(rerender) {
      if (i >= order.length) return finish(u, { learned: remembered, total: order.length, back: '#unit/' + u.id, again: '再來 10 個', seenN: seen.size, unitN: u.words.length });
      const f = order[i], w = WORDS[f], s = sentenceFor(f);
      render(`
        ${topBar('單字卡・' + unitLabel(u), `${i + 1} / ${order.length}`, '#unit/' + u.id)}
        <div class="bar"><div style="width:${((i + 1) / order.length) * 100}%"></div></div>
        <div class="card fc" id="fc">
          <img class="wimg" src="${img(f)}" alt="">
          <div class="word-big">${esc(w.en)}</div>
          ${kk(f) || w.pos ? `<div class="kk">${esc(kk(f))}${w.pos ? `<span class="pos-tag">${esc(w.pos)}</span>` : ''}</div>` : ''}
          <div class="play-row"><button class="btn" id="p1" data-own-sound>播放</button><button class="btn ghost" id="p2" data-own-sound>慢速</button></div>
          <div style="border-top:1px dashed #F6DDE7;padding-top:12px;display:flex;flex-direction:column;gap:10px;align-items:center">
            ${flipped ? `<div class="zh-big">${zhH(w.zh)}</div>${s ? `<div class="sent-box"><span class="e">${tapWords(s.en, f)}</span><span class="z">${esc(s.zh)}</span><div class="sent-tools"><span>點單字看意思</span><button class="play-pill" id="ps" data-own-sound>播放例句</button></div></div>` : ''}<button class="btn soft small" id="unflip">翻回正面</button>`
              : `<button class="btn soft" id="flip">翻面看中文</button>`}
          </div>
        </div>
        <div class="pair"><button class="b-bad" id="no" data-own-sound>還不熟</button><button class="b-good" id="yes" data-own-sound>記住了</button></div>
      `, null, true);
      bindBack();
      view.querySelector('#p1').onclick = () => say(w.en, false, true);
      view.querySelector('#p2').onclick = () => say(w.en, true, true);
      const fl = view.querySelector('#flip'); if (fl) fl.onclick = () => { flipped = true; show(true); };
      const uf = view.querySelector('#unflip'); if (uf) uf.onclick = () => { flipped = false; show(true); };
      const ps = view.querySelector('#ps'); if (ps) ps.onclick = () => say(s.en, false, true);
      bindTapWords();
      view.querySelector('#no').onclick = () => { snd('wrong'); const x = W(f); x.unsure = (x.unsure || 0) + 1; x.box = 0; x.due = Date.now(); seen.add(f); save(); dayFx(); i++; flipped = false; show(); };
      view.querySelector('#yes').onclick = e => {
        const x = W(f); const first = !x.known; x.known = true; if (!x.due) { x.box = Math.max(x.box, 1); x.due = startOfToday() + DAY; }
        remembered++; seen.add(f); save(); dayFx();
        if (first) earn(1);
        snd('correct'); FX.visual('correct', null, e.currentTarget);
        i++; flipped = false; setTimeout(show, 220);
      };
      if (!rerender) autoSay(w.en, 200);
      if (s) preloadClip(s.en);
    }
    show();
  }

  // ---------- 選擇題（翻字／聽音／例句填空）----------
  function roundWords(u) {
    const list = u.words.map(w => w.f);
    const now = Date.now();
    const score = f => { const x = S.words[f]; if (!x) return 0; return (x.known ? 2 : 0) + (x.due <= now ? 0 : 1) - Math.min(x.miss, 3) * 0.5 + Math.random() * 0.8; };
    return list.slice().sort((a, b) => score(a) - score(b)).slice(0, Math.min(ROUND, list.length));
  }

  function choiceRound(opts) {
    // opts: { title, back, items:[f], pool:[f], build(f) -> {html, choices:[{f,label}], kind:'text'|'img', onShow} }
    let i = 0, right = 0;
    const wrongs = [];
    function show() {
      if (i >= opts.items.length) return finish(opts.unit, { right, total: opts.items.length, back: opts.back, wrongs, again: opts.again, left: opts.left });
      const f = opts.items[i];
      const q = opts.build(f);
      render(`
        ${topBar(opts.title, `${i + 1} / ${opts.items.length}`, opts.back)}
        <div class="bar"><div style="width:${((i + 1) / opts.items.length) * 100}%"></div></div>
        <div class="card q-card ${q.kind === 'img' ? 'q-listen' : ''}" id="qc">${q.html}</div>
        <div class="${q.kind === 'img' ? 'img-opts' : 'opts'}" id="opts">
          ${q.choices.map((c, k) => q.kind === 'img'
            ? `<button class="img-opt" data-k="${k}"><img class="wimg" src="${img(c.f)}" alt=""><div class="cap"></div></button>`
            : `<button class="opt" data-k="${k}">${esc(c.label)}</button>`).join('')}
        </div>
        <div id="fb"></div>
      `, null, true);
      bindBack(opts.back);
      if (q.onShow) q.onShow();
      bindTapWords(view.querySelector('#qc'));
      const btns = view.querySelectorAll('#opts button');
      btns.forEach(b => b.onclick = () => {
        const c = q.choices[+b.dataset.k], ok = c.f === f;
        btns.forEach(x => { x.disabled = true; const cc = q.choices[+x.dataset.k]; if (cc.f === f) x.classList.add('right'); if (q.kind === 'img') x.querySelector('.cap').textContent = WORDS[cc.f].en; });
        if (ok) { right++; b.classList.add('right'); snd('correct'); FX.visual('correct', null, b, view.querySelector('#qc')); }
        else { b.classList.add('wrong'); wrongs.push(f); snd('wrong'); FX.visual('wrong', null, b); }
        record(f, ok);
        if (ok) earn(1);
        const w = itemOf(f);
        // 答對／答錯和「下一題」合成一顆按鈕，整題放得進一個畫面
        view.querySelector('#fb').innerHTML = `<button class="next-btn ${ok ? 'ok' : 'no'}" id="next"><span class="nb-t"><b>${ok ? '答對了' : '答案是'}：${esc(w.en)}</b><small>${w.pos ? `<span class="nb-pos">${esc(w.pos)}</span>` : ''}${zhH(w.zh)}</small></span><span class="nb-go">下一題 ›</span></button>`;
        const nb = view.querySelector('#next'); const r = nb.getBoundingClientRect();
        if (r.bottom > window.innerHeight) nb.scrollIntoView({ block: 'end', behavior: 'smooth' });
        say(q.sayAfter || sayOf(f));
        view.querySelector('#next').onclick = () => { i++; show(); };
      });
    }
    show();
  }

  function pageQuiz(id) {
    const u = unitOf(id); if (!u) return go('#home');
    const pool = u.words.map(w => w.f);
    choiceRound({
      unit: u, title: '翻字測驗・' + unitLabel(u), back: '#unit/' + u.id, items: roundWords(u),
      build: f => ({
        kind: 'text',
        html: `<img class="wimg" src="${img(f)}" alt=""><div class="q-prompt">${zhH(WORDS[f].zh)}</div><span class="muted" style="font-size:13px">選出正確的英文</span>`,
        choices: shuffle([f, ...pickOthers(f, pool, 3)]).map(x => ({ f: x, label: WORDS[x].en }))
      })
    });
  }

  function pageListen(id) {
    const u = unitOf(id); if (!u) return go('#home');
    const pool = u.words.map(w => w.f);
    choiceRound({
      unit: u, title: '聽音測驗・' + unitLabel(u), back: '#unit/' + u.id, items: roundWords(u),
      build: f => ({
        kind: 'img',
        html: `<div class="listen-row"><button class="big-play" id="lp">播放</button><button class="btn ghost small" id="ls">慢速</button></div><span class="muted" style="font-size:13px">聽聲音，選出對的圖</span>`,
        choices: shuffle([f, ...pickOthers(f, pool, 3)]).map(x => ({ f: x })),
        onShow() {
          view.querySelector('#lp').onclick = () => say(WORDS[f].en, false, true);
          view.querySelector('#ls').onclick = () => say(WORDS[f].en, true, true);
          autoSay(WORDS[f].en, 300);
        }
      })
    });
  }

  function pageFill(id) {
    const u = unitOf(id); if (!u) return go('#home');
    if (isDlg(u)) return pageDialogue(u);
    const pool = u.words.map(w => w.f).filter(f => SENT[f]);
    if (!pool.length) { render(`${topBar('例句填空', '', '#unit/' + u.id)}<div class="card">例句還在準備中。</div>`, null, true); return bindBack(); }
    const items = roundWords(u).filter(f => SENT[f]);
    choiceRound({
      unit: u, title: '例句填空・' + unitLabel(u), back: '#unit/' + u.id, items,
      build: f => {
        const s = SENT[f], r = findKey(s.en, keyOf(f));
        const gap = !r ? tapWords(s.en) : tapWords(s.en.slice(0, r[0])) + '<span class="blank">&nbsp;?&nbsp;</span>' + tapWords(s.en.slice(r[1]));
        return {
          kind: 'text',
          html: `<div class="sent" style="background:none;padding:0"><span class="e" style="font-size:19px">${gap}</span><span class="z" style="font-size:14px">${esc(s.zh)}</span></div>`,
          choices: shuffle([f, ...pickOthers(f, pool.length >= 4 ? pool : u.words.map(w => w.f), 3)]).map(x => { const r = SENT[x] && findKey(SENT[x].en, keyOf(x)); return { f: x, label: r ? SENT[x].en.slice(r[0], r[1]).replace(/^[A-Z]/, c => /^[a-z]/.test(WORDS[x].en) ? c.toLowerCase() : c) : keyOf(x) }; })
        };
      }
    });
  }

  // ---------- 拼字 ----------
  function pageSpell(id) {
    const u = unitOf(id); if (!u) return go('#home');
    const items = roundWords(u);
    let i = 0, right = 0, tries = 0, hintN = 1;
    const wrongs = [];
    function show() {
      if (i >= items.length) return finish(u, { right, total: items.length, back: '#unit/' + u.id, wrongs });
      const f = items[i], w = WORDS[f], ans = answers(f)[0];
      const hint = ans.split('').map((c, k) => c === ' ' ? '&nbsp;&nbsp;' : k < hintN ? esc(c) : '_').join(' ');
      render(`
        ${topBar('拼字測驗・' + unitLabel(u), `${i + 1} / ${items.length}`, '#unit/' + u.id)}
        <div class="bar"><div style="width:${((i + 1) / items.length) * 100}%"></div></div>
        <div class="card q-card" id="qc">
          <img class="wimg" src="${img(f)}" alt="" style="width:52%">
          <div class="q-prompt">${zhH(w.zh)}</div>
          ${w.pos ? `<span class="pos-tag spell-pos">${esc(w.pos)}</span>` : ''}
          <div class="hint">${hint}</div>
          <div class="play-row"><button class="btn small" id="p1">聽發音</button><button class="btn soft small" id="more">多給一個字母</button></div>
        </div>
        <input class="spell-in" id="in" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="在這裡打英文">
        <div id="fb"></div>
        <button class="btn" id="chk" style="width:100%">檢查</button>
      `, null, true);
      bindBack();
      const inp = view.querySelector('#in');
      view.querySelector('#p1').onclick = () => say(w.en, false, true);
      view.querySelector('#more').onclick = () => { hintN = Math.min(hintN + 1, ans.length); const v = inp.value; show(); view.querySelector('#in').value = v; };
      const chk = view.querySelector('#chk');
      const check = () => {
        if (chk.dataset.next) { i++; tries = 0; hintN = 1; return show(); }
        const v = norm(inp.value); if (!v) return;
        const ok = answers(f).some(a => norm(a) === v);
        const fb = view.querySelector('#fb');
        if (ok) {
          if (tries === 0) right++;
          snd('correct'); FX.visual('correct', null, inp, view.querySelector('#qc'));
          record(f, tries === 0); if (tries === 0) earn(1);
          fb.innerHTML = `<div class="feedback ok">拼對了：${esc(w.en)}</div>`;
          say(w.en); chk.textContent = '下一題'; chk.dataset.next = '1'; inp.disabled = true;
        } else {
          tries++;
          snd('wrong'); FX.visual('wrong', null, inp);
          if (tries === 1) { wrongs.push(f); record(f, false); fb.innerHTML = `<div class="feedback no">差一點，再試一次</div>`; }
          else { fb.innerHTML = `<div class="feedback no">答案是：${esc(w.en)}</div>`; say(w.en); chk.textContent = '下一題'; chk.dataset.next = '1'; inp.disabled = true; }
        }
      };
      chk.onclick = check;
      inp.onkeydown = e => { if (e.key === 'Enter') check(); };
      autoSay(w.en, 250);
    }
    show();
  }

  // ---------- 口說跟讀 ----------
  let rec = null;
  function stopMic() { try { if (rec) rec.abort(); } catch (e) {} rec = null; }
  function pageSpeak(id) {
    const u = unitOf(id); if (!u) return go('#home');
    const items = roundWords(u);
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    let i = 0, right = 0;
    function show(result) {
      if (i >= items.length) return finish(u, { right, total: items.length, back: '#unit/' + u.id });
      const f = items[i], w = WORDS[f];
      render(`
        ${topBar('口說跟讀・' + unitLabel(u), `${i + 1} / ${items.length}`, '#unit/' + u.id)}
        <div class="bar"><div style="width:${((i + 1) / items.length) * 100}%"></div></div>
        <div class="card q-card" id="qc">
          <img class="wimg" src="${img(f)}" alt="" style="width:50%">
          <div class="word-big">${esc(w.en)}</div>
          ${kk(f) || w.pos ? `<div class="kk">${esc(kk(f))}${w.pos ? `<span class="pos-tag">${esc(w.pos)}</span>` : ''}</div>` : ''}
          <span class="muted">${zhH(w.zh)}</span>
          <div class="play-row"><button class="btn small" id="p1">先聽一次</button><button class="btn ghost small" id="p2">慢速</button></div>
        </div>
        ${SR ? `<button class="mic" id="mic">按我<br>開始唸</button>` : `<div class="card muted" style="font-size:14px">這個瀏覽器不能聽你唸。可以先聽一次，自己跟著唸，再按下面的按鈕。</div>`}
        <div id="fb">${result || ''}</div>
        ${SR ? `<div class="pair"><button class="b-bad" id="skip">跳過</button><button class="b-good" id="next">下一個</button></div>`
             : `<div class="pair"><button class="b-bad" id="selfno">還唸不好</button><button class="b-good" id="selfok">唸好了</button></div>`}
      `, null, true);
      bindBack();
      view.querySelector('#p1').onclick = () => say(w.en, false, true);
      view.querySelector('#p2').onclick = () => say(w.en, true, true);
      const nx = () => { stopMic(); i++; show(); };
      if (SR) {
        view.querySelector('#skip').onclick = nx;
        view.querySelector('#next').onclick = nx;
        const mic = view.querySelector('#mic');
        mic.onclick = () => {
          if (rec) { stopMic(); mic.classList.remove('on'); mic.innerHTML = '按我<br>開始唸'; return; }
          if (window.speechSynthesis) speechSynthesis.cancel();
          rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 5;
          mic.classList.add('on'); mic.innerHTML = '在聽了<br>請唸';
          let got = false;
          rec.onresult = e => {
            got = true;
            const alts = Array.from(e.results[0]).map(a => a.transcript);
            const target = answers(f).map(norm);
            const ok = alts.some(a => target.some(t => norm(a) === t || (' ' + norm(a) + ' ').includes(' ' + t + ' ')));
            const heard = alts[0] || '';
            if (ok) { right++; snd('correct'); record(f, true); earn(1); }
            else { snd('wrong'); }
            show(`<div class="feedback ${ok ? 'ok' : 'no'}"><span>${ok ? '唸得很好' : '再試一次看看'}</span><span style="font-weight:600">手機聽到：${esc(heard) || '（沒聽清楚）'}</span></div>`);
          };
          rec.onerror = () => { if (!got) show(`<div class="feedback no">沒有聽到聲音，請再按一次。如果跳出麥克風權限，請按「允許」。</div>`); };
          rec.onend = () => { rec = null; };
          try { rec.start(); } catch (e) { rec = null; }
        };
      } else {
        view.querySelector('#selfno').onclick = nx;
        view.querySelector('#selfok').onclick = e => { right++; earn(1); snd('correct'); nx(); };
      }
      if (!result) autoSay(w.en, 250);
    }
    show();
  }

  // ---------- 情境對話 ----------
  // 對話照抄書上（主角換成 Lara，Alex 2026-12-01）。每句可以有好幾個空格：{t: 句子裡的字, k: 'w' 單字 | 'p' 片語, id: 片語編號}
  // 單字空格記在那個字（不一定是這個單元的字，例如 d3 的 suitcase 在 5-2），片語記在 ph-…；練完跳出「這句一定要會」情境題
  function wordFor(t, u) {
    const lt = t.toLowerCase();
    const hit = ws => ws.find(w => w.en.toLowerCase() === lt) || ws.find(w => lt.includes(w.en.toLowerCase())) || ws.find(w => w.en.length > 4 && lt.startsWith(w.en.toLowerCase().slice(0, -1)));
    return hit(u.words) || hit(Object.values(WORDS));
  }
  function pageDialogue(u) {
    const d = DIALOGUES.find(x => x.unit === u.id);
    if (!d) { render(`${topBar('情境對話', '', '#unit/' + u.id)}<div class="card">對話還在準備中。</div>`, null, true); return bindBack(); }
    const blanks = [];
    d.lines.forEach((l, k) => (l.blank || []).forEach((b, j) => blanks.push({ k, j, t: b.t, kind: b.k, id: b.id })));
    const filled = new Set();
    let cur = 0, right = 0;
    const missed = new Set();
    const me = who => /lara/i.test(who || '');
    function enHtml(l, k) {
      const bs = (l.blank || []).map((b, j) => Object.assign({ j }, b));
      // 依序切開：空格（還沒填）、填好的字、片語（填好後可點）
      let out = '', pos = 0;
      const text = l.en;
      for (const b of bs) {
        const i = text.toLowerCase().indexOf(b.t.toLowerCase(), pos);
        if (i < 0) continue;
        out += tapWords(text.slice(pos, i));
        const done = filled.has(k + ':' + b.j), seg = text.slice(i, i + b.t.length);
        const isNow = blanks[cur] && blanks[cur].k === k && blanks[cur].j === b.j;
        if (!done) out += `<span class="blank${isNow ? ' now' : ''}">&nbsp;</span>`;
        else if (b.k === 'p') out += `<span class="ph" data-ph="${esc(b.id)}">${esc(seg)}</span>`;
        else out += `<span class="filled">${tapWords(seg)}</span>`;
        pos = i + b.t.length;
      }
      return out + tapWords(text.slice(pos));
    }
    function lineHtml(l, k) {
      if (l.section) return `<div class="dlg-sec"><b>${esc(l.section)}</b><span>${esc(l.zh || '')}</span></div>`;
      if (l.narr) return `<div class="line narr"><span class="e">${enHtml(l, k)}</span><span class="z">${esc(l.zh)}</span></div>`;
      return `<div class="line ${me(l.who) ? 'me' : ''}"><span class="line-top"><span class="who">${esc(l.who)}</span><button class="play-pill" data-line="${k}" data-own-sound>播放</button></span><span class="e">${enHtml(l, k)}</span><span class="z">${esc(l.zh)}</span></div>`;
    }
    const chipsAll = shuffle(blanks.map((b, i) => i));
    let shown = false;
    function show() {
      const done = cur >= blanks.length;
      const keepY = shown ? window.scrollY : 0; // 選完字重畫時留在原位，不要跳回最上面（Alex 2026-11-30）
      render(`
        ${topBar('情境對話', `${Math.min(cur, blanks.length)} / ${blanks.length}`, '#unit/' + u.id)}
        <div><h2 style="font-size:20px;font-weight:900">${esc(d.title)}</h2><p class="muted" style="font-size:13px">${esc(d.titleZh || '')}・點「播放」聽整句，點單字看意思，粉紅底線是片語</p></div>
        <div class="dlg">${d.lines.map(lineHtml).join('')}</div>
        <div style="position:sticky;bottom:calc(12px + env(safe-area-inset-bottom));background:var(--bg);padding-top:8px">
        ${done ? `<button class="btn" id="fin" style="width:100%">完成</button>` : `<p style="font-size:13px;font-weight:800;margin-bottom:8px">第 ${cur + 1} 個空格要填${blanks[cur].kind === 'p' ? '哪個片語' : '哪個字'}？</p><div class="chips">${chipsAll.map(i => `<button class="chip ${i < cur ? 'used' : ''} ${blanks[i].kind === 'p' ? 'chip-ph' : ''}" data-i="${i}">${esc(blanks[i].t)}</button>`).join('')}</div>`}
        </div>
      `, null, true);
      if (shown) {
        window.scrollTo(0, keepY);
        const nextBlank = !done && view.querySelector('.blank.now');
        const bar = view.querySelector('.dlg + div');
        if (nextBlank && bar) {
          const over = nextBlank.getBoundingClientRect().bottom - bar.getBoundingClientRect().top + 24;
          if (over > 0) window.scrollBy({ top: over, behavior: 'smooth' });
        }
      }
      shown = true;
      bindBack();
      view.querySelectorAll('[data-line]').forEach(b => b.onclick = () => say(d.lines[+b.dataset.line].en, false, true));
      view.querySelectorAll('.ph[data-ph]').forEach(p => p.onclick = e => { e.stopPropagation(); phraseSheet(p.dataset.ph, p); });
      bindTapWords();
      const fin = view.querySelector('#fin');
      if (fin) fin.onclick = () => d.must ? mustPop(d.must, () => finish(u, { right, total: blanks.length, back: '#unit/' + u.id })) : finish(u, { right, total: blanks.length, back: '#unit/' + u.id });
      view.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
        if (b.classList.contains('used')) return;
        const want = blanks[cur], pick = blanks[+b.dataset.i];
        const key = want.kind === 'p' ? want.id : (wordFor(want.t, u) || {}).f;
        if (pick.t.toLowerCase() === want.t.toLowerCase()) {
          if (!missed.has(cur)) { right++; if (key) record(key, true); earn(1); }
          snd('correct'); filled.add(want.k + ':' + want.j);
          cur++; say(d.lines[want.k].en);
          setTimeout(show, 450);
        } else {
          snd('wrong'); FX.visual('wrong', null, b);
          if (!missed.has(cur)) { missed.add(cur); if (key) record(key, false); }
        }
      });
    }
    show();
  }
  // 練完對話：「這句一定要會」先考一題情境題，答完顯示類似說法、可以跟著唸
  function mustPop(m, done) {
    const others = shuffle(Object.keys(EXTRA).filter(k => k !== m.id && EXTRA[k].type === 'mk' && !(m.not || []).includes(EXTRA[k].unit))).slice(0, 2);
    const opts = shuffle([m.id, ...others]);
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const box = document.createElement('div'); box.className = 'must-pop';
    let answered = false;
    function paint(fb) {
      box.innerHTML = `<div class="mp">
        <span class="must-tag">這句一定要會！</span>
        ${!answered ? `<p class="mp-q">${esc(m.q)}</p><p class="muted" style="font-size:13px;margin:0">要說哪一句？</p>
          <div class="opts">${opts.map(k => `<button class="opt" data-mk="${k}">${esc(EXTRA[k].en)}</button>`).join('')}</div>${fb || ''}`
        : `<div class="mp-main"><b>${esc(m.en)}</b><small>${esc(m.zh)}</small></div>
          <div class="mp-btns"><button class="btn soft" data-mksay="${esc(m.id)}" data-own-sound>播放</button>${SR ? '<button class="btn soft" id="mpMic">跟著唸</button>' : ''}</div>
          <div id="mpFb">${fb || ''}</div>
          <p class="must-note">${esc(m.note)}：</p>
          ${m.alts.map((a, k) => `<button class="must-alt" data-alt="${esc(m.id)}|${k}" data-own-sound><b>${esc(a.en)}</b>${a.zh ? `<small>${esc(a.zh)}</small>` : ''}</button>`).join('')}
          <button class="btn" id="mpOk" style="width:100%;margin-top:6px">記住了</button>`}
      </div>`;
      bindExtras(box);
      box.querySelectorAll('[data-mk]').forEach(b => b.onclick = () => {
        const ok = b.dataset.mk === m.id;
        record(m.id, ok);
        if (ok) { snd('correct'); earn(1); answered = true; paint(); say(m.en); }
        else { snd('wrong'); b.classList.add('wrong'); b.disabled = true; }
      });
      const ok = box.querySelector('#mpOk'); if (ok) ok.onclick = () => { stopMic(); box.remove(); done(); };
      const mic = box.querySelector('#mpMic');
      if (mic) mic.onclick = () => {
        if (rec) { stopMic(); mic.textContent = '跟著唸'; return; }
        if (window.speechSynthesis) speechSynthesis.cancel();
        rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 5;
        mic.textContent = '在聽了，請唸';
        rec.onresult = e => {
          const alts = Array.from(e.results[0]).map(a => a.transcript);
          const t = norm(m.en), hit = alts.some(a => norm(a) === t || (' ' + norm(a) + ' ').includes(' ' + t + ' '));
          snd(hit ? 'correct' : 'wrong');
          box.querySelector('#mpFb').innerHTML = `<div class="feedback ${hit ? 'ok' : 'no'}"><span>${hit ? '唸得很好' : '再試一次看看'}</span><span style="font-weight:600">手機聽到：${esc(alts[0] || '（沒聽清楚）')}</span></div>`;
          mic.textContent = '跟著唸';
        };
        rec.onerror = () => { mic.textContent = '跟著唸'; };
        rec.onend = () => { rec = null; };
        try { rec.start(); } catch (e) { rec = null; }
      };
    }
    paint();
    document.body.appendChild(box);
  }

  // ---------- 完成畫面 ----------
  // 下一個獎勵目標：還買不起、最便宜的那個
  // 兌換券（Alex 設定好的，不能自己新增或刪除）
  const REWARDS = [
    { id: 'ice', name: '古早味冰冰兌換券', cost: 500 },
    { id: 'waffle', name: '小木屋鬆餅兌換券', cost: 600 },
    { id: 'sushi', name: '壽司郎兌換券', cost: 800 },
    { id: 'wish', name: '萬用許願兌換券', cost: 5000 }
  ];
  // 許願池：Lara 自己寫願望、選大小 → 先「審核中」（status: 'pending'），Alex 同意後（status: 'ok'）才變成她的兌換券；
  // 換過一次就收進「我兌換過的」
  const WISH_SIZES = [{ k: 's', label: '小願望', cost: 300 }, { k: 'm', label: '中願望', cost: 800 }, { k: 'l', label: '大願望', cost: 2000 }];
  const WISH_MAX = 5;
  function allRewards() { return REWARDS.concat((S.wishes || []).filter(w => w.status === 'ok').map(w => ({ id: w.id, name: w.name, cost: w.cost, img: 'wish', own: true, note: w.note || '' }))); }
  const rewardImg = it => `img/reward/${(it && (it.img || it.id)) || 'wish'}.webp`;
  const findReward = id => allRewards().find(x => x.id === id);
  // 碗裡的份量（0 空碗～5 滿出來），看「離我的目標」的比例；夠換目標那張就是滿出來
  function bowlLevel(fish) {
    if (fish <= 0) return 0;
    const g = myGoal(fish), k = g ? fish / g.cost : 1;
    if (k >= 1) return 5;
    return k < 0.2 ? 1 : k < 0.5 ? 2 : k < 0.8 ? 3 : 4;
  }
  const bowlImg = fish => `img/bowl/lv${bowlLevel(fish)}.webp`;
  // Lara 選的目標（還沒選就用最接近、還換不起的那張）
  function myGoal(fish) {
    const g = findReward(S.goal);
    return g || nextGoal(fish);
  }
  function redeemCount(r) { return S.redeemed.filter(x => x.name === r.name).length; }
  // 兌換券清單（獎勵頁和收藏頁共用）：每張都有進度條、還差幾隻、設為目標、兌換
  function rewardListHtml() {
    const goal = myGoal(S.fish);
    // 我的目標排第一張，其他照原本順序（k 保留原本的編號，兌換按鈕才不會對錯）
    const order = allRewards().sort((a, b) => (goal && b.id === goal.id) - (goal && a.id === goal.id));
    return `<div class="list">${order.map(it => {
      const p = Math.round(Math.min(S.fish, it.cost) / it.cost * 100), left = Math.max(0, it.cost - S.fish), n = redeemCount(it), isGoal = goal && goal.id === it.id;
      return `
      <div class="card reward ${isGoal ? 'is-goal' : ''}">
        ${isGoal ? '<span class="goal-ribbon">我的目標</span>' : ''}
        <img class="reward-ico" src="${rewardImg(it)}" alt="">
        <div class="t">
          <div><b>${it.own ? '<span class="wish-tag">我的願望</span>' : ''}${esc(it.name)}</b><span class="muted" style="font-size:12px;font-weight:800;white-space:nowrap">${it.cost} 隻</span></div>
          <div class="bar" style="height:10px"><div style="width:${p}%"></div></div>
          <span class="reward-foot">${left ? `${S.fish} / ${it.cost}・還差 <b>${left}</b> 隻` : '<b>可以兌換了！</b>'}${n ? `・已兌換 ${n} 次` : ''}</span>
          ${it.note ? `<span class="wish-note">Alex：${esc(it.note)}</span>` : ''}
          <div class="reward-btns">
            ${it.own ? `<button class="btn wish-del small" data-unwish="${it.id}">刪掉</button>` : ''}
            ${isGoal ? '' : `<button class="btn soft small" data-goal="${it.id}">設為目標</button>`}
            <button class="btn small" data-redeem="${it.id}" ${left ? 'disabled' : ''}>兌換</button>
          </div>
        </div>
      </div>`; }).join('')}</div>
    ${wishPoolHtml()}`;
  }
  function wishPoolHtml() {
    const n = (S.wishes || []).length, pend = (S.wishes || []).filter(w => w.status !== 'ok');
    return `<div class="card wish-pool">
      <div class="wish-head"><img src="img/reward/wish.webp" alt=""><span><b>許願池</b><small>想要什麼，自己寫下來！Alex 看過以後，就會變成妳的兌換券</small></span></div>
      ${n >= WISH_MAX ? `<p class="muted" style="font-size:13px">已經許了 ${WISH_MAX} 個願望囉，先換掉或刪掉一個，才能再許新的。</p>` : `
      <input class="field" id="wishName" maxlength="16" placeholder="例如：去看電影、買一本漫畫">
      <div class="wish-sizes">${WISH_SIZES.map((z, i) => `<button class="wish-size ${i === 0 ? 'on' : ''}" data-wsize="${z.k}"><b>${z.label}</b><small>${z.cost} 隻</small></button>`).join('')}</div>
      <button class="btn" id="wishGo">許願</button>`}
      <p class="muted wish-cloud" id="wishCloud" style="font-size:12px">${wishCloudText()}</p>
      ${pend.length ? `<div class="wish-pend"><b>等 Alex 看過的願望</b>${pend.map(w => w.status === 'no' ? `
        <div class="wish-row no"><span class="wish-row-t"><b>${esc(w.name)}</b><small>${w.note ? 'Alex：' + esc(w.note) : '這次沒有通過'}</small></span>
          <span class="wish-wait no">沒有通過</span><button class="wish-x" data-wishok="${w.id}">知道了</button></div>` : `
        <div class="wish-row"><span class="wish-row-t"><b>${esc(w.name)}</b><small>${(WISH_SIZES.find(z => z.cost === w.cost) || {}).label || ''}・${w.cost} 隻</small></span>
          <span class="wish-wait">審核中</span><button class="wish-x" data-unwish="${w.id}">刪掉</button></div>`).join('')}</div>` : ''}
    </div>`;
  }
  function wishCloudText() {
    const st = window.LaraCloud ? LaraCloud.state : 'off';
    if (!(S.wishes || []).some(w => w.status === 'pending')) return '';
    if (st === 'waiting') return '這支手機還在等 Alex 允許連線，願望會先存在這裡，連上後自動送給 Alex。';
    if (st === 'error') return '現在連不上網路，願望先存在這裡，有網路時會自動送給 Alex。';
    return '';
  }
  // Alex 審核完的願望：在安全的頁面（不是練習中）跳出通知
  let newsQ = [], cloudNewer = null;
  function tryNews() {
    if (!newsQ.length || document.querySelector('.fx-modal')) return;
    const p = location.hash.replace(/^#/, '').split('/')[0];
    if (!['', 'home', 'reward', 'collect', 'units', 'settings', 'review'].includes(p)) return;
    const w = newsQ.shift(), ok = w.status === 'ok';
    const m = document.createElement('div'); m.className = 'fx-modal ticket-modal';
    m.innerHTML = `<div class="ticket">
      <div class="ticket-title">${ok ? '願望通過了！' : '願望沒有通過'}</div>
      <div class="ticket-body">
        <img class="ticket-ico" src="img/reward/wish.webp" alt="">
        <b class="ticket-name">${esc(w.name)}</b>
        <span class="ticket-meta">${ok ? `存到 ${w.cost} 隻小魚乾就可以兌換囉` : '沒關係，可以再許別的願望喔'}</span>
        ${w.note ? `<p class="ticket-tip">Alex：${esc(w.note)}</p>` : ''}
      </div>
      <div class="ticket-btns"><button class="btn" data-t="ok" style="min-width:140px">好</button></div>
    </div>`;
    const close = () => { m.remove(); const x = (S.wishes || []).find(v => v.id === w.id); if (x) { delete x.fresh; save(); } if (/^#(reward|collect)/.test(location.hash)) route(); setTimeout(tryNews, 300); };
    m.querySelector('[data-t="ok"]').onclick = close; m.onclick = e => { if (e.target === m) close(); };
    document.body.appendChild(m);
    if (ok) { snd('complete'); setTimeout(() => hearts(m.querySelector('.ticket-ico')), 200); }
  }
  function redeemedHtml() {
    return `<div class="card" id="redeemedList"><b style="font-weight:900">我兌換過的</b><p class="muted" style="font-size:12px;margin-top:2px">點一張可以再打開兌換券</p>
      ${S.redeemed.length ? `<div class="list" style="margin-top:10px">${S.redeemed.map((r, k) => ({ r, k })).reverse().map(({ r, k }) => { const it = allRewards().find(x => x.name === r.name) || { img: r.img || 'wish' }; return `
        <button class="redeemed" data-ticket="${k}"><img src="${rewardImg(it)}" alt=""><span><b>${esc(r.name)}</b><small>${esc(r.date)}・用了 ${r.cost} 隻</small></span><i class="mini-stamp">已兌換</i></button>`; }).join('')}</div>`
      : '<p class="muted" style="font-size:13px;margin-top:6px">還沒有兌換過，存夠小魚乾就可以換囉。</p>'}</div>`;
  }
  // 兌換券卡片：剛兌換時（fresh）有慶祝並提醒截圖給 Alex；之後在「我兌換過的」點開可以再看
  function ticketCard(k, fresh, done) {
    const r = S.redeemed[k]; if (!r) return;
    const it = allRewards().find(x => x.name === r.name) || { img: r.img || 'wish' };
    const m = document.createElement('div'); m.className = 'fx-modal ticket-modal';
    m.innerHTML = `<div class="ticket ${r.used ? 'is-used' : ''}">
      ${fresh ? '<div class="ticket-title">兌換成功！</div>' : ''}
      <div class="ticket-body">
        <div class="ticket-cat"></div>
        <img class="ticket-ico" src="${rewardImg(it)}" alt="">
        <b class="ticket-name">${esc(r.name)}</b>
        <span class="ticket-meta">No. ${String(k + 1).padStart(3, '0')}・${esc(r.date)} 兌換・用了 ${r.cost} 隻小魚乾</span>
        <p class="ticket-tip">請截圖這個畫面，然後跟 Alex 兌換喔！</p>
        <div class="ticket-stamp${fresh ? ' late' : ''}">已兌換<small>${esc(r.date.replace(/-/g, '.'))}</small></div>
      </div>
      <div class="ticket-btns">
        <button class="btn" data-t="ok" style="min-width:140px">好</button>
      </div>
    </div>`;
    let cat = null;
    const close = () => { if (cat) cat.stop(); m.remove(); if (done) done(); if (fresh) setTimeout(() => { const el = document.getElementById('redeemedList'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); };
    m.onclick = e => { if (e.target === m) close(); };
    m.querySelector('[data-t="ok"]').onclick = close;
    document.body.appendChild(m);
    if (window.CatPlayer) cat = CatPlayer(m.querySelector('.ticket-cat'), { actions: fresh ? ['pawsup', 'roll', 'belly', 'wave'] : ['wave', 'tilt'] });
    if (fresh) { snd('complete'); setTimeout(() => snd('fish'), 800); setTimeout(() => hearts(m.querySelector('.ticket-ico')), 200); }
  }
  // 綁定兌換券按鈕；done 是兌換或換目標後要重畫的頁面
  function bindRewards(done) {
    view.querySelectorAll('[data-goal]').forEach(b => b.onclick = () => { S.goal = b.dataset.goal; save(); toast('目標換好了'); done(); });
    view.querySelectorAll('[data-redeem]').forEach(b => b.onclick = () => {
      const it = findReward(b.dataset.redeem);
      if (!it || S.fish < it.cost) return;
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '確定兌換？'; return; }
      S.fish -= it.cost; S.redeemed.push({ name: it.name, cost: it.cost, date: today(), img: it.img || it.id });
      if (window.LaraCloud) LaraCloud.notify({ type: 'redeem', name: it.name, cost: it.cost }, S);
      if (it.own) { S.wishes = S.wishes.filter(w => w.id !== it.id); if (S.goal === it.id) S.goal = ''; if (window.LaraCloud) LaraCloud.markRedeemed(it.id); }
      save();
      done();
      ticketCard(S.redeemed.length - 1, true, done);
    });
    view.querySelectorAll('[data-ticket]').forEach(b => b.onclick = () => ticketCard(+b.dataset.ticket, false, done));
    view.querySelectorAll('[data-unwish]').forEach(b => b.onclick = () => {
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '確定刪掉？'; return; }
      S.wishes = (S.wishes || []).filter(w => w.id !== b.dataset.unwish);
      if (S.goal === b.dataset.unwish) S.goal = '';
      if (window.LaraCloud) LaraCloud.deleteWish(b.dataset.unwish);
      save(); toast('刪掉了'); done();
    });
    view.querySelectorAll('[data-wishok]').forEach(b => b.onclick = () => {
      S.wishes = (S.wishes || []).filter(w => w.id !== b.dataset.wishok); save(); done();
    });
    let size = WISH_SIZES[0];
    view.querySelectorAll('[data-wsize]').forEach(b => b.onclick = () => {
      size = WISH_SIZES.find(z => z.k === b.dataset.wsize);
      view.querySelectorAll('[data-wsize]').forEach(x => x.classList.toggle('on', x === b));
    });
    const go = view.querySelector('#wishGo');
    if (go) go.onclick = () => {
      const inp = view.querySelector('#wishName'), name = inp.value.trim();
      if (!name) { toast('先寫下妳的願望喔'); inp.focus(); return; }
      S.wishes = S.wishes || [];
      const id = 'w' + Date.now();
      S.wishes.push({ id, name, cost: size.cost, status: 'pending', date: today() });
      save(); snd('fish'); toast('許好願了！等 Alex 看過喔'); done();
      if (window.LaraCloud) LaraCloud.syncWishes();
    };
  }
  function nextGoal(fish) {
    const list = allRewards().filter(x => x.cost > fish).sort((a, b) => a.cost - b.cost);
    return list[0] || null;
  }
  function goalHtml(u, after) {
    const g = myGoal(after);
    const ready = allRewards().filter(x => x.cost <= after);
    let h = '';
    if (g) {
      h += `<div class="goal"><div class="goal-top"><img class="goal-ico" src="${rewardImg(g)}" alt=""><span>我的目標</span><b>${esc(g.name)}</b></div>
        <div class="goal-bar"><div id="goalFill" style="width:${Math.max(0, Math.min(100, (after - (window.__goalGain || 0)) / g.cost * 100))}%"></div></div>
        <div class="goal-foot"><span id="goalNow">${after - (window.__goalGain || 0)}</span> / ${g.cost} 隻・<b id="goalLeft">${after - (window.__goalGain || 0) >= g.cost ? '可以兌換了！' : '還差 ' + (g.cost - after + (window.__goalGain || 0)) + ' 隻'}</b></div></div>`;
    }
    if (ready.length) h += `<div class="goal ready"><div class="goal-top"><span>可以兌換了</span><b>${ready.map(x => esc(x.name)).join('、')}</b></div></div>`;
    if (u) {
      const k = knownCount(u), n = u.words.length;
      h += `<div class="goal"><div class="goal-top"><span>單元目標</span><b>學完「${esc(u.zh)}」</b></div>
        <div class="goal-bar unit-bar"><div style="width:${k / n * 100}%"></div></div>
        <div class="goal-foot">${k} / ${n} 個字・<b>${k >= n ? '已經學完了！' : '還差 ' + (n - k) + ' 個字'}</b></div></div>`;
    }
    return h;
  }

  function finish(u, r) {
    const bonus = 5;
    const unitNew = !r.demo && u && checkUnitDone(u);
    const total = earned + bonus + (unitNew ? 30 : 0);
    earned = 0;
    const pct = r.total && r.right != null ? Math.round(r.right / r.total * 100) : null;
    const before = S.fish, after = before + total;
    window.__goalGain = total;
    render(`
      <div class="card done-card">
        <div class="ribbon"><span>${unitNew ? esc(unitLabel(u)) + ' 學完了！' : '這一輪完成了！'}</span></div>
        <div class="stats">
          <div><b>${r.learned != null ? r.learned : r.right}</b><span>${r.learned != null ? '記住了' : '答對'}</span></div>
          <div><b>${r.learned != null ? r.total - r.learned : (pct != null ? pct + '%' : '—')}</b><span>${r.learned != null ? '還不熟' : '答對率'}</span></div>
          <div class="fishy"><b>+${total}</b><span>小魚乾</span></div>
        </div>
        ${roomStage('', 'stage')}
          <div class="room-cat" id="doneCat"></div>
          <div class="bowl" id="bowl"><img id="bowlImg" src="${bowlImg(before)}" alt="碗"><span class="bowl-count" id="bowlCount">+0</span></div>
        </div>
        <p class="bowl-msg" id="bowlMsg">小魚乾正在放進碗裡⋯</p>
        ${(() => { if (r.demo) return ''; const nu = newUnlocks(); save(); if (!nu.cats.length) return '';
          return `<div class="unlock"><b>新解鎖！</b>${nu.cats.map(c => `<span>貓咪動作「${esc((window.CAT_ACTIONS.find(a => a.id === c) || {}).name || c)}」</span>`).join('')}<a href="#collect">去收藏看看</a></div>`; })()}
        <div class="goals">${goalHtml(u, after)}</div>
        ${r.seenN != null ? `<p class="muted" style="font-size:12px">這個單元已經看過 ${r.seenN} / ${r.unitN} 個字</p>` : ''}
        ${r.left ? `<p class="muted" style="font-size:12px">這一類還有 ${r.left} 個字沒練到</p>` : ''}
      </div>
      ${r.wrongs && r.wrongs.length ? `<div class="card"><b style="font-weight:900">這輪答錯的字</b><p class="muted" style="font-size:12px;margin:2px 0 8px">已經放進錯題本，之後會再出現</p><div class="list">${[...new Set(r.wrongs)].map(f => `<div class="review-row" style="box-shadow:none;background:var(--bg)"><img src="${img(f)}" alt=""><div class="t"><b>${esc(WORDS[f].en)}</b><span>${zhH(WORDS[f].zh)}</span></div></div>`).join('')}</div></div>` : ''}
      <div class="card" style="text-align:center;display:flex;flex-direction:column;gap:12px">
        <b style="font-size:17px;font-weight:900">要不要${r.again ? r.again.replace('再來', '再') : '再來一輪'}？</b>
        <div class="pair"><button class="btn ghost" id="home">休息一下</button><button class="btn" id="again">${r.again || '再來 10 題'}</button></div>
      </div>
    `, null, true);
    const cat = window.CatPlayer ? CatPlayer(view.querySelector('#doneCat'), { actions: ['wave', 'tilt', 'tail', 'groom'] }) : null;
    if (cat) cats.push(cat);
    view.querySelector('#again').onclick = () => { const h = r.demo ? '#flash/1-1' : location.hash; location.hash = '#_'; setTimeout(() => location.hash = h, 0); };
    view.querySelector('#home').onclick = () => go(r.back || '#home');
    if (!r.demo) { S.fish += total; save(); }
    fishIntoBowl(total, before, () => {
      // 全部放完：鈴聲、貓咪開心打滾、愛心飄起來、目標條往前長
      snd('complete');
      setTimeout(() => snd('fish'), 700);
      if (cat) { const happy = ['pawsup', 'roll', 'belly', 'wave'].filter(x => catsUnlocked().includes(x)); cat.play(happy[Math.floor(Math.random() * happy.length)] || 'wave'); }
      hearts(view.querySelector('#bowl'));
      const fill = view.querySelector('#goalFill');
      if (fill) {
        const g = myGoal(after);
        if (g) {
          fill.style.width = Math.min(100, after / g.cost * 100) + '%';
          view.querySelector('#goalNow').textContent = after;
          view.querySelector('#goalLeft').textContent = after >= g.cost ? '可以兌換了！' : '還差 ' + (g.cost - after) + ' 隻';
        }
      }
    });
  }
  // 小魚乾從上面一隻隻掉進碗裡，每隻「啵」一聲（越來越高），碗慢慢裝滿
  function fishIntoBowl(total, before, done) {
    const bowl = view.querySelector('#bowl'), stage = view.querySelector('#stage');
    const cnt = view.querySelector('#bowlCount'), bimg = view.querySelector('#bowlImg'), msg = view.querySelector('#bowlMsg');
    const shown = Math.min(total, 12); // 最多飛 12 隻，數字照實際加
    let layer = document.getElementById('fx-layer');
    if (!layer) { layer = document.createElement('div'); layer.id = 'fx-layer'; document.body.appendChild(layer); }
    for (let k = 0; k < shown; k++) {
      setTimeout(() => {
        if (!document.body.contains(bowl)) return;
        const b = bowl.getBoundingClientRect(), st = stage.getBoundingClientRect();
        const fish = document.createElement('img');
        fish.src = 'img/fish/fish.webp'; fish.className = 'fx-fish';
        const sx = st.left + 30 + Math.random() * (st.width - 60), sy = st.top + 10;
        fish.style.left = sx + 'px'; fish.style.top = sy + 'px';
        layer.appendChild(fish);
        const ex = b.left + b.width / 2 - sx, ey = b.top + b.height * 0.45 - sy;
        fish.animate([
          { transform: 'translate(-50%,-50%) rotate(-30deg) scale(0.7)', opacity: 0 },
          { transform: `translate(calc(-50% + ${ex * 0.5}px), calc(-50% + ${ey * 0.2}px)) rotate(10deg) scale(1)`, opacity: 1, offset: 0.4 },
          { transform: `translate(calc(-50% + ${ex}px), calc(-50% + ${ey}px)) rotate(40deg) scale(0.6)`, opacity: 1 }
        ], { duration: 650, easing: 'ease-in', fill: 'forwards' });
        setTimeout(() => {
          fish.remove();
          const got = k === shown - 1 ? total : Math.round(total * (k + 1) / shown);
          cnt.textContent = '+' + got;
          bowl.classList.remove('fx-pop'); void bowl.offsetWidth; bowl.classList.add('fx-pop');
          const src = bowlImg(before + got);
          if (!bimg.src.endsWith(src)) { bimg.src = src; bowl.classList.remove('fx-level'); void bowl.offsetWidth; bowl.classList.add('fx-level'); }
          if (S.settings.sound) FX.pop(k);
          if (k === shown - 1) {
            msg.innerHTML = `碗裡多了 <b>${total}</b> 隻小魚乾，現在一共 <b>${before + total}</b> 隻`;
            const badge = document.querySelector('[data-fish] [data-count]'); if (badge) badge.textContent = S.fish;
            if (done) setTimeout(done, 250);
          }
        }, 640);
      }, 400 + k * 170);
    }
  }
  // 從碗冒出幾顆粉紅愛心（簡單圖形）
  function hearts(from, into) {
    if (!from) return;
    const b = from.getBoundingClientRect();
    for (let k = 0; k < 7; k++) {
      const h = document.createElement('div'); h.className = 'fx-heart';
      h.style.left = (b.left + b.width * (0.2 + Math.random() * 0.6)) + 'px';
      h.style.top = (b.top + b.height * 0.2) + 'px';
      h.style.setProperty('--dx', (Math.random() * 60 - 30).toFixed(0) + 'px');
      h.style.animationDelay = (k * 0.12) + 's';
      (into || document.getElementById('fx-layer') || document.body).appendChild(h);
      setTimeout(() => h.remove(), 2200);
    }
  }
  // ---------- 錯題本 ----------
  let reviewTab = 'weak';
  function pageReview(tab) {
    if (tab) reviewTab = tab;
    const score = f => (S.words[f].miss || 0) + (S.words[f].unsure || 0);
    const weak = weakList().sort((a, b) => score(b) - score(a));
    const due = dueList();
    const good = Object.keys(S.words).filter(f => isItem(f) && S.words[f].box >= 4);
    const lists = { due, weak, good };
    const list = lists[reviewTab] || weak;
    const label = x => [x.miss ? `錯 ${x.miss} 次` : '', x.unsure ? `還不熟 ${x.unsure} 次` : ''].filter(Boolean).join('・');
    const empty = { due: '現在沒有要複習的字', weak: '還沒有答錯或還不熟的字', good: '還沒有很熟的字，多練幾次就會出現在這裡' }[reviewTab];
    render(`
      <div><h1 style="font-size:24px;font-weight:900">錯題本</h1><p class="muted" style="font-size:13px">答錯或按「還不熟」的字會自動排進來，越常出現的越常複習；連續答對就會畢業</p></div>
      <div class="stats review-tabs">
        <button data-tab="due" class="${reviewTab === 'due' ? 'on' : ''}"><b>${due.length}</b><span>現在該複習</span></button>
        <button data-tab="weak" class="${reviewTab === 'weak' ? 'on' : ''}"><b>${weak.length}</b><span>還在練習</span></button>
        <button data-tab="good" class="${reviewTab === 'good' ? 'on' : ''}"><b style="color:var(--good)">${good.length}</b><span>已經很熟</span></button>
      </div>
      <button class="btn" id="go" ${list.length ? '' : 'disabled'} style="width:100%">${list.length ? { due: '開始複習', weak: '練習還在練習的', good: '再複習很熟的' }[reviewTab] + ` ${list.length} 個字` + (list.length > ROUND ? `（一輪 ${ROUND} 個）` : '') : empty}</button>
      <div class="list">
        ${list.map(f => { const x = S.words[f]; const d = Math.ceil((x.due - Date.now()) / DAY); const tag = reviewTab === 'good' ? '<span class="pill" style="background:var(--good-bg);color:var(--good)">很熟了</span>' : (label(x) ? `<span class="miss">${label(x)}</span>` : '');
          const it = itemOf(f), pic = WORDS[f] ? `<img src="${img(f)}" alt="" loading="lazy">` : `<span class="extra-ico">${EXTRA[f].type === 'ph' ? '片語' : '一定<br>要會'}</span>`;
          return `<button class="review-row" data-say="${f}" style="text-align:left">${pic}<div class="t"><b>${esc(it.en)}</b><span>${zhH(it.zh)}${reviewTab === 'good' ? '' : '・' + (x.due <= Date.now() ? '現在複習' : d + ' 天後複習')}</span></div>${tag}</button>`; }).join('') || `<p class="muted" style="text-align:center;padding:20px">${empty}</p>`}
      </div>
    `, 'review');
    view.querySelectorAll('.review-tabs button').forEach(b => b.onclick = () => pageReview(b.dataset.tab));
    view.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(sayOf(b.dataset.say), false, true));
    const g = view.querySelector('#go'); if (g) g.onclick = () => go('#review-go/' + reviewTab);
  }
  // 片語：給中文和對話裡那句（片語挖空），選英文；這句一定要會：給情境，選該說哪一句
  function blankOut(text, hit) {
    const i = text.toLowerCase().indexOf(hit.toLowerCase());
    return i < 0 ? esc(text) : esc(text.slice(0, i)) + '<span class="blank">&nbsp;</span>' + esc(text.slice(i + hit.length));
  }
  function extraQuestion(f) {
    const x = EXTRA[f];
    const same = Object.keys(EXTRA).filter(k => k !== f && EXTRA[k].type === x.type && !(x.not || []).includes(EXTRA[k].unit));
    const others = shuffle(same).slice(0, x.type === 'ph' ? 3 : 2);
    if (x.type === 'ph') return {
      kind: 'text', sayAfter: x.ex,
      html: `<span class="extra-tag">片語</span><div class="q-prompt">${esc(x.zh)}</div><div class="q-sent">${blankOut(x.ex, x.hit)}</div><span class="muted" style="font-size:13px">${esc(x.exZh)}</span>`,
      choices: shuffle([f, ...others]).map(k => ({ f: k, label: EXTRA[k].hit }))
    };
    return {
      kind: 'text',
      html: `<span class="extra-tag">這句一定要會</span><div class="q-prompt" style="font-size:17px;line-height:1.5">${esc(x.q)}</div><span class="muted" style="font-size:13px">要說哪一句？</span>`,
      choices: shuffle([f, ...others]).map(k => ({ f: k, label: EXTRA[k].en }))
    };
  }
  // 點片語跳出小卡（跟點單字的小卡同一種樣子）
  function phraseSheet(id, el) {
    const x = EXTRA[id]; if (!x) return;
    document.querySelectorAll('.tw.on, .ph.on').forEach(t => t.classList.remove('on'));
    if (el) el.classList.add('on');
    const m = document.createElement('div'); m.className = 'word-sheet';
    m.innerHTML = `<div class="ws">
      <div class="ws-head"><span class="t"><b>${esc(x.en)}</b></span></div>
      <div class="ws-row"><span class="ws-pos">片語</span><span class="ws-zh">${esc(x.zh)}</span></div>
      ${x.note ? `<span class="ws-note">${esc(x.note)}</span>` : ''}
      <div class="ws-btns"><button class="btn" data-ws="play" data-own-sound>播放</button><button class="btn ghost" data-ws="slow" data-own-sound>慢速</button><button class="btn soft" data-ws="close">關閉</button></div>
    </div>`;
    const close = () => { m.remove(); if (el) el.classList.remove('on'); };
    m.onclick = e => { if (e.target === m) close(); };
    m.querySelector('[data-ws="play"]').onclick = () => say(x.say, false, true);
    m.querySelector('[data-ws="slow"]').onclick = () => say(x.say, true, true);
    m.querySelector('[data-ws="close"]').onclick = close;
    document.body.appendChild(m);
    say(x.say, false, true);
  }
  const levelOf = f => { const x = S.words[f]; return !x ? '' : x.box >= 4 ? '<span class="lv good">已經很熟</span>' : '<span class="lv">還在練習</span>'; };
  // 單元頁：片語區＋這句一定要會（只有情境對話單元有）
  function dialogueExtrasHtml(u) {
    const d = DIALOGUES.find(x => x.unit === u.id); if (!d) return '';
    const ph = (d.phrases || []).length ? `<div class="ph-sec"><h3>這段對話的片語</h3>${d.phrases.map(p => `
      <div class="ph-card"><div class="t"><b>${esc(p.en)}</b>${levelOf(p.id)}<span class="zh">${esc(p.zh)}</span><span class="ex">${blankHit(p.ex, p.hit)}</span></div>
      <button class="btn soft small" data-phsay="${esc(p.id)}" data-own-sound>播放</button></div>`).join('')}</div>` : '';
    return ph + (d.must ? mustCardHtml(d.must) : '');
  }
  function blankHit(text, hit) {
    const i = text.toLowerCase().indexOf(hit.toLowerCase());
    return i < 0 ? esc(text) : esc(text.slice(0, i)) + '<u>' + esc(text.slice(i, i + hit.length)) + '</u>' + esc(text.slice(i + hit.length));
  }
  function mustCardHtml(m) {
    return `<div class="must-card"><span class="must-tag">這句一定要會！</span>
      <div class="must-main"><span><b>${esc(m.en)}</b>${levelOf(m.id)}<small>${esc(m.zh)}</small></span><button class="btn soft small" data-mksay="${esc(m.id)}" data-own-sound>播放</button></div>
      <p class="must-note">${esc(m.note)}：</p>
      ${m.alts.map((a, k) => `<button class="must-alt" data-alt="${esc(m.id)}|${k}" data-own-sound><b>${esc(a.en)}</b>${a.zh ? `<small>${esc(a.zh)}</small>` : ''}</button>`).join('')}
    </div>`;
  }
  function bindExtras(root) {
    root = root || view;
    root.querySelectorAll('[data-phsay]').forEach(b => b.onclick = () => say(EXTRA[b.dataset.phsay].say, false, true));
    root.querySelectorAll('[data-mksay]').forEach(b => b.onclick = () => say(EXTRA[b.dataset.mksay].en, false, true));
    root.querySelectorAll('[data-alt]').forEach(b => b.onclick = () => { const [id, k] = b.dataset.alt.split('|'); const a = EXTRA[id].alts[+k]; say(a.say || a.en, false, true); });
  }

  // 錯題本一輪 10 個；同一次打開網站裡練過的先不重複，全部練過才重來
  const reviewSeen = {};
  function reviewSource(tab) { return tab === 'weak' ? weakList() : tab === 'good' ? Object.keys(S.words).filter(f => isItem(f) && S.words[f].box >= 4) : dueList(); }
  function pageReviewGo(tab) {
    tab = tab || 'due';
    const seen = reviewSeen[tab] || (reviewSeen[tab] = new Set());
    const src = reviewSource(tab);
    let rest = src.filter(f => !seen.has(f));
    if (!rest.length) { seen.clear(); rest = src; }
    const items = shuffle(rest).slice(0, ROUND);
    items.forEach(f => seen.add(f));
    const left = src.filter(f => !seen.has(f)).length;
    if (!items.length) return go('#review');
    const pool = Object.keys(WORDS);
    // 複習用：翻字和聽音輪流
    choiceRound({
      unit: null, title: { weak: '練習還在練習的字', good: '複習很熟的字' }[tab] || '複習', back: '#review', items, again: left ? '再來 ' + Math.min(left, ROUND) + ' 個' : '再練一輪', left,
      build: (f) => {
        if (EXTRA[f]) return extraQuestion(f);
        const sameUnit = UNITS.find(u => u.words.some(w => w.f === f)).words.map(w => w.f);
        if (Math.random() < 0.5) return {
          kind: 'text',
          html: `<img class="wimg" src="${img(f)}" alt=""><div class="q-prompt">${zhH(WORDS[f].zh)}</div>`,
          choices: shuffle([f, ...pickOthers(f, sameUnit, 3)]).map(x => ({ f: x, label: WORDS[x].en }))
        };
        return {
          kind: 'img',
          html: `<button class="big-play" id="lp">播放</button><span class="muted" style="font-size:13px">聽聲音，選出對的圖</span>`,
          choices: shuffle([f, ...pickOthers(f, sameUnit, 3)]).map(x => ({ f: x })),
          onShow() { view.querySelector('#lp').onclick = () => say(WORDS[f].en, false, true); autoSay(WORDS[f].en, 300); }
        };
      }
    });
  }

  // ---------- 我的收藏 ----------
  let collectTab = 'bowl';
  function pageCollect(tab) {
    if (tab) collectTab = tab;
    const k = knownTotal(), ud = unitsDone();
    const catsOn = catsUnlocked(), roomsOn = roomsUnlocked();
    if (collectTab === 'rooms') collectTab = 'bowl';
    const tabs = [['bowl', '我的碗'], ['words', '單字圖鑑'], ['cats', '貓咪動作']];
    let body = '';
    if (collectTab === 'bowl') {
      const g = nextGoal(S.fish);
      body = `
        <div class="card my-bowl">
          ${roomStage('small')}
            <div class="room-cat" id="bowlCat"></div>
            <div class="bowl"><img src="${bowlImg(S.fish)}" alt="碗"></div>
          </div>
          <div class="big-num"><b>${S.fish}</b><span>隻小魚乾</span></div>
        </div>
        <div class="collect-head"><b>兌換券</b><span>選一張「設為目標」，碗裡的份量會跟著這張變化；存夠了就可以按「兌換」</span></div>
        ${rewardListHtml()}
        ${redeemedHtml()}`;
    } else if (collectTab === 'words') {
      body = `<div class="collect-head"><b>已收集 ${k} / ${Object.keys(WORDS).length}</b><span>學會的字會亮起來，點一下可以聽發音</span></div>
        ${UNITS.map((u, i) => { const n = knownCount(u); return `${i === 0 || chOf(UNITS[i - 1]) !== chOf(u) ? `<div class="collect-ch">第 ${chOf(u)} 章 ${esc(chInfo(chOf(u)).zh)}</div>` : ''}
          <div class="card"><div class="collect-unit"><b>${esc(unitLabel(u))} ${esc(u.zh)}</b><span>${n} / ${u.words.length}</span></div>
          <div class="dex">${u.words.map(w => { const on = S.words[w.f] && S.words[w.f].known; return on
            ? `<button class="dex-card on" data-say="${esc(w.f)}"><img src="${img(w.f)}" alt="" loading="lazy"><span>${esc(w.en)}</span><small>${zhH(w.zh)}</small></button>`
            : `<button class="dex-card" data-locked><img src="${img(w.f)}" alt="" loading="lazy"><span>？</span></button>`; }).join('')}</div></div>`; }).join('')}`;
    } else if (collectTab === 'cats') {
      const all = CAT_BASE.concat(CAT_UNLOCK).map(id => (window.CAT_ACTIONS || []).find(a => a.id === id)).filter(Boolean);
      body = `<div class="collect-head"><b>已解鎖 ${catsOn.length} / ${all.length} 個動作</b><span>每學完一個單元，就會解鎖一個新動作</span></div>
        <div class="card"><div class="cat-grid">${all.map(a => { const on = catsOn.includes(a.id); const i = CAT_UNLOCK.indexOf(a.id); return `
          <button class="cat-cell ${on ? 'on' : ''}" data-cat="${a.id}" ${on ? '' : 'data-locked'}>
            <span class="cat-thumb" style="background-image:url(img/cat/anim/${a.id}.webp)"></span>
            <b>${on ? esc(a.name) : '？？？'}</b>${on ? '' : `<span>學完 ${i + 1} 個單元</span>`}
          </button>`; }).join('')}</div></div>`;
    } else {
      body = `<div class="collect-head"><b>已解鎖 ${roomsOn.length + 1} / ${ROOMS.length + 1} 個房間</b><span>學會越多字，就會解鎖越多房間。選好的房間會出現在結算畫面。</span></div>
        <div class="list"><div class="card room-card"><div class="room-thumb my">${window.LaraRoom && LaraRoom.ready() ? `<div class="room my">${LaraRoom.layers()}</div>` : ''}</div>
          <div class="room-row"><b>我的房間</b>${roomNow() === 'my' ? '<span class="pill purple">使用中</span>' : '<button class="btn small" data-room="my">使用這間</button>'}</div></div>${ROOMS.map(r => { const on = roomsOn.includes(r.id), cur = roomNow() === r.id; return `
          <div class="card room-card ${on ? '' : 'locked'}">
            <div class="room-thumb"><i style="background-image:url(img/room/room-${r.id}.webp)"></i>${on ? '' : `<span>學會 ${r.need} 個字解鎖<br>（還差 ${r.need - k} 個）</span>`}</div>
            <div class="room-row"><b>${on ? esc(r.name) : '？？？'}</b>${on ? (cur ? '<span class="pill purple">使用中</span>' : `<button class="btn small" data-room="${r.id}">使用這間</button>`) : '<span class="pill">還沒解鎖</span>'}</div>
          </div>`; }).join('')}</div>`;
    }
    render(`
      <div class="hello"><h1 style="font-size:24px;font-weight:900">我的收藏</h1><span class="pill purple fish-pill" data-fish><img src="img/fish/fish.webp" alt="">小魚乾 <span data-count="${S.fish}">${S.fish}</span></span></div>
      <div class="mr-links collect-tabs">${tabs.map(([id, n], i) => `<button data-tab="${id}" class="c${i + 1}${collectTab === id ? ' on' : ''}">${n}</button>`).join('')}</div>
      ${body}
    `, 'collect');
    view.querySelectorAll('.collect-tabs button').forEach(b => b.onclick = () => pageCollect(b.dataset.tab));
    view.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(WORDS[b.dataset.say].en, false, true));
    view.querySelectorAll('.dex-card[data-locked]').forEach(b => b.onclick = () => toast('這個字還沒學會喔'));
    view.querySelectorAll('.cat-cell').forEach(b => b.onclick = () => {
      if (b.hasAttribute('data-locked')) return toast('學完更多單元就會解鎖');
      const a = (window.CAT_ACTIONS || []).find(x => x.id === b.dataset.cat);
      const m = document.createElement('div'); m.className = 'fx-modal';
      m.innerHTML = `<div class="fx-modal-card"><div class="fx-cat" style="width:220px;height:220px"></div><b>${esc(a.name)}</b><button type="button">好</button></div>`;
      document.body.appendChild(m);
      const p = CatPlayer(m.querySelector('.fx-cat'), { only: a.id });
      const close = () => { p.stop(); m.remove(); };
      m.querySelector('button').onclick = close; m.onclick = e => { if (e.target === m) close(); };
    });
    view.querySelectorAll('[data-room]').forEach(b => b.onclick = () => { S.room = b.dataset.room; save(); toast('換好了'); pageCollect(); });
    if (collectTab === 'bowl') { addCat(view.querySelector('#bowlCat')); bindRewards(() => pageCollect()); }
  }

  // ---------- 獎勵 ----------
  function pageReward() {
    render(`
      <div class="hello"><h1 style="font-size:24px;font-weight:900">獎勵</h1><span class="pill purple fish-pill" data-fish style="font-size:14px;padding:6px 12px"><img src="img/fish/fish.webp" alt="">小魚乾 <span data-count="${S.fish}">${S.fish}</span></span></div>
      <p class="muted" style="font-size:13px">答對一題 +1，練完一輪 +5，學完一個單元 +30。選一張當目標慢慢存，存夠了就按「兌換」。</p>
      ${rewardListHtml()}
      ${redeemedHtml()}
    `, 'reward');
    bindRewards(pageReward);
  }

  // ---------- 更新日誌 ----------
  // 每次更新網站，在最上面加一筆（id 要比上一筆大），用白話寫給 Lara 看
  const CHANGELOG = [
    { id: 44, date: '12/24', items: [
      '新的一章來了：第 9 章「生活環境」！住家周邊、公寓、居家裝潢、家電、冰箱、烹飪用具、家事、修繕工具、油漆顏色，一共 255 個字，每個字都有新的圖、例句和發音。',
      '一段情境對話（挑選油漆顏色）照書上的內容，主角換成妳，還有書上的片語可以練。',
      '到「單元」上面點「第 9 章」就能切換。',
      '有些字前面學過別的意思（像 cherry 是櫻桃，這章是櫻桃色），中文後面會多寫「也可當作…」提醒妳。'
    ] },
    { id: 43, date: '12/22', items: [
      '連續天數斷掉的話，不會馬上回到第 1 天了：打開網站時會問妳要不要花小魚乾接回來（一天 300 隻）。'
    ] },
    { id: 42, date: '12/22', items: [
      '連續天數和集點卡再幫妳接回來一次：12/21 也補上了，今天（12/22）是連續第 26 天，Day25 的小禮包也一起送給妳。',
      '小提醒：每天至少要答一題才算有來，只打開網站看不算喔。'
    ] },
    { id: 41, date: '12/20', items: [
      '連續天數和集點卡接回來了！12/19 那天幫妳補上，今天（12/20）是連續第 24 天，集點卡也是 Day24。'
    ] },
    { id: 40, date: '12/19', items: [
      '新的一章來了：第 8 章「流行時尚」！秋冬和春夏服飾、穿衣風格、穿搭配色、鞋子、包包、美妝用品、美髮沙龍，一共 283 個字，每個字都有新的圖、例句和發音。',
      '三段情境對話（逛街購物、選購鞋子、上髮廊）照書上的內容，主角換成妳，還有書上的片語可以練。',
      '到「單元」上面點「第 8 章」就能切換。'
    ] },
    { id: 39, date: '12/9', items: [
      '連續天數和集點卡改成：每天至少答一題才算今天有來（只打開網站不算喔）。',
      '之前累積的天數和集點卡都照算，不會不見。',
    ] },
    { id: 38, date: '12/4', items: [
      '好像有人要來敲門⋯⋯',
    ] },
    { id: 37, date: '12/4', items: [
      '集點卡會接著妳之前的連續天數算，不用從 Day1 重新開始；經過的小禮包也補送給妳。',
      '集點卡右上角的天數跟首頁「連續天數」一樣了。',
      '集點卡上的小禮包拿掉了白色的框。',
    ] },
    { id: 36, date: '12/4', items: [
      '新的「三花貓集點卡」！每天第一次點畫面，貓咪腳印會自動蓋在今天那一格，每天送小魚乾 15 隻。點首頁的「連續天數」也可以打開來看。',
      'Day5、Day10、Day15、Day20、Day25 各有一個小禮包，裡面是可愛的抱枕；Day30 是大禮包，五個抱枕放進禮包裡交換位置，妳挑一個打開！',
      '要連續來喔，中間斷一天集點卡會從 Day1 重新開始。',
      '拿到的抱枕會放在房間衣櫃旁邊，佈置裡多了「抱枕」這一類，可以換。',
      '結算畫面和「我的碗」不再畫貓窩，三花貓跑出來吃小魚乾，畫面比較清爽。',
    ] },
    { id: 35, date: '12/4', items: [
      '連續來了幾天，現在只要打開網站、點一下畫面就算今天有來，不一定要練習單字。之前累積的天數都還在，會接著算。',
    ] },
    { id: 34, date: '12/4', items: [
      '第 5、6 章有些字的發音改成照書上的音標唸，像 buffet、sauna、python、capsule、painkiller，例句裡的同一個字也一起改了。',
      'onigiri（飯糰）的重音改到前面，唸起來更自然。',
    ] },
    { id: 33, date: '12/4', items: [
      '第 1、2 章有些字的發音改成照書上的音標唸，像 linguine、penne、focaccia、croissant、burrito、congee，例句裡的同一個字也一起改了。',
    ] },
    { id: 32, date: '12/4', items: [
      '商店開了「聖誕節專區」！壁紙、地板、窗戶、窗簾、燈、地毯、盆栽、貓窩、玩具……每個分類都有 3 款以上的聖誕版，一共 47 件，比一般家具便宜一點。',
      '聖誕樹有 3 款（經典、白雪、糖果），壁爐也有 3 款，放在原本衣櫃的位置，選一個擺。三花貓還可以坐進禮物盒裡。',
      '聖誕節專區到 12/31 為止，買過的會一直留著；沒買到的，明年 12 月還會再回來。',
      '聖誕玩具都有自己的玩法：三花貓會抱著鈴鐺球滾、撲拐杖糖、咬咬薑餅人、在聖誕小毯子上踩踩。',
      '聖誕壁紙有 3 款可以選：粉紅雪花、冬青、聖誕樹。地板、窗戶、窗外、窗簾、燈、桌子、地毯、盆栽也都有 3 款；貓窩多了聖誕帽和雪橇，三花貓會坐進去。',
      '三花貓跳進跳出貓窩更順了，身體不會被切掉；走到玩具旁邊就直接開始玩。',
      '公仔櫃下面可以放兩組盆栽，左組、右組各選一款，一組 3 個（原本單獨的那一盆移到左組了）；盆栽的盆子都換成米白色。',
      '新的「花盆圖案」：圓點、條紋、草莓、小雛菊、愛心、格紋、檸檬、星星、櫻桃，每個 30 隻小魚乾。在「佈置」的盆栽左組、右組裡各自選，綠蘿和仙人掌就會換上那個花盆（聖誕盆栽的花盆是固定的）。',
      '衣櫃旁邊可以放貓跳台，有經典、雲朵、木頭 3 款。',
      '房間的擺法改了一點：小桌子搬到房間右前方、櫃子往左一點；玩具改成擺 2 個，玩具還是可以買很多種，在「佈置」裡挑要擺哪兩個。'
    ] },
    { id: 31, date: '12/3', items: [
      '新的一章來了：第 7 章「市場採買」！露天市場、蔬菜、水果、魚類海鮮、火鍋食材、烤肉用品、花卉、盆栽，一共 248 個字，每個字都有新的圖、例句和發音。',
      '三段情境對話（殺價高手、儲備食材、逛花店）照書上的內容，主角換成妳，還有書上的片語可以練。',
      '到「單元」上面點「第 7 章」就能切換。',
      '有些字的發音改成照書上的音標唸（像 herbs 的 h），例句裡的同一個字也一起改了。'
    ] },
    { id: 30, date: '12/3', items: [
      '首頁不會再跳「該備份囉」了：妳的進度會自動備份到雲端，不用再自己按備份、傳 LINE。'
    ] },
    { id: 29, date: '12/3', items: [
      '房間裡的三花貓會自己生活了：在紙箱待一下就跳出來，去地毯上踩踩、睡個午覺，去玩地上的玩具，玩夠了再跳回紙箱。',
      '商店多了 4 種貓咪玩具：毛線球、逗貓棒、小魚乾零食、小毯子。擺進房間，貓咪就會自己去玩；點一下玩具，牠也會跑過去。',
      '可以有好幾間房間了！房間頁上面按「新增房間」、取個名字，就有一間水泥牆的空房間（附一個紙箱）讓妳從頭佈置。家具買一次，每一間都能用。點房間名字就能搬過去住，結算畫面也會用那一間。',
      '床拿掉了，三花貓睡紙箱和地毯就好，送妳一張條紋地毯。',
      '全部降價：家具和玩具都打 6 折，MOJO 盲盒一次只要 60 隻小魚乾。',
      '原本收藏裡那 5 間房間背景拿掉了，現在都用妳自己佈置的房間。'
    ] },
    { id: 28, date: '12/2', items: [
      '10 段情境對話都換成書上的對話了，主角換成 Lara！對話裡的空格變多，一句可能有兩三個空格要填。',
      '書上側欄的 ★ 片語（像 come to、be in a hurry）也收進來了：對話單元頁下面有「這段對話的片語」，對話練習也會考片語，答錯一樣會進錯題本。',
      '「這句一定要會！」也加進來了：單元頁最下面有一張卡，練完對話還會跳出一題情境題，答對可以聽類似說法、跟著唸。',
      '補了 4 個書上有的字：luggage、baggage、reserve、Europa。',
      'Alex 把對話裡點了會唸的新字都聽過一遍，19 個唸得怪的已經重錄（像 begin、specific、vacancies），Ms. 也改唸成 Miss。'
    ] },
    { id: 27, date: '12/2', items: [
      '底部的「收藏」變成「房間」了！現在有一間可以自己佈置的房間：壁紙、地板、窗戶、窗簾、燈、床、櫃子、桌子、地毯、小擺設，都可以用小魚乾買來換。按「佈置」就能看到自己有哪些家具，點一下換上，再點一下收起來。',
      '每一件家具都是英文單字：點房間裡的東西，就會跳出它的英文、音標和發音。',
      'MOJO 公仔盲盒開張！一次 300 隻小魚乾，6 彈 42 隻混在一起抽，抽到的一定是還沒有的。先從貨架挑一盒，撕掉上面的封條、再打開盒蓋，看看是誰跑出來。',
      '床上方的牆有一個壓克力展示櫃，可以放 3 隻最喜歡的公仔（佈置裡的「展示櫃」可以換）。全部的公仔都收在「公仔櫃」。',
      '學習也會送東西：很熟的字越多，會解鎖星空壁紙、雪景、雲朵床，還有 4 隻特別款公仔。',
      '佈置好的房間可以用在練習完的結算畫面。原本的碗、單字圖鑑、貓咪動作，在房間頁最下面。'
    ] },
    { id: 26, date: '12/1', items: [
      '發音再修一次：l 開頭的字（像 leopard、lizard、lemon）開頭多一個「e」的聲音，現在修好了。',
      '上一版有幾個 f、th 開頭的字（像 first-aid station、frozen、French toast）開頭被剪掉一點，現在補回來了。',
      'Alex 一個字一個字聽過，31 個怪怪的字重新錄了：像 bagel、bacon、grill、ranch、leisure、Bluetooth，開頭不會再多一個聲音；grill 尾巴不會被吃掉；bruschetta、ratatouille 改成正確的唸法。'
    ] },
    { id: 25, date: '12/1', items: [
      '發音修好了：s、sh、f、ch 開頭的字（像 suppose、section、shelf、cheap），以前開頭會多一個「e」的聲音，現在唸得乾淨了。所有章節的單字、例句和對話都一起修好了。'
    ] },
    { id: 24, date: '12/1', items: [
      '新的一章來了：第 6 章「商店購物」！大賣場、超市、百貨公司、便利商店、網購、3C 產品、藥妝店、書店，一共 238 個字，每個字都有新的圖、例句和發音。',
      '到「單元」上面點「第 6 章」就能切換。',
      '有三段新的情境對話：在超市結帳、跨國網購、下雨天逛書店。',
      '便利商店的茶葉蛋、關東煮、飯糰，藥妝店的指甲油、去光水、OK 繃，英文怎麼說都學得到。'
    ] },
    { id: 23, date: '11/30', items: [
      '新的一章來了：第 2 章「速食簡餐」！速食店、台式早餐、早午餐、三明治店、下午茶，一共 158 個字，每個字都有新的圖、例句和發音。',
      '到「單元」上面點「第 2 章」就能切換，排在第 1 章和第 5 章中間。',
      '有一段新的情境對話：在三明治店點餐，會學到 starve、toast、side、cashier。',
      '蛋的煮法一次學齊：太陽蛋、半熟荷包蛋、全熟水煮蛋、溏心蛋、水波蛋、炒蛋……下次點早午餐就不怕看不懂菜單了。',
      '單字圖重新整理過：之前有些圖邊邊被切掉一角，或旁邊多出一小塊別的東西，現在都修好了，每張圖都是完整的。',
      '情境對話選完單字後，畫面不會再跳回最上面了，會停在妳正在看的地方。',
      '發音全部換成新的聲音了！唸得更自然，像 seitan、dried radish 這些以前怪怪的字，現在都唸得清楚。'
    ] },
    { id: 22, date: '11/29', items: [
      '兌換券蓋章了！兌換成功的時候，兌換券上會「啪」一聲蓋上「已兌換」的印章和日期。',
      '「我兌換過的」每一張右邊也都有一個小小的「已兌換」章，點開來看也看得到印章。'
    ] },
    { id: 21, date: '11/29', items: [
      '修正：例句「Our flight leaves from…」裡的 leaves 點下去，原本顯示成「葉子」，現在會顯示正確的「出發；離開」（leave 的動詞）。',
      '修正：練完一輪的結算畫面，「單元目標」的橘色進度條原本一直沒有顯示出來，現在學了幾個字就會長到哪裡，學完會整條補滿。'
    ] },
    { id: 20, date: '11/28', items: [
      '新的一章來了：第 5 章「觀光旅遊」！機場、飯店、郵輪、農場、動物園、水族館、水上樂園、主題樂園、園遊會，一共 265 個字，每個字都有新的圖、例句和發音。',
      '到「單元」上面點「第 5 章」就能切換；切過去之後，首頁的「繼續學習」也會跟著換成第 5 章。想回去複習第 1 章，再點「第 1 章」就好。',
      '第 5 章有 4 段新的情境對話：機場報到、飯店入住、農場民宿訂房、主題樂園。',
      '收藏裡的單字圖鑑也分成第 1 章和第 5 章了。',
      '每個單字都標上詞性了，像 prefer 是「v. 動詞」、preferable 是「adj. 形容詞」。單字卡、口說跟讀的音標旁邊看得到；翻字測驗、聽音測驗答完之後，答案下面也會一起顯示中文和詞性；拼字測驗的中文旁邊也有，可以當提示，知道要拼名詞還是動詞。'
    ] },
    { id: 19, date: '11/27', items: [
      '妳許願或兌換兌換券的時候，Alex 會馬上收到通知，不用再特地跟他說喔！'
    ] },
    { id: 18, date: '11/27', items: [
      '按「記住了」「還不熟」、答對答錯的音效，不會再被單字的聲音蓋掉了。',
      '首頁貓咪說的話往上移了一點。'
    ] },
    { id: 17, date: '11/27', items: [
      '發音全部換成錄好的聲音了！以後按播放、點單字、聽例句，應該都會馬上有聲音，不會再常常沒聲音了。',
      '聲音也換成比較自然的 Ava 喔！'
    ] },
    { id: 16, date: '11/27', items: [
      '許願池接上雲端了！妳許的願望會自動送給 Alex，Alex 看過以後，妳打開網站就會知道有沒有通過，還可能有 Alex 想跟妳說的話喔！',
      '妳的學習進度現在會自動備份到雲端，換手機或資料不見了，到「設定 → 雲端備份」就能拿回來。'
    ] },
    { id: 15, date: '11/27', items: [
      '妳設為目標的兌換券，現在會排在最上面，還換成粉紅點點的樣子，一眼就看得到！',
      '按播放例句沒聲音的時候，現在再按一次就會重新唸，不會一直沒聲音了。',
      '新的「許願池」！想要什麼可以自己寫下來，選小、中、大願望。Alex 看過以後，就會變成妳自己的兌換券！'
    ] },
    { id: 14, date: '11/27', items: [
      '點例句裡的單字、按播放時，比較不會沒聲音了。',
      '最下面那一排往下移了一點，比較好按。'
    ] },
    { id: 13, date: '11/27', items: [
      '首頁「今天也來學一點英文」下面多了三顆按鈕：連續天數、小魚乾、設定，比較好按。',
      '最下面的「首頁、單元、錯題本、收藏、獎勵」換成可愛的小圖。',
      '點首頁的三花貓，牠頭上會跟妳說話喔，多點幾下看看～',
      '兌換獎勵時會跳出一張可愛的兌換券，請截圖給 Alex 就可以兌換囉！'
    ] },
    { id: 12, date: '11/27', items: [
      '主畫面的圖示換成「三花貓從書本後面探頭」，名字改成「Lara努力學習」。桌面上的舊圖示不會自己換，想換新圖示的話，請照 Alex 給妳的步驟做（要先備份，不然進度會不見）。'
    ] },
    { id: 11, date: '11/27', items: [
      '網站有新版本時，打開 App 會自動換成最新版，不用再自己關掉重開。'
    ] },
    { id: 10, date: '11/27', items: [
      '剛打開網站時，第一次點貓咪或單字圖比較不會卡、不會沒聲音了。'
    ] },
    { id: 9, date: '11/27', items: [
      '設定裡多了「更新日誌」，網站有新東西時，首頁右上角的「設定」旁邊會出現「!」提醒妳。',
      '每隔 3 天，首頁會提醒妳備份一次學習進度。按「現在備份」，選 LINE 傳給自己就好；進度不見時，在 LINE 點開那個檔案，到「設定 → 匯入備份」就能找回來。'
    ] },
    { id: 8, date: '11/27', items: [
      '例句和對話裡的每個英文字都可以點，會跳出小卡，告訴妳這個字的中文、音標、詞性，還可以聽發音。',
      '首頁的三花貓可以連續點，點幾下就喵幾下。',
      '發音更穩定，比較不會按了沒聲音。如果還是沒聲音，可以到「設定 → 聲音測試」看看。',
      '練習時上面的進度條跟題號對齊了，最後一題剛好滿格。'
    ] },
    { id: 7, date: '11/27', items: [
      '錯題本上面的三格（現在該複習、還在練習、已經很熟）都可以點，下面的按鈕會跟著換。',
      '錯題本也是一輪 10 個字，練完可以選「再來 10 個」。',
      '按「還不熟」的字會另外記成「還不熟幾次」，不會算成答錯。',
      '單字卡翻到背面後，可以按「翻回正面」。'
    ] },
    { id: 6, date: '11/27', items: [
      '單字下面加上了 KK 音標，是照課本抄的。',
      '「慢速」唸得更慢了，片語的字和字之間會停一下。',
      '發音換成比較自然的女生聲音。',
      '拿掉了背景音樂。'
    ] },
    { id: 5, date: '11/27', items: [
      '獎勵改成四張兌換券：古早味冰冰、小木屋鬆餅、壽司郎、萬用許願兌換券。可以選一張「設為目標」，存夠了就按「兌換」，換過的會留在「我兌換過的」。',
      '碗裡的小魚乾會跟著妳存的數量變多，存夠目標時會滿出來。'
    ] },
    { id: 4, date: '11/27', items: [
      '新增「收藏」：可以看到我的碗、單字圖鑑（學會的字會亮起來）、三花貓的動作、房間。',
      '學會越多字、學完越多單元，就會解鎖新的貓咪動作和房間。'
    ] },
    { id: 3, date: '11/27', items: [
      '單字卡一輪 10 個字，學完會到結算畫面，小魚乾會一隻隻掉進碗裡，再問妳要不要再 10 個。',
      '測驗的題目和選項縮小了，整題放得進一個畫面，不用往下滑。'
    ] }
  ];
  const LATEST_LOG = CHANGELOG[0].id;
  function hasNewLog() { return (S.seenLog || 0) < LATEST_LOG; }
  function pageLog() {
    const seen = S.seenLog || 0;
    render(`
      ${topBar('更新日誌', '', '#settings')}
      <div class="card log-tip"><b>看到新東西了嗎？</b><p>網站現在會自動換成最新版。如果覺得畫面怪怪的、新功能沒出現，請把舊的分頁關掉再重新打開；從主畫面三花貓圖示打開的，就從下往上滑把它完全關掉，再重新點開。</p></div>
      <div class="list">
        ${CHANGELOG.map(c => `<div class="card log-item">
          <div class="log-head"><b>${esc(c.date)} 更新</b>${c.id > seen ? '<span class="log-new">新</span>' : ''}</div>
          <ul>${c.items.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
        </div>`).join('')}
      </div>
    `, null, true);
    bindBack('#settings');
    if (seen < LATEST_LOG) { S.seenLog = LATEST_LOG; save(); }
  }

  // ---------- 設定 ----------
  function pageSettings() {
    loadVoices();
    const cur = pickVoice() || voices.find(v => v.name === defaultVoiceName());
    render(`
      ${topBar('設定', '', '#home')}
      <button class="card log-entry" data-go="#log"><span><b>更新日誌</b><small>網站改了什麼，用白話告訴妳</small></span>${hasNewLog() ? '<span class="bang big">!</span>' : '<span class="muted" style="font-size:13px">看看</span>'}</button>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <b style="font-weight:900">發音速度</b>
        <div class="seg" id="rate">${[[0.75, '慢一點'], [0.9, '正常'], [1, '快一點']].map(([v, n]) => `<button data-v="${v}" class="${S.settings.rate === v ? 'on' : ''}">${n}</button>`).join('')}</div>
        <b style="font-weight:900;margin-top:6px">備用的發音聲音</b>
        <p class="muted" style="font-size:12px">單字和例句現在都用錄好的聲音。這裡選的聲音，只在少數沒有錄音的字才會用到。</p>
        ${voices.length ? `<select class="field" id="voice">${voices.map(v => `<option value="${esc(v.name)}" ${cur && cur.name === v.name ? 'selected' : ''}>${esc(v.name)}（${esc(v.lang)}）</option>`).join('')}</select><button class="btn soft small" id="tv">試聽</button>` : '<span class="muted" style="font-size:13px">找不到英文語音</span>'}
        <b style="font-weight:900;margin-top:6px">聲音測試</b>
        <p class="muted" style="font-size:12px">沒聽到聲音時，按下面三個試試看，再把結果告訴 Alex。</p>
        <div class="seg" id="sndtest"><button data-t="say">發音</button><button data-t="tts">手機朗讀</button><button data-t="slow">慢速發音</button><button data-t="correct">答對（木琴）</button><button data-t="wrong">答錯（噔）</button></div>
        <span class="muted" style="font-size:12px" id="sndstate"></span>
        <details><summary class="muted" style="font-size:12px">最近的發音紀錄（沒聲音時截圖給 Alex）</summary><pre id="saylog" style="font-size:11px;white-space:pre-wrap;margin:6px 0 0">${esc(sayLog.join('\n') || '還沒有紀錄')}</pre></details>
        <b style="font-weight:900;margin-top:6px">音效</b>
        <div class="seg" id="snd"><button data-v="1" class="${S.settings.sound ? 'on' : ''}">開</button><button data-v="0" class="${S.settings.sound ? '' : 'on'}">關</button></div>
      </div>
      <div class="card" id="cloudCard" style="display:flex;flex-direction:column;gap:10px">
        <b style="font-weight:900">雲端備份</b>
        <p class="muted" style="font-size:13px" id="cloudState">${cloudText()}</p>
        ${cloudNewer ? `<p style="font-size:13px;font-weight:800;color:var(--primary-ink)">雲端有 ${cloudNewer.known} 個學會的字、${cloudNewer.fish} 隻小魚乾，比這支手機多。</p>` : ''}
        <button class="btn soft small" id="cloudGet">從雲端拿回進度</button>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <b style="font-weight:900">自己存一份</b>
        <p class="muted" style="font-size:13px">想自己多存一份的話，按「匯出備份」，選 LINE 傳給自己；換手機或進度不見時，在 LINE 點開那個檔案存到手機，再按「匯入備份」選它就能找回來。${S.lastBackup ? `上次備份：${Math.floor((Date.now() - S.lastBackup) / DAY)} 天前` : '還沒備份過'}</p>
        <div class="pair"><button class="btn ghost small" id="exp">匯出備份</button><button class="btn ghost small" id="imp">匯入備份</button></div>
        <input type="file" id="file" accept="application/json,.json" hidden>
      </div>
      <p class="muted" style="font-size:12px;text-align:center">建議用 Safari 的「分享 → 加入主畫面」，從主畫面打開，進度比較不會被清掉。</p>
    `, null, true);
    bindBack('#home');
    bindGo();
    view.querySelectorAll('#rate button').forEach(b => b.onclick = () => { S.settings.rate = +b.dataset.v; save(); pageSettings(); say('lasagna'); });
    view.querySelectorAll('#sndtest button').forEach(b => b.onclick = () => {
      FX.unlock();
      if (b.dataset.t === 'say') say('lasagna', false, true); else if (b.dataset.t === 'tts') speakTTS('lasagna', false, true); else if (b.dataset.t === 'slow') say('lasagna', true, true); else FX.sound(b.dataset.t);
      setTimeout(() => { const el = view.querySelector('#sndstate'); if (el) el.textContent = '音效狀態：' + FX.state() + (navigator.audioSession ? '・' + navigator.audioSession.type : ''); }, 300);
    });
    view.querySelectorAll('#snd button').forEach(b => b.onclick = () => { S.settings.sound = b.dataset.v === '1'; save(); syncSound(); pageSettings(); snd('correct'); });
    const v = view.querySelector('#voice'); if (v) v.onchange = () => { S.settings.voice = v.value; save(); speakTTS('I would like the lasagna, please.'); };
    const tv = view.querySelector('#tv'); if (tv) tv.onclick = () => speakTTS('I would like the lasagna, please.', false, true);
    view.querySelector('#exp').onclick = async () => { if (await backupNow()) pageSettings(); };
    view.querySelector('#cloudGet').onclick = async e => {
      const b = e.currentTarget;
      if (!window.LaraCloud || LaraCloud.state !== 'ok') { toast('還沒連上雲端'); return; }
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '確定用雲端的進度，蓋掉這支手機的？'; return; }
      b.textContent = '拿回來中⋯';
      try {
        const d = await LaraCloud.fetchBackup();
        if (!d || typeof d.words !== 'object') { toast('雲端還沒有備份'); pageSettings(); return; }
        S = Object.assign(blank(), d); S.settings = Object.assign(blank().settings, S.settings || {});
        cloudNewer = null; save(); syncSound(); toast('拿回來了'); go('#home');
      } catch (err) { toast('現在連不上雲端'); pageSettings(); }
    };
    const file = view.querySelector('#file');
    view.querySelector('#imp').onclick = () => file.click();
    file.onchange = () => {
      const f = file.files[0]; if (!f) return;
      f.text().then(t => {
        const d = JSON.parse(t);
        if (!d || typeof d.words !== 'object') throw new Error();
        S = Object.assign(blank(), d); save(); toast('匯入好了'); go('#home');
      }).catch(() => toast('這個檔案不是備份檔'));
    };
  }

  // ---------- 路由 ----------
  function route() {
    stopMic();
    clearTimeout(autoT);
    earned = 0;
    const [p, a] = location.hash.replace(/^#/, '').split('/');
    switch (p) {
      case 'units': return pageUnits();
      case 'unit': return pageUnit(a);
      case 'flash': return pageFlash(a);
      case 'quiz': return pageQuiz(a);
      case 'listen': return pageListen(a);
      case 'spell': return pageSpell(a);
      case 'speak': return pageSpeak(a);
      case 'fill': return pageFill(a);
      case 'review': return pageReview();
      case 'review-go': return pageReviewGo(a);
      case 'reward': return pageReward();
      case 'collect': return pageCollect(a);
      case 'room': return window.LaraRoom ? LaraRoom.page(a) : pageCollect();
      case 'settings': return pageSettings();
      case 'log': return pageLog();
      case '_': return;
      case 'demo-finish': { // 結算畫面示範（不會真的加小魚乾）
        earned = 8;
        return finish(unitOf('1-1'), { learned: 8, total: 10, back: '#home', again: '再來 10 個', seenN: 10, unitN: 37, demo: true });
      }
      default: return pageHome();
    }
  }

  // iOS 需要使用者先點一下才能出聲
  // 一般按鈕的點擊音效；本身有聲音的按鈕（答題、發音、記住了、兌換⋯）不另外出聲
  const OWN_SOUND = '[data-own-sound], #opts button, .chip, [data-say], #lp, #ls, #p1, #p2, #ps, #mic, #chk, [data-redeem], .line, #yes';
  // 手指一碰到就出聲（不等放開）
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('button, a');
    if (!b || b.disabled || b.closest(OWN_SOUND) || b.matches(OWN_SOUND)) return;
    snd('tap');
  }, true);
  // 背景音樂：Alex 2026-11-27 決定拿掉（iPhone 上一直不穩）。音檔 sounds/bgm.mp3 已移除。

  // iPhone：靜音開關打開時也要出聲（Safari 17 以上支援）
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  document.addEventListener('pointerdown', () => FX.unlock(), { capture: true, passive: true });
  ['touchend', 'click'].forEach(t => document.addEventListener(t, () => FX.unlock(), { capture: true, passive: true }));
  document.addEventListener('touchstart', e => { FX.unlock(); unlockSpeech(e); }, { once: true, passive: true });
  document.addEventListener('click', e => { FX.unlock(); unlockSpeech(e); }, { once: true });
  ['touchend', 'click'].forEach(t => document.addEventListener(t, e => unlockVoice(e), { capture: true, passive: true }));

  function ago(t) {
    const m = Math.floor((Date.now() - t) / 60000);
    return m < 1 ? '剛剛' : m < 60 ? m + ' 分鐘前' : m < 1440 ? Math.floor(m / 60) + ' 小時前' : Math.floor(m / 1440) + ' 天前';
  }
  function cloudText() {
    const st = window.LaraCloud ? LaraCloud.state : 'off';
    return {
      off: '雲端還沒開始連線。',
      loading: '連線中⋯',
      waiting: '這支手機還在等 Alex 允許連線。Alex 允許後，進度會自動備份到雲端。',
      ok: '已連上雲端，進度會自動備份。' + (S.cloudBackupAt ? '上次備份：' + ago(S.cloudBackupAt) : ''),
      error: '現在連不上雲端（可能沒有網路），進度還是會好好存在手機裡。',
      admin: '這支手機登入了 Alex 的審核帳號，所以不會備份進度。'
    }[st] || '';
  }
  // 雲端：網頁開好 1.5 秒後才在背景連線，不跟開頁、聲音搶時間
  function startCloud() {
    // 上次收到、還沒按「好」的審核結果，這次再跳一次
    newsQ = (S.wishes || []).filter(w => w.fresh && w.status !== 'pending');
    setTimeout(tryNews, 800);
    if (!window.LaraCloud) return;
    LaraCloud.onChange(() => {
      const a = document.getElementById('cloudState'); if (a) a.textContent = cloudText();
      const b = document.getElementById('wishCloud'); if (b) b.textContent = wishCloudText();
    });
    setTimeout(() => LaraCloud.init({
      get: () => S,
      save,
      version: APP_VERSION,
      changed(news) {
        news.forEach(w => { w.fresh = 1; if (w.status === 'ok' && !findReward(S.goal)) S.goal = w.id; });
        save();
        newsQ = newsQ.concat(news);
        if (!news.length && /^#(reward|collect)/.test(location.hash) && !document.activeElement.matches('input')) route();
        tryNews();
      },
      backedUp(t) {
        S.cloudBackupAt = t; cloudNewer = null;
        try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
        const a = document.getElementById('cloudState'); if (a) a.textContent = cloudText();
      },
      cloudNewer(meta) { const first = !cloudNewer; cloudNewer = meta; if (first && /^#?(home)?$/.test(location.hash)) route(); }
    }), 1500);
    document.addEventListener('visibilitychange', () => { if (document.hidden) LaraCloud.flush(); else LaraCloud.refresh(); });
  }
  // ---------- 自動換新版 ----------
  // GitHub Pages 會讓手機暫存網頁 10 分鐘。這裡每次打開或切回 App 都去看 version.json（不走暫存），
  // 有新版就換一個網址重新載入，避開暫存。sessionStorage 記住試過的版本，不會一直重載。
  async function checkUpdate() {
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const v = (await r.json()).v;
      if (!(v > APP_VERSION)) return;
      let tried = ''; try { tried = sessionStorage.getItem('lara-reload'); } catch (e) {}
      if (tried === String(v)) return;
      try { sessionStorage.setItem('lara-reload', String(v)); } catch (e) {}
      location.replace(location.pathname + '?u=' + v + location.hash);
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkUpdate(); if (UNITS.length) setTimeout(repairAsk, 700); } }); // 從背景切回來（可能已經隔天）也問

  // 一次性補回（Alex 2026-12-20）：Lara 12/19 忘了來，連續 22 天斷掉、12/20 從 1 重算。把 12/19 當成有來：連續天數和集點卡都加回 23。
  // 只在「這一輪連續是從 12/20 開始、12/18 有練、12/19 沒練」時補，補一次就記在 S.fix1219。
  function fixStreak1219() {
    if (S.fix1219) return;
    const D = S.days || {}, ago = (last, n) => last && n ? today(new Date(last + 'T12:00:00').getTime() - (n - 1) * DAY) : '';
    if (!D['2026-12-18'] || D['2026-12-19'] || ago(S.streak.last, S.streak.count) !== '2026-12-20') return;
    if (S.stamp && S.stamp.n && !(window.LaraRoom && LaraRoom.ready())) return; // 房間資料還沒好，下次打開再補
    S.streak.count += 23;
    if (S.stamp && ago(S.stamp.last, S.stamp.n) === '2026-12-20') {
      const n = S.stamp.n + 23, it = LaraRoom.stampItems().find(i => i.stamp === 25);
      if (n >= 25 && it) LaraRoom.grantPillow(it.id); // 補的時候已經超過 Day25，小禮包也補給她
      if (n >= 30) { S.stamp.cards = (S.stamp.cards || 0) + 1; if (LaraRoom.stampItems().some(i => i.stamp === 30 && !LaraRoom.ownsItem(i.id))) S.stamp.pick = 1; }
      S.stamp.n = n > 30 ? n - 30 : n;
    }
    S.fix1219 = 1; save();
  }

  // 第二次補回（Alex 2026-12-22）：v70 補到 24 天後，12/21 又沒答題，12/22 從 1 重算。把 12/21 也當成有來：連續天數和集點卡加 25（今天 26），Day25 小禮包補送。
  function fixStreak1221() {
    if (S.fix1221) return;
    const D = S.days || {}, ago = (last, n) => last && n ? today(new Date(last + 'T12:00:00').getTime() - (n - 1) * DAY) : '';
    if (!D['2026-12-20'] || D['2026-12-21'] || ago(S.streak.last, S.streak.count) !== '2026-12-22') return;
    if (S.stamp && S.stamp.n && !(window.LaraRoom && LaraRoom.ready())) return; // 房間資料還沒好，下次打開再補
    S.streak.count += 25;
    if (S.stamp && ago(S.stamp.last, S.stamp.n) === '2026-12-22') {
      const n = S.stamp.n + 25, it = LaraRoom.stampItems().find(i => i.stamp === 25);
      if (n >= 25 && it) LaraRoom.grantPillow(it.id); // Day25 小禮包
      if (n >= 30) { S.stamp.cards = (S.stamp.cards || 0) + 1; if (LaraRoom.stampItems().some(i => i.stamp === 30 && !LaraRoom.ownsItem(i.id))) S.stamp.pick = 1; }
      S.stamp.n = n > 30 ? n - 30 : n;
    }
    S.fix1221 = 1; save();
  }

  // ---------- 補回連續天數（Alex 2026-12-22，參考多鄰國的連勝修復）----------
  // 連續天數斷掉（中間有幾天沒答題）時，一打開網站就問要不要花小魚乾接回來：一天 300 隻，斷幾天都可以。
  // 接回來＝沒來的那幾天算有來（連續天數、集點卡都接著算；集點卡補腳印，經過的小禮包照送，但沒有那幾天的 15 隻）。
  // 按「不用了」或小魚乾不夠＝就決定了，下次答題從 Day1 開始，這次斷掉不會再問（S.repairNo 記住是哪一次）。原本只有 1 天的不問。
  const REPAIR_FISH = 300;
  const dayNum = s => Math.round(new Date(s + 'T12:00:00').getTime() / DAY);
  function repairGap() { // 斷了幾天（0＝沒斷）
    const L = S.streak && S.streak.last; if (!L || (S.streak.count || 0) < 2 || S.repairNo === L) return 0;
    return Math.max(0, dayNum(today()) - dayNum(L) - 1);
  }
  function repairDo(gap) {
    const L = S.streak.last, y = today(Date.now() - DAY);
    S.fish -= gap * REPAIR_FISH;
    S.streak.count += gap; S.streak.last = y;
    S.stamp = S.stamp || { n: 0, last: '' };
    if (S.stamp.last === L && window.LaraRoom && LaraRoom.ready()) { // 集點卡跟著接：一格一格補（不給每天的 15 隻，小禮包照送）
      const items = LaraRoom.stampItems();
      for (let i = 0; i < gap; i++) {
        let n = S.stamp.n >= 30 ? 1 : S.stamp.n + 1; S.stamp.n = n;
        if (n % 5 === 0 && n < 30) { const it = items.find(x => x.stamp === n); if (!(it && LaraRoom.grantPillow(it.id))) S.fish += STAMP_DUP; }
        if (n === 30) { S.stamp.cards = (S.stamp.cards || 0) + 1; if (items.some(x => x.stamp === 30 && !LaraRoom.ownsItem(x.id))) S.stamp.pick = 1; else S.fish += STAMP_ALL; }
      }
      S.stamp.last = y;
    }
    (S.repairs = S.repairs || []).push({ at: today(), days: gap, fish: gap * REPAIR_FISH });
    save();
  }
  function repairAsk() {
    const gap = repairGap(); if (!gap || !UNITS.length) return;
    if (document.querySelector('.fx-modal, .st-bg')) { setTimeout(repairAsk, 800); return; } // 別的小卡先看完
    const cost = gap * REPAIR_FISH, enough = S.fish >= cost, n = S.streak.count, L = S.streak.last;
    // 哭哭貓照斷掉前連續幾天換（Alex 2026-12-22）：1～10 天含淚、11～20 天捂臉哭、21 天以上大哭
    const m = document.createElement('div'); m.className = 'fx-modal repair-modal';
    m.innerHTML = `<div class="fx-modal-card repair-card">
      <img src="img/cat/cry-${n <= 10 ? 1 : n <= 20 ? 2 : 3}.webp" alt="">
      <b>連續 ${n} 天差點斷掉了</b>
      <span>${enough ? `${gap === 1 ? '昨天' : `有 ${gap} 天`}沒有來答題。<br>要花 ${cost} 隻小魚乾，<br>把連續天數接回來嗎？` : `接回來要 ${cost} 隻小魚乾，<br>現在只有 ${S.fish} 隻，還差 ${cost - S.fish} 隻。`}</span>
      <button class="repair-pay" data-pay ${enough ? '' : 'disabled'}>${enough ? `花 ${cost} 隻接回來` : '小魚乾不夠'}</button>
      <button class="repair-skip" data-skip>${enough ? '不用，從 Day1 重新開始' : '好，從 Day1 重新開始'}</button>
    </div>`;
    document.body.appendChild(m);
    m.querySelector('[data-skip]').onclick = () => { S.repairNo = L; save(); m.remove(); route(); };
    m.querySelector('[data-pay]').onclick = () => {
      if (S.fish < cost || S.streak.last !== L) { m.remove(); return; }
      repairDo(gap); m.remove(); snd('complete'); route();
      setTimeout(() => { toast(`接回來了！連續 ${S.streak.count} 天，今天答一題就是第 ${S.streak.count + 1} 天`); }, 300);
    };
  }

  async function start() {
    checkUpdate();
    load(); syncSound();
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    UNITS = await fetch('data/units.json?v=' + APP_VERSION).then(r => r.json());
    UNITS.forEach(u => u.words.forEach(w => { WORDS[w.f] = w; }));
    try { const k = await fetch('data/kk.json?v=' + APP_VERSION).then(r => r.ok ? r.json() : null); if (k) KK = k; } catch (e) {}
    try { const d = await fetch('data/dict.json?v=' + APP_VERSION).then(r => r.ok ? r.json() : null); if (d) DICT = d; } catch (e) {}
    try { const a = await fetch('audio/index.json?v=' + APP_VERSION).then(r => r.ok ? r.json() : null); if (a) AUDIO = a; } catch (e) {}
    try {
      const s = await fetch('data/sentences.json?v=' + APP_VERSION).then(r => r.ok ? r.json() : null);
      if (s) { SENT = s.sentences || {}; DIALOGUES = s.dialogues || []; buildExtra(); }
    } catch (e) {}
    window.LaraApp = { get S() { return S; }, get WORDS() { return WORDS; }, APP_VERSION, save, render, toast, snd, say, esc, myGoal, chUnits, addCat: (el, o) => addCat(el, o), hearts };
    try { if (window.LaraRoom) await LaraRoom.load(); } catch (e) {}
    window.addEventListener('hashchange', route);
    // 本機測試：網址加 ?stampdemo → 當成昨天蓋到 Day29，答一題就看到 Day30 大禮包盲抽（只在電腦／同 Wi-Fi 的測試網址有用）
    if (/^(localhost|127\.0\.0\.1|192\.168\.)/.test(location.hostname) && /[?&]stampdemo\b/.test(location.search)) { S.stamp = { n: 29, last: today(Date.now() - DAY) }; const big = window.LaraRoom ? LaraRoom.stampItems().filter(i => i.stamp === 30).map(i => i.id) : []; if (S.myroom) S.myroom.own = S.myroom.own.filter(id => !big.includes(id)); save(); }
    // 本機測試：網址加 ?syncdemo → 當成已經連續 11 天、第一次打開有集點卡的版本，答一題看補蓋＋補送（今天會變第 12 天）
    if (/^(localhost|127\.0\.0\.1|192\.168\.)/.test(location.hostname) && /[?&]syncdemo\b/.test(location.search)) { S.streak = { last: today(Date.now() - DAY), count: 11 }; delete S.stamp; const sm = window.LaraRoom ? LaraRoom.stampItems().filter(i => i.stamp < 30).map(i => i.id) : []; if (S.myroom) S.myroom.own = S.myroom.own.filter(id => !sm.includes(id)); save(); }
    // 本機測試：網址加 ?repairdemo → 當成連續 26 天、昨天沒來（&gap=2 斷兩天、&fish=120 小魚乾不夠、&n=15 改斷掉前連續幾天）
    if (/^(localhost|127\.0\.0\.1|192\.168\.)/.test(location.hostname) && /[?&]repairdemo\b/.test(location.search)) { const q = new URLSearchParams(location.search), g = +(q.get('gap') || 1); const n = +(q.get('n') || 26); S.streak = { last: today(Date.now() - (g + 1) * DAY), count: n }; S.stamp = Object.assign({}, S.stamp, { n: n % 30 || 30, last: S.streak.last }); delete S.repairNo; S.fish = +(q.get('fish') || 864); save(); }
    // 本機測試：網址加 ?carddemo → 當成昨天剛蓋滿 30 格，答一題就看到換新卡的過場
    if (/^(localhost|127\.0\.0\.1|192\.168\.)/.test(location.hostname) && /[?&]carddemo\b/.test(location.search)) { S.stamp = Object.assign({}, S.stamp, { n: 30, last: today(Date.now() - DAY) }); delete S.stamp.pick; save(); }
    try { fixStreak1219(); } catch (e) {}
    try { fixStreak1221(); } catch (e) {}
    window.addEventListener('hashchange', () => setTimeout(tryNews, 400));
    route();
    setTimeout(repairAsk, 700);
    startCloud();
  }
  start();
})();
