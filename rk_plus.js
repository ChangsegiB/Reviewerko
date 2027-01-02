const PLUS_KEY = 'reviewko_plus_v1';

function rkGetPlus() {
  try {
    const d = JSON.parse(localStorage.getItem(PLUS_KEY));
    if (d && typeof d === 'object') return d;
  } catch (e) {}
  return { traps: {}, guesses: {}, feynman: {}, images: {}, examples: {} };
}

function rkSetPlus(d) {
  try { localStorage.setItem(PLUS_KEY, JSON.stringify(d)); }
  catch (e) { alert('Puno na ang browser storage! Mag-export ng Full Backup muna.'); }
  rkRefreshStorage();
}

function rkRefreshStorage() {
  const el = document.getElementById('rk-plus-storage');
  if (!el) return;
  let bytes = 0;
  for (let k in localStorage) {
    if (localStorage.hasOwnProperty(k)) bytes += (localStorage[k].length + k.length) * 2;
  }
  const kb = Math.round(bytes / 1024);
  const pct = Math.min(100, Math.round((kb / 4800) * 100));
  el.textContent = '💾 Storage: ' + kb + ' KB / 4,800 KB (' + pct + '%)' + (pct >= 80 ? ' ⚠️ Malapit mapuno!' : '');
}

function rkCollectWeakSpots() {
  const qList = [], fList = [], seen = {};
  if (typeof getAll !== 'function') return { quiz: qList, flash: fList };
  const all = getAll();
  const plus = rkGetPlus();

  let rawAll = '';
  for (let k in localStorage) {
    if (localStorage.hasOwnProperty(k) && k.indexOf('reviewko') !== -1 && k !== PLUS_KEY) {
      rawAll += '\n' + localStorage[k];
    }
  }

  Object.keys(all).forEach(function (catId) {
    const sub = all[catId];
    if (!sub) return;
    const t = (typeof fullName === 'function') ? fullName(sub) : (sub.title || catId);

    (sub.quiz || []).forEach(function (q) {
      const k = catId + ':' + q.q;
      if (seen[k]) return;
      const inStorage = q.q && rawAll.indexOf(q.q) !== -1;
      const inPlus = !!(plus.traps[k] || plus.guesses[k]);
      if (inStorage || inPlus) {
        seen[k] = true;
        qList.push(Object.assign({}, q, { _mixCat: catId, _mixTitle: t }));
      }
    });

    (sub.flash || []).forEach(function (f) {
      const k = catId + ':' + f.q;
      if (seen[k]) return;
      const inStorage = f.q && rawAll.indexOf(f.q) !== -1;
      const inPlus = !!(plus.traps[k] || plus.guesses[k]);
      if (inStorage || inPlus) {
        seen[k] = true;
        fList.push(Object.assign({}, f, { _mixCat: catId, _mixTitle: t }));
      }
    });
  });
  return { quiz: qList, flash: fList };
}

function rkStartWeakSpots() {
  const wk = rkCollectWeakSpots();
  if (!wk.quiz.length && !wk.flash.length) {
    return alert('Wala pang Weak-Spots! Mag-star muna ng card/tanong o magkamali sa quiz.');
  }
  window._rkMixTrack = {};
  window._rkTrapsNow = [];
  if (wk.quiz.length && wk.flash.length) {
    const pick = prompt('May ' + wk.quiz.length + ' Weak Quiz at ' + wk.flash.length + ' Weak Flashcards.\n\n1 = Multiple Choice Quiz\n2 = Flashcards', '1');
    if (pick === '2') startFlashDeck(wk.flash);
    else startQuiz(prepQuiz(wk.quiz), 'weak');
  } else if (wk.quiz.length) {
    startQuiz(prepQuiz(wk.quiz), 'weak');
  } else {
    startFlashDeck(wk.flash);
  }
}

function rkOpenMixed() {
  const all = getAll(), keys = Object.keys(all);
  if (keys.length < 2) return alert('Kailangan ng kahit 2 reviewer para sa Mixed Mode.');
  const names = keys.map(function (k, i) {
    const t = (typeof fullName === 'function') ? fullName(all[k]) : (all[k].title || k);
    return (i + 1) + '. ' + t;
  }).join('\n');
  const pick = prompt('Ilagay ang numero ng mga reviewer na paghahaluin (hal. 1,2):\n\n' + names, '1,2');
  if (!pick) return;
  const chosen = pick.split(',').map(function (n) { return keys[parseInt(n.trim(), 10) - 1]; }).filter(Boolean);
  if (chosen.length < 2) return alert('Pumili ng kahit 2 wastong numero.');
  const mode = prompt('Piliin ang mode:\n1 = Flashcards\n2 = Multiple Choice\n3 = Type the Answer', '2');
  const pool = [];
  chosen.forEach(function (id) {
    const sub = all[id];
    const t = (typeof fullName === 'function') ? fullName(sub) : (sub.title || id);
    const list = (mode === '2' ? sub.quiz : sub.flash) || [];
    list.forEach(function (item) {
      pool.push(Object.assign({}, item, { _mixCat: id, _mixTitle: t }));
    });
  });
  if (!pool.length) return alert('Walang lamang tanong ang mga napiling reviewer.');
  window.curCat = chosen[0];
  window._rkMixTrack = {};
  window._rkTrapsNow = [];
  if (mode === '1') startFlashDeck(pool);
  else if (mode === '3') startType(pool);
  else startQuiz(prepQuiz(pool), 'mixed');
}

function rkExportFull() {
  const dump = {};
  for (let k in localStorage) { if (localStorage.hasOwnProperty(k)) dump[k] = localStorage[k]; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'ReviewKo+', fullBackup: true, storage: dump }, null, 2)], { type: 'application/json' }));
  a.download = 'reviewko_full_backup_' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
}

function rkCardKey() {
  const item = (window.flashDeck && window.flashDeck[window.flashIdx || 0]) || null;
  const cat = (item && item._mixCat) || window.curCat || 'cat';
  const q = (item && item.q) || String(window.flashIdx || 0);
  return cat + ':' + q;
}

function rkSaveFeyn() {
  const d = rkGetPlus(), t = document.getElementById('rk-feyn-txt'), o = document.getElementById('rk-feyn-ok');
  d.feynman[rkCardKey()] = { text: t ? t.value : '', ok: o ? o.checked : false };
  rkSetPlus(d);
}

function rkMountAddons() {
  const flashScr = document.getElementById('screen-flash');
  if (flashScr && !document.getElementById('rk-flash-box')) {
    const box = document.createElement('div');
    box.id = 'rk-flash-box'; box.className = 'card'; box.style.marginTop = '12px';

    const r1 = document.createElement('div'); r1.style.cssText = 'display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap';
    [['sigurado', '😎 Sigurado'], ['medyo', '🤔 Medyo'], ['hula', '🎲 Hula']].forEach(function (p) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-secondary rk-cbtn'; b.textContent = p[1];
      b.onclick = function () {
        window._rkConf = p[0];
        document.querySelectorAll('.rk-cbtn').forEach(function (x) { x.style.outline = 'none'; });
        b.style.outline = '3px solid #667eea';
        if (p[0] === 'hula') { const d = rkGetPlus(); d.guesses[rkCardKey()] = (d.guesses[rkCardKey()] || 0) + 1; rkSetPlus(d); }
      };
      r1.appendChild(b);
    });
    box.appendChild(r1);

    const ta = document.createElement('textarea'); ta.id = 'rk-feyn-txt'; ta.rows = 2;
    ta.placeholder = '🧑‍🏫 Feynman: Ipaliwanag sa sariling salita bago i-flip...'; ta.oninput = rkSaveFeyn;
    box.appendChild(ta);

    const tools = document.createElement('div'); tools.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px';
    const lbl = document.createElement('label'); lbl.style.cssText = 'font-size:13px;font-weight:700;cursor:pointer';
    const chk = document.createElement('input'); chk.type = 'checkbox'; chk.id = 'rk-feyn-ok'; chk.onchange = rkSaveFeyn;
    lbl.append(chk, ' ✔️ Naipaliwanag ko nang tama');

    const imgBtn = document.createElement('label'); imgBtn.className = 'btn btn-tts'; imgBtn.style.cssText = 'padding:6px 10px;font-size:12px;cursor:pointer';
    imgBtn.textContent = '🖼️ Larawan ';
    const fIn = document.createElement('input'); fIn.type = 'file'; fIn.accept = 'image/*'; fIn.style.display = 'none';
    fIn.onchange = function () {
      const f = fIn.files && fIn.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = function (e) {
        const im = new Image();
        im.onload = function () {
          const sc = Math.min(1, 720 / im.width), cv = document.createElement('canvas');
          cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          const d = rkGetPlus(); d.images[rkCardKey()] = cv.toDataURL('image/jpeg', 0.72); rkSetPlus(d); rkSyncFlash(false);
        };
        im.src = e.target.result;
      };
      r.readAsDataURL(f);
    };
    imgBtn.appendChild(fIn);

    const exBtn = document.createElement('button'); exBtn.type = 'button'; exBtn.className = 'btn btn-secondary';
    exBtn.style.cssText = 'padding:6px 10px;font-size:12px'; exBtn.textContent = '💡 Edit Halimbawa';
    exBtn.onclick = function () {
      const d = rkGetPlus(), c = (window.flashDeck && window.flashDeck[window.flashIdx || 0]) || null;
      const cur = d.examples[rkCardKey()] || (c && (c.example || c.e)) || '';
      const u = prompt('💡 Konkretong halimbawa:', cur);
      if (u !== null) { d.examples[rkCardKey()] = u.trim(); if (c) c.example = u.trim(); rkSetPlus(d); rkSyncFlash(true); }
    };

    tools.append(lbl, imgBtn, exBtn);
    box.appendChild(tools);

    const cmp = document.createElement('div'); cmp.id = 'rk-compare-slot'; cmp.style.cssText = 'display:none;margin-top:10px;grid-template-columns:1fr 1fr;gap:8px';
    const ex = document.createElement('div'); ex.id = 'rk-example-slot'; ex.className = 'clue-box'; ex.style.cssText = 'display:none;margin-top:8px';
    const imSlot = document.createElement('div'); imSlot.id = 'rk-card-img-slot'; imSlot.style.marginTop = '8px';
    box.append(cmp, ex, imSlot);
    flashScr.appendChild(box);
  }
}

function rkSyncFlash(flipped) {
  rkMountAddons();
  const d = rkGetPlus(), k = rkCardKey(), c = (window.flashDeck && window.flashDeck[window.flashIdx || 0]) || null;
  const s = d.feynman[k] || { text: '', ok: false };
  const t = document.getElementById('rk-feyn-txt'), o = document.getElementById('rk-feyn-ok');
  if (t) t.value = s.text || ''; if (o) o.checked = !!s.ok;

  const imSlot = document.getElementById('rk-card-img-slot');
  if (imSlot) {
    imSlot.textContent = '';
    if (d.images[k]) {
      const i = document.createElement('img'); i.src = d.images[k];
      i.style.cssText = 'max-width:100%;max-height:180px;border-radius:8px';
      imSlot.appendChild(i);
    }
  }
Use code with caution.
const cmp = document.getElementById('rk-compare-slot');
if (cmp) {
cmp.textContent = '';
cmp.style.display = flipped ? 'grid' : 'none';
if (flipped) {
const l = document.createElement('div'), r = document.createElement('div');
l.style.cssText = 'background:#eefaf1;color:#185c29;padding:8px;border-radius:8px;border-left:4px solid #2eaf4b';
r.style.cssText = 'background:#fff9eb;color:#5c4500;padding:8px;border-radius:8px;border-left:4px solid #f5b301';
l.textContent = '✅ Tamang Sagot: ' + ((c && c.a) || '');
r.textContent = '🗣️ Paliwanag Mo: ' + (s.text || '(Walang naisulat)');
cmp.append(l, r);
}
}
const ex = document.getElementById('rk-example-slot'), exTxt = d.examples[k] || (c && (c.example || c.e)) || '';
if (ex) { ex.style.display = (flipped && exTxt) ? 'block' : 'none'; ex.textContent = '💡 Konkretong Halimbawa: ' + exTxt; }
}
function rkMountHome() {
const homeScr = document.getElementById('screen-home') || document.getElementById('home-screen');
const host = homeScr || document.querySelector('.container') || document.body;
if (!host) return;
if (homeScr && homeScr.classList.contains('hidden')) return;
let bar = document.getElementById('rk-plus-bar');
if (!bar) {
bar = document.createElement('div'); bar.id = 'rk-plus-bar'; bar.className = 'card'; bar.style.border = '2px solid #8a6fd6';
const firstCard = host.querySelector('.card');
if (firstCard) host.insertBefore(bar, firstCard);
else host.appendChild(bar);
}
const wk = rkCollectWeakSpots();
const totalWeak = wk.quiz.length + wk.flash.length;
bar.textContent = '';
const title = document.createElement('h3'); title.style.marginTop = '0'; title.textContent = '⚡ ReviewKo+ Smart Tools';
bar.appendChild(title);
const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'btn'; b1.textContent = '🔀 Mixed Mode'; b1.onclick = rkOpenMixed;
const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'btn'; b2.style.cssText = 'background:#f5b301;color:#222';
b2.textContent = '🎯 Weak-Spots (' + totalWeak + ')'; b2.onclick = rkStartWeakSpots;
const b3 = document.createElement('button'); b3.type = 'button'; b3.className = 'btn btn-secondary'; b3.textContent = '📤 Full Backup (+Notes/Images)'; b3.onclick = rkExportFull;
row.append(b1, b2, b3);
bar.appendChild(row);
const st = document.createElement('div'); st.id = 'rk-plus-storage'; st.className = 'hint'; st.style.marginTop = '8px';
bar.appendChild(st);
rkRefreshStorage();
}
if (typeof window.flipCard === 'function') { const f = window.flipCard; window.flipCard = function () { f.apply(this, arguments); rkSyncFlash(true); }; }
if (typeof window.renderFlash === 'function') { const rf = window.renderFlash; window.renderFlash = function () { rf.apply(this, arguments); rkSyncFlash(false); }; }
document.addEventListener('click', function () { setTimeout(rkMountHome, 50); });
rkMountHome();// JavaScript source code
const cmp = document.getElementById('rk-compare-slot');
  if (cmp) {
    cmp.textContent = '';
    cmp.style.display = flipped ? 'grid' : 'none';
    if (flipped) {
      const l = document.createElement('div'), r = document.createElement('div');
      l.style.cssText = 'background:#eefaf1;color:#185c29;padding:8px;border-radius:8px;border-left:4px solid #2eaf4b';
      r.style.cssText = 'background:#fff9eb;color:#5c4500;padding:8px;border-radius:8px;border-left:4px solid #f5b301';
      l.textContent = '✅ Tamang Sagot: ' + ((c && c.a) || '');
      r.textContent = '🗣️ Paliwanag Mo: ' + (s.text || '(Walang naisulat)');
      cmp.append(l, r);
    }
  }
  const ex = document.getElementById('rk-example-slot'), exTxt = d.examples[k] || (c && (c.example || c.e)) || '';
  if (ex) { ex.style.display = (flipped && exTxt) ? 'block' : 'none'; ex.textContent = '💡 Konkretong Halimbawa: ' + exTxt; }
}

function rkMountHome() {
  const homeScr = document.getElementById('screen-home') || document.getElementById('home-screen');
  const host = homeScr || document.querySelector('.container') || document.body;
  if (!host) return;
  if (homeScr && homeScr.classList.contains('hidden')) return;

  let bar = document.getElementById('rk-plus-bar');
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'rk-plus-bar'; bar.className = 'card'; bar.style.border = '2px solid #8a6fd6';
    const firstCard = host.querySelector('.card');
    if (firstCard) host.insertBefore(bar, firstCard);
    else host.appendChild(bar);
  }

  const wk = rkCollectWeakSpots();
  const totalWeak = wk.quiz.length + wk.flash.length;

  bar.textContent = '';
  const title = document.createElement('h3'); title.style.marginTop = '0'; title.textContent = '⚡ ReviewKo+ Smart Tools';
  bar.appendChild(title);

  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
  const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'btn'; b1.textContent = '🔀 Mixed Mode'; b1.onclick = rkOpenMixed;
  const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'btn'; b2.style.cssText = 'background:#f5b301;color:#222';
  b2.textContent = '🎯 Weak-Spots (' + totalWeak + ')'; b2.onclick = rkStartWeakSpots;
  const b3 = document.createElement('button'); b3.type = 'button'; b3.className = 'btn btn-secondary'; b3.textContent = '📤 Full Backup (+Notes/Images)'; b3.onclick = rkExportFull;

  row.append(b1, b2, b3);
  bar.appendChild(row);

  const st = document.createElement('div'); st.id = 'rk-plus-storage'; st.className = 'hint'; st.style.marginTop = '8px';
  bar.appendChild(st);
  rkRefreshStorage();
}

if (typeof window.flipCard === 'function') { const f = window.flipCard; window.flipCard = function () { f.apply(this, arguments); rkSyncFlash(true); }; }
if (typeof window.renderFlash === 'function') { const rf = window.renderFlash; window.renderFlash = function () { rf.apply(this, arguments); rkSyncFlash(false); }; }

document.addEventListener('click', function () { setTimeout(rkMountHome, 50); });
rkMountHome();