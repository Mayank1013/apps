/* Design switcher and shared app data for every design of the apps page.
   Usage: <script src="(root)shared/designs.js" data-design="gallery" data-theme="light|dark"></script>
   Exposes window.Designs: { list, root, data(), href(app), meta, lock(button, onChange) } */
(function () {
  'use strict';
  var me = document.currentScript;
  var ROOT = new URL('../', me.src).href;
  var CUR = me.getAttribute('data-design') || 'valley';
  var DARK = me.getAttribute('data-theme') === 'dark';
  var LIST = [
    { id: 'valley', name: 'Valley', note: 'Clay towns in a handmade valley', href: '' },
    { id: 'gallery', name: 'Gallery', note: 'One room per app, in museum light', href: 'designs/gallery/' },
    { id: 'sky', name: 'Constellations', note: 'Apps drawn as stars in a night sky', href: 'designs/sky/' },
    { id: 'reef', name: 'Reef', note: 'Apps among the coral, under the sea', href: 'designs/reef/' },
    { id: 'lab', name: 'Lab', note: 'A robot arm fetches each project tile, in live 3D', href: 'designs/lab/' },
    { id: 'glass', name: 'Glass', note: 'A calm glass dashboard with one glossy object', href: 'designs/glass/' },
    { id: 'meadow', name: 'Meadow', note: 'Apps as kites over a hand-painted summer field', href: 'designs/meadow/' },
    { id: 'classic', name: 'Classic list', note: 'Plain cards, quickest to scan', href: 'classic/' }
  ];
  var META = {
    'complaints-snapshot': { town: 'Town hall', c: '#2f7de1', g: 'C' },
    'complaint-predictor': { town: 'Observatory', c: '#e39a12', g: 'P' },
    'vrm-concept': { town: 'Lighthouse harbour', c: '#e03a33', g: 'V' },
    'hdfc-life-vrm': { town: 'Old lighthouse market', c: '#7a9a12', g: 'H' },
    'variable-pcvc': { town: 'Radio station', c: '#d14f7a', g: 'R' },
    'agent-quality-score': { town: 'Arena', c: '#4a7fe0', g: 'A' },
    'download': { town: 'Port', c: '#2f9a72', g: 'D' },
    'hello': { town: 'Farmstead', c: '#2f7a5f', g: 'F' }
  };

  function href(a) {
    if (a.k && !a.slug) return ROOT + 'private/?k=' + encodeURIComponent(a.k);
    if (/^https:\/\//.test(a.url || '')) return a.url;
    return ROOT + encodeURIComponent(a.slug) + '/';
  }
  function data() {
    var apps = fetch(ROOT + 'apps.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    var v = window.Vault ? Vault.resume().catch(function () { return null; }) : Promise.resolve(null);
    return Promise.all([apps, v]).then(function (x) {
      var list = Array.isArray(x[0]) ? x[0] : [];
      list = list.map(function (a, i) { return { a: a, i: i }; }).sort(function (p, q) { return (q.a.date || '').localeCompare(p.a.date || '') || q.i - p.i; }).map(function (p) { return p.a; });
      return { apps: list, priv: x[1] ? (x[1].apps || []) : [], unlocked: !!x[1] };
    });
  }
  // A lock button that opens the same private vault as every other page.
  function lock(btn, state, onChange) {
    if (!btn || !window.Vault) { if (btn) btn.hidden = true; return; }
    btn.hidden = false;
    function paint() {
      var l = state.unlocked ? 'Lock private apps' : 'Private apps';
      btn.toggleAttribute('data-on', state.unlocked); btn.setAttribute('aria-label', l); btn.setAttribute('aria-pressed', String(state.unlocked)); btn.setAttribute('data-tip', l);
    }
    paint();
    btn.addEventListener('click', function () {
      if (state.unlocked) { Vault.lock(); state.unlocked = false; state.priv = []; paint(); onChange(); return; }
      Vault.ask().then(function (m) { if (!m) return; state.priv = m.apps || []; state.unlocked = true; paint(); onChange(); });
    });
  }

  // ---------- motion: one pause switch for every design ----------
  // Pausing freezes ambient loops (CSS loops listed in shared/motion.css, and canvas or 3D loops that read
  // Designs.motion.time). Clicks, drags and scrolling still move things. The choice carries across designs.
  var Motion = (function () {
    var KEY = 'apps.motion', paused = false, at = 0, off = 0, subs = [];
    try { paused = localStorage.getItem(KEY) === 'paused'; } catch (e) {}
    if (paused) at = performance.now();
    function mark() { document.documentElement.toggleAttribute('data-motion-paused', paused); }
    mark();
    function set(p) {
      p = !!p; if (p === paused) return;
      var n = performance.now(); if (p) at = n; else off += n - at;
      paused = p; mark();
      try { localStorage.setItem(KEY, p ? 'paused' : 'on'); } catch (e) {}
      subs.forEach(function (f) { try { f(p); } catch (e) {} });
    }
    return {
      get paused() { return paused; },
      set: set, toggle: function () { set(!paused); },
      // a clock that stops while paused: pass a rAF timestamp (ms), get the same timebase back
      time: function (now) { return (paused ? at : now) - off; },
      onChange: function (f) { subs.push(f); }
    };
  })();

  // ---------- the switcher ----------
  var css = '' +
    '.dsw{position:fixed;top:24px;right:24px;z-index:60;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased}' +
    '.dsw-b{display:flex;align-items:center;gap:8px;height:40px;padding:0 14px 0 12px;border-radius:999px;border:1px solid var(--dsw-line);background:var(--dsw-bg);color:var(--dsw-ink);font:600 13px/1 inherit;cursor:pointer;' +
    'backdrop-filter:blur(24px) saturate(1.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);box-shadow:0 1px 0 var(--dsw-hi) inset,0 14px 34px -14px rgba(20,30,24,.45);transition:transform var(--dur-quick,150ms) var(--ease-standard,ease)}' +
    '.dsw-b:active{transform:scale(.97)}.dsw-b svg{width:16px;height:16px;flex:none}.dsw-b .chev{width:12px;height:12px;opacity:.6;transition:transform var(--dur-slow,300ms) var(--ease-standard,ease)}' +
    '.dsw.open .chev{transform:rotate(180deg)}' +
    '.dsw-p{position:absolute;right:0;top:48px;width:300px;padding:6px;border-radius:20px;border:1px solid var(--dsw-line);background:var(--dsw-bg2);color:var(--dsw-ink);' +
    'backdrop-filter:blur(30px) saturate(1.6);-webkit-backdrop-filter:blur(30px) saturate(1.6);box-shadow:0 1px 0 var(--dsw-hi) inset,0 30px 60px -20px rgba(20,30,24,.5);' +
    'opacity:0;transform:translateY(-6px) scale(.97);transform-origin:top right;pointer-events:none;transition:opacity var(--dur-base,220ms) var(--ease-enter,ease-out),transform var(--dur-base,220ms) var(--ease-enter,ease-out)}' +
    '.dsw.open .dsw-p{opacity:1;transform:none;pointer-events:auto}' +
    '.dsw-h{font:650 11px/1 inherit;letter-spacing:.06em;text-transform:uppercase;color:var(--dsw-ink3);padding:10px 10px 8px}' +
    '.dsw-o{display:flex;align-items:center;gap:12px;padding:6px;border-radius:14px;text-decoration:none;color:inherit;transition:background var(--dur-base,220ms)}' +
    '.dsw-o:hover,.dsw-o:focus-visible{background:var(--dsw-hover);outline:none}' +
    '.dsw-o img{width:64px;height:40px;border-radius:9px;object-fit:cover;flex:none;background:var(--dsw-hover);box-shadow:0 0 0 1px var(--dsw-line)}' +
    '.dsw-o b{display:block;font:620 13.5px/1.2 inherit}.dsw-o small{display:block;font:500 11.5px/1.3 inherit;color:var(--dsw-ink3);margin-top:2px}' +
    '.dsw-o[aria-current] b::after{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:#3aa45f;margin-left:7px;vertical-align:2px}' +
    '.dsw-k{font:500 11px/1 inherit;color:var(--dsw-ink3);padding:8px 10px 6px;border-top:1px solid var(--dsw-line);margin-top:4px}' +
    '.dsw{display:flex;gap:8px;align-items:flex-start}.dsw-m{position:relative}.dsw-pz{position:relative;width:40px;padding:0;justify-content:center}.dsw-pz svg{width:15px;height:15px}' +
    '.dsw-pz .i-play{display:none}.dsw-pz[aria-pressed="true"] .i-play{display:block}.dsw-pz[aria-pressed="true"] .i-pause{display:none}' +
    '.dsw-pz::after{content:attr(data-tip);position:absolute;top:48px;right:0;white-space:nowrap;padding:6px 10px;border-radius:10px;background:var(--dsw-bg2);border:1px solid var(--dsw-line);font:550 12px/1 inherit;color:var(--dsw-ink);opacity:0;transform:translateY(-4px);pointer-events:none;transition:opacity var(--dur-quick,150ms) var(--ease-enter,ease-out),transform var(--dur-quick,150ms) var(--ease-enter,ease-out)}' +
    '.dsw-pz:hover::after,.dsw-pz:focus-visible::after{opacity:1;transform:none;transition-delay:400ms}.dsw.open .dsw-pz::after{display:none}' +
    '@media (max-width:820px){.dsw{top:10px;right:10px}.dsw-b .dsw-l,.dsw-b .chev{display:none}.dsw-b{width:40px;justify-content:center;padding:0}.dsw-p{width:min(300px,calc(100vw - 20px))}}' +
    '@media (prefers-reduced-motion:reduce){.dsw-p,.dsw-b,.chev,.dsw-pz::after{transition:none}}';
  var vars = DARK
    ? '--dsw-bg:rgba(30,26,22,.62);--dsw-bg2:rgba(28,24,20,.82);--dsw-ink:#f3ece0;--dsw-ink3:#a99f90;--dsw-line:rgba(255,240,220,.12);--dsw-hi:rgba(255,240,220,.08);--dsw-hover:rgba(255,240,220,.08)'
    : '--dsw-bg:rgba(255,255,255,.78);--dsw-bg2:rgba(255,255,255,.9);--dsw-ink:#10201a;--dsw-ink3:#7d887f;--dsw-line:rgba(16,32,26,.08);--dsw-hi:rgba(255,255,255,.95);--dsw-hover:rgba(16,32,26,.05)';
  function mount() {
    var st = document.createElement('style'); st.textContent = css + '.dsw{' + vars + '}'; document.head.appendChild(st);
    var cur = LIST.filter(function (d) { return d.id === CUR; })[0] || LIST[0];
    var w = document.createElement('div'); w.className = 'dsw';
    var PZ = '<button class="dsw-b dsw-pz" type="button" aria-pressed="false"><svg class="i-pause" viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="3.6" height="14" rx="1.2"/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2"/></svg><svg class="i-play" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z"/></svg></button>';
    w.innerHTML = (CUR === 'classic' ? '' : PZ) + '<div class="dsw-m"><button class="dsw-b" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Change design, now ' + cur.name + '">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="3.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="3.5"/><path d="M17 13.5l3.5 6h-7z"/></svg>' +
      '<span class="dsw-l">' + cur.name + '</span><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>' +
      '<div class="dsw-p" role="menu"><div class="dsw-h">Designs</div></div></div>';
    var p = w.querySelector('.dsw-p');
    LIST.forEach(function (d) {
      var a = document.createElement('a'); a.className = 'dsw-o'; a.href = ROOT + d.href; a.setAttribute('role', 'menuitem');
      if (d.id === CUR) a.setAttribute('aria-current', 'page');
      a.innerHTML = '<img alt="" loading="lazy" src="' + ROOT + 'designs/thumbs/' + d.id + '.webp"><span><b></b><small></small></span>';
      a.querySelector('b').textContent = d.name; a.querySelector('small').textContent = d.note;
      a.addEventListener('click', function () { try { localStorage.setItem('apps.design', d.id); } catch (e) {} });
      p.appendChild(a);
    });
    var k = document.createElement('div'); k.className = 'dsw-k'; k.textContent = CUR === 'classic' ? 'Press D to open this menu' : 'Press D to open this menu, P to pause motion'; p.appendChild(k);
    var pz = w.querySelector('.dsw-pz');
    function paintPz() { if (!pz) return; var l = Motion.paused ? 'Play motion' : 'Pause motion'; pz.setAttribute('aria-pressed', String(Motion.paused)); pz.setAttribute('aria-label', l); pz.setAttribute('data-tip', l + ' (P)'); }
    if (pz) { paintPz(); pz.addEventListener('click', function (e) { e.stopPropagation(); Motion.toggle(); }); Motion.onChange(paintPz); }
    var b = w.querySelector('.dsw-m .dsw-b');
    function set(on) { w.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on)); if (on) { var f = p.querySelector('[aria-current]') || p.querySelector('a'); setTimeout(function () { f && f.focus({ preventScroll: true }); }, 30); } }
    b.addEventListener('click', function (e) { e.stopPropagation(); set(!w.classList.contains('open')); });
    document.addEventListener('click', function (e) { if (!w.contains(e.target)) set(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && w.classList.contains('open')) { set(false); b.focus(); e.stopPropagation(); return; }
      var t = e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'd' || e.key === 'D') set(!w.classList.contains('open'));
      if (pz && (e.key === 'p' || e.key === 'P')) Motion.toggle();
      if (w.classList.contains('open') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        var items = [].slice.call(p.querySelectorAll('a')), i = items.indexOf(document.activeElement);
        items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); e.preventDefault();
      }
    }, true);
    document.body.appendChild(w);
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
  window.Designs = { list: LIST, root: ROOT, data: data, href: href, meta: META, lock: lock, current: CUR, motion: Motion };
})();
