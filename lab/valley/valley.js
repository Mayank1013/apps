// Valley of apps: a path-traced clay world with deep zoom, a sun bar and light animated life on top.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOBILE = matchMedia('(max-width: 820px)').matches;
const BASE = 'https://mayank1013.github.io/apps/';
const APPS = [
  { k: 'complaints-snapshot', n: 'Complaints Snapshot', t: 'Prototype', town: 'Town hall', c: '#2f7de1', g: 'C', d: 'Case workspace prototype for the SRO team.', w: 'The glass-domed town hall in the heart of the valley.' },
  { k: 'complaint-predictor', n: 'Complaint Predictor', t: 'Prototype', town: 'Observatory', c: '#e39a12', g: 'P', d: 'Complaint predictor and forecaster for servicing.', w: 'The hilltop observatory, with wind turbines beside it.' },
  { k: 'vrm-concept', n: 'VRM concept', t: 'Concept', town: 'Lighthouse harbour', c: '#e03a33', g: 'V', d: 'Interactive vision of the Virtual Relationship Manager.', w: 'The harbour island under the red lighthouse.' },
  { k: 'hdfc-life-vrm', n: 'HDFC Life VRM', t: 'Concept', town: 'Market village', c: '#7a9a12', g: 'H', d: 'First version of the VRM vision experience.', w: 'The market village across the river, with its striped stalls.' },
  { k: 'variable-pcvc', n: 'Variable PCVC', t: 'Concept', town: 'Radio station', c: '#d14f7a', g: 'R', d: 'Conversational verification call, as a click-through deck.', w: 'The radio mast on the eastern ridge.' },
  { k: 'agent-quality-score', n: 'Agent quality score', t: 'Concept', town: 'Arena', c: '#4a7fe0', g: 'A', d: 'Agent quality score and new business controls.', w: 'The arena in the western meadows.' },
  { k: 'download', n: 'Download', t: 'Files', town: 'Port', c: '#2f9a72', g: 'D', d: 'Files made by Claude, ready to download.', w: 'The port on the south coast, with its warehouses and crates.' },
  { k: 'hello', n: 'Hello', t: 'Test', town: 'Farmstead', c: '#2f7a5f', g: 'F', d: 'Test app that proves the publish pipeline works.', w: 'The farmstead by the fields, with its windmill.' },
];
const STATES = ['rise', 'noon', 'set', 'dusk'];
const STOPS = [0, 0.38, 0.76, 1];
const LABELS = { rise: 'Sunrise', noon: 'Noon', set: 'Sunset', dusk: 'Dusk' };

// ---------- pan / zoom viewer ----------
class Viewer {
  constructor(stage, world, iw, ih, opts = {}) {
    Object.assign(this, { stage, world, iw, ih, s: 1, tx: 0, ty: 0, vx: 0, vy: 0, anim: null, opts, changed: true });
    world.style.width = iw + 'px'; world.style.height = ih + 'px';
    this.bind(); this.resize();
  }
  get vw() { return this.stage.clientWidth; } get vh() { return this.stage.clientHeight; }
  minS() { return Math.max(this.vw / this.iw, this.vh / this.ih) * (this.opts.minPad || 1); }
  maxS() { return this.opts.maxS || 1.25; }
  clamp() {
    this.s = Math.min(this.maxS(), Math.max(this.minS(), this.s));
    const w = this.iw * this.s, h = this.ih * this.s;
    this.tx = Math.min(0, Math.max(this.vw - w, this.tx)); this.ty = Math.min(0, Math.max(this.vh - h, this.ty));
  }
  apply() { this.clamp(); this.world.style.transform = `translate3d(${this.tx}px,${this.ty}px,0) scale(${this.s})`; this.changed = true; }
  resize() { this.apply(); }
  zoomAt(f, cx, cy) { const s0 = this.s; this.s = Math.min(this.maxS(), Math.max(this.minS(), this.s * f)); const k = this.s / s0; this.tx = cx - (cx - this.tx) * k; this.ty = cy - (cy - this.ty) * k; this.apply(); }
  toScreen(nx, ny) { return [this.tx + nx * this.iw * this.s, this.ty + ny * this.ih * this.s]; }
  flyTo(nx, ny, s, ox = 0, oy = 0, dur = 1100) {
    const from = { s: this.s, tx: this.tx, ty: this.ty }; s = Math.min(this.maxS(), Math.max(this.minS(), s));
    const tx = this.vw / 2 + ox - nx * this.iw * s, ty = this.vh / 2 + oy - ny * this.ih * s;
    this.anim = { t0: performance.now(), dur: RM ? 1 : dur, from, to: { s, tx, ty } };
  }
  fit(dur) { const s = this.minS() * (this.opts.homeZ || 1); this.flyTo(this.opts.homeX ?? 0.5, this.opts.homeY ?? 0.5, s, this.opts.homeOX || 0, 0, dur); }
  tick() {
    if (this.anim) {
      const a = this.anim, k = Math.min(1, (performance.now() - a.t0) / a.dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      // zoom in log space for an even feel
      this.s = Math.exp(Math.log(a.from.s) + (Math.log(a.to.s) - Math.log(a.from.s)) * e);
      this.tx = a.from.tx + (a.to.tx - a.from.tx) * e; this.ty = a.from.ty + (a.to.ty - a.from.ty) * e;
      this.apply(); if (k >= 1) this.anim = null;
    } else if (Math.abs(this.vx) + Math.abs(this.vy) > 0.05 && !this.dragging) {
      this.tx += this.vx; this.ty += this.vy; this.vx *= 0.92; this.vy *= 0.92; this.apply();
    }
  }
  bind() {
    const st = this.stage, pts = new Map(); let last = null, pinch = null, moved = 0;
    st.addEventListener('pointerdown', e => { if (e.button > 0) return; st.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); this.anim = null; this.dragging = true; moved = 0; last = [e.clientX, e.clientY, performance.now()]; st.classList.add('drag'); if (pts.size === 2) pinch = null; });
    st.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; const p = pts.get(e.pointerId); const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
      const r = st.getBoundingClientRect();
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); const c = [(a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top];
        if (pinch) { this.zoomAt(d / pinch.d, c[0], c[1]); this.tx += c[0] - pinch.c[0]; this.ty += c[1] - pinch.c[1]; this.apply(); }
        pinch = { d, c }; return;
      }
      moved += Math.abs(dx) + Math.abs(dy); this.tx += dx; this.ty += dy; this.apply();
      const now = performance.now(); if (last) { const dt = Math.max(1, now - last[2]); this.vx = dx / dt * 16; this.vy = dy / dt * 16; } last = [e.clientX, e.clientY, now];
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) { this.dragging = false; st.classList.remove('drag'); if (performance.now() - (last?.[2] || 0) > 80) { this.vx = this.vy = 0; } } this.moved = moved; };
    st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    st.addEventListener('wheel', e => { e.preventDefault(); this.anim = null; const r = st.getBoundingClientRect(); const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)); this.zoomAt(f, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    st.addEventListener('dblclick', e => { const r = st.getBoundingClientRect(); const cx = e.clientX - r.left, cy = e.clientY - r.top; const nx = (cx - this.tx) / (this.iw * this.s), ny = (cy - this.ty) / (this.ih * this.s); this.flyTo(nx, ny, this.s * 1.8, cx - this.vw / 2 - (cx - this.vw / 2), 0, 600); this.anim.to.tx = cx - nx * this.iw * this.anim.to.s; this.anim.to.ty = cy - ny * this.ih * this.anim.to.s; });
  }
}

// ---------- boot ----------
const IW = 3600, IH = 2250;
let D = null, view = null, reefView = null, active = -1, hover = -1, dayT = 0.38, playing = false;
const imgs = [...document.querySelectorAll('#world img')];
const sideW = () => (MOBILE ? 0 : 392);

fetch('data/hotspots.json').then(r => r.json()).then(d => { D = d; start(); }).catch(() => { $('veil').querySelector('span').textContent = 'The valley could not load. Please refresh.'; });

function start() {
  view = new Viewer($('valleyStage'), $('world'), IW, IH, { homeX: 0.58, homeY: 0.56, homeZ: MOBILE ? 1.0 : 1.04, homeOX: sideW() / 2, maxS: 1.15 });
  imgs.forEach(im => { im.src = `img/${im.dataset.st}-1800.webp`; });
  setDay(dayT);
  imgs[1].decode().catch(() => {}).finally(() => {
    view.fit(1); view.tick();
    $('veil').classList.add('gone'); setTimeout(() => $('veil').remove(), 1200);
    // load the sharp versions in the background, the current sun state first
    const order = [1, 2, 0, 3]; let i = 0;
    const next = () => { if (i >= order.length) return; const im = imgs[order[i++]]; const hi = new Image(); hi.onload = () => { im.src = hi.src; setTimeout(next, 120); }; hi.onerror = next; hi.src = `img/${im.dataset.st}-3600.webp`; };
    setTimeout(next, 600);
  });
  buildUI(); initLife(); requestAnimationFrame(loop);
  addEventListener('resize', () => { view.resize(); reefView && reefView.resize(); sizeCanvas(); });
}

// ---------- sun bar ----------
function setDay(t) {
  dayT = Math.max(0, Math.min(1, t)); let i = 0; while (i < STOPS.length - 2 && dayT > STOPS[i + 1]) i++;
  const w = (dayT - STOPS[i]) / (STOPS[i + 1] - STOPS[i]);
  imgs.forEach((im, k) => { im.style.opacity = k === i ? 1 : k === i + 1 ? w : 0; });
  const near = STATES[w < .5 ? i : i + 1];
  $('sunLbl').textContent = LABELS[near]; $('chipSun').textContent = LABELS[near];
  $('sunR').value = Math.round(dayT * 1000);
  // how much daylight, warmth and night the overlays should show
  life.day = dayT < .76 ? 1 : 1 - (dayT - .76) / .24; life.warm = Math.max(0, 1 - Math.abs(dayT - .38) / .38);
  life.night = Math.max(0, (dayT - .8) / .2); life.stateW = [i, w];
}
$('sunR').addEventListener('input', e => { setPlay(false); setDay(e.target.value / 1000); });
function setPlay(on) { playing = on; $('play').textContent = on ? 'Pause' : 'Play day'; $('play').setAttribute('aria-pressed', String(on)); }
$('play').onclick = () => setPlay(!playing);

// ---------- UI ----------
function thumbStyle(el, a, zoom = 0.13, ratio = 1) {
  const [nx, ny] = D.towns[a.k]; const fw = zoom, fh = zoom * IW / IH * ratio;
  el.style.backgroundImage = 'url(img/noon-1800.webp)';
  el.style.backgroundSize = `${100 / fw}% ${100 / fh}%`;
  el.style.backgroundPosition = `${Math.min(100, Math.max(0, (nx - fw / 2) / (1 - fw) * 100))}% ${Math.min(100, Math.max(0, (ny - fh / 2 - fh * .1) / (1 - fh) * 100))}%`;
}
function buildUI() {
  const items = $('items'), pins = $('pins'), lg = $('listG');
  const order = APPS.map((a, i) => i).sort((p, q) => D.towns[APPS[p].k][0] - D.towns[APPS[q].k][0]);
  APPS.forEach((a, i) => {
    a.i = i;
    const b = document.createElement('button'); b.className = 'it'; b.type = 'button'; b.style.setProperty('--c', a.c);
    const th = document.createElement('span'); th.className = 'th'; thumbStyle(th, a);
    const tx = document.createElement('span'); const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = a.n; const tg = document.createElement('span'); tg.className = 'tg'; tg.textContent = `${a.town} · ${a.t}`; tx.append(nm, tg);
    const num = document.createElement('span'); num.className = 'num'; num.textContent = String(i + 1).padStart(2, '0');
    b.append(th, tx, num); b.onclick = () => open(i); b.onpointerenter = () => setHover(i); b.onpointerleave = () => setHover(-1); items.append(b); a.el = b;
    const p = document.createElement('div'); p.className = 'pin'; p.style.setProperty('--c', a.c);
    const ln = document.createElement('span'); ln.className = 'ln'; const gd = document.createElement('span'); gd.className = 'gd';
    const tag = document.createElement('button'); tag.type = 'button'; tag.className = 'tag'; tag.setAttribute('aria-label', 'Show ' + a.n);
    const ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = a.g; const t2 = document.createElement('span'); t2.className = 'tx'; const tb = document.createElement('b'); tb.textContent = a.n; const ts = document.createElement('small'); ts.textContent = a.town; t2.append(tb, ts); tag.append(ic, t2);
    tag.onclick = () => open(i); tag.onpointerenter = () => setHover(i); tag.onpointerleave = () => setHover(-1);
    p.append(ln, gd, tag); pins.append(p); a.pin = p;
    const l = document.createElement('a'); l.className = 'lc'; l.href = BASE + a.k + '/'; l.target = '_blank'; l.rel = 'noopener'; l.style.setProperty('--c', a.c);
    const pic = document.createElement('div'); pic.className = 'pic'; thumbStyle(pic, a, 0.2, 130 / 250);
    const n = document.createElement('div'); n.className = 'n'; n.textContent = String(i + 1).padStart(2, '0') + ' · ' + a.town;
    const lb = document.createElement('b'); lb.textContent = a.n; const k = document.createElement('div'); k.className = 'k'; k.textContent = a.t; const lp = document.createElement('p'); lp.textContent = a.d;
    l.append(pic, n, lb, k, lp); lg.append(l);
  });
  // leader-line heights so neighbouring tags don't collide
  const H = { 'complaints-snapshot': 70, 'complaint-predictor': 64, 'vrm-concept': 76, 'hdfc-life-vrm': 58, 'variable-pcvc': 60, 'agent-quality-score': 52, 'download': 44, 'hello': 54 };
  APPS.forEach(a => a.pin.style.setProperty('--h', (H[a.k] || 56) + 'px'));
  $('cX').onclick = close; $('cPrev').onclick = () => open((active + APPS.length - 1) % APPS.length); $('cNext').onclick = () => open((active + 1) % APPS.length);
  const fit = () => { close(); view.fit(1000); };
  $('zIn').onclick = () => view.zoomAt(1.4, view.vw / 2, view.vh / 2); $('zOut').onclick = () => view.zoomAt(1 / 1.4, view.vw / 2, view.vh / 2); $('zFit').onclick = fit; $('nFit').onclick = () => { mode('world'); fit(); };
  $('tWorld').onclick = $('nWorld').onclick = () => mode('world'); $('tReef').onclick = $('nReef').onclick = () => mode('reef'); $('tList').onclick = $('nList').onclick = () => toggleList(true); $('listX').onclick = () => toggleList(false);
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'Escape') { if ($('list').classList.contains('on')) toggleList(false); else close(); }
    if (e.key === 'l' || e.key === 'L') toggleList(); if (e.key === '+' || e.key === '=') $('zIn').click(); if (e.key === '-') $('zOut').click();
    if (e.key === 'ArrowRight') open((active + 1) % APPS.length); if (e.key === 'ArrowLeft') open((active + APPS.length - 1) % APPS.length);
  });
}
function setHover(i) { hover = i; APPS.forEach((a, k) => { const on = k === i || k === active; a.el.classList.toggle('on', on); a.pin.classList.toggle('on', on); a.pin.classList.toggle('dim', (i >= 0 || active >= 0) && !on); }); }
function open(i) {
  mode('world'); active = i; setHover(hover); const a = APPS[i]; const [nx, ny] = D.towns[a.k];
  $('cIc').textContent = a.g; $('cTown').textContent = a.town; $('cKind').textContent = a.t; $('cName').textContent = a.n; $('cDesc').textContent = a.d; $('cWhere').textContent = a.w;
  $('cGo').href = BASE + a.k + '/'; $('cGo').firstChild.textContent = 'Open ' + a.n + ' ';
  const card = $('card'); card.style.setProperty('--c', a.c); card.classList.add('on'); card.setAttribute('aria-hidden', 'false');
  const ox = MOBILE ? 0 : (sideW() - 334) / 2, oy = MOBILE ? -view.vh * 0.18 : 30;
  view.flyTo(nx, ny, MOBILE ? 0.62 : (nx > 0.75 ? 0.92 : 0.78), ox, oy, 1300);
  document.body.classList.remove('menu');
}
function close() { active = -1; setHover(-1); $('card').classList.remove('on'); $('card').setAttribute('aria-hidden', 'true'); }
function toggleList(on) { const l = $('list'); on = on ?? !l.classList.contains('on'); l.classList.toggle('on', on); l.setAttribute('aria-hidden', String(!on)); $('nList').classList.toggle('on', on); $('tList').classList.toggle('on', on); if (on) $('listX').focus(); }
function mode(m) {
  const reef = m === 'reef'; document.body.classList.toggle('reef', reef);
  $('tWorld').classList.toggle('on', !reef); $('tReef').classList.toggle('on', reef); $('nWorld').classList.toggle('on', !reef); $('nReef').classList.toggle('on', reef);
  $('tWorld').setAttribute('aria-selected', String(!reef)); $('tReef').setAttribute('aria-selected', String(reef));
  if (reef) { close(); if (!reefView) initReef(); }
}

// ---------- life on top of the render ----------
const life = { day: 1, warm: 1, night: 0, stateW: [1, 0] };
const cv = $('life'), cx = cv.getContext('2d');
let DPR = Math.min(devicePixelRatio || 1, 2);
function sizeCanvas() {
  for (const c of [cv, $('reefLife')]) { c.width = c.clientWidth * DPR; c.height = c.clientHeight * DPR; }
}
const sprite = src => { const im = new Image(); im.src = src; return im; };
const BOATS = [0, 45, 90, 135, 180, 225, 270, 315].map(a => sprite(`sprites/boat_${a}.webp`));
const CLOUDS = [0, 1, 2, 3].map(k => sprite(`sprites/cloud${k}.webp`));
const SHEEP = sprite('sprites/sheep.webp');
const FISH = [0, 1, 2, 3, 4].map(k => sprite(`sprites/fish${k}.webp`));
let walkers = [], boats = [], clouds = [], birds = [], sparks = [], waterPts = [];
const PCOL = ['#e25b4a', '#3d7ed6', '#f2c14e', '#ffffff', '#4caf7a', '#9b6bd6', '#ff8a5c', '#2f3b46'];
function spr(g, im, x, y, size, ay = 0.5) { const r = im.naturalWidth / im.naturalHeight; const w = r >= 1 ? size : size * r, h = r >= 1 ? size / r : size; g.drawImage(im, x - w / 2, y - h * ay, w, h); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function plen(P) { let L = 0; const seg = []; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot((P[i + 1][0] - P[i][0]) * IW, (P[i + 1][1] - P[i][1]) * IH); seg.push(l); L += l; } return { L, seg }; }
function along(P, meta, d) { // d in image px
  d = ((d % meta.L) + meta.L) % meta.L; let i = 0; while (i < meta.seg.length - 1 && d > meta.seg[i]) { d -= meta.seg[i]; i++; }
  const f = meta.seg[i] ? d / meta.seg[i] : 0; const a = P[i], b = P[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2((b[1] - a[1]) * IH, (b[0] - a[0]) * IW)];
}
function initLife() {
  sizeCanvas();
  const paths = D.paths.map(P => ({ P, m: plen(P) }));
  for (let i = 0; i < (MOBILE ? 90 : 170); i++) { const p = paths[i % paths.length]; walkers.push({ p, d: Math.random() * p.m.L, v: rnd(4, 9) * (Math.random() < .5 ? 1 : -1), c: PCOL[Math.floor(Math.random() * PCOL.length)], off: rnd(-1.6, 1.6) }); }
  const routes = D.boats.map(P => { const back = P.slice().reverse().slice(1); const full = P.concat(back); return { P: full, m: plen(full) }; });
  routes.forEach((r, i) => { boats.push({ r, d: Math.random() * r.m.L, v: rnd(9, 14) }); if (i < 2) boats.push({ r, d: Math.random() * r.m.L, v: rnd(7, 11) }); });
  for (let i = 0; i < (MOBILE ? 4 : 6); i++) clouds.push({ x: rnd(-0.1, 1.1), y: rnd(0.08, 0.72), w: rnd(0.07, 0.13), v: rnd(0.0022, 0.004), k: i % 4 });
  for (let f = 0; f < 3; f++) { const cx0 = rnd(0.2, 0.8), cy0 = rnd(0.12, 0.45); for (let k = 0; k < 7; k++) birds.push({ f, cx: cx0, cy: cy0, r: rnd(0.08, 0.16), sp: rnd(0.03, 0.05) * (f % 2 ? 1 : -1), off: k, ph: Math.random() * 6 }); }
  // water points from the mask, for the shimmer
  const m = new Image(); m.onload = () => {
    const c = document.createElement('canvas'); const w = 450, h = Math.round(450 * m.height / m.width); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(m, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data;
    for (let t = 0; t < 20000 && waterPts.length < 3000; t++) { const x = Math.floor(Math.random() * w), y = Math.floor(Math.random() * h); if (px[(y * w + x) * 4 + 3] > 200) waterPts.push([x / w, y / h]); }
    for (let i = 0; i < (MOBILE ? 120 : 260); i++) sparks.push({ p: waterPts[Math.floor(Math.random() * waterPts.length)], ph: Math.random() * 6.28, sp: rnd(0.6, 1.4) });
  }; m.src = 'data/mask.png';
}
// tinted cloud copies per light
const tintCache = new Map();
function tinted(im, col) {
  const key = im.src + col; if (tintCache.has(key)) return tintCache.get(key);
  if (!im.complete || !im.naturalWidth) return im;
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d');
  g.filter = 'brightness(1.14) contrast(1.05)'; g.drawImage(im, 0, 0); g.filter = 'none';
  if (col) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = col[1]; g.fillStyle = col[0]; g.fillRect(0, 0, c.width, c.height); }
  tintCache.set(key, c); return c;
}
const CLOUD_TINT = { rise: ['#ffc9a8', 0.32], noon: null, set: ['#ffb07a', 0.34], dusk: ['#5d6a9c', 0.55] };
let t0 = performance.now();
function drawLife(t, dt) {
  const W = cv.width, H = cv.height; cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H);
  const s = view.s, k = s * IW / 1800; // 1 at the 1800-wide fit
  const vis = (x, y, m = 60) => x > -m && y > -m && x < view.vw + m && y < view.vh + m;
  // water shimmer
  if (sparks.length && life.day > 0.05) {
    cx.strokeStyle = '#ffffff'; cx.lineCap = 'round';
    for (const sp of sparks) {
      const a = Math.max(0, Math.sin(t * sp.sp + sp.ph)); if (a < 0.2) { if (a === 0 && Math.random() < 0.01) sp.p = waterPts[Math.floor(Math.random() * waterPts.length)]; continue; }
      const [x, y] = view.toScreen(sp.p[0], sp.p[1]); if (!vis(x, y)) continue;
      cx.globalAlpha = a * 0.55 * life.day; cx.lineWidth = Math.max(1, 1.1 * k); const L = 5 * k; cx.beginPath(); cx.moveTo(x - L, y); cx.lineTo(x + L, y); cx.stroke();
    }
    cx.globalAlpha = 1;
  }
  // boats with a small wake
  for (const b of boats) {
    if (!RM) b.d += b.v * dt; const [nx, ny, ang] = along(b.r.P, b.r.m, b.d); const [x, y] = view.toScreen(nx, ny); if (!vis(x, y)) continue;
    const deg = ((-ang * 180 / Math.PI) % 360 + 360) % 360; const idx = Math.round(deg / 45) % 8; const im = BOATS[idx]; const sz = 46 * k;
    cx.globalAlpha = 0.5 * Math.min(1, life.day + .3); cx.strokeStyle = '#ffffff'; cx.lineWidth = Math.max(1, 1.2 * k);
    for (let w = 1; w <= 3; w++) { cx.beginPath(); cx.arc(x - Math.cos(ang) * w * 7 * k, y - Math.sin(ang) * w * 7 * k + 4 * k, w * 3 * k, ang + Math.PI / 2 + .6, ang + Math.PI * 1.5 - .6); cx.stroke(); }
    cx.globalAlpha = 1; if (im.complete && im.naturalWidth) { cx.filter = life.night > .3 ? 'brightness(.55) saturate(.7)' : 'none'; spr(cx, im, x, y, sz * 0.8, 0.82); cx.filter = 'none'; }
  }
  // sheep afloat, like your reference
  if (SHEEP.complete && SHEEP.naturalWidth) for (const [i, p] of D.sheep_sea.entries()) {
    const [x, y] = view.toScreen(p[0] + Math.sin(t * .15 + i) * 0.003, p[1]); if (!vis(x, y)) continue; const sz = 18 * k, bob = Math.sin(t * 1.4 + i) * 1.2 * k;
    cx.globalAlpha = .25; cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(1, k); cx.beginPath(); cx.ellipse(x, y + sz * .25, sz * .55, sz * .18, 0, 0, 6.28); cx.stroke(); cx.globalAlpha = 1;
    spr(cx, SHEEP, x, y + bob, sz, 0.6);
  }
  // people walking the paths (lanterns at dusk)
  const r = Math.max(1.1, 1.45 * k);
  for (const [wi, w] of walkers.entries()) {
    if (!RM) w.d += w.v * dt;
    if (life.night > 0.5 && wi % 3) continue; const [nx, ny, ang] = along(w.p.P, w.p.m, w.d); let [x, y] = view.toScreen(nx, ny);
    x += -Math.sin(ang) * w.off * k; y += Math.cos(ang) * w.off * k * .6; if (!vis(x, y)) continue;
    const bob = Math.abs(Math.sin(t * 8 + w.off * 9)) * .9 * k;
    if (life.night > 0.2) { cx.fillStyle = `rgba(255,200,110,${0.25 * life.night})`; cx.beginPath(); cx.arc(x, y - r, r * 3.2, 0, 6.28); cx.fill(); cx.fillStyle = '#ffd68a'; }
    else { cx.fillStyle = 'rgba(0,0,0,.22)'; cx.beginPath(); cx.ellipse(x + r * .5, y + r * .2, r * 1.1, r * .45, 0, 0, 6.28); cx.fill(); cx.fillStyle = w.c; }
    cx.beginPath(); cx.roundRect(x - r * .8, y - r * 2.3 - bob, r * 1.6, r * 2.2, r * .7); cx.fill();
    if (life.night <= 0.2) { cx.fillStyle = '#f2c9a4'; cx.beginPath(); cx.arc(x, y - r * 2.9 - bob, r * .72, 0, 6.28); cx.fill(); }
  }
  // birds
  if (life.day > 0.2) {
    cx.strokeStyle = 'rgba(40,46,44,.75)'; cx.lineWidth = Math.max(1, 1.1 * k); cx.lineCap = 'round';
    for (const b of birds) {
      const a = t * b.sp + b.off * 0.05; const nx = b.cx + Math.cos(a) * b.r + (b.off % 3) * 0.004, ny = b.cy + Math.sin(a) * b.r * .45 + Math.floor(b.off / 3) * 0.006;
      const [x, y] = view.toScreen(nx, ny); if (!vis(x, y)) continue; const fl = Math.sin(t * 9 + b.ph) * 3 * k, L = 5 * k;
      cx.beginPath(); cx.moveTo(x - L, y - fl); cx.quadraticCurveTo(x - L * .4, y - 1.2 * k, x, y); cx.quadraticCurveTo(x + L * .4, y - 1.2 * k, x + L, y - fl); cx.stroke();
    }
  }
  // clay clouds drifting, with soft shadows
  const [si, sw] = life.stateW; const stName = STATES[sw < .5 ? si : si + 1];
  const cA = Math.max(0, Math.min(1, (0.66 - s) / 0.16));
  for (const c of clouds) {
    if (!RM) c.x += c.v * dt * 0.02; if (c.x > 1.15) { c.x = -0.15; c.y = rnd(0.08, 0.72); }
    const im = CLOUDS[c.k]; if (!im.complete || !im.naturalWidth || cA <= 0) continue;
    const w = c.w * IW * s, h = w * im.naturalHeight / im.naturalWidth; const [x, y] = view.toScreen(c.x, c.y); if (!vis(x, y, w)) continue;
    const sh = 0.16 * life.day * cA; if (sh > 0.01) { cx.globalAlpha = sh; cx.fillStyle = '#1c2b20'; cx.filter = `blur(${Math.max(4, 10 * k)}px)`; cx.beginPath(); cx.ellipse(x + w * .25, y + h * 1.15, w * .42, h * .2, 0, 0, 6.28); cx.fill(); cx.filter = 'none'; }
    cx.globalAlpha = 0.97 * cA; cx.drawImage(tinted(im, CLOUD_TINT[stName]), x - w / 2, y - h / 2, w, h); cx.globalAlpha = 1;
  }
}
// ---------- reef ----------
let fish = [], bubbles = [], RW = 3200, RH = 2000;
function initReef() {
  const im = $('reefImg'); im.src = 'img/reef-1800.webp';
  reefView = new Viewer($('reefStage'), $('reefWorld'), RW, RH, { maxS: 1.0 });
  reefView.s = reefView.minS() * 1.05; reefView.tx = (reefView.vw - RW * reefView.s) / 2; reefView.ty = (reefView.vh - RH * reefView.s) / 2; reefView.apply();
  const hi = new Image(); hi.onload = () => { im.src = hi.src; }; hi.src = 'img/reef-3200.webp';
  for (let i = 0; i < (MOBILE ? 22 : 40); i++) fish.push({ x: Math.random(), y: rnd(0.12, 0.7), v: rnd(0.012, 0.03) * (Math.random() < .5 ? 1 : -1), k: i % 5, s: rnd(0.6, 1.3), ph: Math.random() * 6 });
  for (let i = 0; i < 40; i++) bubbles.push({ x: Math.random(), y: Math.random(), v: rnd(0.02, 0.05), r: rnd(2, 5) });
}
function drawReef(t, dt) {
  const c = $('reefLife'), g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, c.width, c.height);
  const s = reefView.s, k = s * RW / 1800;
  for (const f of fish) {
    if (!RM) f.x += f.v * dt * 0.5; if (f.x > 1.1) f.x = -0.1; if (f.x < -0.1) f.x = 1.1;
    const im = FISH[f.k]; if (!im.complete || !im.naturalWidth) continue; const [x, y] = reefView.toScreen(f.x, f.y + Math.sin(t * 1.2 + f.ph) * 0.006);
    const sz = 64 * k * f.s; g.save(); g.translate(x, y); if (f.v < 0) g.scale(-1, 1); g.rotate(Math.sin(t * 6 + f.ph) * 0.06); spr(g, im, 0, 0, sz, 0.5); g.restore();
  }
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.2;
  for (const b of bubbles) { if (!RM) b.y -= b.v * dt * 0.4; if (b.y < -0.05) { b.y = 1.05; b.x = Math.random(); } const [x, y] = reefView.toScreen(b.x + Math.sin(t + b.r) * 0.004, b.y); g.beginPath(); g.arc(x, y, b.r * k, 0, 6.28); g.stroke(); }
}
// ---------- main loop ----------
function placePins() {
  const r = view.stage.getBoundingClientRect(), fr = view.stage.parentElement.getBoundingClientRect();
  APPS.forEach(a => {
    const [nx, ny] = D.tops[a.k]; const [x, y] = view.toScreen(nx, ny);
    const on = x > (MOBILE ? 0 : sideW() - 6) && y > 30 && x < view.vw && y < view.vh + 80;
    a.pin.style.opacity = on ? '' : '0'; a.pin.style.transform = `translate(${x}px,${y}px)`;
    const tw = a.tw || (a.tw = a.pin.querySelector('.tag').offsetWidth); const minX = (MOBILE ? 8 : sideW() + 6) + tw / 2, maxX = view.vw - (active >= 0 && !MOBILE ? 350 : 8) - tw / 2;
    const dx = Math.round(Math.max(0, minX - x) - Math.max(0, x - maxX)); if (dx !== a.dx) { a.dx = dx; a.pin.style.setProperty('--dx', dx + 'px'); }
  });
}
function loop(now) {
  const dt = Math.min(0.05, (now - t0) / 1000); t0 = now; const t = now / 1000;
  if (playing && !RM) setDay((dayT + dt / 45) % 1.0001 > 1 ? 0 : (dayT + dt / 45 > 1 ? 0 : dayT + dt / 45));
  view.tick(); if (reefView) reefView.tick();
  if (!document.body.classList.contains('reef')) { placePins(); drawLife(t, dt); } else if (reefView) drawReef(t, dt);
  requestAnimationFrame(loop);
}
window.__valley = { open, mode, setDay, get view() { return view; } };
})();
