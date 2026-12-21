/* Vision: one page. Text on the left, one isometric picture of VRM on the right. Slide 0 shows the whole vision
   running on its own; the Next button then rebuilds it piece by piece (see BUILD in iso.js). */
(function () {
  'use strict';
  var $ = VRM.$, ic = VRM.ic, esc = VRM.esc;

  /* each slide: a heading, then either bullets (ul) or a timeline (tl: label, text). No paragraphs. */
  var SL = [
    { mode: 'intro', b: 5, f: -1, e: 'HDFC Life · Servicing vision', h: 'Imagine one brain behind every customer conversation.',
      ul: ['Decides whom to reach, and how', 'Knows the whole customer', 'Hands off to a bot or person, or updates the CRM itself'] },
    { mode: 'signal', panel: 'signal', b: 1, f: 0, e: 'The moment', h: 'It starts with something Madhuri does.',
      tl: [['Day 1', 'Opens her surrender value page'], ['Day 3', 'Opens it again'], ['Day 5', 'A third time. VRM reads a worry about her policy'], ['Next', 'A trained advisor calls. Listen first, no selling']] },
    { mode: 'memory', panel: 'c360', b: 2, f: 1, e: 'The memory', h: 'First, one live picture of Madhuri.',
      ul: ['Her MyAccount visit lands in Customer 360', 'Beside her policy, payments and every past touch', 'Fresh within hours'] },
    { mode: 'brain', panel: 'brain', b: 3, f: 2, e: 'Inside the brain', h: 'Then four questions, asked in order.',
      tl: [['Can we?', 'A hard rule, owned by Compliance'], ['Should we?', 'Scored against her history'], ['How?', 'Voice, WhatsApp, a person or the CRM agent'], ['Then what?', 'The playbook sets the words']] },
    { mode: 'after', panel: 'after', b: 4, f: 3, e: 'After the call', h: 'The result becomes the next move.',
      tl: [['Result', 'The call ends with a result and a promise'], ['Task', 'The CRM agent creates the task in the CRM, with context'], ['Learn', 'Results teach the next decision'], ['Control', 'People can pause any moment']] },
    { mode: 'inbound', panel: 'inbound', b: 5, f: 4, e: 'When customers ask', h: 'A customer can ask anything. VRM answers first.',
      ul: ['Madhuri asks on WhatsApp: when is my next premium due?', 'She gets her answer first', 'Only then, with her consent, a useful suggestion'] },
    { mode: 'year', b: 5, f: -1, e: 'The whole picture', h: 'One brain behind every conversation.',
      ul: ['Signals come in', 'The brain decides', 'The right channel, person or CRM agent acts', 'The result teaches the next decision'], cta: true }
  ];
  var N = SL.length;
  /* the pieces the picture is built from, in the order the chapters add them */
  var LAYERS = ['The moment', 'Customer 360', 'The brain', 'After the call', 'When customers ask'];

  VRM.pages.vision = {
    nav: 'Vision', icon: 'story', title: 'Vision', noHead: true,
    mount: function (el) {
      var last = N - 1, i = 0, playing = true;
      el.innerHTML =
        '<div class="sty is-intro" id="sty">' +
          '<div class="sty-left">' +
            '<div class="sty-copy" id="scopy" aria-live="polite"></div>' +
            '<div class="hud-bar">' +
              '<div class="hud-pick"><span class="hud-k">See it run</span>' +
                '<div class="chips" role="group" aria-label="Choose a customer moment">' +
                  '<button class="chip" data-s="surrender" type="button">Surrender value ×3</button>' +
                  '<button class="chip" data-s="debit" type="button">Auto-debit off</button>' +
                  '<button class="chip" data-s="repeat" type="button">Calls twice</button>' +
                  '<button class="chip" data-s="grievance" type="button">Grievance page</button>' +
                '</div>' +
              '</div>' +
              '<div class="hud-steps">' +
                '<ol class="steps" id="steps"><li data-i="0"><span>1</span>Signal</li><li data-i="1"><span>2</span>Decide</li><li data-i="2"><span>3</span>Act</li><li data-i="3"><span>4</span>Remember</li></ol>' +
                '<p class="stage-text" id="stageText">Madhuri opens her surrender value page three times in five days.</p>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="sty-art" id="stage">' +
            '<div class="iso-wrap" id="isoWrap">' +
              '<svg id="vrm" role="img" aria-labelledby="vrm-t vrm-d" viewBox="-410 -224 900 534" preserveAspectRatio="xMidYMid meet"><title id="vrm-t">How VRM works</title><desc id="vrm-d">An isometric picture. A customer moment enters the VRM tower, which decides whom to reach, how and about what. A sub-agent takes the moment, one or more channels reach the customer, and the outcome is saved to Customer 360.</desc></svg>' +
            '</div>' +
            '<ol class="layers" id="layers" aria-label="What the picture is built from">' + LAYERS.map(function (n, k) { return '<li data-k="' + k + '" title="' + n + '"><i></i>' + n + '</li>'; }).join('') + '</ol>' +
            '<div class="vpanel" id="vpanel" aria-live="polite"></div>' +
          '</div>' +
          '<div class="sty-nav">' +
            '<button class="icon-btn" id="sprev" type="button" aria-label="Previous">' + ic('prev', 18) + '</button>' +
            '<button class="icon-btn" id="splay" type="button" aria-label="Pause the animation"></button>' +
            '<button class="pri" id="snext" type="button"></button>' +
            '<div class="sty-prog" id="sprog" role="group" aria-label="Slides"></div>' +
            '<span class="sty-cnt" id="scnt"></span>' +
            '<button class="mot" id="smot" type="button" hidden></button>' +
          '</div>' +
        '</div>';
      var root = $('#sty', el), copy = $('#scopy', el), layers = $('#layers', el), prog = $('#sprog', el), play = $('#splay', el), cnt = $('#scnt', el);
      prog.innerHTML = SL.map(function (c, k) { return '<button type="button" data-i="' + k + '" aria-label="' + (k === 0 ? 'Intro' : 'Chapter ' + k + ': ' + esc(c.e)) + '"><i></i></button>'; }).join('');
      prog.style.gridTemplateColumns = 'repeat(' + N + ',minmax(0,1fr))';

      function setPlay() {
        play.innerHTML = ic(playing ? 'pause' : 'play', 18);
        play.setAttribute('aria-label', playing ? 'Pause the animation' : 'Play the animation');
        root.classList.toggle('paused', !playing);
      }
      function userPlay(v) { playing = v; setPlay(); VRM.iso.pause(!v); }
      var swapT = 0, modeT = 0, shown = -1, reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      function copyHtml(c) {
        var body = '';
        if (c.tl) body = '<ol class="sty-tl" style="--lw:' + Math.round(Math.max.apply(null, c.tl.map(function (r) { return r[0].length; })) * 7.6 + 6) + 'px">' + c.tl.map(function (r) { return '<li><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></li>'; }).join('') + '</ol>';
        else if (c.ul) body = '<ul class="sty-ul">' + c.ul.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
        return '<p class="sty-e">' + (i === 0 ? '' : String(i).padStart(2, '0') + ' · ') + esc(c.e) + '</p><h2 class="sty-h">' + esc(c.h) + '</h2>' + body +
          (c.cta ? '<div class="sty-cta"><a class="btn primary" href="#/moments">See the 34 moments and the path ' + ic('next', 16) + '</a></div>' : '');
      }
      /* the old text slides out, the new text slides in; the picture on the right keeps going the whole time */
      function swapCopy(c, dir) {
        var html = copyHtml(c);
        clearTimeout(swapT);
        copy.style.setProperty('--dir', dir);
        shown = i;
        if (reduce || !copy.firstChild) { copy.classList.remove('out'); copy.innerHTML = html; zoomUi(); return; }
        copy.classList.add('out');
        swapT = setTimeout(function () { copy.classList.remove('out'); copy.innerHTML = html; zoomUi(); }, 250);
      }
      /* The picture on the right is one canvas. A slide either looks at part of the world (the camera moves), or zooms right into it:
         the world scales up and fades, and the inside view scales up out of the same spot. Leaving does it in reverse. Slides never advance on their own. */
      var art = $('#stage', el), host = $('#vpanel', el), isoWrap = $('#isoWrap', el), navEl = $('.sty-nav', el), panelT = 0, fitT = [];
      var base = { paused: function () { return !playing; }, hold: function () {}, calm: function () { return !!(VRM.motion && VRM.motion.calm()); } };
      var phone = window.matchMedia ? window.matchMedia('(max-width:640px)') : { matches: false };
      var stacked = window.matchMedia ? window.matchMedia('(max-width:900px)') : { matches: false };
      var rowMax = function () { return root.clientHeight - navEl.offsetHeight - 6; };
      /* the views are drawn for a box about 766px wide; on narrower or wider screens the whole view is scaled, so it always reads as the same layout */
      var Z = 1;
      function setZ(z) { Z = z; host.style.setProperty('--z', z.toFixed(3)); }
      /* the box keeps one size on every slide, so the picture never jumps */
      function sizeBox() {
        if (phone.matches) { art.style.height = ''; setZ(1); return; }
        if (stacked.matches) { art.style.height = ''; setZ(Math.max(0.7, Math.min(1.25, (art.clientWidth - 24) / 766))); return; }
        var nat = isoWrap.offsetHeight + layers.offsetHeight;
        art.style.height = Math.max(nat, Math.min(rowMax(), Math.round(art.clientWidth * 0.8))) + 'px';
        setZ(Math.max(0.7, Math.min(1.25, (art.clientWidth - 24) / 766)));
      }
      /* if a view is still taller than the box, shrink it until it fits. Entry animations slide things down a little, which would count as overflow,
         so while measuring the panel's children are held still (an !important rule beats a running animation without restarting it) */
      function over(pn) { var o = 0, k; for (k = 0; k < pn.children.length; k++) o += Math.max(0, pn.children[k].scrollHeight - pn.children[k].clientHeight); return o; }
      function fit() {
        if (phone.matches) return;
        var pn = host.firstChild; if (!pn) return;
        pn.classList.add('msr');
        /* the largest scale at which nothing overflows, found by stepping down; if a step does not help, the overflow is not about size, so stop */
        var z = Z, o = over(pn);
        while (o > 3 && z > 0.56) {
          setZ(Math.max(0.55, z - 0.02));
          var o2 = over(pn);
          if (o2 >= o - 1) { setZ(z); break; }
          z -= 0.02; o = o2;
        }
        pn.classList.remove('msr');
      }
      /* The inside view is opened and closed by the person, never on its own. One button does the next thing: Zoom in, then Zoom out, then Next. */
      var zoomed = false, clearT = 0, seen = {};
      var pri = $('#snext', el);
      function canZoom() { return !!SL[i].panel && !phone.matches; }
      /* one button, always "Next": the first Next opens the inside view, the next one moves on. Back retraces the same steps. */
      function hasStep() { return (canZoom() && !seen[i] && !zoomed) || i < last; }
      function step() { return ['next', 'Next']; }
      function zoomUi() {
        art.classList.toggle('can-zoom', canZoom());
        var st = step();
        pri.innerHTML = '<span>' + st[1] + '</span>' + ic(st[0], 17);
        pri.setAttribute('aria-label', 'Next');
        pri.classList.remove('zm');
        pri.disabled = !hasStep();
      }
      function zoomIn(id) {
        var pid = id || SL[i].panel;
        if (!pid || zoomed) return;
        clearTimeout(clearT); fitT.forEach(clearTimeout); fitT = [];
        zoomed = true;
        if (!id) seen[i] = true;
        sizeBox();
        VRM.panels.open(pid, host, base);
        fit();
        art.classList.add('has-panel');
        fitT = [1800, 6500].map(function (ms) { return setTimeout(fit, ms); });
        zoomUi();
      }
      function zoomOut(quick) {
        if (!zoomed) return;
        zoomed = false;
        fitT.forEach(clearTimeout); fitT = [];
        art.classList.remove('has-panel');
        VRM.panels.close(host, true);
        clearTimeout(clearT);
        clearT = setTimeout(function () { if (!zoomed) host.innerHTML = ''; }, quick ? 100 : 2000);
        zoomUi();
      }
      /* the primary button, and the right arrow key */
      function advance() {
        if (zoomed) next();
        else if (canZoom() && !seen[i]) zoomIn();
        else next();
      }
      /* the left arrow key and the back button: out of the inside view first, then back a slide */
      function back() { if (zoomed) zoomOut(); else prev(); }
      function setPanel(id) {
        /* phones show the view straight away; on a laptop the world is shown first and the person zooms in */
        if (zoomed) zoomOut();
        if (id && phone.matches) { clearTimeout(clearT); setTimeout(function () { sizeBox(); VRM.panels.open(id, host, base); art.classList.add('has-panel'); }, 40); }
        zoomUi();
      }
      var rzT = 0;
      function onResize() { clearTimeout(rzT); rzT = setTimeout(function () { sizeBox(); fitT.forEach(clearTimeout); fitT = [setTimeout(fit, 250)]; }, 120); }
      window.addEventListener('resize', onResize);
      function show(n) {
        var from = i, wasZoomed = zoomed;
        i = Math.max(0, Math.min(last, n));
        var c = SL[i];
        if (zoomed) zoomOut(); else if (phone.matches && art.classList.contains('has-panel')) { art.classList.remove('has-panel'); VRM.panels.close(host); zoomed = false; }
        root.classList.toggle('is-intro', i === 0);
        swapCopy(c, i >= from ? 1 : -1);
        Array.prototype.forEach.call(layers.children, function (li, k) { li.classList.toggle('built', k < c.b); li.classList.toggle('now', k === c.f); });
        playing = true; setPlay();
        VRM.iso.pause(false);
        /* leaving the inside view: the camera starts to glide as the world fades back in, so the move is seen */
        clearTimeout(modeT);
        if (wasZoomed && !phone.matches && !reduce) modeT = setTimeout(function () { VRM.iso.mode(c.mode); }, 650); else VRM.iso.mode(c.mode);
        setPanel(c.panel || null);
        Array.prototype.forEach.call(prog.children, function (b, k) {
          b.classList.toggle('done', k < i); b.classList.toggle('on', k === i);
          if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
        });
        cnt.textContent = i === 0 ? 'Intro' : i + ' / ' + (N - 1);
        sync();
      }
      function next() { if (i < last) show(i + 1); }
      function prev() { show(i - 1); }
      var mot = $('#smot', el);
      function setMot() {
        var m = VRM.motion;
        if (!m || !m.os) { mot.hidden = true; return; }
        mot.hidden = false;
        mot.textContent = m.full ? 'Full motion on · use calm' : 'Calm motion · play full motion';
        mot.setAttribute('aria-label', m.full ? 'Full motion is on. Switch to calm motion.' : 'Your system asks for less motion, so movement is calm. Play full motion.');
      }
      mot.addEventListener('click', function () { VRM.motion.set(!VRM.motion.full); setMot(); });
      function sync() { $('#sprev', el).disabled = (i === 0 && !zoomed); zoomUi(); }
      prog.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) show(+b.getAttribute('data-i')); });
      pri.addEventListener('click', advance);
      $('#sprev', el).addEventListener('click', back);
      play.addEventListener('click', function () { userPlay(!playing); });
      function key(e) {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        var t = e.target && e.target.tagName;
        if (/INPUT|SELECT|TEXTAREA/.test(t)) return;
        if (e.key === 'Escape' && zoomed) { zoomOut(); e.preventDefault(); }
        else if (e.key === 'ArrowRight') { advance(); e.preventDefault(); }
        else if (e.key === 'ArrowLeft') { back(); e.preventDefault(); }
        else if (e.key === ' ' && t !== 'BUTTON' && t !== 'A') { userPlay(!playing); e.preventDefault(); }
      }
      art.addEventListener('click', function (e) {
        if (e.target.closest('a') || e.target.closest('.lib')) return;
        if (!zoomed && canZoom() && !phone.matches) zoomIn();
      });
      document.addEventListener('keydown', key);
      setPlay(); setMot();
      VRM.iso.mount();
      sizeBox();
      show(0);
      setTimeout(sizeBox, 400);
      window.__vrmStory = { show: show, count: N, zoomIn: zoomIn, zoomOut: zoomOut, advance: advance, back: back, state: function () { return { i: i, playing: playing, mode: SL[i].mode, panel: SL[i].panel || null, zoomed: zoomed }; } };
      return function () { clearTimeout(swapT); clearTimeout(modeT); clearTimeout(clearT); clearTimeout(panelT); clearTimeout(rzT); fitT.forEach(clearTimeout); VRM.panels.close(host); document.removeEventListener('keydown', key); window.removeEventListener('resize', onResize); VRM.iso.unmount(); delete window.__vrmStory; };
    }
  };
})();
