/* Preloaders for every app on mayank1013.github.io, following ui-design-vocabulary.md.
   Put this tag straight after <body>, so the cover is in the first paint:
     <script src="(root)shared/preloader.js" data-theme="reveal" data-name="Complaints Snapshot" data-glyph="C"
             data-color="#2f7de1" data-bg="#f5f5f7" data-ink="#1d1d1f"></script>
   Themes: reveal (work tools, motion 2: a quick brand reveal that leaves as soon as the page is ready),
   and the signature ones for the apps page designs and the vision decks: sky, reef, glass, meadow, gallery,
   vrm, pcvc, dots. Signature preloaders follow the Cinematic Preloader rules: under 2.5s, skippable with a
   click, tap or key, and shown at most once every 12 hours per page.
   Nothing shows when the system asks for reduced motion, when motion is paused with the apps page switch,
   or when the address has ?nopreload. The page underneath is never changed, so it works without this script.
   A page can hold the cover until its own content is ready with Preloader.hold(promise). */
(function () {
  'use strict';
  var me = document.currentScript; if (!me || !document.body) return;
  var D = me.dataset, THEME = D.theme || 'reveal', SIG = THEME !== 'reveal';
  var NAME = D.name || "Mayank's apps", GLYPH = D.glyph || 'M', COLOR = D.color || '#1d1d1f';
  var BG = D.bg || '#f5f5f7', INK = D.ink || '#1d1d1f', SUB = D.sub || '';
  var KEY = 'apps.pl.' + location.pathname, NOW = Date.now();
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var api = { hold: function () {}, done: function () {} }; window.Preloader = api;
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var paused = get('apps.motion') === 'paused';
  var recent = SIG && +(get(KEY) || 0) > NOW - 12 * 3600e3;
  var replay = /[?&](plreplay|plfreeze)\b/.test(location.search); // for checking a preloader again
  if (replay) { paused = false; recent = false; }
  if (RM || paused || recent || /[?&]nopreload\b/.test(location.search)) return;
  if (SIG) set(KEY, String(NOW));

  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var FONT = '-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Geist","Segoe UI",system-ui,sans-serif';
  var EASE = 'var(--ease-enter,cubic-bezier(0,0,.38,.9))', XEASE = 'var(--ease-expressive,cubic-bezier(.4,.14,.3,1))', OUT = 'var(--ease-exit,cubic-bezier(.2,0,1,.9))';

  // ---------- the scenes ----------
  // Each scene: html, the time its story takes (ms), how it leaves, and its own CSS.
  var S = {};
  S.reveal = {
    seq: 380, exit: 'fade',
    css: '.pl-reveal{display:grid;justify-items:center;gap:14px}' +
      '.pl-tile{width:56px;height:56px;border-radius:16px;background:' + COLOR + ';color:#fff;display:grid;place-items:center;font:650 24px/1 ' + FONT + ';box-shadow:0 10px 30px -12px ' + COLOR + ';animation:pl-tile var(--dur-slow,300ms) ' + EASE + ' both}' +
      '.pl-name{font:600 15px/1.2 ' + FONT + ';color:' + INK + ';letter-spacing:-.01em;animation:pl-up var(--dur-base,220ms) ' + EASE + ' 60ms both}' +
      '.pl-sub{font:500 12px/1.2 ' + FONT + ';color:' + INK + ';opacity:.5;margin-top:-8px;animation:pl-up var(--dur-base,220ms) ' + EASE + ' 120ms both}' +
      '@keyframes pl-tile{from{opacity:0;transform:scale(.9)}}@keyframes pl-up{from{opacity:0;transform:translateY(8px)}}',
    html: function () { return '<div class="pl-reveal"><div class="pl-tile">' + esc(GLYPH) + '</div><div class="pl-name">' + esc(NAME) + '</div>' + (SUB ? '<div class="pl-sub">' + esc(SUB) + '</div>' : '') + '</div>'; }
  };

  // Constellations: stars light one by one and the lines between them draw, then the sky opens.
  S.sky = {
    seq: 1900, exit: 'bloom',
    css: '.pl-sky svg{width:min(560px,86vw);height:auto;overflow:visible}' +
      '.pl-sky .s{fill:#fff6e6;opacity:0;transform-box:fill-box;transform-origin:center;animation:pl-star 500ms ' + EASE + ' both}' +
      '.pl-sky .g{fill:url(#pl-glow);opacity:0;animation:pl-fade 700ms ' + EASE + ' both}' +
      '.pl-sky path{fill:none;stroke:rgba(233,195,125,.55);stroke-width:1;stroke-dasharray:var(--l);stroke-dashoffset:var(--l);animation:pl-draw 420ms ' + EASE + ' both}' +
      '.pl-sky .t{font:600 12px/1 ' + FONT + ';letter-spacing:.32em;text-transform:uppercase;fill:#e9c37d;opacity:0;animation:pl-fade 600ms ' + EASE + ' 1150ms both}' +
      '@keyframes pl-star{0%{opacity:0;transform:scale(.2)}60%{opacity:1;transform:scale(1.5)}100%{opacity:1;transform:scale(1)}}@keyframes pl-draw{to{stroke-dashoffset:0}}@keyframes pl-fade{to{opacity:1}}',
    html: function () {
      var P = [[40, 150], [120, 96], [196, 128], [262, 62], [338, 104], [420, 46], [500, 92]], h = '', i;
      for (i = 1; i < P.length; i++) {
        var a = P[i - 1], b = P[i], L = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
        h += '<path style="--l:' + L + ';animation-delay:' + (160 + i * 130) + 'ms" d="M' + a + 'L' + b + '"/>';
      }
      P.forEach(function (p, i) { h += '<circle class="g" cx="' + p[0] + '" cy="' + p[1] + '" r="16" style="animation-delay:' + (i * 130) + 'ms"/><circle class="s" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i % 3 ? 2.2 : 3) + '" style="animation-delay:' + (i * 130) + 'ms"/>'; });
      return '<div class="pl-sky"><svg viewBox="0 0 540 210" aria-hidden="true"><defs><radialGradient id="pl-glow"><stop offset="0" stop-color="rgba(255,214,160,.5)"/><stop offset="1" stop-color="rgba(255,214,160,0)"/></radialGradient></defs>' + h +
        '<text class="t" x="270" y="200" text-anchor="middle">' + esc(NAME) + '</text></svg></div>';
    }
  };

  // Reef: bubbles rise through light water and a band of light sweeps the sand, then the water drains away.
  S.reef = {
    seq: 1700, exit: 'drain',
    css: '.pl-reef{position:absolute;inset:0;overflow:hidden;background:linear-gradient(180deg,#e6f1ec 0%,#bfe2da 62%,#a9d6cf 100%)}' +
      '.pl-reef .ray{position:absolute;top:-20%;width:22vw;height:140%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.38),rgba(255,255,255,0));transform:rotate(14deg) translateX(-60vw);animation:pl-ray 1700ms ' + XEASE + ' both}' +
      '.pl-reef .b{position:absolute;bottom:-40px;border-radius:50%;border:1.4px solid rgba(255,255,255,.85);background:radial-gradient(circle at 32% 30%,rgba(255,255,255,.7),rgba(255,255,255,0) 45%);animation:pl-bub var(--d) ' + EASE + ' both}' +
      '.pl-reef .w{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;color:#10342c}' +
      '.pl-reef .w b{display:block;font:650 13px/1 ' + FONT + ';letter-spacing:.3em;text-transform:uppercase;opacity:0;animation:pl-rise 600ms ' + EASE + ' 500ms both}' +
      '.pl-reef .w small{display:block;margin-top:10px;font:500 13px/1.3 ' + FONT + ';opacity:0;animation:pl-rise 600ms ' + EASE + ' 650ms both}' +
      '@keyframes pl-ray{to{transform:rotate(14deg) translateX(120vw)}}@keyframes pl-bub{0%{opacity:0;transform:translate3d(0,0,0)}15%{opacity:1}100%{opacity:0;transform:translate3d(var(--x),-110vh,0)}}' +
      '@keyframes pl-rise{from{opacity:0;transform:translateY(10px)}to{opacity:.8;transform:none}}',
    html: function () {
      var h = '<div class="pl-reef"><div class="ray"></div>', i;
      for (i = 0; i < 16; i++) { var s = 8 + (i * 7) % 22; h += '<i class="b" style="left:' + ((i * 61) % 96 + 2) + '%;width:' + s + 'px;height:' + s + 'px;--x:' + ((i % 2 ? 1 : -1) * (10 + i * 3)) + 'px;--d:' + (1300 + (i * 97) % 700) + 'ms;animation-delay:' + (i * 55) % 600 + 'ms"></i>'; }
      return h + '<div class="w"><b>' + esc(NAME) + '</b><small>' + esc(SUB || "Mayank's apps") + '</small></div></div>';
    }
  };

  // Glass: one frosted pane catches the light as a highlight crosses it, then it lifts and clears.
  S.glass = {
    seq: 1500, exit: 'lift',
    css: '.pl-glass{position:absolute;inset:0;background:radial-gradient(60% 50% at 70% 30%,#f6e3d8 0%,rgba(246,227,216,0) 70%),#eceeef;display:grid;place-items:center}' +
      '.pl-glass .p{position:relative;width:min(340px,72vw);aspect-ratio:1.45;border-radius:28px;background:linear-gradient(150deg,rgba(255,255,255,.75),rgba(255,255,255,.35));border:1px solid rgba(255,255,255,.95);box-shadow:0 30px 70px -30px rgba(22,24,27,.35),inset 0 1px 0 #fff;overflow:hidden;display:grid;place-items:center;animation:pl-pane 700ms ' + EASE + ' both}' +
      '.pl-glass .p::after{content:"";position:absolute;inset:-40% auto -40% -60%;width:45%;background:linear-gradient(100deg,rgba(255,255,255,0),rgba(255,255,255,.9),rgba(255,255,255,0));transform:skewX(-18deg);animation:pl-sheen 1100ms ' + XEASE + ' 300ms both}' +
      '.pl-glass b{font:700 clamp(30px,6vw,46px)/1 ' + FONT + ';letter-spacing:-.04em;color:#16181b;opacity:0;animation:pl-up2 600ms ' + EASE + ' 250ms both}' +
      '.pl-glass small{position:absolute;bottom:18px;font:500 11px/1 ' + FONT + ';letter-spacing:.14em;text-transform:uppercase;color:#6b7075;opacity:0;animation:pl-up2 600ms ' + EASE + ' 420ms both}' +
      '@keyframes pl-pane{from{opacity:0;transform:translateY(16px) scale(.96)}}@keyframes pl-sheen{to{left:130%}}@keyframes pl-up2{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
    html: function () { return '<div class="pl-glass"><div class="p"><b>' + esc(NAME) + '</b><small>' + esc(SUB || "Mayank's apps") + '</small></div></div>'; }
  };

  // Meadow: a kite climbs on its string across a painted summer sky, then the sky lifts.
  S.meadow = {
    seq: 1800, exit: 'lift',
    css: '.pl-meadow{position:absolute;inset:0;background:linear-gradient(180deg,#f9efdc 0%,#f6e3c4 60%,#e9d9a8 100%);overflow:hidden}' +
      '.pl-meadow .hill{position:absolute;left:-10%;right:-10%;bottom:-12vh;height:34vh;border-radius:50% 50% 0 0;background:#9cb56a;opacity:.9}' +
      '.pl-meadow .hill.b{bottom:-18vh;left:20%;right:-30%;background:#86a453}' +
      '.pl-meadow svg{position:absolute;inset:0;width:100%;height:100%}' +
      '.pl-meadow .str{fill:none;stroke:rgba(60,46,30,.45);stroke-width:1.2;stroke-dasharray:900;stroke-dashoffset:900;animation:pl-draw2 1300ms ' + XEASE + ' 120ms both}' +
      
      '.pl-meadow .w{position:absolute;left:8vw;top:12vh;color:#2b2418}' +
      '.pl-meadow .w b{display:block;font:300 clamp(34px,6vw,64px)/1 ' + FONT + ';letter-spacing:-.03em;opacity:0;animation:pl-up3 700ms ' + EASE + ' 350ms both}' +
      '.pl-meadow .w b em{font-style:normal;font-weight:700}' +
      '@keyframes pl-draw2{to{stroke-dashoffset:0}}@keyframes pl-up3{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}',
    html: function () {
      // On a tall screen the wide path runs off the sides, so the kite climbs a narrower path there.
      var K = innerWidth < innerHeight * 1.1 ? 'M360 640 C 400 540, 430 440, 510 370 S 610 250, 630 200' : 'M120 620 C 260 520, 330 380, 520 300 S 760 170, 860 150';
      return '<div class="pl-meadow"><div class="hill"></div><div class="hill b"></div>' +
        '<svg viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path class="str" d="' + K + '"/>' +
        '<g class="pl-k"><animateMotion dur="1.45s" fill="freeze" calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines=".4 .14 .3 1" path="' + K + '"/><g transform="translate(-26 -34) rotate(8 26 34)"><path d="M26 0 L52 30 L26 68 L0 30 Z" fill="#e8742c"/><path d="M26 0 L52 30 L26 30 Z" fill="#f29a4a"/><path d="M0 30 L26 30 L26 68 Z" fill="#c9581c"/><path d="M26 0V68M0 30H52" stroke="rgba(255,255,255,.55)" stroke-width="1"/></g></g></svg>' +
        '<div class="w"><b>Kites over a<br><em>summer field</em></b></div></div>';
    }
  };

  // Gallery: the room is dark, a spotlight finds an empty frame, and the lights come up.
  S.gallery = {
    seq: 1700, exit: 'fade',
    css: '.pl-gal{position:absolute;inset:0;background:#14110d;display:grid;place-items:center}' +
      '.pl-gal .cone{position:absolute;left:50%;top:0;width:70vmin;height:80vh;transform:translateX(-50%);background:linear-gradient(180deg,rgba(255,236,204,.2),rgba(255,236,204,.07) 55%,rgba(255,236,204,0) 85%);clip-path:polygon(44% 0,56% 0,100% 100%,0 100%);opacity:0;animation:pl-light 900ms ' + EASE + ' 200ms both}' +
      '.pl-gal .fr{position:relative;width:min(300px,60vw);aspect-ratio:1.5;border:10px solid #2a241c;box-shadow:inset 0 0 0 8px #f3ede2,0 30px 60px -20px rgba(0,0,0,.7);background:#e9e2d4;opacity:0;animation:pl-frame 900ms ' + EASE + ' 500ms both}' +
      '.pl-gal .cap{position:absolute;top:calc(50% + min(120px,22vw));font:600 11px/1 ' + FONT + ';letter-spacing:.28em;text-transform:uppercase;color:#d8cdb8;opacity:0;animation:pl-light 700ms ' + EASE + ' 900ms both}' +
      '@keyframes pl-light{to{opacity:1}}@keyframes pl-frame{from{opacity:0;filter:brightness(.2)}to{opacity:1;filter:none}}',
    html: function () { return '<div class="pl-gal"><div class="cone"></div><div class="fr"></div><div class="cap">' + esc(NAME) + '</div></div>'; }
  };

  // VRM: four channels (call, chat, email, SMS) travel in and become one relationship ring.
  S.vrm = {
    seq: 1900, exit: 'zoom',
    css: '.pl-vrm{position:absolute;inset:0;background:#f6f6f4;display:grid;place-items:center}' +
      '.pl-vrm svg{width:min(420px,80vw);height:auto;overflow:visible}' +
      '.pl-vrm .ch{transform-box:fill-box;transform-origin:center;animation:pl-in 900ms ' + XEASE + ' both}' +
      '.pl-vrm .ln{fill:none;stroke:' + COLOR + ';stroke-opacity:.28;stroke-width:1.2;stroke-dasharray:140;stroke-dashoffset:140;animation:pl-draw3 700ms ' + EASE + ' both}' +
      '.pl-vrm .ring{fill:none;stroke:' + COLOR + ';stroke-width:3;stroke-linecap:round;stroke-dasharray:252;stroke-dashoffset:252;animation:pl-draw3 800ms ' + EASE + ' 850ms both}' +
      '.pl-vrm .dot{fill:' + COLOR + ';opacity:0;transform-box:fill-box;transform-origin:center;animation:pl-pop 400ms ' + EASE + ' 1350ms both}' +
      '.pl-vrm .t{font:600 15px/1 ' + FONT + ';fill:#1d1d1f;letter-spacing:-.01em;opacity:0;animation:pl-fade3 600ms ' + EASE + ' 1200ms both}' +
      '.pl-vrm .t2{font:500 11px/1 ' + FONT + ';fill:#6e6e73;letter-spacing:.14em;text-transform:uppercase;opacity:0;animation:pl-fade3 600ms ' + EASE + ' 1300ms both}' +
      '@keyframes pl-in{from{opacity:0;transform:translate(var(--x),var(--y)) scale(.6)}40%{opacity:1}}@keyframes pl-draw3{to{stroke-dashoffset:0}}' +
      '@keyframes pl-pop{from{opacity:0;transform:scale(0)}to{opacity:1;transform:scale(1)}}@keyframes pl-fade3{to{opacity:1}}',
    html: function () {
      var c = [[90, 60, -60, -40, 'M-6 -3a7 7 0 0 1 12 0M-4 2h8'], [330, 60, 60, -40, 'M-7 -5h14v8h-9l-5 4z'], [90, 240, -60, 40, 'M-7 -5h14v10h-14zM-7 -5l7 6 7-6'], [330, 240, 60, 40, 'M-5 -7h10v14h-10zM-2 4h4']];
      var h = '';
      c.forEach(function (k, i) {
        h += '<path class="ln" style="animation-delay:' + (350 + i * 90) + 'ms" d="M' + k[0] + ' ' + k[1] + 'L210 150"/>';
        h += '<g class="ch" style="--x:' + k[2] + 'px;--y:' + k[3] + 'px;animation-delay:' + (i * 90) + 'ms"><circle cx="' + k[0] + '" cy="' + k[1] + '" r="20" fill="#fff" stroke="rgba(0,0,0,.08)"/><path transform="translate(' + k[0] + ' ' + k[1] + ')" d="' + k[4] + '" fill="none" stroke="#1d1d1f" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></g>';
      });
      return '<div class="pl-vrm"><svg viewBox="0 0 420 340" aria-hidden="true">' + h +
        '<circle cx="210" cy="150" r="40" fill="#fff" stroke="rgba(0,0,0,.06)"/><circle class="ring" cx="210" cy="150" r="40" transform="rotate(-90 210 150)"/><circle class="dot" cx="210" cy="150" r="7"/>' +
        '<text class="t" x="210" y="304" text-anchor="middle">' + esc(NAME) + '</text><text class="t2" x="210" y="326" text-anchor="middle">' + esc(SUB || 'Vision') + '</text></svg></div>';
    }
  };

  // Variable PCVC: a verification call plays as a waveform, then the sound settles into a risk meter.
  S.pcvc = {
    seq: 2000, exit: 'zoom',
    css: '.pl-pc{position:absolute;inset:0;background:#f3f4f5;display:grid;place-items:center}' +
      '.pl-pc svg{width:min(380px,78vw);height:auto;overflow:visible}' +
      '.pl-pc .bar{fill:' + COLOR + ';transform-box:fill-box;transform-origin:center;animation:pl-wave 900ms ' + EASE + ' both,pl-gone 260ms ' + OUT + ' 950ms forwards}' +
      '.pl-pc .arc{fill:none;stroke:#d9dce1;stroke-width:10;stroke-linecap:round}' +
      '.pl-pc .val{fill:none;stroke:' + COLOR + ';stroke-width:10;stroke-linecap:round;stroke-dasharray:190;stroke-dashoffset:190;animation:pl-fill 700ms ' + EASE + ' 1050ms both}' +
      '.pl-pc .needle{transform-origin:190px 170px;transform:rotate(-90deg);animation:pl-needle 800ms ' + XEASE + ' 1050ms both}' +
      '.pl-pc .fade{opacity:0;animation:pl-fade4 500ms ' + EASE + ' 1000ms both}' +
      '.pl-pc .t{font:650 16px/1 ' + FONT + ';fill:#1d1d1f;letter-spacing:-.01em}.pl-pc .t2{font:500 11px/1 ' + FONT + ';fill:#737b84;letter-spacing:.14em;text-transform:uppercase}' +
      '@keyframes pl-wave{0%{transform:scaleY(.1)}30%{transform:scaleY(1)}55%{transform:scaleY(.45)}80%{transform:scaleY(.85)}100%{transform:scaleY(.3)}}' +
      '@keyframes pl-gone{to{opacity:0;transform:scaleY(0)}}@keyframes pl-fill{to{stroke-dashoffset:66}}@keyframes pl-needle{to{transform:rotate(22deg)}}@keyframes pl-fade4{to{opacity:1}}',
    html: function () {
      var h = '', i;
      for (i = 0; i < 21; i++) { var hh = 18 + Math.round(Math.abs(Math.sin(i * 1.7)) * 60); h += '<rect class="bar" x="' + (90 + i * 10) + '" y="' + (170 - hh / 2) + '" width="5" height="' + hh + '" rx="2.5" style="animation-delay:' + (i * 22) + 'ms,' + (950 + i * 8) + 'ms"/>'; }
      return '<div class="pl-pc"><svg viewBox="0 0 380 290" aria-hidden="true">' + h +
        '<g class="fade"><path class="arc" d="M130 170a60 60 0 0 1 120 0"/></g><path class="val" d="M130 170a60 60 0 0 1 120 0"/>' +
        '<g class="needle fade"><path d="M190 170V122" stroke="#1d1d1f" stroke-width="3" stroke-linecap="round"/><circle cx="190" cy="170" r="6" fill="#1d1d1f"/></g>' +
        '<g class="fade"><text class="t" x="190" y="232" text-anchor="middle">' + esc(NAME) + '</text><text class="t2" x="190" y="254" text-anchor="middle">' + esc(SUB || 'From the call to a risk signal') + '</text></g></svg></div>';
    }
  };

  // HDFC Life VRM, first version: scattered dots fall into a dot-matrix word.
  S.dots = {
    seq: 1500, exit: 'fade',
    css: '.pl-dots{position:absolute;inset:0;background:#0e0e10;display:grid;place-items:center}' +
      '.pl-dots svg{width:min(420px,80vw);height:auto;overflow:visible}' +
      '.pl-dots circle{fill:' + COLOR + ';animation:pl-gather 900ms ' + XEASE + ' both}' +
      '.pl-dots .t{font:500 11px/1 ' + FONT + ';letter-spacing:.3em;text-transform:uppercase;fill:#8c8c90;opacity:0;animation:pl-fade5 600ms ' + EASE + ' 900ms both}' +
      '@keyframes pl-gather{from{opacity:0;transform:translate(var(--x),var(--y))}60%{opacity:1}}@keyframes pl-fade5{to{opacity:1}}',
    html: function () {
      // 5x7 dot glyphs for V, R, M
      var G = { V: ['10001', '10001', '10001', '10001', '01010', '01010', '00100'], R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'], M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'] };
      var h = '', n = 0;
      'VRM'.split('').forEach(function (ch, k) {
        G[ch].forEach(function (row, y) {
          row.split('').forEach(function (v, x) {
            if (v !== '1') return; n++;
            var cx = 60 + k * 110 + x * 16, cy = 30 + y * 16, rx = Math.round(Math.sin(n * 12.9898) * 180), ry = Math.round(Math.cos(n * 78.233) * 140);
            h += '<circle cx="' + cx + '" cy="' + cy + '" r="5" style="--x:' + rx + 'px;--y:' + ry + 'px;animation-delay:' + ((n * 13) % 300) + 'ms"/>';
          });
        });
      });
      return '<div class="pl-dots"><svg viewBox="0 0 420 190" aria-hidden="true">' + h + '<text class="t" x="210" y="180" text-anchor="middle">' + esc(NAME) + '</text></svg></div>';
    }
  };

  var sc = S[THEME] || S.reveal;
  var base = '#pl-cover{' + (/light-dark/.test(BG) ? 'color-scheme:light dark;' : '') + 'position:fixed;inset:0;z-index:2147483000;background:' + BG + ';color:' + INK + ';display:grid;place-items:center;cursor:default;-webkit-font-smoothing:antialiased}' +
    '#pl-cover .pl-skip{position:absolute;right:22px;bottom:18px;font:500 12px/1 ' + FONT + ';color:currentColor;opacity:0;letter-spacing:.02em;animation:pl-skipin 400ms ' + EASE + ' 700ms forwards}' +
    '@keyframes pl-skipin{to{opacity:.5}}' +
    '#pl-cover.out-fade{opacity:0;transition:opacity var(--dur-slow,300ms) ' + OUT + '}' +
    '#pl-cover.out-lift{transform:translateY(-100%);transition:transform var(--dur-narrative,600ms) ' + XEASE + '}' +
    '#pl-cover.out-drain{clip-path:inset(0 0 100% 0);transition:clip-path var(--dur-narrative,600ms) ' + XEASE + '}' +
    '#pl-cover.out-bloom{opacity:0;transform:scale(1.08);filter:blur(6px);transition:opacity var(--dur-narrative,600ms) ' + OUT + ',transform var(--dur-narrative,600ms) ' + XEASE + ',filter var(--dur-narrative,600ms) ' + OUT + '}' +
    '#pl-cover.out-zoom{opacity:0;transform:scale(1.15);transition:opacity var(--dur-slow,300ms) ' + OUT + ' 120ms,transform var(--dur-narrative,600ms) ' + XEASE + '}';
  var st = document.createElement('style'); st.id = 'pl-style'; st.textContent = base + sc.css; document.head.appendChild(st);
  var cv = document.createElement('div'); cv.id = 'pl-cover'; cv.setAttribute('aria-hidden', 'true');
  cv.innerHTML = sc.html() + (SIG && THEME !== 'reef' ? '<span class="pl-skip">Click to skip</span>' : '');
  if (THEME === 'reef') cv.innerHTML += '<span class="pl-skip" style="color:#10342c">Click to skip</span>';
  document.body.insertBefore(cv, document.body.firstChild);

  // ---------- leaving ----------
  var t0 = performance.now(), gone = false, holds = [];
  var loaded = new Promise(function (r) { if (document.readyState === 'complete') r(); else addEventListener('load', function () { r(); }, { once: true }); });
  function leave() {
    if (gone) return; gone = true;
    cv.classList.add('out-' + sc.exit);
    var ms = sc.exit === 'fade' ? 320 : 700;
    setTimeout(function () { cv.remove(); st.remove(); }, ms);
    removeEventListener('keydown', skip, true);
  }
  function skip() { leave(); }
  if (SIG) { cv.addEventListener('pointerdown', skip); addEventListener('keydown', skip, true); }
  api.hold = function (p) { if (p && p.then) holds.push(p); };
  api.done = leave;
  // ?plfreeze=800 holds the scene at 800ms, for reviewing a frame
  var fz = /[?&]plfreeze=(\d+)/.exec(location.search);
  if (fz) {
    var at = +fz[1];
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      (cv.getAnimations ? cv.getAnimations({ subtree: true }) : []).forEach(function (a) { a.pause(); a.currentTime = at; });
      [].forEach.call(cv.querySelectorAll('svg'), function (s) { try { s.pauseAnimations(); s.setCurrentTime(at / 1000); } catch (e) {} });
    }); });
    return;
  }
  var MAX = 2400;
  // A work tool leaves as soon as the page is ready (never earlier than its short reveal, so it does not flash);
  // a signature preloader lets its short story finish.
  loaded.then(function () {
    var wait = Promise.all(holds.map(function (p) { return p.catch(function () {}); }));
    var min = new Promise(function (r) { setTimeout(r, Math.max(0, sc.seq - (performance.now() - t0))); });
    return Promise.all([wait, min]);
  }).then(leave);
  setTimeout(leave, MAX);
})();
