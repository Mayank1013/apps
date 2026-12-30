/* Mayank's apps: one handmade valley, a town per app.
   Pre-rendered light (Blender, path traced), live motion only: drop-in entry, glide into towns,
   sun crossfade, and a few quiet living touches. Everything here is public, sample-free UI. */
'use strict';
const $ = id => document.getElementById(id);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOBILE = matchMedia('(max-width: 820px)').matches;
const DPR = Math.min(2, devicePixelRatio || 1);
const EASE = 'cubic-bezier(.23,1,.32,1)', MOVE = 'cubic-bezier(.77,0,.175,1)';
const IW = 3200, IH = 2000, TW = 1800, TH = 1125;
const STATES = ['rise', 'noon', 'set', 'dusk'], STOPS = [0, 0.38, 0.76, 1];
const LABELS = { rise: 'Sunrise', noon: 'Noon', set: 'Sunset', dusk: 'Dusk' };

// The eight towns. Artifacts are listed in the same order as their numbered tags in each scene.
const META = {
  'complaints-snapshot': { town: 'Town hall', c: '#2f7de1', g: 'C' },
  'complaint-predictor': { town: 'Observatory', c: '#e39a12', g: 'P' },
  'vrm-concept': { town: 'Lighthouse harbour', c: '#e03a33', g: 'V' },
  'hdfc-life-vrm': { town: 'Old lighthouse market', c: '#7a9a12', g: 'H' },
  'variable-pcvc': { town: 'Radio station', c: '#d14f7a', g: 'R' },
  'agent-quality-score': { town: 'Arena', c: '#4a7fe0', g: 'A' },
  'download': { town: 'Port', c: '#2f9a72', g: 'D' },
  'hello': { town: 'Farmstead', c: '#2f7a5f', g: 'F' }
};
const ORDER = ['complaints-snapshot', 'complaint-predictor', 'vrm-concept', 'hdfc-life-vrm', 'variable-pcvc', 'agent-quality-score', 'download', 'hello'];

let V = null, view = null, reefView = null, towns = [], extra = [], priv = [], unlocked = false;
let mode = 'valley', cur = -1, busy = false, dayT = 0.38, playing = false;
const life = { day: 1, night: 0, warm: 1, stateW: [1, 0] };
const sideW = () => (MOBILE ? 0 : 400);
const vImgs = [...document.querySelectorAll('#vWorld img')];
const layers = [$('townA'), $('townB')]; let layerI = 0;
const rnd = (a, b) => a + Math.random() * (b - a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- pan / zoom ----------
class Viewer {
  constructor(stage, world, iw, ih, opts = {}) {
    Object.assign(this, { stage, world, iw, ih, s: 1, tx: 0, ty: 0, vx: 0, vy: 0, anim: null, opts });
    world.style.width = iw + 'px'; world.style.height = ih + 'px'; this.bind(); this.apply();
  }
  get vw() { return this.stage.clientWidth; } get vh() { return this.stage.clientHeight; }
  minS() { return Math.max(this.vw / this.iw, this.vh / this.ih); }
  maxS() { return this.opts.maxS || 1; }
  clamp() {
    this.s = Math.min(this.maxS(), Math.max(this.minS(), this.s));
    this.tx = Math.min(0, Math.max(this.vw - this.iw * this.s, this.tx)); this.ty = Math.min(0, Math.max(this.vh - this.ih * this.s, this.ty));
  }
  apply() { this.clamp(); this.world.style.transform = `translate3d(${this.tx}px,${this.ty}px,0) scale(${this.s})`; }
  zoomAt(f, cx, cy) { const s0 = this.s; this.s = Math.min(this.maxS(), Math.max(this.minS(), this.s * f)); const k = this.s / s0; this.tx = cx - (cx - this.tx) * k; this.ty = cy - (cy - this.ty) * k; this.apply(); }
  toScreen(nx, ny) { return [this.tx + nx * this.iw * this.s, this.ty + ny * this.ih * this.s]; }
  flyTo(nx, ny, s, ox = 0, oy = 0, dur = 1100) {
    s = Math.min(this.maxS(), Math.max(this.minS(), s));
    this.anim = { t0: performance.now(), dur: RM ? 1 : dur, from: { s: this.s, tx: this.tx, ty: this.ty }, to: { s, tx: this.vw / 2 + ox - nx * this.iw * s, ty: this.vh / 2 + oy - ny * this.ih * s } };
    return new Promise(r => { this.anim.done = r; });
  }
  home(dur) { const o = this.opts; return this.flyTo(o.homeX ?? .5, o.homeY ?? .5, this.minS() * (o.homeZ || 1), o.homeOX ? o.homeOX() : 0, 0, dur); }
  tick() {
    if (this.anim) {
      const a = this.anim, k = Math.min(1, (performance.now() - a.t0) / a.dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.s = Math.exp(Math.log(a.from.s) + (Math.log(a.to.s) - Math.log(a.from.s)) * e);
      this.tx = a.from.tx + (a.to.tx - a.from.tx) * e; this.ty = a.from.ty + (a.to.ty - a.from.ty) * e; this.apply();
      if (k >= 1) { this.anim = null; a.done && a.done(); }
    } else if (Math.abs(this.vx) + Math.abs(this.vy) > 0.05 && !this.dragging) {
      this.tx += this.vx; this.ty += this.vy; this.vx *= 0.92; this.vy *= 0.92; this.apply();
    }
  }
  bind() {
    const st = this.stage, pts = new Map(); let last = null, pinch = null;
    st.addEventListener('pointerdown', e => { if (e.button > 0 || busy) return; st.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); this.anim = null; this.dragging = true; this.moved = 0; last = [e.clientX, e.clientY, performance.now()]; st.classList.add('drag'); });
    st.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; const p = pts.get(e.pointerId); const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
      const r = st.getBoundingClientRect();
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); const c = [(a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top];
        if (pinch) { this.zoomAt(d / pinch.d, c[0], c[1]); this.tx += c[0] - pinch.c[0]; this.ty += c[1] - pinch.c[1]; this.apply(); }
        pinch = { d, c }; return;
      }
      this.moved += Math.abs(dx) + Math.abs(dy); this.tx += dx; this.ty += dy; this.apply();
      const now = performance.now(); if (last) { const dt = Math.max(1, now - last[2]); this.vx = dx / dt * 16; this.vy = dy / dt * 16; } last = [e.clientX, e.clientY, now];
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) { this.dragging = false; st.classList.remove('drag'); if (performance.now() - (last?.[2] || 0) > 80) this.vx = this.vy = 0; } };
    st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    st.addEventListener('wheel', e => { e.preventDefault(); if (busy) return; this.anim = null; const r = st.getBoundingClientRect(); this.zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  }
}

// ---------- animation helper (Web Animations, ends on the final frame) ----------
function play(el, frames, opts) {
  if (RM) { opts = { ...opts, duration: 1, delay: 0 }; }
  const a = el.animate(frames, { fill: 'both', ...opts });
  return a.finished.then(() => { const f = frames[frames.length - 1]; for (const k in f) if (k !== 'offset' && k !== 'easing') el.style[k] = f[k]; a.cancel(); }).catch(() => {});
}

// ---------- boot ----------
Promise.all([
  fetch('land/data/views.json').then(r => r.json()),
  fetch('apps.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : []).catch(() => []),
  window.Vault ? Vault.resume().catch(() => null) : Promise.resolve(null)
]).then(([v, apps, m]) => {
  V = v; if (m) { priv = m.apps || []; unlocked = true; }
  apps = Array.isArray(apps) ? apps : [];
  const bySlug = Object.fromEntries(apps.map(a => [a.slug, a]));
  towns = ORDER.filter(k => bySlug[k] && V[k]).map(k => ({ k, ...bySlug[k], ...META[k], v: V[k] }));
  extra = apps.filter(a => !META[a.slug]);
  start();
}).catch(() => { $('load').textContent = 'The valley could not load. Please refresh.'; finishIntro(true); });

function start() {
  const hr = new Date().getHours(); $('greet').textContent = 'Good ' + (hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening') + ', Mayank';
  view = new Viewer($('vStage'), $('vWorld'), IW, IH, { homeX: 0.6, homeY: 0.6, homeZ: MOBILE ? 1.0 : 1.06, homeOX: () => sideW() / 2, maxS: 1 });
  vImgs.forEach(im => { im.src = `land/img/overview-${im.dataset.st}-1600.webp`; });
  setDay(dayT);
  view.s = view.minS() * (MOBILE ? 1 : 1.06); view.tx = view.vw / 2 + sideW() / 2 - 0.6 * IW * view.s; view.ty = view.vh / 2 - 0.6 * IH * view.s; view.apply();
  buildUI(); buildPins(); initLife(); sizeCanvases(); requestAnimationFrame(loop);
  addEventListener('resize', () => { view.apply(); reefView && reefView.apply(); sizeCanvases(); if (mode === 'town') placeTown(layers[layerI], false); });
  const ready = vImgs[1].decode().catch(() => {});
  runIntro(ready);
  ready.then(() => { // sharp versions in the background, the current light first
    const order = [1, 2, 0, 3]; let i = 0;
    const next = () => { if (i >= order.length) return; const im = vImgs[order[i++]]; const hi = new Image(); hi.onload = () => { im.src = hi.src; setTimeout(next, 150); }; hi.onerror = next; hi.src = `land/img/overview-${im.dataset.st}-3200.webp`; };
    setTimeout(next, 2600);
    // warm the cache with each town's current light so a click glides at once
    setTimeout(() => towns.forEach(t => { const im = new Image(); im.src = townSrc(t.k, nearState()); }), 4000);
  });
}

// ---------- entry: the clouds part and we drop into the valley ----------
function runIntro(ready) {
  const intro = $('intro'), seen = sessionStorage.getItem('land.seen');
  const quick = RM || seen || !!(window.Designs && Designs.motion && Designs.motion.paused);
  if (!quick) {
    const spots = [['l', -14, 4, 0], ['l', -18, 48, 2], ['r', 52, -6, 1], ['r', 58, 46, 3], ['c', 18, -20, 2], ['c', 22, 62, 0]];
    for (const [cls, x, y, k] of spots) {
      const im = new Image(); im.src = `land/sprites/cloud${k}.webp`; im.className = 'cl ' + cls; im.alt = '';
      im.style.left = x + 'vw'; im.style.top = y + 'vh'; im.style.transitionDelay = rnd(0, .18).toFixed(2) + 's'; intro.insertBefore(im, intro.querySelector('.ttl'));
    }
  }
  requestAnimationFrame(() => requestAnimationFrame(() => intro.classList.remove('t0')));
  let skipped = false;
  const skip = () => { skipped = true; go(); };
  intro.addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true });
  let gone = false;
  const go = () => {
    if (gone) return; gone = true; $('load').remove();
    const fast = quick || skipped;
    if (fast) intro.querySelectorAll('.cl,.mist,.ttl').forEach(e => { e.style.transitionDuration = '.7s'; e.style.transitionDelay = '0s'; });
    intro.classList.add('part');
    document.body.classList.add('dropping'); if (fast) $('valley').style.transitionDuration = '.9s,.7s';
    requestAnimationFrame(() => document.body.classList.remove('drop'));
    setTimeout(() => {
      [...document.querySelectorAll('.pane')].forEach((p, i) => { p.style.transitionDelay = (i * 60) + 'ms'; });
      document.body.classList.remove('pre');
      setTimeout(() => document.querySelectorAll('.pane').forEach(p => { p.style.transitionDelay = ''; }), 900);
    }, fast ? 300 : 1100);
    setTimeout(() => finishIntro(), fast ? 1000 : 2200);
  };
  const t0 = performance.now();
  Promise.race([ready, sleep(7000)]).then(() => sleep(Math.max(0, (quick ? 250 : 1100) - (performance.now() - t0)))).then(go);
}
function finishIntro(fail) {
  const intro = $('intro'); intro.classList.add('done'); document.body.classList.remove('dropping', 'drop', 'pre'); $('valley').style.transitionDuration = '';
  if (!fail) sessionStorage.setItem('land.seen', '1');
  const h = decodeURIComponent(location.hash.slice(1)); const i = towns.findIndex(t => t.k === h);
  if (i >= 0 && !fail) setTimeout(() => enterTown(i), 300);
}

// ---------- sun ----------
function nearState() { const [i, w] = life.stateW; return STATES[w < .5 ? i : i + 1]; }
function setDay(t) {
  dayT = Math.max(0, Math.min(1, t)); let i = 0; while (i < STOPS.length - 2 && dayT > STOPS[i + 1]) i++;
  const w = (dayT - STOPS[i]) / (STOPS[i + 1] - STOPS[i]);
  const op = k => k === i ? 1 : k === i + 1 ? w : 0;
  vImgs.forEach((im, k) => { im.style.opacity = op(k); });
  layers.forEach(L => L.querySelectorAll('.tw img').forEach(im => { const k = STATES.indexOf(im.dataset.st); im.style.opacity = op(k); if (op(k) > 0 && !im.src) im.src = townSrc(L.dataset.k, im.dataset.st); }));
  life.stateW = [i, w]; $('sunLbl').textContent = LABELS[nearState()]; $('sunR').value = Math.round(dayT * 1000);
  life.day = dayT < .76 ? 1 : 1 - (dayT - .76) / .24; life.warm = Math.max(0, 1 - Math.abs(dayT - .38) / .38); life.night = Math.max(0, (dayT - .8) / .2);
}
$('sunR').addEventListener('input', e => { setPlay(false); setDay(e.target.value / 1000); });
function setPlay(on) { playing = on; $('play').textContent = on ? 'Pause' : 'Play day'; $('play').setAttribute('aria-pressed', String(on)); }
$('play').onclick = () => setPlay(!playing);

// ---------- side pane, pins and list ----------
const townSrc = (k, st) => `land/img/t/${k}-${st}.webp`;
const hrefOf = a => a.k && !a.slug ? 'private/?k=' + encodeURIComponent(a.k) : /^https:\/\//.test(a.url || '') ? a.url : encodeURIComponent(a.slug) + '/';
function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

function buildUI() {
  const items = $('items'); items.textContent = '';
  towns.forEach((t, i) => {
    const b = el('button', 'it'); b.setAttribute('role', 'listitem'); b.style.setProperty('--c', t.c);
    const th = el('span', 'th'); th.style.backgroundImage = `url(land/img/t/${t.k}-thumb.webp)`;
    const tx = el('span', 'tx'); tx.append(el('span', 'nm', t.name), el('span', 'tg', `${t.town} · ${t.tag || 'App'}`)); b.append(th, tx);
    b.onclick = () => enterTown(i); b.onmouseenter = () => hot(i, true); b.onmouseleave = () => hot(i, false); b.onfocus = () => hot(i, true); b.onblur = () => hot(i, false);
    t.item = b; items.append(b);
  });
  const plain = (a, isPriv) => {
    const b = el('a', 'it'); b.href = hrefOf(a); if (/^https:/.test(b.getAttribute('href'))) { b.target = '_blank'; b.rel = 'noopener'; }
    b.style.setProperty('--c', isPriv ? '#6b6f76' : '#2f8f4e'); b.setAttribute('role', 'listitem');
    const th = el('span', 'th plain', (a.name || '?').slice(0, 1)); const tx = el('span', 'tx'); tx.append(el('span', 'nm', a.name), el('span', 'tg', isPriv ? 'Private' : (a.tag || 'App') + ' · New plot'));
    b.append(th, tx); if (!isPriv) b.append(el('span', 'new', 'New')); return b;
  };
  if (extra.length) { items.append(el('div', 'grp', 'New, town coming')); extra.forEach(a => items.append(plain(a))); }
  if (unlocked && priv.length) { items.append(el('div', 'grp', 'Private')); priv.forEach(a => items.append(plain({ ...a, slug: null }, true))); }
  buildList(); paintLock();
}
function buildList() {
  const g = $('listG'); g.textContent = ''; let n = 0;
  const card = (a, pic, sub, c, href) => {
    const e = el('a', 'lc'); e.href = href; e.style.setProperty('--c', c); e.style.setProperty('--i', n++);
    if (/^https:/.test(href)) { e.target = '_blank'; e.rel = 'noopener'; }
    const p = el('div', 'pic'); if (pic) p.style.backgroundImage = `url(${pic})`; else p.textContent = (a.name || '?').slice(0, 1);
    e.append(p, el('div', 'n', sub), el('b', null, a.name)); if (a.description) e.append(el('p', null, a.description)); g.append(e);
  };
  towns.forEach(t => card(t, `land/img/t/${t.k}-thumb.webp`, `${t.town} · ${t.tag || 'App'}`, t.c, hrefOf(t)));
  extra.forEach(a => card(a, null, (a.tag || 'App') + ' · New', '#2f8f4e', hrefOf(a)));
  if (unlocked) priv.forEach(a => card(a, null, 'Private', '#6b6f76', 'private/?k=' + encodeURIComponent(a.k)));
  const total = towns.length + extra.length + (unlocked ? priv.length : 0);
  $('listSub').textContent = `${total} ${total === 1 ? 'app' : 'apps'}. Open any of them straight from here.`;
}
function buildPins() {
  const box = $('pins'); box.textContent = '';
  towns.forEach((t, i) => {
    const p = el('div', 'pin'); p.style.setProperty('--c', t.c); p.style.setProperty('--dl', (i * 0.4) + 's');
    const tag = el('button', 'tag'); const ic = el('i', null, t.g); tag.append(ic, el('span', null, t.name), el('small', null, t.town)); tag.setAttribute('aria-label', `Visit ${t.name}, the ${t.town.toLowerCase()}`);
    tag.onclick = () => enterTown(i); tag.onmouseenter = () => hot(i, true); tag.onmouseleave = () => hot(i, false);
    p.append(el('span', 'ln'), el('span', 'gd'), tag); t.pin = p; box.append(p);
  });
}
function hot(i, on) { const t = towns[i]; if (!t) return; t.pin.classList.toggle('hot', on); t.item.classList.toggle('hot', on); }
function placePins() {
  towns.forEach(t => {
    const [nx, ny] = V.overview.tops[t.k]; const [x, y] = view.toScreen(nx, ny);
    const on = x > sideW() - 6 && y > 66 && x < view.vw + 10 && y < view.vh + 60;
    t.pin.style.opacity = on ? '' : '0'; t.pin.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    const tw = t.tw || (t.tw = t.pin.querySelector('.tag').offsetWidth || 120); const minX = sideW() + 8 + tw / 2, maxX = view.vw - 8 - tw / 2;
    const dx = Math.round(Math.max(0, minX - x) - Math.max(0, x - maxX)); if (dx !== t.dx) { t.dx = dx; t.pin.style.setProperty('--dx', dx + 'px'); }
  });
}

// ---------- towns: glide in, crossfade between, glide out ----------
function fillLayer(L, t) {
  L.dataset.k = t.k; L.style.setProperty('--c', t.c); const tw = L.querySelector('.tw'); tw.textContent = '';
  const near = nearState();
  STATES.forEach(st => { const im = el('img'); im.dataset.st = st; im.alt = st === 'noon' ? `${t.name}: ${t.town.toLowerCase()} close up` : ''; if (st === near) im.src = townSrc(t.k, st); tw.append(im); });
  (t.v.arts || []).forEach(([label, [ax, ay]], j) => {
    const a = el('span', 'art'); a.dataset.x = ax; a.dataset.y = Math.max(0.07, ay); a.append(el('i', null, String(j + 1)), document.createTextNode(label)); tw.append(a);
  });
  L.classList.remove('ready'); setDay(dayT); placeTown(L, true);
  return tw.querySelector(`img[data-st="${near}"]`);
}
function placeTown(L, reset) {
  const vw = L.clientWidth, vh = L.clientHeight, tw = L.querySelector('.tw'); const t = towns.find(x => x.k === L.dataset.k); if (!t) return;
  const sc = MOBILE ? Math.max(vw / TW, vh * 0.68 / TH) * 1.04 : Math.max(vw / TW, vh / TH) * 1.07, W = TW * sc, H = TH * sc;
  const [cx, cy] = t.v.towns[t.k]; const wantX = sideW() + (vw - sideW()) / 2, wantY = vh * (MOBILE ? 0.3 : 0.5);
  if (MOBILE) L.style.backgroundImage = `url(${townSrc(t.k, 'noon')})`;
  L._base = { W, H, x: Math.min(0, Math.max(vw - W, wantX - cx * W)), y: Math.min(0, Math.max(vh - H, wantY - cy * H)), vw, vh };
  if (reset) L._par = { x: 0, y: 0, tx: 0, ty: 0 };
  tw.style.width = W + 'px'; tw.style.height = H + 'px';
  // keep tags on screen, clear of the side pane, and apart from each other
  const b0 = L._base, placed = [];
  tw.querySelectorAll('.art').forEach(a => {
    const w = a.offsetWidth || a.textContent.length * 6.6 + 40;
    let x = Math.min(Math.max(a.dataset.x * W, -b0.x + sideW() + w / 2 + 16), -b0.x + vw - w / 2 - 16);
    let y = Math.min(Math.max(a.dataset.y * H, -b0.y + (MOBILE ? 60 : 64)), -b0.y + vh - (MOBILE ? 260 : 90));
    for (let n = 0; n < 4; n++) { const hit = placed.find(q => Math.abs(q.x - x) < (q.w + w) / 2 + 8 && Math.abs(q.y - y) < 34); if (!hit) break; y = hit.y + 36; }
    placed.push({ x, y, w }); a.style.left = x + 'px'; a.style.top = y + 'px';
  });
  moveTown(L);
}
function moveTown(L) {
  const b = L._base, p = L._par; if (!b) return;
  const x = Math.min(0, Math.max(b.vw - b.W, b.x + p.x)), y = Math.min(0, Math.max(Math.min(0, b.vh - b.H), b.y + p.y));
  const y2 = b.vh > b.H ? 0 : y; L._pos = [x, y2]; L.querySelector('.tw').style.transform = `translate3d(${x.toFixed(2)}px,${y2.toFixed(2)}px,0)`;
}
function showTownPane(t, i) {
  const tv = $('svTown'), vv = $('svValley');
  const swap = () => {
    $('side').style.setProperty('--c', t.c); tv.style.setProperty('--c', t.c);
    $('tBadge').querySelector('span').textContent = `${t.town} · ${t.tag || 'App'}`; $('tName').textContent = t.name; $('tDesc').textContent = t.description || '';
    const ul = $('tArts'); ul.textContent = '';
    (t.v.arts || []).forEach(([label], j) => { const li = el('li'); li.append(el('i', null, String(j + 1)), document.createTextNode(label)); li.onmouseenter = () => artHot(j, true); li.onmouseleave = () => artHot(j, false); ul.append(li); });
    const go = $('tGo'); go.href = hrefOf(t); if (/^https:/.test(go.getAttribute('href'))) { go.target = '_blank'; go.rel = 'noopener'; } else { go.removeAttribute('target'); }
    const p = towns[(i - 1 + towns.length) % towns.length], n = towns[(i + 1) % towns.length];
    $('tPrev').textContent = '← ' + p.town; $('tNext').textContent = n.town + ' →'; $('tCount').textContent = `${i + 1} / ${towns.length}`;
  };
  if (!tv.classList.contains('hide')) { play(tv, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(4px)' }], { duration: 160, easing: EASE }).then(() => { swap(); tv.style.opacity = ''; tv.style.transform = ''; play(tv, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE }).then(() => { tv.style.opacity = ''; tv.style.transform = ''; }); }); }
  else { swap(); vv.classList.add('hide'); tv.classList.remove('hide'); }
}
function artHot(j, on) { const a = layers[layerI].querySelectorAll('.art')[j]; if (a) a.classList.toggle('hot', on); }
const decodeOr = (im, ms) => Promise.race([im && im.decode ? im.decode().catch(() => {}) : Promise.resolve(), sleep(ms)]);

async function enterTown(i) {
  if (busy || !towns[i] || (mode === 'town' && i === cur)) return;
  if ($('list').classList.contains('on')) toggleList(false);
  if (mode === 'reef') setMode('valley', true);
  busy = true; setPlay(false);
  const t = towns[i], fromTown = mode === 'town', old = layers[layerI];
  layerI = fromTown ? 1 - layerI : layerI; const L = layers[layerI];
  const first = fillLayer(L, t);
  history.replaceState(null, '', '#' + t.k);
  showTownPane(t, i); document.body.classList.add('intown'); document.body.classList.remove('menu');
  cur = i; mode = 'town'; setRail();
  if (!fromTown) {
    const [nx, ny] = V.overview.towns[t.k];
    const fly = view.flyTo(nx, ny, view.s * 2.6, sideW() / 2, 0, 1150);
    await Promise.all([decodeOr(first, 1800), sleep(480)]);
    setTimeout(() => $('valley').classList.add('soft'), 250);
    L.classList.add('on'); L.style.opacity = 0;
    await play(L, [{ opacity: 0, transform: 'scale(1.16)', filter: 'blur(12px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }], { duration: 950, easing: EASE });
    await fly; $('valley').classList.add('off');
  } else {
    await decodeOr(first, 1500);
    L.classList.add('on'); L.style.opacity = 0;
    const out = play(old, [{ opacity: 1, transform: 'translateX(0)', filter: 'blur(0px)' }, { opacity: 0, transform: 'translateX(-2.5%)', filter: 'blur(4px)' }], { duration: 520, easing: MOVE });
    await play(L, [{ opacity: 0, transform: 'translateX(2.5%)', filter: 'blur(4px)' }, { opacity: 1, transform: 'translateX(0)', filter: 'blur(0px)' }], { duration: 620, delay: 60, easing: EASE });
    await out; old.classList.remove('on', 'ready');
  }
  L.querySelectorAll('.art').forEach((a, j) => { a.style.transitionDelay = (j * 70) + 'ms'; });
  L.classList.add('ready'); busy = false;
  setTimeout(() => L.querySelectorAll('.art').forEach(a => { a.style.transitionDelay = ''; }), 800);
  // the other lights of this town, quietly
  setTimeout(() => L.querySelectorAll('.tw img').forEach(im => { if (!im.src) im.src = townSrc(t.k, im.dataset.st); }), 600);
}
async function leaveTown() {
  if (busy || mode !== 'town') return; busy = true;
  const L = layers[layerI]; history.replaceState(null, '', location.pathname + location.search);
  $('valley').classList.remove('off');
  L.classList.remove('ready');
  const tv = $('svTown'), vv = $('svValley'); tv.classList.add('hide'); vv.classList.remove('hide');
  document.body.classList.remove('intown'); mode = 'valley'; setRail();
  requestAnimationFrame(() => $('valley').classList.remove('soft'));
  const fly = view.home(1100);
  await play(L, [{ opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }, { opacity: 0, transform: 'scale(1.1)', filter: 'blur(10px)' }], { duration: 650, easing: EASE });
  L.classList.remove('on'); await fly; busy = false; const t = towns[cur]; cur = -1; if (t) t.item.focus({ preventScroll: true });
}
$('back').onclick = leaveTown;
$('tPrev').onclick = () => enterTown((cur - 1 + towns.length) % towns.length);
$('tNext').onclick = () => enterTown((cur + 1) % towns.length);

// pointer parallax in a town: the scene leans a few pixels toward the pointer, on a soft spring
addEventListener('pointermove', e => {
  if (mode !== 'town' || RM || e.pointerType !== 'mouse') return; const L = layers[layerI]; if (!L._par) return;
  L._par.tx = -(e.clientX / innerWidth - 0.5) * 22; L._par.ty = -(e.clientY / innerHeight - 0.5) * 14;
});

// ---------- modes, rail, list, keys ----------
function setRail() {
  $('nValley').classList.toggle('on', mode !== 'reef'); $('nReef').classList.toggle('on', mode === 'reef');
  const r = mode === 'reef'; $('tValley').classList.toggle('on', !r); $('tReef').classList.toggle('on', r);
  $('tValley').setAttribute('aria-selected', String(!r)); $('tReef').setAttribute('aria-selected', String(r)); moveKnob();
}
function moveKnob() { const on = mode === 'reef' ? $('tReef') : $('tValley'); const k = $('knob'); k.style.width = on.offsetWidth + 'px'; k.style.transform = `translateX(${on.offsetLeft - 4}px)`; }
async function setMode(m, instant) {
  if (m === 'valley' && mode === 'town') return leaveTown();
  if (m === mode) return;
  if (mode === 'town') { await leaveTown(); }
  mode = m; document.body.classList.toggle('reef', m === 'reef'); setRail();
  if (m === 'reef' && !reefView) initReef();
}
$('nValley').onclick = () => setMode('valley'); $('tValley').onclick = () => setMode('valley');
$('nReef').onclick = () => setMode('reef'); $('tReef').onclick = () => setMode('reef');
function toggleList(on) {
  const l = $('list'); l.classList.toggle('on', on); l.setAttribute('aria-hidden', String(!on)); $('nList').classList.toggle('on', on);
  if (on) $('listX').focus({ preventScroll: true });
}
$('nList').onclick = () => toggleList(!$('list').classList.contains('on')); $('listX').onclick = () => toggleList(false);
$('menu').onclick = () => document.body.classList.toggle('menu');
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') { if ($('list').classList.contains('on')) toggleList(false); else if (mode === 'town') leaveTown(); else if (mode === 'reef') setMode('valley'); }
  else if (e.key === 'l' || e.key === 'L') toggleList(!$('list').classList.contains('on'));
  else if (mode === 'town' && e.key === 'ArrowRight') $('tNext').click();
  else if (mode === 'town' && e.key === 'ArrowLeft') $('tPrev').click();
});

// private apps: same vault as before, nothing secret lives in this page
const lockBtn = $('lock');
function paintLock() {
  if (!lockBtn || !window.Vault) return; lockBtn.hidden = false;
  const label = unlocked ? 'Lock private apps' : 'Private apps';
  lockBtn.toggleAttribute('data-on', unlocked); lockBtn.setAttribute('aria-label', label); lockBtn.setAttribute('aria-pressed', String(unlocked)); lockBtn.dataset.tip = label;
}
if (lockBtn && window.Vault) lockBtn.onclick = () => {
  if (unlocked) { Vault.lock(); unlocked = false; priv = []; buildUI(); return; }
  Vault.ask().then(m => { if (!m) return; priv = m.apps || []; unlocked = true; buildUI(); });
};

// ---------- living touches (kept few on purpose) ----------
const sprite = src => { const im = new Image(); im.src = src; return im; };
const BOATS = [0, 45, 90, 135, 180, 225, 270, 315].map(a => sprite(`land/sprites/boat_${a}.webp`));
const CLOUDS = [0, 1, 2, 3].map(k => sprite(`land/sprites/cloud${k}.webp`));
const FISH = [0, 1, 2, 3, 4].map(k => sprite(`land/sprites/fish${k}.webp`));
const cvs = { v: $('vLife'), r: $('rLife'), a: layers[0].querySelector('canvas'), b: layers[1].querySelector('canvas') };
function sizeCanvases() { for (const c of Object.values(cvs)) { c.width = Math.round(c.clientWidth * DPR); c.height = Math.round(c.clientHeight * DPR); } }
function spr(g, im, x, y, size, ay = .5) { const r = im.naturalWidth / im.naturalHeight; const w = r >= 1 ? size : size * r, h = r >= 1 ? size / r : size; g.drawImage(im, x - w / 2, y - h * ay, w, h); }
function plen(P) { let L = 0; const seg = []; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot((P[i + 1][0] - P[i][0]) * IW, (P[i + 1][1] - P[i][1]) * IH); seg.push(l); L += l; } return { L, seg }; }
function along(P, m, d) { d = ((d % m.L) + m.L) % m.L; let i = 0; while (i < m.seg.length - 1 && d > m.seg[i]) { d -= m.seg[i]; i++; } const f = m.seg[i] ? d / m.seg[i] : 0, a = P[i], b = P[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2((b[1] - a[1]) * IH, (b[0] - a[0]) * IW)]; }
// a soft dark blob, drawn once, for drifting cloud shadows
const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(18,34,30,1)'); gr.addColorStop(.55, 'rgba(18,34,30,.55)'); gr.addColorStop(1, 'rgba(18,34,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return c; })();
const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,140,1)'); gr.addColorStop(.35, 'rgba(255,190,110,.45)'); gr.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c; })();
const tintCache = new Map();
function tinted(im, col) {
  const key = im.src + (col ? col[0] : ''); if (tintCache.has(key)) return tintCache.get(key); if (!im.complete || !im.naturalWidth) return im;
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.filter = 'brightness(1.12)'; g.drawImage(im, 0, 0); g.filter = 'none';
  if (col) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = col[1]; g.fillStyle = col[0]; g.fillRect(0, 0, c.width, c.height); }
  tintCache.set(key, c); return c;
}
const CLOUD_TINT = { rise: ['#ffc9a8', .3], noon: null, set: ['#ffb07a', .32], dusk: ['#5d6a9c', .55] };
let boats = [], sparks = [], waterPts = [], gobos = [], skyClouds = [], smoke = [], birds = [];
function initLife() {
  const O = V.overview;
  O.boats.slice(0, 2).forEach((P, i) => { const full = P.concat(P.slice().reverse().slice(1)); const r = { P: full, m: plen(full) }; boats.push({ r, d: Math.random() * r.m.L, v: rnd(8, 12) }); });
  for (let i = 0; i < 3; i++) gobos.push({ x: rnd(0, 1), y: rnd(.25, .85), w: rnd(.22, .34), v: rnd(.0018, .003) });
  for (let i = 0; i < (MOBILE ? 1 : 2); i++) skyClouds.push({ x: rnd(.1, .9), y: rnd(.18, .55), w: rnd(.08, .11), v: rnd(.0016, .0028), k: i + 1 });
  for (let f = 0; f < 5; f++) birds.push({ off: f, ph: Math.random() * 6 });
  const m = new Image(); m.onload = () => {
    const c = document.createElement('canvas'), w = 400, h = Math.round(400 * m.height / m.width); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(m, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data;
    for (let t = 0; t < 20000 && waterPts.length < 2500; t++) { const x = Math.floor(Math.random() * w), y = Math.floor(Math.random() * h); if (px[(y * w + x) * 4 + 3] > 200 && px[(y * w + x) * 4] > 128) waterPts.push([x / w, y / h]); }
    for (let i = 0; i < (MOBILE ? 90 : 170) && waterPts.length; i++) sparks.push({ p: waterPts[Math.floor(Math.random() * waterPts.length)], ph: Math.random() * 6.28, sp: rnd(.6, 1.4) });
  }; m.src = 'land/data/mask.png';
}
// smoke puffs from chimneys: a slow, soft column that leans with the wind
function smokeAt(g, key, x, y, k, t, a0) {
  for (let j = 0; j < 6; j++) {
    const ph = ((t * 0.16 + j / 6 + (key % 7) * 0.13) % 1);
    const px = x + ph * 22 * k + Math.sin(t * .7 + j + key) * 2 * k, py = y - ph * 38 * k, r = (3 + ph * 9) * k;
    g.globalAlpha = a0 * (1 - ph) * Math.min(1, ph * 6); g.beginPath(); g.arc(px, py, r, 0, 6.283); g.fill();
  }
  g.globalAlpha = 1;
}
function blades(g, x, y, L, t, sp) {
  const one = (a0, alpha, sh) => { g.save(); g.translate(x, y); g.rotate(a0); g.globalAlpha = alpha; g.fillStyle = '#f7f5ef'; if (sh) { g.shadowColor = 'rgba(0,0,0,.18)'; g.shadowBlur = 3; }
    for (let i = 0; i < 3; i++) { g.rotate(2.0944); g.beginPath(); g.moveTo(-L * .05, 0); g.quadraticCurveTo(-L * .09, -L * .55, 0, -L); g.quadraticCurveTo(L * .05, -L * .5, L * .05, 0); g.fill(); } g.restore(); };
  // motion blur: the blade smeared back along its sweep
  if (sp) for (let j = 4; j >= 1; j--) one(t * sp - j * 0.07, 0.12, false);
  one(t * sp, 1, true); g.globalAlpha = 1;
  g.fillStyle = '#e6e2d8'; g.beginPath(); g.arc(x, y, L * .08, 0, 6.283); g.fill();
}
function fx(g, F, map, k, t, unitPx) {
  // chimney smoke
  g.fillStyle = life.night > .3 ? 'rgba(200,205,220,1)' : 'rgba(250,250,246,1)';
  (F.chimney || []).forEach((p, i) => { const [x, y] = map(p[0], p[1]); smokeAt(g, i, x, y, k, t, .32); });
  // radio mast: call waves
  (F.mast || []).forEach(p => { const [x, y] = map(p[0], p[1]); g.strokeStyle = '#ff7aa3'; g.lineWidth = Math.max(1, 1.4 * k);
    for (let j = 0; j < 3; j++) { const ph = ((t * .45 + j / 3) % 1); g.globalAlpha = (1 - ph) * .75; g.beginPath(); g.ellipse(x, y, (6 + ph * 34) * k, (3 + ph * 15) * k, 0, 0, 6.283); g.stroke(); } g.globalAlpha = 1; });
  // lamps and the lighthouse at dusk
  if (life.night > .02) {
    g.globalCompositeOperation = 'lighter';
    (F.lamp || []).forEach(p => { const [x, y] = map(p[0], p[1]); const s = 60 * k; g.globalAlpha = life.night * .9; g.drawImage(glow, x - s / 2, y - s / 2, s, s); });
    (F.beam || []).forEach(p => { const [x, y] = map(p[0], p[1]); const a = t * .7, L = 260 * k; g.globalAlpha = life.night * .5;
      const gr = g.createRadialGradient(x, y, 0, x, y, L); gr.addColorStop(0, 'rgba(255,236,170,.9)'); gr.addColorStop(1, 'rgba(255,236,170,0)'); g.fillStyle = gr;
      for (const off of [0, Math.PI]) { const aa = a + off; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(aa - .09) * L, y + Math.sin(aa - .09) * L * .45); g.lineTo(x + Math.cos(aa + .09) * L, y + Math.sin(aa + .09) * L * .45); g.closePath(); g.fill(); } });
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
}
const motes = []; for (let i = 0; i < (MOBILE ? 22 : 46); i++) motes.push({ x: Math.random(), y: Math.random(), z: Math.random(), ph: Math.random() * 6.283, s: rnd(.5, 1) });
const flies = []; for (let i = 0; i < (MOBILE ? 18 : 34); i++) flies.push({ x: Math.random(), y: rnd(.35, .95), ph: Math.random() * 6.283, sp: rnd(.4, 1) });
function particles(g, w, h, t, dt, near) {
  if (RM) return;
  // pollen and dust catching the light, a few large ones soft and out of focus
  const warm = life.night > .2 ? 0 : life.day;
  if (warm > .05) for (const m of motes) {
    m.x += (0.006 + m.z * .01) * dt * (near ? 1.4 : 1); m.y += Math.sin(t * .4 + m.ph) * .0006 - .002 * dt; if (m.x > 1.05) { m.x = -.05; m.y = Math.random(); } if (m.y < -.05) m.y = 1.05;
    const big = near && m.z > .82, r = big ? 5 + m.z * 6 : .8 + m.z * 1.6, a = (big ? .16 : .55) * warm * (.55 + .45 * Math.sin(t * 1.3 + m.ph));
    g.globalAlpha = a; g.fillStyle = life.warm < .6 ? '#ffe2b0' : '#fffbea'; g.beginPath(); g.arc(m.x * w, m.y * h, r, 0, 6.283); g.fill();
  }
  // fireflies at dusk
  if (life.night > .05) { g.globalCompositeOperation = 'lighter';
    for (const f of flies) { f.x += Math.sin(t * f.sp + f.ph) * .0004; f.y += Math.cos(t * f.sp * 1.3 + f.ph) * .0003; const blink = Math.max(0, Math.sin(t * 2.2 * f.sp + f.ph * 3)) ** 3;
      const s = (near ? 34 : 18) * (.6 + .4 * blink); g.globalAlpha = life.night * blink * .8; g.drawImage(glowG, f.x * w - s / 2, f.y * h - s / 2, s, s); }
    g.globalCompositeOperation = 'source-over'; }
  g.globalAlpha = 1;
}
const glowG = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(240,255,170,1)'); gr.addColorStop(.25, 'rgba(210,255,120,.5)'); gr.addColorStop(1, 'rgba(200,255,100,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; })();
let last = performance.now();
function drawValley(t, dt) {
  const c = cvs.v, g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, c.width, c.height);
  const s = view.s, k = s * IW / 1800, O = V.overview, map = (x, y) => view.toScreen(x, y);
  const vis = (x, y, m = 80) => x > -m && y > -m && x < view.vw + m && y < view.vh + m;
  // cloud shadows sliding over the land (the light does the work, not more objects)
  if (life.day > .05) { g.globalCompositeOperation = 'multiply'; for (const b of gobos) { if (!RM) b.x += b.v * dt * .04; if (b.x > 1.25) { b.x = -.25; b.y = rnd(.25, .85); } const [x, y] = map(b.x, b.y); const w = b.w * IW * s, h = w * .55; g.globalAlpha = .16 * life.day; g.drawImage(blob, x - w / 2, y - h / 2, w, h); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  // water glints
  if (sparks.length && life.day > .05) { g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (const sp of sparks) { const a = Math.max(0, Math.sin(t * sp.sp + sp.ph)); if (a < .25) { if (a === 0 && Math.random() < .01) sp.p = waterPts[Math.floor(Math.random() * waterPts.length)]; continue; } const [x, y] = map(sp.p[0], sp.p[1]); if (!vis(x, y)) continue; g.globalAlpha = a * .5 * life.day; g.lineWidth = Math.max(1, k); const L = 4.5 * k; g.beginPath(); g.moveTo(x - L, y); g.lineTo(x + L, y); g.stroke(); }
    g.globalAlpha = 1; }
  // two boats
  for (const b of boats) { if (!RM) b.d += b.v * dt; const [nx, ny, ang] = along(b.r.P, b.r.m, b.d); const [x, y] = map(nx, ny); if (!vis(x, y)) continue;
    const deg = ((-ang * 180 / Math.PI) % 360 + 360) % 360, im = BOATS[Math.round(deg / 45) % 8];
    g.globalAlpha = .45; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, 1.1 * k);
    for (let w = 1; w <= 3; w++) { g.beginPath(); g.arc(x - Math.cos(ang) * w * 7 * k, y - Math.sin(ang) * w * 7 * k + 4 * k, w * 3 * k, ang + Math.PI / 2 + .6, ang + Math.PI * 1.5 - .6); g.stroke(); }
    if (im.complete && im.naturalWidth) {
      const sz = 36 * k, wob = Math.sin(t * 3 + b.d * .01) * .6 * k;
      // reflection: the boat mirrored in the water, a little wobbly and faded
      g.save(); g.translate(x + wob, y + 1.5 * k); g.scale(1, -0.55); g.globalAlpha = .22 * (life.night > .3 ? .5 : 1); spr(g, im, 0, 0, sz, .82); g.restore();
      // motion blur: two faint copies trailing behind
      g.filter = life.night > .3 ? 'brightness(.6)' : 'none';
      for (const [f, a] of [[1.6, .1], [0.8, .2]]) { g.globalAlpha = a; spr(g, im, x - Math.cos(ang) * f * k, y - Math.sin(ang) * f * k, sz, .82); }
      g.globalAlpha = 1; spr(g, im, x, y, sz, .82); g.filter = 'none';
    } }
  // turbines and the windmill
  (O.turbines || []).forEach(p => { const [x, y] = map(p[0], p[1]); if (vis(x, y)) blades(g, x, y, O.unit * IW * s * .75, t, RM ? 0 : 1.6); });
  fx(g, O.fx, map, k, t);
  // birds: one small flock gliding a wide loop
  if (life.day > .2) { g.strokeStyle = 'rgba(40,46,44,.7)'; g.lineWidth = Math.max(1, k); g.lineCap = 'round';
    const a = t * .035; for (const b of birds) { const nx = .55 + Math.cos(a) * .22 + (b.off % 3) * .006, ny = .3 + Math.sin(a) * .08 + Math.floor(b.off / 3) * .008 + (b.off % 2) * .004; const [x, y] = map(nx, ny); const fl = Math.sin(t * 8 + b.ph) * 2.6 * k, L = 4.5 * k;
      g.beginPath(); g.moveTo(x - L, y - fl); g.quadraticCurveTo(x - L * .4, y - k, x, y); g.quadraticCurveTo(x + L * .4, y - k, x + L, y - fl); g.stroke(); } }
  // a couple of clay clouds, fading out as you zoom in
  const cA = Math.max(0, Math.min(1, (view.minS() * 1.5 - s) / (view.minS() * .4)));
  for (const cl of skyClouds) { if (!RM) cl.x += cl.v * dt * .02; if (cl.x > 1.15) { cl.x = -.15; cl.y = rnd(.18, .55); } const im = CLOUDS[cl.k]; if (!im.complete || !im.naturalWidth || cA <= 0) continue;
    const w = cl.w * IW * s, h = w * im.naturalHeight / im.naturalWidth; const [x, y] = map(cl.x, cl.y);
    g.globalAlpha = .14 * life.day * cA; g.drawImage(blob, x - w * .35, y + h * .8, w * 1.1, h * .5); g.globalAlpha = .96 * cA; g.drawImage(tinted(im, CLOUD_TINT[nearState()]), x - w / 2, y - h / 2, w, h); g.globalAlpha = 1; }
  particles(g, view.vw, view.vh, t, dt, false);
}
function drawTown(L, c, t, dt) {
  const g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, c.width, c.height);
  const T = towns.find(x => x.k === L.dataset.k); if (!T || !L._base) return;
  const p = L._par; p.x += (p.tx - p.x) * .06; p.y += (p.ty - p.y) * .06; moveTown(L);
  const { W, H } = L._base, [ox, oy] = L._pos, map = (x, y) => [ox + x * W, oy + y * H], k = W / 1800 * 1.6;
  if (life.day > .05) { g.globalCompositeOperation = 'multiply'; for (const b of gobos) { const [x, y] = map((b.x * 1.6) % 1.4 - .2, b.y * .9); const w = b.w * 2.2 * W, h = w * .5; g.globalAlpha = .12 * life.day; g.drawImage(blob, x - w / 2, y - h / 2, w, h); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  (T.v.turbines || []).forEach(q => { const [x, y] = map(q[0], q[1]); blades(g, x, y, T.v.unit * W * .75, t, RM ? 0 : 1.6); });
  fx(g, T.v.fx, map, k, t);
  particles(g, L.clientWidth, L.clientHeight, t, dt, true);
}
// ---------- reef ----------
let fish = [], bubbles = [];
function initReef() {
  const im = $('reefImg'); im.src = 'land/img/reef-1800.webp';
  reefView = new Viewer($('rStage'), $('rWorld'), 3200, 2000, { maxS: 1 });
  reefView.s = reefView.minS() * 1.05; reefView.tx = (reefView.vw - 3200 * reefView.s) / 2; reefView.ty = (reefView.vh - 2000 * reefView.s) / 2; reefView.apply();
  const hi = new Image(); hi.onload = () => { im.src = hi.src; }; hi.src = 'land/img/reef-3200.webp';
  for (let i = 0; i < (MOBILE ? 16 : 26); i++) fish.push({ x: Math.random(), y: rnd(.12, .7), v: rnd(.012, .03) * (Math.random() < .5 ? 1 : -1), k: i % 5, s: rnd(.6, 1.3), ph: Math.random() * 6 });
  for (let i = 0; i < 30; i++) bubbles.push({ x: Math.random(), y: Math.random(), v: rnd(.02, .05), r: rnd(2, 5) });
}
function drawReef(t, dt) {
  const c = cvs.r, g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, c.width, c.height);
  const k = reefView.s * 3200 / 1800;
  for (const f of fish) { if (!RM) f.x += f.v * dt * .5; if (f.x > 1.1) f.x = -.1; if (f.x < -.1) f.x = 1.1; const im = FISH[f.k]; if (!im.complete || !im.naturalWidth) continue;
    const [x, y] = reefView.toScreen(f.x, f.y + Math.sin(t * 1.2 + f.ph) * .006); g.save(); g.translate(x, y); if (f.v < 0) g.scale(-1, 1); g.rotate(Math.sin(t * 6 + f.ph) * .06); spr(g, im, 0, 0, 60 * k * f.s); g.restore(); }
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.2;
  for (const b of bubbles) { if (!RM) b.y -= b.v * dt * .4; if (b.y < -.05) { b.y = 1.05; b.x = Math.random(); } const [x, y] = reefView.toScreen(b.x + Math.sin(t + b.r) * .004, b.y); g.beginPath(); g.arc(x, y, b.r * k, 0, 6.283); g.stroke(); }
}
// ---------- loop ----------
function loop(now) {
  now = window.Designs && Designs.motion ? Designs.motion.time(now) : now; // stands still while motion is paused
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; const t = now / 1000;
  if (playing && !RM) { let d = dayT + dt / 40; if (d > 1) d = 0; setDay(d); }
  const s0 = view.s; view.tick(); if (reefView) reefView.tick();
  if (!RM) { const v = Math.abs(Math.log(view.s / s0)) / Math.max(dt, .008); const mb = Math.min(2.2, v * 1.6); if (Math.abs(mb - (view._mb || 0)) > .05) { view._mb = mb; $('vWorld').style.filter = mb > .1 ? `blur(${mb.toFixed(2)}px)` : ''; } }
  if (mode === 'reef') { if (reefView) drawReef(t, dt); }
  else {
    if (!$('valley').classList.contains('off')) { placePins(); drawValley(t, dt); }
    layers.forEach((L, i) => { if (L.classList.contains('on')) drawTown(L, i ? cvs.b : cvs.a, t, dt); });
  }
  requestAnimationFrame(loop);
}
window.__land = { enterTown, leaveTown, setDay, setMode, get view() { return view; }, get mode() { return mode; } };
