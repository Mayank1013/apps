/* VRM isometric scene. A clay-white 3D model in plain SVG: soft blocks, small objects, hairline routes, one glass tower.
   Layout: moments -> VRM tower (on Customer 360) -> sub-agents -> channels -> customer.
   The same picture is used by every slide of the Vision page. VRM.iso.mode(key) builds it up, moves the camera and runs the
   chapter's animation. No dependencies. */
(function () {
  'use strict';
  var inst = null;
  /* Reduced motion: the picture still tells its story (fades, routes drawing, no zoom, no bobbing).
     A visitor whose system asks for less motion can switch full motion on with the button under the picture. */
  var mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var motion = VRM.motion = { os: !!(mq && mq.matches), full: false };
  try { motion.full = localStorage.getItem('vrm-motion') === 'full'; } catch (e) { /* storage can be blocked */ }
  motion.calm = function () { return motion.os && !motion.full; };
  motion.set = function (full) {
    motion.full = !!full;
    try { localStorage.setItem('vrm-motion', full ? 'full' : 'calm'); } catch (e) { /* ignore */ }
    if (inst) inst.refresh();
  };
  VRM.iso = {
    refresh: function () { if (inst) inst.refresh(); },
    mount: function () { var s = document.getElementById('vrm'); if (s) inst = build(s); },
    unmount: function () { if (inst) inst.stop(); inst = null; },
    mode: function (k) { if (inst) inst.mode(k); },
    palette: function (n) { if (inst) inst.palette(n); },
    pause: function (p) { if (inst) inst.pause(p); }
  };

  function build(svg) {
    var dead = false, raf = 0, cur = 'intro', started = false;
    var wrap = document.getElementById('isoWrap');
    function calm() { return motion.calm(); }
    var NS = 'http://www.w3.org/2000/svg';
    var K = 0.8660254;
    function Q(f, l, z) { return [(f + l) * K, (l - f) * 0.5 - (z || 0)]; }
    function r1(n) { return Math.round(n * 10) / 10; }
    function pts(a) { return a.map(function (p) { return r1(p[0]) + ',' + r1(p[1]); }).join(' '); }
    function el(tag, attrs, parent) {
      var e = document.createElementNS(NS, tag);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(e);
      return e;
    }
    function txt(parent, s, attrs) { var t = el('text', attrs || {}, parent); t.textContent = s; return t; }
    function rect(p, x, y, w, h, rx, fill) { return el('rect', { x: x, y: y, width: w, height: h, rx: rx || 0, style: 'fill:' + fill }, p); }
    function circ(p, x, y, r, fill) { return el('circle', { cx: r1(x), cy: r1(y), r: r, style: 'fill:' + fill }, p); }

    var VB = { x: -410, y: -224, w: 900, h: 534 };
    svg.setAttribute('viewBox', VB.x + ' ' + VB.y + ' ' + VB.w + ' ' + VB.h);
    var stageEl = svg.parentNode;

    /* ---------- layout (f runs up-right into the tower, l runs down-right out of it) ---------- */
    var MF = -255, ML = [-84, -28, 28, 84];               /* moments */
    var AL = 150, AF = [-78, -26, 26, 78];                /* sub-agents */
    var CAF = 130, CRMF = 216, CRML = AL;                  /* the CRM agent (end of the agent row), and the CRM it works in: next to the agents, on its own plate */
    var LF = MF, LL = 176;                                /* the moment library: next to the moments, at the end of their row, on its own plate */
    var SLATE = '#4F5D75';                                /* the two stores (library, CRM) share one quiet slate, apart from the blue and the channel colours */
    var HL = 262, HF = [-120, -60, 0, 60, 120];             /* channels */
    var UL = 360, UF = -40, XF = 48;                      /* customer, control-group twin */
    var B1 = -162, B2 = 106, B3 = 206, B4 = 316, RF = -118;
    var PR = 64;                                          /* podium radius */
    var SZ = 5, PZ = 12, Z0 = SZ + PZ;                    /* slab top, pedestal height, object base */
    var TW = 33, SLH = 27, SLG = 5, TZ = 26;              /* tower: half width, slab height, gap, first slab base */
    var ED = 50;

    var CHK = ['voice', 'wa', 'sms', 'mail', 'human'];
    var CHC = CHK.map(function (k) { return VRM.CH[k].color; });
    var CHN = ['Voice', 'WhatsApp', 'SMS', 'Email', 'Human desk'];
    var CHI = ['phone', 'chat', 'sms', 'mail', 'users'];
    var mLab = ['New policy', 'Auto-debit off', 'Birthday', 'Complaint'];
    var aLab = ['Welcome', 'Auto-debit', 'Birthday', 'Voice bot'];
    var BLUE = '#2F6BF0', RED = '#E31E24', VIOLET = '#6B54D6';

    /* ---------- gradients ---------- */
    var defs = el('defs', {}, svg);
    var GST = {};                                             /* gradient id -> its stop elements, so a palette can recolour them */
    function lg(id, x1, y1, x2, y2, stops) {
      var g = el('linearGradient', { id: id, x1: x1, y1: y1, x2: x2, y2: y2 }, defs); GST[id] = [];
      stops.forEach(function (s) { GST[id].push(el('stop', { offset: s[0], 'stop-color': s[1], 'stop-opacity': s[2] == null ? 1 : s[2] }, g)); });
    }
    function rg(id, stops) {
      var g = el('radialGradient', { id: id }, defs); GST[id] = [];
      stops.forEach(function (s) { GST[id].push(el('stop', { offset: s[0], 'stop-color': s[1], 'stop-opacity': s[2] }, g)); });
    }
    lg('cT', 0, 0, 1, 1, [[0, '#FFFFFF'], [1, '#EFF3F9']]);
    lg('cL', 0, 0, 0, 1, [[0, '#F1F5FA'], [1, '#DAE2EF']]);
    lg('cR', 0, 0, 0, 1, [[0, '#E2E8F2'], [1, '#C6D2E5']]);
    lg('cS', 0, 0, 1, 0, [[0, '#F7F9FC'], [0.5, '#E7EDF6'], [1, '#C9D5E8']]);
    lg('gT', 0, 0, 1, 1, [[0, '#E4EFFF', 0.96], [1, '#A7C7FF', 0.92]]);
    lg('gL', 0, 0, 0, 1, [[0, '#86B0FA', 0.94], [1, '#4E82EA', 0.96]]);
    lg('gR', 0, 0, 0, 1, [[0, '#4B79DD', 0.96], [1, '#2B54B6', 0.98]]);
    lg('hT', 0, 0, 1, 1, [[0, '#FFE5E6', 0.96], [1, '#FFA6AA', 0.92]]);
    lg('hL', 0, 0, 0, 1, [[0, '#F98A91', 0.94], [1, '#EA4A55', 0.96]]);
    lg('hR', 0, 0, 0, 1, [[0, '#DB3C48', 0.96], [1, '#B3222E', 0.98]]);
    lg('wT', 0, 0, 1, 1, [[0, '#FFFFFF', 0.9], [1, '#EEF3FB', 0.72]]);
    lg('wL', 0, 0, 0, 1, [[0, '#F6F9FD', 0.78], [1, '#DDE6F4', 0.66]]);
    lg('wR', 0, 0, 0, 1, [[0, '#E6ECF6', 0.78], [1, '#C9D5E8', 0.66]]);
    lg('rfA', 0, 0, 0, 1, [[0, '#7C8EB3'], [1, '#5E7098']]);
    lg('rfB', 0, 0, 0, 1, [[0, '#566887'], [1, '#41526F']]);
    rg('glow', [[0, '#5C96FF', 0.62], [0.55, '#5C96FF', 0.2], [1, '#5C96FF', 0]]);
    rg('glowR', [[0, '#FF5A62', 0.6], [0.55, '#FF5A62', 0.2], [1, '#FF5A62', 0]]);
    rg('sh', [[0, '#0A2A5E', 0.16], [1, '#0A2A5E', 0]]);
    rg('dotg', [[0, '#fff', 0.95], [0.35, '#fff', 0.35], [1, '#fff', 0]]);
    var bf = el('filter', { id: 'blur', x: -0.3, y: -0.6, width: 1.6, height: 2.2 }, defs);
    el('feGaussianBlur', { stdDeviation: 7 }, bf);
    /* colour directions: the clay, the glass of the tower, the glow and the shadow. Page colours live in the stylesheet, keyed by html[data-pal]. */
    var PALS = {
      grey: { cT: ['#FFFFFF', '#F5F5F6'], cL: ['#F3F3F5', '#E0E0E4'], cR: ['#E6E6EA', '#CDCDD3'], cS: ['#FAFAFB', '#EBEBEE', '#D0D0D6'],
        gT: ['#A9C6FF', '#5E97FF'], gL: ['#4D85F4', '#2A5FDA'], gR: ['#3A68DC', '#1F46AC'], wT: ['#FFFFFF', '#F2F2F4'], wL: ['#F7F7F8', '#E3E3E7'], wR: ['#E9E9EC', '#D1D1D7'], glow: '#4F86F5', sh: '#1D1F26' }
    };
    function setPal(name) {
      var P = PALS.grey;
      Object.keys(P).forEach(function (id) {
        var v = P[id];
        if (typeof v === 'string') GST[id].forEach(function (e) { e.setAttribute('stop-color', v); });
        else v.forEach(function (c, i) { if (GST[id][i]) GST[id][i].setAttribute('stop-color', c); });
      });
    }

    /* ---------- layers ---------- */
    var camG = el('g', { 'class': 'cam' }, svg);
    /* the floor is static, so it sits in its own svg and its own compositor layer. It is only repainted when the camera moves. */
    var floorSvg = el('svg', { 'class': 'floor-svg', 'aria-hidden': 'true', viewBox: VB.x + ' ' + VB.y + ' ' + VB.w + ' ' + VB.h, preserveAspectRatio: 'xMidYMid meet' });
    svg.parentNode.insertBefore(floorSvg, svg);
    var camF = el('g', {}, floorSvg);
    var gFloor = camF;
    var gPipes = el('g', {}, camG);
    var gTrail = el('g', {}, camG);
    var gZ = el('g', {}, camG);
    var gCaps = el('g', {}, camG);
    var gTop = el('g', {}, camG);
    var gKeep = el('g', {}, camG);
    var gHud = el('g', { style: 'transition:opacity .5s' }, svg);

    /* ---------- building blocks ---------- */
    function face(parent, cls, ps) { return el('polygon', { 'class': cls, points: pts(ps) }, parent); }
    /* a clay (or glass) box: f0..f1 along f, l0..l1 along l, z0..z1 up. Left face = f0 side, right face = l1 side. */
    function box(parent, f0, f1, l0, l1, z0, z1, kind) {
      var g = el('g', { 'class': 'bx ' + (kind || 'clay') }, parent);
      /* soft edges: the faces are pulled in by r and stroked with their own fill at width 2r, so every corner is round */
      var r = /ghost|white/.test(kind || '') ? 0 : Math.min(4.2, 0.3 * Math.min(f1 - f0, l1 - l0, z1 - z0));
      var a0 = f0 + r, a1 = f1 - r, b0 = l0 + r, b1 = l1 - r, c0 = z0 + r, c1 = z1 - r, sw = 'stroke-width:' + r1(2 * r) + 'px';
      face(g, 'l', [Q(a0, b0, c1), Q(a0, b1, c1), Q(a0, b1, c0), Q(a0, b0, c0)]).setAttribute('style', sw);
      face(g, 'r', [Q(a0, b1, c1), Q(a1, b1, c1), Q(a1, b1, c0), Q(a0, b1, c0)]).setAttribute('style', sw);
      face(g, 't', [Q(a0, b0, c1), Q(a1, b0, c1), Q(a1, b1, c1), Q(a0, b1, c1)]).setAttribute('style', sw);
      el('polyline', { 'class': 'hl', points: pts([Q(a0, b0, c1), Q(a0, b1, c1), Q(a1, b1, c1)]) }, g);
      el('line', { 'class': 'cr', x1: r1(Q(a0, b1, c0)[0]), y1: r1(Q(a0, b1, c0)[1]), x2: r1(Q(a0, b1, c1)[0]), y2: r1(Q(a0, b1, c1)[1]) }, g);
      return g;
    }
    function cyl(parent, cf, cl, r, z0, z1, kind) {
      var c0 = Q(cf, cl, z0), c1 = Q(cf, cl, z1), rx = r * 1.2247, ry = r * 0.7071;
      var g = el('g', { 'class': 'cy ' + (kind || 'clay') }, parent);
      el('path', { 'class': 's', d: 'M' + r1(c1[0] - rx) + ' ' + r1(c1[1]) + ' L' + r1(c0[0] - rx) + ' ' + r1(c0[1]) + ' A' + r1(rx) + ' ' + r1(ry) + ' 0 0 0 ' + r1(c0[0] + rx) + ' ' + r1(c0[1]) + ' L' + r1(c1[0] + rx) + ' ' + r1(c1[1]) + ' Z' }, g);
      el('ellipse', { 'class': 't', cx: r1(c1[0]), cy: r1(c1[1]), rx: r1(rx), ry: r1(ry) }, g);
      return g;
    }
    function ell(parent, f, l, z, r, attrs) {
      var c = Q(f, l, z);
      var a = { cx: r1(c[0]), cy: r1(c[1]), rx: r1(r * 1.2247), ry: r1(r * 0.7071) };
      for (var k in attrs) a[k] = attrs[k];
      return el('ellipse', a, parent);
    }
    /* a group whose local x runs along f and local y along l, lying flat at height z */
    function flat(parent, f, l, z) {
      var p = Q(f, l, z);
      return el('g', { transform: 'matrix(' + K + ' -0.5 ' + K + ' 0.5 ' + r1(p[0]) + ' ' + r1(p[1]) + ')' }, parent);
    }
    /* a group lying flat like the logo on a block: local x runs along l, local up runs along f (so a mark reads like print on the top) */
    function flatL(parent, f, l, z) {
      var p = Q(f, l, z);
      return el('g', { transform: 'matrix(' + K + ' 0.5 ' + (-K) + ' 0.5 ' + r1(p[0]) + ' ' + r1(p[1]) + ')' }, parent);
    }
    /* a logo set into the top of an object: a raised, rounded tile in the object's colour with a white glyph on it */
    function mark(g, f, l, z, glyph, o) {
      o = o || {};
      var s = o.s || 14, h = o.h == null ? 1.7 : o.h;
      box(g, f - s / 2, f + s / 2, l - s / 2, l + s / 2, z, z + h, o.ghost ? 'tile ghostbox' : 'tile');
      var t = flatL(g, f, l, z + h + 0.12);
      var ig = el('g', { 'class': 'ico mk', transform: 'scale(' + r1(s * 0.6 / 24 * 100) / 100 + ') translate(-12 -12)', style: 'stroke:' + (o.ghost ? '#9AA9C4' : '#fff') }, t);
      ig.innerHTML = VRM.icons[glyph] || '';
    }
    /* a group standing on the left (f0) face: local x along l, y downward */
    function wallL(parent, f, l, z) { var p = Q(f, l, z); return el('g', { transform: 'matrix(' + K + ' 0.5 0 1 ' + r1(p[0]) + ' ' + r1(p[1]) + ')' }, parent); }
    /* a group standing on the right (l1) face: local x along f, y downward */
    function wallR(parent, f, l, z) { var p = Q(f, l, z); return el('g', { transform: 'matrix(' + K + ' -0.5 0 1 ' + r1(p[0]) + ' ' + r1(p[1]) + ')' }, parent); }
    function floorText(parent, s, f, l, along) {
      var p = Q(f, l, 0);
      var m = along === 'l' ? 'matrix(' + K + ' 0.5 ' + (-K) + ' 0.5 ' : 'matrix(' + K + ' -0.5 ' + K + ' 0.5 ';
      return txt(parent, s, { 'class': 'gt', transform: m + r1(p[0]) + ' ' + r1(p[1]) + ')', 'text-anchor': 'middle' });
    }
    function shadow(parent, f0, f1, l0, l1, h) {
      var s = h * 1.1;
      return el('polygon', { 'class': 'sdw', points: pts([Q(f0 - 2, l0, 0), Q(f1 + 3, l0, 0), Q(f1 + 3, l1 + s, 0), Q(f0 - 2, l1 + s, 0)]) }, parent);
    }
    function billboard(parent, f, l, z) { var p = Q(f, l, z); return el('g', { transform: 'translate(' + r1(p[0]) + ' ' + r1(p[1]) + ')' }, parent); }
    function icon(parent, name, s, col) {
      var g = el('g', { 'class': 'ico', transform: 'scale(' + s + ') translate(-12 -12)', style: 'stroke:' + (col || '#fff') }, parent);
      g.innerHTML = VRM.icons[name] || '';
      return g;
    }

    /* ---------- the floor: a quiet circuit board. Thin traces in bundles, a few chips and vias, fading out towards the edges ---------- */
    (function () {
      var seed = 23;
      function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
      var cf = -80, cl = 140, buckets = [[], [], [], [], []], chips = [], vias = [];
      function bucketOf(f, l) { var o = Math.max(0, 1 - Math.hypot(f - cf, (l - cl) * 0.9) / 400); return Math.min(4, Math.round(o * 4.2)); }
      function line(poly, b) {
        buckets[b].push('M' + poly.map(function (p) { var q = Q(p[0], p[1], 0); return r1(q[0]) + ' ' + r1(q[1]); }).join('L'));
      }
      for (var n = 0; n < 130; n++) {
        var f0 = Math.round((-640 + rnd() * 1000) / 16) * 16, l0 = Math.round((-420 + rnd() * 1120) / 16) * 16;
        var horiz = rnd() < 0.5, d1 = rnd() < 0.5 ? 1 : -1, d2 = rnd() < 0.5 ? 1 : -1;
        var len1 = (4 + Math.floor(rnd() * 14)) * 16, len2 = (2 + Math.floor(rnd() * 9)) * 16;
        var P0 = [f0, l0], P1 = horiz ? [f0 + d1 * len1, l0] : [f0, l0 + d1 * len1];
        var P2 = horiz ? [P1[0], P1[1] + d2 * len2] : [P1[0] + d2 * len2, P1[1]];
        var n0 = horiz ? [0, d1 * 0 + 1] : [1, 0], n1 = horiz ? [1, 0] : [0, 1];
        if (!horiz) { n0 = [1, 0]; n1 = [0, 1]; }
        var bundle = Math.min(2, rnd() < 0.42 ? 3 : (rnd() < 0.3 ? 2 : 1)), gap = 5;
        for (var k = 0; k < bundle; k++) {
          var off = (k - (bundle - 1) / 2) * gap;
          var A = [P0[0] + off * n0[0], P0[1] + off * n0[1]];
          var B = [P1[0] + off * (n0[0] + n1[0]), P1[1] + off * (n0[1] + n1[1])];
          var C = [P2[0] + off * n1[0], P2[1] + off * n1[1]];
          line([A, B, C], bucketOf(P1[0], P1[1]));
        }
        var e = rnd();
        if (e < 0.5) chips.push([P2[0], P2[1], horiz, bucketOf(P2[0], P2[1])]);
        else vias.push([P2[0], P2[1], bucketOf(P2[0], P2[1])]);
        if (rnd() < 0.5) vias.push([P0[0], P0[1], bucketOf(P0[0], P0[1])]);
      }
      buckets.forEach(function (bk, i) { if (bk.length) el('path', { 'class': 'trc', d: bk.join(''), style: 'stroke-opacity:' + (0.05 + i * 0.065).toFixed(3) }, gFloor); });
      chips.forEach(function (c) {
        var t = flat(gFloor, c[0], c[1], 0), w = c[2] ? 14 : 9, h = c[2] ? 9 : 14;
        el('rect', { 'class': 'chp', x: -w / 2, y: -h / 2, width: w, height: h, rx: 1.6, style: 'opacity:' + (0.07 + c[3] * 0.05).toFixed(2) }, t);
      });
      vias.forEach(function (v) {
        var q = Q(v[0], v[1], 0);
        el('ellipse', { 'class': 'via', cx: r1(q[0]), cy: r1(q[1]), rx: 3.4, ry: 2, style: 'opacity:' + (0.08 + v[2] * 0.06).toFixed(2) }, gFloor);
      });
    })();

    /* ---------- zones, in back-to-front order ---------- */
    var gDeco = el('g', { 'class': 'dz deco' }, gZ);          /* a ghost cube: the moments still to come */
    var zPod = el('g', {}, gZ), zFact = el('g', {}, gZ), zAgt = el('g', {}, gZ), zMom = el('g', {}, gZ), zChn = el('g', {}, gZ), zCus = el('g', {}, gZ);

    (function () {
      var f = -118, l = -226, z0 = 58, h = 46, hh = h / 2;
      var dsh = el('g', { 'class': 'sh' }, gDeco);
      el('polygon', { 'class': 'sdw', points: pts([Q(f - hh + 6, l - hh + 8, 0), Q(f + hh + 10, l - hh + 8, 0), Q(f + hh + 10, l + hh + 14, 0), Q(f - hh + 6, l + hh + 14, 0)]) }, dsh);
      var g = el('g', { 'class': 'float slow' }, gDeco);
      box(g, f - hh, f + hh, l - hh, l + hh, z0, z0 + h, 'white');
      var c = Q(f, l, z0 + h * 0.5);
      el('path', { 'class': 'dash', d: 'M' + r1(Q(f - hh, l + hh, z0 + 5)[0]) + ' ' + r1(Q(f - hh, l + hh, z0 + 5)[1]) + ' L' + r1(Q(f - hh, l + hh, z0 + h - 5)[0]) + ' ' + r1(Q(f - hh, l + hh, z0 + h - 5)[1]) }, g);
    })();

    /* slabs under each row */
    var pd = {};
    function slab(key, zone, f0, f1, l0, l1) {
      var g = el('g', { 'class': 'dz pad' }, zone);
      var sh = el('g', { 'class': 'sh' }, g);
      shadow(sh, f0, f1, l0, l1, 22);
      box(g, f0, f1, l0, l1, 0, SZ, 'clay slab');
      pd[key] = g;
      return g;
    }
    var padM = slab('m', zMom, MF - 31, MF + 31, -110, 110);
    var padA = slab('a', zAgt, AF[0] - 26, CAF + 26, AL - 31, AL + 31);
    var padS = slab('s', zAgt, CRMF - 38, CRMF + 38, CRML - 38, CRML + 38);
    var padL = slab('l', zMom, LF - 40, LF + 40, LL - 40, LL + 40);
    var padH = slab('h', zChn, -150, 150, HL - 31, HL + 31);
    var padU = slab('u', zCus, UF - 40, UF + 36, UL - 36, UL + 36);
    var padX = slab('x', zCus, XF - 36, XF + 40, UL - 36, UL + 36);
    floorText(padM, 'MOMENTS', MF - 52, 0, 'l');
    floorText(padA, 'SUB-AGENTS', -28, AL + 40, 'f');
    floorText(padS, 'SYSTEMS', CRMF, CRML - 49, 'f');
    floorText(padL, 'LIBRARY', LF + 58, LL, 'l');
    floorText(padH, 'CHANNELS', 148, HL + 40, 'f');
    floorText(padU, 'CUSTOMER', UF - 2, UL + 58, 'f');

    /* ---------- the podium: Customer 360, with the ribbon and the glass tower above it ---------- */
    var gFoundA = el('g', { 'class': 'dz found' }, zPod);
    var gTowerW = el('g', { 'class': 'dz tower' }, zPod);
    var gFoundB = el('g', { 'class': 'dz found' }, zPod);

    (function () {
      var sh = el('g', { 'class': 'sh' }, gFoundA);
      el('ellipse', { cx: r1(Q(0, 0, 0)[0] + 10), cy: r1(Q(0, 0, 0)[1] + 20), rx: 96, ry: 54 }, sh).setAttribute('class', 'sdw');
      cyl(gFoundA, 0, 0, PR, 0, 12, 'clay');
      cyl(gFoundA, 0, 0, PR - 12, 12, 16, 'clay');
      ell(gFoundA, 0, 0, 16.2, 41, { 'class': 'disc' });
      ell(gFoundA, 0, 0, 16.3, 51, { 'class': 'groove' });
      ell(gFoundA, 0, 0, 16.3, 33, { 'class': 'groove' });
      ell(gFoundA, 0, 0, 12.2, PR - 0.4, { 'class': 'rim' });
      /* the glow the tower stands in */
      var gl = Q(0, 0, 17);
      el('ellipse', { 'class': 'glow', cx: r1(gl[0]), cy: r1(gl[1]), rx: 104, ry: 60, fill: 'url(#glow)' }, gFoundA);
      el('ellipse', { 'class': 'glow red', cx: r1(gl[0]), cy: r1(gl[1]), rx: 104, ry: 60, fill: 'url(#glowR)' }, gFoundA);
    })();

    /* ribbon: Customer 360, drifting round the tower. Back half behind it, front half in front. */
    var RC = Q(0, 0, 36), RX = 98, RY = 56, ribbons = [];
    (function () {
      var unit = 'CUSTOMER 360  ·  ONE LIVE PICTURE  ·  ';
      var W = 262;
      function arc(parent, sweep, id) {
        var d = 'M' + r1(RC[0] - RX) + ' ' + r1(RC[1]) + ' A' + RX + ' ' + RY + ' 0 0 ' + sweep + ' ' + r1(RC[0] + RX) + ' ' + r1(RC[1]);
        var g = el('g', { 'class': 'rbn' }, parent);
        el('path', { 'class': 'b1', d: d }, g);
        el('path', { 'class': 'b2', d: d, id: id }, g);
        if (sweep === 1) { ribbons.push(g); return; }
        var t = el('text', { 'class': 'rt' }, g);
        var tp = el('textPath', { href: '#' + id, startOffset: '0', textLength: W * 3, lengthAdjust: 'spacing' }, t);
        tp.textContent = unit + unit + unit;
        {
          var a = el('animate', { attributeName: 'startOffset', from: '-' + W, to: '0', dur: '22s', repeatCount: 'indefinite' }, tp);
          a.setAttribute('calcMode', 'linear');
        }
        ribbons.push(g);
      }
      arc(gFoundA, 1, 'rbB');
      arc(gFoundB, 0, 'rbF');
    })();

    /* the tower: three glass slabs that light up one by one */
    var layers = [];
    var gTowerF = el('g', { 'class': 'float' }, gTowerW);
    ['WHOM', 'HOW', 'WHAT'].forEach(function (name, i) {
      var z0 = TZ + i * (SLH + SLG);
      var g = box(gTowerF, -TW, TW, -TW, TW, z0, z0 + SLH, 'glass slab');
      var lp = Q(-TW, 0, z0 + SLH / 2);
      txt(g, name, { 'class': 'lt', transform: 'matrix(' + K + ' 0.5 0 1 ' + r1(lp[0]) + ' ' + r1(lp[1]) + ')', 'text-anchor': 'middle', 'dominant-baseline': 'central' });
      /* a thin inner frame so the slab reads as glass, not as paint */
      var fz = z0 + 5, fh = SLH - 10, fi = TW - 7;
      el('polyline', { 'class': 'inner', points: pts([Q(-fi, TW, fz), Q(fi, TW, fz), Q(fi, TW, fz + fh), Q(-fi, TW, fz + fh), Q(-fi, TW, fz)]) }, g);
      layers.push(g);
    });
    var topZ = TZ + 3 * SLH + 2 * SLG;
    var topY = Q(TW, -TW, topZ)[1];
    var gTitle = el('g', { 'class': 'ttl' }, gTowerW);
    /* the logo is set into the top of the tower, like print on the hero block */
    (function () {
      var t = flatL(gTowerF, 0, 0, topZ + 0.2);
      el('rect', { 'class': 'logo-pl', x: -26, y: -17, width: 52, height: 34, rx: 9 }, t);
      txt(t, 'VRM', { x: 0, y: 9.5, 'text-anchor': 'middle', 'class': 'logo-w' });
      var ig = el('g', { 'class': 'ico', transform: 'translate(0 -27) scale(.46) translate(-12 -12)', style: 'stroke:#fff;opacity:.9' }, t);
      ig.innerHTML = VRM.icons.brain;
    })();
    txt(gTitle, 'Intelligence layer', { x: 0, y: r1(topY - 20), 'text-anchor': 'middle', 'class': 'hub-sub' });

    /* what Customer 360 knows: five small tiles stand round the front of the podium */
    var FACTS = [['Payments', 'card'], ['Policy', 'doc'], ['Past calls', 'phone'], ['Language', 'lang'], ['Consent', 'tick']];
    var FANG = [-80, -40, 0, 40, 80], FR = 108, factG = [];
    function factPos(i) { var th = FANG[i] * Math.PI / 180, c = Math.cos(th), sn = Math.sin(th); return [FR * (-0.7071 * c + 0.7071 * sn), FR * (0.7071 * c + 0.7071 * sn)]; }
    FACTS.forEach(function (ft, i) {
      var p = factPos(i), g = el('g', { 'class': 'dz fact' }, zFact);
      var b = billboard(g, p[0], p[1], 0);
      el('ellipse', { cx: 3, cy: 4, rx: 22, ry: 10, fill: 'url(#sh)' }, b);
      cyl(g, p[0], p[1], 10, 0, 4, 'clay');
      var up = el('g', { 'class': 'bob', style: 'animation-delay:' + (i * 0.5) + 's' }, el('g', { transform: 'translate(0 -4)' }, b));
      el('line', { 'class': 'pole', x1: 0, y1: 0, x2: 0, y2: -13 }, up);
      var tile = el('g', { 'class': 'ftile' }, up);
      el('rect', { x: -21, y: -49, width: 42, height: 36, rx: 11 }, tile);
      var ig = el('g', { transform: 'translate(0 -31)' }, tile);
      if (ft[1] === 'lang') txt(ig, 'Aa', { 'class': 'faa', 'text-anchor': 'middle', 'dominant-baseline': 'central' });
      else if (ft[1] === 'card') { var cg = el('g', { 'class': 'ico', transform: 'scale(.76) translate(-12 -12)', style: 'stroke:#2F6BF0' }, ig); cg.innerHTML = '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M3 10.5h18M7 15h4"/>'; }
      else icon(ig, ft[1], 0.76, '#2F6BF0');
      var cp = Q(p[0], p[1], 0);
      var side = i === 0 ? -1 : i === 4 ? 1 : 0;
      txt(g, ft[0], { 'class': 'flab', x: r1(cp[0] + side * 24), y: r1(cp[1] + (side ? 4 : 25)), 'text-anchor': side < 0 ? 'end' : side > 0 ? 'start' : 'middle' });
      factG.push(g);
    });

    /* ---------- hairline routes, grouped by stage so a chapter can bring them in one at a time ---------- */
    var PZ0 = 0.5;
    var gNet = el('g', { 'class': 'net dz' }, gPipes), gDynCur = null;
    var gP = {};
    ['in', 'ag', 'out', 'ch', 'ret', 'hd'].forEach(function (k) { gP[k] = gNet; });
    function path(route, z) { return 'M' + route.map(function (p) { var s = Q(p[0], p[1], z); return r1(s[0]) + ' ' + r1(s[1]); }).join(' L'); }
    function pipe(zone, route) {
      var d = path(route, PZ0);
      el('path', { 'class': 'pipe-u', d: d }, gP[zone]);
      el('path', { 'class': 'pipe', d: d }, gP[zone]);
    }
    ML.forEach(function (l) { pipe('in', [[MF + 24, l], [B1, l]]); });
    pipe('in', [[B1, ML[0]], [B1, ML[3]]]);
    pipe('in', [[B1, 0], [-ED, 0]]);
    pipe('ag', [[0, ED], [0, B2]]);
    pipe('ag', [[AF[0], B2], [AF[3], B2]]);
    AF.forEach(function (f) { pipe('ag', [[f, B2], [f, AL - 24]]); });
    AF.forEach(function (f) { pipe('out', [[f, AL + 24], [f, B3]]); });
    pipe('ag', [[AF[3], B2], [CAF, B2]]);
    pipe('ag', [[CAF, B2], [CAF, AL - 24]]);
    pipe('out', [[CAF + 24, AL], [CRMF - 26, AL]]);
    pipe('out', [[HF[0], B3], [HF[3], B3]]);
    HF.slice(0, 4).forEach(function (f) { pipe('out', [[f, B3], [f, HL - 24]]); });
    HF.slice(0, 4).forEach(function (f) { pipe('ch', [[f, HL + 24], [f, B4]]); });
    pipe('ch', [[HF[0], B4], [HF[3], B4]]);
    pipe('ch', [[UF, B4], [UF, UL - 24]]);
    pipe('hd', [[0, B2], [0, B3]]);
    pipe('hd', [[HF[3], B3], [HF[4], B3]]);
    pipe('hd', [[HF[4], B3], [HF[4], HL - 24]]);
    pipe('hd', [[HF[4], HL + 24], [HF[4], B4]]);
    pipe('hd', [[HF[3], B4], [HF[4], B4]]);
    pipe('ret', [[UF, UL + 8], [RF, UL + 8], [RF, 70], [-70, 70], [-70, 28]]);

    /* the routes a slide needs, drawn fresh for it (the full network only shows on the overview slides) */
    function setPipes(routes) {
      if (gDynCur) { var old = gDynCur; old.classList.add('out'); setTimeout(function () { old.remove(); }, 600); gDynCur = null; }
      if (!routes || !routes.length) return;
      var g = el('g', { 'class': 'dynp' }, gPipes);
      routes.forEach(function (r) { var d = path(r, PZ0); el('path', { 'class': 'pipe-u', d: d }, g); el('path', { 'class': 'pipe', d: d }, g); });
      gDynCur = g;
    }

    /* ---------- small objects, each standing on its own pedestal ---------- */
    /* every object carries its own logo on top, a raised tile in its colour */
    function dDoc(g, f, l, z) {
      box(g, f - 9, f + 13, l - 12, l + 16, z, z + 2, 'clay');
      box(g, f - 11, f + 11, l - 14, l + 14, z + 2, z + 6, 'clay');
      mark(g, f, l, z + 6, 'vision', { s: 19 });
    }
    function dCard(g, f, l, z) {
      box(g, f - 14, f + 14, l - 11, l + 11, z, z + 4, 'clay');
      mark(g, f, l, z + 4, 'card', { s: 20 });
    }
    function dStack(g, f, l, z) {
      box(g, f - 11, f + 11, l - 10, l + 10, z, z + 4, 'clay');
      box(g, f - 9, f + 13, l - 8, l + 12, z + 4, z + 8, 'clay');
      mark(g, f + 2, l + 2, z + 8, 'repeat', { s: 18 });
    }
    /* the grievance page: a red block that wants attention */
    function dAlarm(g, f, l, z) {
      box(g, f - 12, f + 12, l - 12, l + 12, z, z + 14, 'clay');
      box(g, f - 9, f + 9, l - 9, l + 9, z + 14, z + 20, 'clay');
      mark(g, f, l, z + 20, 'alert', { s: 18, h: 2 });
    }
    /* the moment library: a small card cabinet with three drawers, one per stage (VSM, VEM, VRM). It opens the Moments and path page. */
    function dLib(g, f, l, z) {
      box(g, f - 17, f + 17, l - 17, l + 17, z, z + 28, 'clay');
      var tiers = ['#2E394D', '#66748D', '#B2BCCB'];
      function drawers(w, x0, w0) {
        [0, 1, 2].forEach(function (i) {
          var y = 3 + i * 8.6;
          rect(w, x0, y, w0, 7, 2.6, 'var(--drw)');
          rect(w, x0 + w0 / 2 - 5, y + 2.6, 10, 1.8, 0.9, tiers[i]);
          rect(w, x0 + 2.4, y + 2.2, 2.6, 2.6, 1.3, tiers[i]);
        });
      }
      drawers(wallR(g, f - 17, l + 17, z), 3, 28);
      drawers(wallL(g, f - 17, l - 17, z), 3, 28);
      mark(g, f, l, z + 28, 'features', { s: 22, h: 2 });
    }
    /* the CRM: the customer-record system the CRM agent works in. Three stacked discs, like a record store. */
    function dCrm(g, f, l, z) {
      [0, 1, 2].forEach(function (i) { cyl(g, f, l, 15, z + i * 13, z + i * 13 + 10, 'clay'); });
      mark(g, f, l, z + 36, 'db', { s: 18, h: 1.8 });
    }
    function dBot(g, f, l, z, ghost, glyph) {
      var kind = ghost ? 'ghostbox' : 'clay';
      box(g, f - 7, f + 7, l - 7, l + 7, z, z + 3, kind);
      box(g, f - 12, f + 12, l - 12, l + 12, z + 3, z + 19, kind);
      /* two small ear panels, so it reads as a helper and not as a box */
      box(g, f - 15, f - 12, l - 4, l + 4, z + 8, z + 14, kind);
      box(g, f + 12, f + 15, l - 4, l + 4, z + 8, z + 14, kind);
      var e = wallR(g, f - 9.5, l + 12, z + 15);
      rect(e, 0, 0, 19, 9.5, 4.2, ghost ? '#CBD5E8' : '#1E3A78');
      if (!ghost) {
        rect(e, 4.2, 2, 3.8, 4.2, 1.9, '#9CC8FF'); rect(e, 11, 2, 3.8, 4.2, 1.9, '#9CC8FF');
        el('path', { d: 'M7.600 6.900 q1.900 1.400 3.800 0', fill: 'none', stroke: '#9CC8FF', 'stroke-width': 1, 'stroke-linecap': 'round' }, e);
        var ch = wallR(g, f - 9.5, l + 12, z + 3);
        circ(ch, 15.500, 1.700, 1.100, '#7FE0A6');
      }
      mark(g, f, l, z + 19, glyph || 'bot', { s: 16, h: 1.8, ghost: ghost });
    }
    /* a channel: a low white module with a coloured tile on top and a ring of its colour on the floor. The only place the channel colour lives. */
    function dChannel(g, f, l, z, col, glyph) {
      var c = Q(f, l, z + 0.5);
      el('ellipse', { 'class': 'chring', cx: r1(c[0]), cy: r1(c[1]), rx: 36, ry: 20.700, style: 'stroke:' + col }, g);
      box(g, f - 15, f + 15, l - 15, l + 15, z, z + 10, 'clay');
      mark(g, f, l, z + 10, glyph, { s: 23, h: 3 });
    }

    /* the customer: a simple person avatar (shoulders and head). The shirt takes the colour of the last channel that reached her. */
    var avH = el('radialGradient', { id: 'avH', cx: 0.36, cy: 0.3, r: 0.85 }, defs);
    [[0, '#FFFFFF'], [0.6, '#F1F5FB'], [1, '#D3DEEF']].forEach(function (st) { el('stop', { offset: st[0], 'stop-color': st[1] }, avH); });
    lg('avS', 0, 0, 0, 1, [[0, '#FFFFFF', 0.30], [1, '#0A2A5E', 0.18]]);
    defs.insertAdjacentHTML('beforeend', VRM.art.personDefs('st') +
      '<clipPath id="stclip"><circle cx="32" cy="32" r="32"/></clipPath><radialGradient id="stbg" cx=".5" cy=".3" r=".85"><stop offset="0" stop-color="#F7F9FC"/><stop offset="1" stop-color="#DCE4EF"/></radialGradient>');
    function dAvatar(g, f, l, z, ghost) {
      /* a round portrait standing on the pedestal, the same drawing as the profile card */
      var b = billboard(g, f, l, z + 1), a = el('g', { 'class': ghost ? 'av avg' : 'av', transform: 'translate(0 -31) scale(0.97) translate(-32 -32)' }, b);
      el('circle', { 'class': 'avbg', cx: 32, cy: 32, r: 32, fill: 'url(#stbg)' }, a);
      var c = el('g', { 'clip-path': 'url(#stclip)' }, a);
      c.innerHTML = VRM.art.personShapes('st');
      if (!ghost) {
        /* the kurta takes a tint of the last channel that reached her */
        var t = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        t.setAttribute('class', 'avt'); t.setAttribute('d', 'M6 64C6 52.500 16.500 46.500 32 46.500S58 52.500 58 64z');
        c.insertBefore(t, c.children[2]);
      }
      el('circle', { 'class': 'avring', cx: 32, cy: 32, r: 31.200, fill: 'none' }, a);
      if (ghost) return;
      var og = el('g', { 'class': 'ok', transform: 'translate(26 -50)' }, b);
      circ(og, 0, 0, 9, '#469364');
      el('path', { d: 'M-4 .5L-1.2 3.3L4.2 -2.6', fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, og);
    }

    /* ---------- nodes: a pedestal plus an object, with a lift on "on" ---------- */
    var nodes = {}, specs = [];
    function spec(zone, id, f, l, o) { specs.push({ zone: zone, id: id, f: f, l: l, o: o }); }
    ML.forEach(function (l, i) {
      spec(zMom, 'm' + i, MF, l, { k: 'mom', c: i === 3 ? RED : BLUE, h: [8, 6, 12, 36][i], click: i,
        draw: [dDoc, dCard, dStack, dAlarm][i] });
    });
    var AG = ['shield', 'wallet', 'repeat', 'phone'];
    AF.forEach(function (f, i) { spec(zAgt, 'a' + i, f, AL, { k: 'agt', c: BLUE, h: 36, ghost: i === 3, draw: function (g, f2, l2, z) { dBot(g, f2, l2, z, i === 3, AG[i]); } }); });
    /* VRM starts the CRM agent, and the CRM agent makes the change in the CRM itself */
    spec(zAgt, 'a4', CAF, AL, { k: 'agt', c: BLUE, h: 36, draw: function (g, f2, l2, z) { dBot(g, f2, l2, z, false, 'bolt'); } });
    spec(zAgt, 'crm', CRMF, CRML, { k: 'crm', c: SLATE, h: 58, hw: 21, draw: dCrm, cap: 'CRM' });
    spec(zMom, 'lib', LF, LL, { k: 'lib', c: SLATE, h: 46, hw: 24, draw: dLib, href: '#/moments', cap: 'Moment library ›' });
    HF.forEach(function (f, i) { spec(zChn, 'c' + i, f, HL, { k: 'chn', c: CHC[i], h: 46, hw: 16, draw: function (g, f2, l2, z) { dChannel(g, f2, l2, z, CHC[i], CHI[i]); } }); });
    spec(zCus, 'cust', UF, UL, { k: 'cust', c: BLUE, h: 54, hw: 21, draw: dAvatar, cap: 'Customer' });
    spec(zCus, 'ctl', XF, UL, { k: 'ctl', c: '#9AA9C4', h: 54, hw: 21, ghost: true, draw: function (g, f, l, z) { dAvatar(g, f, l, z, true); }, cap: 'Control group' });
    var DEFCAP = { m0: 'Surrender value', m1: 'Auto-debit off', m2: 'Calls twice', m3: 'Grievance page', a0: 'Policy review', a1: 'Auto-debit', a2: 'Repeat contact', a3: 'Voice bot', a4: 'CRM agent', c0: 'Voice', c1: 'WhatsApp', c2: 'SMS', c3: 'Email', c4: 'Human desk' };
    specs.sort(function (a, b) { return (a.l - a.f) - (b.l - b.f); });
    specs.forEach(function (s) {
      var o = s.o, hw = o.hw || 17;
      var g = el('g', { 'class': 'node dz ' + o.k + (o.ghost ? ' ghost' : ''), style: '--c:' + o.c }, s.zone);
      var sp = Q(s.f, s.l, SZ);
      el('ellipse', { cx: r1(sp[0] + 4), cy: r1(sp[1] + 4), rx: hw * 2.3, ry: hw * 1.35, fill: 'url(#sh)' }, g);
      box(g, s.f - hw, s.f + hw, s.l - hw, s.l + hw, SZ, Z0, 'clay ped');
      face(g, 'hi', [Q(s.f - hw, s.l - hw, Z0), Q(s.f + hw, s.l - hw, Z0), Q(s.f + hw, s.l + hw, Z0), Q(s.f - hw, s.l + hw, Z0)]);
      var lift = el('g', { 'class': 'lift' }, g);
      o.draw(lift, s.f, s.l, Z0);
      /* a name under (or, for the moments, beside) every object, shown where the slide needs it */
      var capEl = txt(gCaps, '', { 'class': 'cap' }), cx0, cy0, anc;
      if (s.id === 'lib') { var lp0 = Q(s.f, s.l, Z0 + o.h + 24); cx0 = lp0[0]; cy0 = lp0[1]; anc = 'middle'; }
      else if (s.id === 'm0') { var tp0 = Q(s.f, s.l, SZ); cx0 = tp0[0]; cy0 = tp0[1] - 66; anc = 'middle'; }
      else if (o.k === 'mom') { var lp = Q(s.f - hw, s.l - hw, SZ); cx0 = lp[0] - 8; cy0 = lp[1] + 14; anc = 'end'; }
      else { var bp = Q(s.f, s.l, SZ); cx0 = bp[0]; cy0 = bp[1] + hw + 15; anc = 'middle'; }
      nodes[s.id] = { g: g, f: s.f, l: s.l, top: Z0 + o.h, hw: hw, capEl: capEl, cx: cx0, cy: cy0, anchor: anc, defCap: o.cap || DEFCAP[s.id] || '' };
      if (o.href) {
        g.style.cursor = 'pointer';
        g.setAttribute('role', 'link'); g.setAttribute('tabindex', '0'); g.setAttribute('aria-label', 'Open the moment library and the path');
        g.addEventListener('click', function (e) { e.stopPropagation(); location.hash = o.href; });
        g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.hash = o.href; } });
      }
      if (o.click != null) {
        g.style.cursor = 'pointer';
        g.addEventListener('click', function () { if (cur === 'intro') choose(o.click); });
      }
    });

    /* channel key: top-left of the frame (fixed to the frame, not to the camera) */
    (function () {
      var x0 = -378, y0 = -172;
      el('rect', { 'class': 'keybg', x: x0 - 16, y: y0 - 34, width: 118, height: 134, rx: 14 }, gHud);
      txt(gHud, 'CHANNELS', { x: x0, y: y0 - 14, 'class': 'gt-h' });
      CHK.forEach(function (k, i) {
        var y = y0 + 6 + i * 19;
        circ(gHud, x0 + 5, y, 4.5, CHC[i]);
        txt(gHud, CHN[i], { x: x0 + 18, y: y + 1, 'dominant-baseline': 'central', 'class': 'key-t' });
      });
    })();

    /* ---------- what each slide keeps in view: everything else is taken away, not just faded ---------- */
    var dim = {
      tower: [gTowerW], found: [gFoundA, gFoundB], deco: [gDeco], net: [gNet],
      pad_m: [padM], pad_a: [padA], pad_h: [padH], pad_u: [padU], pad_x: [padX], pad_s: [padS], pad_l: [padL]
    };
    Object.keys(nodes).forEach(function (k) { dim[k] = [nodes[k].g]; });
    factG.forEach(function (g, i) { dim['f' + i] = [g]; });
    var shown = {};                                           /* key -> currently in view */
    function setRise(k, d) { dim[k].forEach(function (e) { e.style.transitionDelay = d + 's'; }); }
    function applyLit(show, faded, o) {
      o = o || {};
      var fresh = [];
      Object.keys(dim).forEach(function (k) {
        var full = show.indexOf(k) !== -1, ghost = !full && faded.indexOf(k) !== -1, off = !full && !ghost;
        if (!off && shown[k] === false) fresh.push(k);
        shown[k] = !off;
        dim[k].forEach(function (e) {
          if (off) e.style.transitionDelay = '0s';
          e.classList.toggle('off', off); e.classList.toggle('dim', ghost);
        });
      });
      /* what comes into view rises in one piece after another, in the order the slide lists it */
      var rank = function (k) { var i = show.indexOf(k); return i === -1 ? 500 + faded.indexOf(k) : i; };
      fresh.sort(function (a, b) { return rank(a) - rank(b); });
      fresh.forEach(function (k, i) {
        var d = calm() ? 0 : (o.base || 0.35) + i * (o.gap || 0.07);
        setRise(k, d);
        if (!calm() && /^[mac]\d$|^cust$/.test(k)) { var tk = runTok; tween((d + 0.4) * 1000).then(function () { if (!dead && tk === runTok && nodes[k]) ping(nodes[k].f, nodes[k].l, nodes[k].g.style.getPropertyValue('--c') || BLUE, SZ); }); }
      });
    }
    /* bring pieces in, or take them away, in the middle of a slide */
    function reveal(keys) { keys.forEach(function (k, i) { if (!dim[k]) return; shown[k] = true; setRise(k, calm() ? 0 : 0.2 + i * 0.12); dim[k].forEach(function (e) { e.classList.remove('off', 'dim'); }); }); }
    function conceal(keys) { keys.forEach(function (k) { if (!dim[k]) return; shown[k] = false; dim[k].forEach(function (e) { e.style.transitionDelay = '0s'; e.classList.add('off'); e.classList.remove('dim'); }); }); }
    /* names under the objects a slide is about */
    function setCaps(map) {
      var k = kz();
      Object.keys(nodes).forEach(function (id) {
        var n = nodes[id], v = map && map[id];
        if (v) {
          var o = typeof v === 'object' ? v : { t: v === true ? n.defCap : v };
          n.capEl.textContent = o.t;
          n.capEl.setAttribute('text-anchor', o.a || n.anchor);
          n.capEl.setAttribute('transform', 'translate(' + r1(n.cx + (o.dx || 0)) + ' ' + r1(n.cy + (o.dy || 0)) + ') scale(' + k.toFixed(3) + ')');
          n.capEl.classList.add('on');
        } else n.capEl.classList.remove('on');
      });
    }
    function cap(id, text) { var n = nodes[id]; n.capEl.textContent = text; n.capEl.classList.add('on'); }

    /* ---------- scenarios ---------- */
    var SC = [
      { key: 'surrender', m: 0, a: 0, ch: [0, 1], out: 'Concern heard', dec: 'Call, then WhatsApp',
        t: ['Madhuri opens her surrender value page three times in five days.',
            'Whom: Madhuri, consented, no open complaint. How: a call from a trained advisor, then a WhatsApp summary. What: a policy review. Listen first, no selling.',
            'The policy review agent books the call and hands the advisor her history. She is heard, and the policy is explained.',
            'Her worry and the answer are saved to Customer 360, and the CRM agent logs the call in the CRM. The aim is a complaint that never has to be made.'], crm: 'Call logged' },
      { key: 'debit', m: 1, a: 1, ch: [0], out: 'Mandate restored', dec: 'Voice · detag playbook',
        t: ['Madhuri switches off auto-debit at month 13.',
            'Whom: consented, not called this week. How: voice first. What: the detag playbook.',
            'The auto-debit agent calls, hears the reason and offers to restore the mandate.',
            'Outcome and reason are written back to Customer 360, and the CRM agent updates the mandate in the CRM.'], crm: 'Mandate updated' },
      { key: 'repeat', m: 2, a: 2, ch: [1], out: 'Owner named', dec: 'WhatsApp, then senior desk',
        t: ['Madhuri calls twice in a week about the same refund, and it is still open.',
            'Whom: Madhuri, now. How: a WhatsApp update first, a named owner behind it. What: the open refund, with the history attached.',
            'The repeat-contact agent sends the update with a closing date, and tasks the senior service desk.',
            'The promise and the owner are saved, and the CRM agent sets the closing date on the open refund case in the CRM.'], crm: 'Closing date set' },
      { key: 'grievance', m: 3, a: null, ch: [4], red: true, out: 'Heard early', dec: 'Skip the bot, call a person',
        t: ['Madhuri opens the grievance page twice in one evening.',
            'Whom: Madhuri, now. How: skip the bot and go to a person. What: a call within hours, and leadership alerted.',
            'The senior service desk calls first, with her full history in hand, before any complaint is filed.',
            'Everything said is saved, and the CRM agent opens a priority case in the CRM and follows it until Madhuri is satisfied.'], crm: 'Priority case opened' }
    ];

    var rM = function (i) { return [[MF + 24, ML[i]], [B1, ML[i]], [B1, 0], [-ED, 0]]; };
    var agF = function (j) { return j === 4 ? CAF : AF[j]; };
    var rA = function (j) { return [[0, ED], [0, B2], [agF(j), B2], [agF(j), AL - 24]]; };
    var rK = function () { return [[CAF + 24, AL], [CRMF - 26, AL]]; };
    var rC = function (j, k) { return [[AF[j], AL + 24], [AF[j], B3], [HF[k], B3], [HF[k], HL - 24]]; };
    var rH = function (k) { return [[0, ED], [0, B3], [HF[k], B3], [HF[k], HL - 24]]; };
    var rE = function (k) { return [[HF[k], HL + 24], [HF[k], B4], [UF, B4], [UF, UL - 24]]; };
    var rW = function (f) { return [[f, UL + 8], [RF, UL + 8], [RF, 70], [-70, 70], [-70, 28]]; };

    /* ---------- clock and tweens (pausable) ---------- */
    var vt = 0, last = performance.now(), paused = false, visible = true, runTok = 0;
    var waiters = [];
    var cam = { x: 0, y: 0, s: 1 }, camT = { x: 0, y: 0, s: 1 }, camOn = true;
    var CX = VB.x + VB.w / 2, CY = VB.y + VB.h / 2;
    function camStr(c) { return 'translate(' + r1(CX - c.s * c.x) + ' ' + r1(CY - c.s * c.y) + ') scale(' + c.s.toFixed(4) + ')'; }
    var bake = { x: 0, y: 0, s: 1 }, fW = 0, fH = 0;
    function applyCam(moving) {
      camG.setAttribute('transform', camStr(cam));
      if (!moving) { camF.setAttribute('transform', camStr(cam)); floorSvg.style.transform = ''; bake = { x: cam.x, y: cam.y, s: cam.s }; fW = 0; return; }
      /* while gliding, the floor is only moved and scaled as a finished picture (no repaint); it is redrawn sharp when the camera lands */
      if (!fW) { var rc = svg.getBoundingClientRect(); fW = rc.width; fH = rc.height; }
      var r = cam.s / bake.s, tbx = CX - bake.s * bake.x, tby = CY - bake.s * bake.y;
      var dx = (CX - cam.s * cam.x) - r * tbx, dy = (CY - cam.s * cam.y) - r * tby;
      var k = Math.min(fW / VB.w, fH / VB.h), ox = (fW - VB.w * k) / 2, oy = (fH - VB.h * k) / 2;
      var X = ox * (1 - r) + k * (r * VB.x + dx - VB.x), Y = oy * (1 - r) + k * (r * VB.y + dy - VB.y);
      floorSvg.style.transform = 'matrix(' + r.toFixed(5) + ',0,0,' + r.toFixed(5) + ',' + X.toFixed(2) + ',' + Y.toFixed(2) + ')';
    }
    function frame(t) {
      var rdt = Math.min(80, t - last), dt = rdt; last = t;
      if (!paused && visible && !document.hidden) vt += dt;
      for (var i = waiters.length - 1; i >= 0; i--) {
        var w = waiters[i];
        var cancelled = w.tok !== runTok;
        var p = cancelled ? 1 : Math.min(1, w.dur <= 0 ? 1 : (vt - w.start) / w.dur);
        if (!cancelled && w.fn) w.fn(w.ease(p));
        if (p >= 1) { waiters.splice(i, 1); w.res(); }
      }
      /* the camera glides on its own clock, so it keeps moving even when the story is paused */
      var dx = camT.x - cam.x, dy = camT.y - cam.y, ds = camT.s - cam.s;
      var gap = Math.abs(dx) + Math.abs(dy) + Math.abs(ds) * 200;
      if (gap > 0.4) {
        var k = 1 - Math.exp(-rdt / 420);
        cam.x += dx * k; cam.y += dy * k; cam.s += ds * k; applyCam(true);
      } else if (gap > 0) {
        /* under half a pixel left: land exactly and stop repainting, instead of creeping for seconds */
        cam.x = camT.x; cam.y = camT.y; cam.s = camT.s; applyCam();
      }
      if (!dead) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    var linear = function (p) { return p; };
    var inOut = function (p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };
    function tween(dur, fn, ease) {
      return new Promise(function (res) { waiters.push({ start: vt, dur: dur, fn: fn, ease: ease || linear, res: res, tok: runTok }); });
    }
    function W(ms) { return tween(ms); }

    /* camera: a focus point (in picture coordinates) and a zoom. Kept inside the frame. */
    function setCam(fx, fy, s, snap) {
      if (!camOn) { fx = CX; fy = CY; s = 1; }
      var hw = VB.w / (2 * s), hh = VB.h / (2 * s);
      var x = Math.max(VB.x + hw - 26, Math.min(VB.x + VB.w - hw + 26, fx));
      var y = Math.max(VB.y + hh - 26, Math.min(VB.y + VB.h - hh + 26, fy));
      camT = { x: x, y: y, s: s };
      if (snap || calm()) { cam = { x: x, y: y, s: s }; applyCam(); }
    }
    function kz() { return 1 / Math.pow(camT.s, 0.75); }
    var panLeft = 0;
    /* on a phone the picture scrolls sideways: keep the channel key pinned to the visible part */
    function pinKey() {
      if (!wrap || camOn || wrap.scrollWidth <= wrap.clientWidth + 4) { gHud.removeAttribute('transform'); return; }
      gHud.setAttribute('transform', 'translate(' + r1(wrap.scrollLeft / (wrap.scrollWidth / VB.w)) + ' 0)');
    }
    if (wrap) { wrap.addEventListener('scroll', pinKey, { passive: true }); window.addEventListener('resize', pinKey); }
    function visBounds() {
      if (!camOn && wrap && wrap.scrollWidth > wrap.clientWidth + 4) {
        var sc = wrap.scrollWidth / VB.w, x0 = VB.x + panLeft / sc;
        return { x0: x0, x1: x0 + wrap.clientWidth / sc, y0: VB.y, y1: VB.y + VB.h };
      }
      return visBounds0();
    }
    function visBounds0() { var hw = VB.w / (2 * camT.s), hh = VB.h / (2 * camT.s); return { x0: camT.x - hw, x1: camT.x + hw, y0: camT.y - hh, y1: camT.y + hh }; }

    /* ---------- drawing state ---------- */
    var pills = {}, trails = [], extras = [], keeps = [], curCaps = {};
    function kill(n, ms) {
      if (!n || !n.parentNode) return;
      n.classList.add('out');
      setTimeout(function () { n.remove(); }, ms || 320);
    }
    function reset() {
      Object.keys(nodes).forEach(function (k) { nodes[k].g.classList.remove('on', 'warn'); });
      setCaps(curCaps);
      nodes.cust.g.style.setProperty('--c', BLUE);
      layers.forEach(function (l) { l.classList.remove('on', 'red'); });
      svg.classList.remove('wrote', 'alarm');
      Object.keys(pills).forEach(function (k) { kill(pills[k]); }); pills = {};
      trails.forEach(function (t) { kill(t, 450); }); trails = [];
      extras.forEach(function (t) { kill(t, 320); }); extras = [];
    }
    function clearKeep() { keeps.forEach(function (k) { k.remove(); }); keeps = []; }
    function ping(f, l, color, z) {
      if (calm()) return;
      var e = ell(gTrail, f, l, z == null ? SZ + 0.6 : z, 26, { 'class': 'ping', stroke: color });
      e.addEventListener('animationend', function () { e.remove(); });
      extras.push(e);
    }

    /* a navy pill with a small tail, hung above (or below) a point */
    function pill(id, text, sx, tipY, o) {
      o = o || {};
      if (pills[id]) pills[id].remove();
      var g = el('g', { 'class': 'pill' + (o.red ? ' red' : '') + (o.sm ? ' sm' : '') }, gTop);
      var inner = el('g', { 'class': 'pill-in' }, g);
      var sd = el('rect', { 'class': 'psd', rx: 12, ry: 12 }, inner);
      var rectE = el('rect', { 'class': 'pbg', rx: 12, ry: 12 }, inner);
      var t = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', x: o.dot ? 6 : 0 }, inner);
      t.textContent = text;
      var w = t.getComputedTextLength() + (o.sm ? 22 : 30) + (o.dot ? 12 : 0);
      var fs = parseFloat(getComputedStyle(t).fontSize) || 14;
      var h = fs + (o.sm ? 11 : 16);
      var vb = visBounds(), k = kz();
      var cx = Math.max(vb.x0 + w * k / 2 + 8, Math.min(vb.x1 - w * k / 2 - 8, sx));
      [rectE, sd].forEach(function (r) { r.setAttribute('x', r1(-w / 2)); r.setAttribute('y', r1(-h / 2)); r.setAttribute('width', r1(w)); r.setAttribute('height', r1(h)); });
      sd.setAttribute('transform', 'translate(0 3)');
      if (o.dot) el('circle', { cx: r1(-w / 2 + 15), cy: 0, r: 4, fill: o.dot }, inner);
      if (o.below) {
        el('path', { 'class': 'pbg', d: 'M-6 ' + r1(-h / 2 + 1) + ' L0 ' + r1(-h / 2 - 7) + ' L6 ' + r1(-h / 2 + 1) + ' Z' }, inner);
        g.setAttribute('transform', 'translate(' + r1(cx) + ' ' + r1(tipY) + ') scale(' + k.toFixed(3) + ') translate(0 ' + r1(7 + h / 2) + ')');
      } else {
        el('path', { 'class': 'pbg', d: 'M-6 ' + r1(h / 2 - 1) + ' L0 ' + r1(h / 2 + 7) + ' L6 ' + r1(h / 2 - 1) + ' Z' }, inner);
        g.setAttribute('transform', 'translate(' + r1(cx) + ' ' + r1(tipY) + ') scale(' + k.toFixed(3) + ') translate(0 ' + r1(-7 - h / 2) + ')');
      }
      pills[id] = g;
      return g;
    }
    /* a white tag beside a point, joined to it by a short line: for facts that belong to a place, not an event */
    function tag(id, text, ax, ay, dir, keep) {
      if (pills[id]) pills[id].remove();
      var g = el('g', { 'class': 'tagg' }, keep ? gKeep : gTop);
      var inner = el('g', { 'class': 'pill-in' }, g);
      var t = el('text', { 'dominant-baseline': 'central', 'text-anchor': 'middle' }, inner);
      t.textContent = text;
      var w = t.getComputedTextLength() + 28, h = 30, gap = 18;
      var cx = dir > 0 ? gap + w / 2 : -gap - w / 2;
      el('line', { x1: 0, y1: 0, x2: r1(dir * gap), y2: 0 }, inner);
      el('circle', { cx: 0, cy: 0, r: 3.2 }, inner);
      var rectE = el('rect', { x: r1(cx - w / 2), y: -h / 2, width: r1(w), height: h, rx: 15 }, inner);
      inner.insertBefore(rectE, t);
      t.setAttribute('x', r1(cx));
      g.setAttribute('transform', 'translate(' + r1(ax) + ' ' + r1(ay) + ') scale(' + kz().toFixed(3) + ')');
      if (keep) keeps.push(g); else pills[id] = g;
      return g;
    }
    function nodeOn(id, text, o) {
      var n = nodes[id];
      n.g.classList.add('on');
      if (!n.capEl.classList.contains('on')) {
        n.capEl.textContent = n.defCap; n.capEl.setAttribute('text-anchor', n.anchor);
        n.capEl.setAttribute('transform', 'translate(' + r1(n.cx) + ' ' + r1(n.cy) + ') scale(' + kz().toFixed(3) + ')');
        n.capEl.classList.add('on');
      }
      if (text) {
        o = o || {};
        if (o.below) { var b = Q(n.f, n.l, 0); pill(id, text, b[0], b[1] + n.hw + 30, o); }
        else { var p = Q(n.f, n.l, n.top), lift = id === 'm0' ? 30 : 0; pill(id, text, p[0] + (lift ? 52 : 0), p[1] - 8 - lift, o); }
      }
    }
    function clearPills(keep) {
      Object.keys(pills).forEach(function (k) {
        if (keep && keep.indexOf(k) !== -1) return;
        kill(pills[k]); delete pills[k];
      });
    }

    /* a route lights up: a soft glow line, a bright line that draws itself, and one small light that travels along it */
    function sendRoute(a, o) {
      o = o || {};
      var segs = [], L = 0, i;
      for (i = 1; i < a.length; i++) { var d = Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]); segs.push(d); L += d; }
      var color = o.color || (o.red ? RED : BLUE);
      var dstr = path(a, 1.1);
      var tg = el('g', { 'class': 'trail-g' }, gTrail);
      var glow = el('path', { 'class': 'trail-glow', d: dstr, stroke: color }, tg);
      var trail = el('path', { 'class': 'trail', d: dstr, stroke: color }, tg);
      trails.push(tg);
      var len = trail.getTotalLength();
      [glow, trail].forEach(function (p) { p.style.strokeDasharray = len; });
      glow.style.strokeDashoffset = len; trail.style.strokeDashoffset = len;
      /* only the line moves: it draws itself, slowly. No dot travels along it, which tires the eye. */
      var dur = Math.max(2400, L / ((o.speed || 200) * 0.24) * 1000);
      return tween(dur, function (p) {
        glow.style.strokeDashoffset = len * (1 - p); trail.style.strokeDashoffset = len * (1 - p);
      }, inOut);
    }

    /* ---------- HUD on the first slide (the HTML beside the picture) ---------- */
    var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
    var steps = Array.prototype.slice.call(document.querySelectorAll('#steps li'));
    var stageText = document.getElementById('stageText');
    var curText = '';

    function setChip(key) { chips.forEach(function (c) { c.classList.toggle('on', c.getAttribute('data-s') === key); }); }
    /* on a phone the picture is wider than the screen: glide to where the action is */
    function panTo(fx) {
      if (!wrap || fx == null || wrap.scrollWidth <= wrap.clientWidth + 4) return;
      panLeft = Math.max(0, Math.min(wrap.scrollWidth - wrap.clientWidth, fx * wrap.scrollWidth - wrap.clientWidth / 2));
      wrap.scrollTo({ left: panLeft, behavior: calm() ? 'auto' : 'smooth' });
    }
    function setStage(i, s) {
      if (cur === 'intro') panTo([0.3, 0.46, 0.64, 0.6][i]);
      steps.forEach(function (li, n) { li.classList.toggle('on', n === i); li.classList.toggle('done', n < i); });
      var tx = s.t[i];
      if (!stageText || tx === curText) return;
      curText = tx;
      if (calm()) { stageText.textContent = tx; return; }
      stageText.classList.add('fade');
      setTimeout(function () { if (curText === tx) { stageText.textContent = tx; stageText.classList.remove('fade'); } }, 220);
    }

    /* ---------- one scenario: signal, decide, act, remember ---------- */
    async function play(s, tok, o) {
      o = o || {};
      var alive = function () { return tok === runTok; };
      var red = !!s.red;
      if (o.chip) setChip(s.key);

      /* 1 signal */
      setStage(0, s);
      nodeOn('m' + s.m, o.when || null, { red: red });
      ping(nodes['m' + s.m].f, nodes['m' + s.m].l, red ? RED : BLUE);
      await W(420); if (!alive()) return;
      await sendRoute(rM(s.m), { red: red, speed: 190 }); if (!alive()) return;
      await W(120); if (!alive()) return;

      /* 2 decide */
      setStage(1, s);
      clearPills();
      ping(0, 0, red ? RED : '#6FA6FF', 16.4);
      await W(300); if (!alive()) return;
      for (var i = 0; i < 3; i++) {
        layers[i].classList.add('on'); if (red) layers[i].classList.add('red');
        await W(380); if (!alive()) return;
      }
      if (red) svg.classList.add('alarm');
      var tp = Q(TW, 0, topZ);
      pill('dec', s.dec, 180, tp[1] + 6, { red: red });
      if (red) pill('alert', 'Alert leadership', 180, tp[1] + 46, { red: true });
      await W(800); if (!alive()) return;

      /* 3 act */
      setStage(2, s);
      clearPills();
      if (s.a !== null) {
        nodeOn('a' + s.a);
        ping(nodes['a' + s.a].f, nodes['a' + s.a].l, BLUE);
        await sendRoute(rA(s.a)); if (!alive()) return;
        clearPills();
        await Promise.all(s.ch.map(function (k) {
          nodeOn('c' + k);
          ping(nodes['c' + k].f, nodes['c' + k].l, CHC[k]);
          return sendRoute(rC(s.a, k), { color: CHC[k] });
        })); if (!alive()) return;
      } else {
        nodeOn('c' + s.ch[0]);
        ping(nodes['c' + s.ch[0]].f, nodes['c' + s.ch[0]].l, RED);
        await sendRoute(rH(s.ch[0]), { red: true, speed: 230 }); if (!alive()) return;
      }
      clearPills();
      var lastC = s.ch[s.ch.length - 1];
      await Promise.all(s.ch.map(function (k) { return sendRoute(rE(k), { red: red, color: red ? null : CHC[k] }); })); if (!alive()) return;
      nodes.cust.g.style.setProperty('--c', red ? RED : CHC[lastC]);
      nodeOn('cust', s.out, { red: red, below: true });
      ping(UF, UL, red ? RED : CHC[lastC]);
      await W(400); if (!alive()) return;

      /* 4 remember */
      setStage(3, s);
      clearPills();
      await sendRoute(rW(UF), { red: red, speed: 340 }); if (!alive()) return;
      svg.classList.add('wrote');
      ping(0, 0, red ? RED : BLUE, 16.4);
      pill('mem', 'Saved to Customer 360', 0, 66, { below: true });
      steps.forEach(function (li) { li.classList.add('done'); li.classList.remove('on'); });
      if (steps[3]) { steps[3].classList.remove('done'); steps[3].classList.add('on'); }
      await W(1500); if (!alive()) return;

      /* VRM starts the CRM agent, which makes the change in the CRM itself */
      if (nodes.crm && s.crm) {
        clearPills();
        if (cur === 'intro') panTo(0.38);
        nodeOn('a4');
        ping(nodes.a4.f, nodes.a4.l, BLUE);
        await sendRoute(rA(4), { red: red, speed: 230 }); if (!alive()) return;
        await sendRoute(rK(), { red: red, speed: 120 }); if (!alive()) return;
        nodeOn('crm', s.crm, { red: red });
        ping(CRMF, CRML, red ? RED : BLUE);
        await W(1900);
      }
    }

    /* ---------- what each slide shows ---------- */
    var introIdx = 0, introFrom = 0, yearIdx = 0;
    var YEAR = [[0, 'Any week · Surrender value ×3'], [1, 'Month 13 · Auto-debit off'], [3, 'Any week · Grievance page']];
    function iterIntro(tok) { var s = SC[introIdx % SC.length]; introIdx++; return play(s, tok, { chip: true }); }
    function iterPeople(tok) { return play(SC[3], tok); }
    function iterStart(tok) { return play(SC[0], tok); }
    function iterYear(tok) { var y = YEAR[yearIdx % YEAR.length]; yearIdx++; return play(SC[y[0]], tok, { when: y[1] }); }

    /* a small chat bubble that stacks above a customer's house, one per message received */
    function stackMsg(n, color, glyph) {
      var p = Q(UF, UL, Z0 + 14 + n * 19); p[0] += 96;
      var g = el('g', { 'class': 'msg', transform: 'translate(' + r1(p[0]) + ' ' + r1(p[1]) + ')' }, gTop);
      var inner = el('g', { 'class': 'pill-in' }, g);
      el('rect', { x: -15, y: -9.5, width: 30, height: 19, rx: 8, style: 'fill:' + color }, inner);
      el('rect', { x: -15, y: -9.5, width: 30, height: 7, rx: 3.5, fill: '#fff', opacity: 0.18 }, inner);
      icon(el('g', {}, inner), glyph, 0.5);
      extras.push(g);
    }
    /* a white card standing above a point, with a title and a couple of plain lines */
    function card(id, title, lines, ax, ay) {
      if (pills[id]) pills[id].remove();
      var g = el('g', { 'class': 'cardg' }, gTop);
      var inner = el('g', { 'class': 'pill-in' }, g);
      var t = el('text', { 'class': 'ct', 'dominant-baseline': 'central' }, inner); t.textContent = title;
      var w = t.getComputedTextLength(), ls = lines.map(function (ln) { var e = el('text', { 'class': 'cl', 'dominant-baseline': 'central' }, inner); e.textContent = ln; w = Math.max(w, e.getComputedTextLength()); return e; });
      w += 32; var h = 36 + lines.length * 21;
      var k = kz(), vb = visBounds();
      var cx = Math.max(vb.x0 + w * k / 2 + 8, Math.min(vb.x1 - w * k / 2 - 8, ax));
      var bg = el('rect', { x: r1(-w / 2), y: r1(-h - 10), width: r1(w), height: h, rx: 14 }, inner);
      inner.insertBefore(bg, inner.firstChild);
      el('path', { 'class': 'tailw', d: 'M-7 -10.5 L0 0 L7 -10.5 Z' }, inner);
      t.setAttribute('x', r1(-w / 2 + 16)); t.setAttribute('y', r1(-h - 10 + 20));
      ls.forEach(function (e, i) { e.setAttribute('x', r1(-w / 2 + 16)); e.setAttribute('y', r1(-h - 10 + 42 + i * 21)); });
      g.setAttribute('transform', 'translate(' + r1(cx) + ' ' + r1(ay) + ') scale(' + k.toFixed(3) + ')');
      pills[id] = g; return g;
    }
    var topOf = function (id) { var n = nodes[id], p = Q(n.f, n.l, n.top); return [p[0], p[1] - 6]; };

    /* 1. the problem: four teams, each messaging Madhuri on its own */
    async function iterProblem(tok) {
      var alive = function () { return tok === runTok; };
      for (var k = 0; k < 4; k++) { nodes['c' + k].g.classList.add('on'); ping(nodes['c' + k].f, nodes['c' + k].l, CHC[k]); await W(240); if (!alive()) return; }
      await W(500); if (!alive()) return;
      await Promise.all([0, 1, 2, 3].map(function (k) {
        return sendRoute(rE(k), { color: CHC[k], speed: 150 + k * 20 }).then(function () { if (alive()) stackMsg(k, CHC[k], CHI[k]); });
      })); if (!alive()) return;
      nodes.cust.g.classList.add('on', 'warn');
      nodes.cust.g.style.setProperty('--c', RED);
      ping(UF, UL, RED);
      var b = Q(UF, UL, 0);
      pill('cust', 'Four messages in one hour', b[0], b[1] + 21 + 34, { red: true, below: true });
      await W(3000);
    }

    /* 2. the picture: what VRM knows about Madhuri, tile by tile */
    async function iterPicture(tok) {
      var alive = function () { return tok === runTok; };
      await W(900); if (!alive()) return;
      for (var i = 0; i < FACTS.length; i++) {
        var p = factPos(i);
        factG[i].classList.add('on');
        ping(p[0], p[1], BLUE, 4);
        await sendRoute([[p[0], p[1]], [p[0] * 0.6, p[1] * 0.6]], { color: BLUE, speed: 130 }); if (!alive()) return;
        ping(0, 0, '#6FA6FF', 16.4);
        await W(220); if (!alive()) return;
      }
      svg.classList.add('wrote');
      var b = Q(0, 0, 0);
      pill('upd', 'One picture, updated after every touch', b[0], b[1] + 118, { below: true });
      await W(3200);
    }

    /* 3. the decision: a moment comes in, three questions are answered */
    var DEC = ['Madhuri, consented', 'Voice call', 'Auto-debit playbook'];
    async function iterDecision(tok) {
      var alive = function () { return tok === runTok; };
      await W(700); if (!alive()) return;
      nodes.m1.g.classList.add('on'); ping(nodes.m1.f, nodes.m1.l, BLUE);
      await W(400); if (!alive()) return;
      await sendRoute(rM(1), { speed: 170 }); if (!alive()) return;
      ping(0, 0, '#6FA6FF', 16.4);
      for (var i = 0; i < 3; i++) {
        layers[i].classList.add('on');
        var ap = Q(0, TW, TZ + i * (SLH + SLG) + SLH / 2);
        tag('d' + i, DEC[i], ap[0], ap[1], 1);
        await W(950); if (!alive()) return;
      }
      await W(500); if (!alive()) return;
      nodes.a1.g.classList.add('on'); ping(nodes.a1.f, nodes.a1.l, BLUE);
      await sendRoute(rA(1), { speed: 190 }); if (!alive()) return;
      await W(2600);
    }

    /* 4. the specialists: each has a trigger and a playbook */
    var PLAY = [['Welcome agent', 'Trigger: a new policy is issued', 'Plays: WhatsApp first, then a call'],
                ['Auto-debit agent', 'Trigger: auto-debit switched off', 'Plays: call, ask why, offer to restore'],
                ['Birthday agent', 'Trigger: the customer\'s birthday', 'Plays: one personal WhatsApp line']];
    async function iterAgents(tok) {
      var alive = function () { return tok === runTok; };
      await W(900); if (!alive()) return;
      for (var j = 0; j < 3; j++) {
        clearPills();
        nodes['a' + j].g.classList.add('on'); ping(nodes['a' + j].f, nodes['a' + j].l, BLUE);
        await sendRoute(rA(j), { speed: 260 }); if (!alive()) return;
        var tp = topOf('a' + j);
        card('pb', PLAY[j][0], [PLAY[j][1], PLAY[j][2]], tp[0], tp[1]);
        await W(2100); if (!alive()) return;
        nodes['a' + j].g.classList.remove('on');
      }
      clearPills();
      nodes.a3.g.classList.add('on'); ping(nodes.a3.f, nodes.a3.l, BLUE);
      await sendRoute(rA(3), { speed: 260 }); if (!alive()) return;
      var t3 = topOf('a3');
      card('pb', 'Today\'s voice bot', ['Already live in persistency', 'Becomes one more specialist'], t3[0], t3[1]);
      await W(2300); if (!alive()) return;
      await W(600);
    }

    /* 6. the loop: Madhuri was contacted, a twin was not; the difference is written back */
    async function iterLoop(tok) {
      var alive = function () { return tok === runTok; };
      await W(800); if (!alive()) return;
      nodes.cust.g.classList.add('on'); nodes.ctl.g.classList.add('on');
      ping(UF, UL, BLUE); ping(XF, UL, '#9AA9C4');
      var tc = topOf('cust'), tt = topOf('ctl');
      pill('o1', 'Auto-debit restored', tc[0], tc[1]);
      pill('o2', 'Still switched off', tt[0], tt[1]);
      await W(1700); if (!alive()) return;
      clearPills();
      await Promise.all([sendRoute(rW(UF), { speed: 240 }), sendRoute(rW(XF), { speed: 240, color: '#9AA9C4' })]); if (!alive()) return;
      svg.classList.add('wrote');
      ping(0, 0, BLUE, 16.4);
      pill('cmp', 'The difference is the proof. What works is repeated.', 0, 66, { below: true });
      await W(3200);
    }

    /* the world, one slide at a time. show = in full view; faded = a hint of what comes later; everything else is taken away.
       routes = the grooves drawn for the slide; caps = which objects carry a name; cam = where the camera looks. */
    var ALLN = ['m0', 'm1', 'm2', 'm3', 'a0', 'a1', 'a2', 'a3', 'c0', 'c1', 'c2', 'c3', 'c4', 'cust'];
    var FULL = ['found', 'tower', 'pad_l', 'pad_s', 'pad_m', 'lib', 'm0', 'm1', 'm2', 'm3', 'pad_a', 'a0', 'a1', 'a2', 'a3', 'a4', 'crm', 'pad_h', 'c0', 'c1', 'c2', 'c3', 'c4', 'pad_u', 'cust', 'net'];
    function capsOf(list, more) { var o = {}; list.forEach(function (k) { o[k] = true; }); for (var k in more) o[k] = more[k]; return o; }
    function look(f, l, z, s) { var p = Q(f, l, z || 0); return { x: p[0], y: p[1], s: s }; }
    var WHOLE = { x: CX - 20, y: CY + 13, s: 1.1 };
    var MODES = {
      intro:    { show: FULL, faded: [], caps: { lib: true, crm: true }, routes: null, title: true, legend: true, cam: WHOLE, run: iterIntro },
      problem:  { show: ['pad_h', 'c0', 'c1', 'c2', 'c3', 'pad_u', 'cust'], faded: [], caps: { c0: 'Collections', c1: 'Welcome', c2: 'Renewals', c3: { t: 'Service', a: 'start', dx: 34, dy: -24 }, cust: 'Madhuri' },
                  routes: [rE(0), rE(1), rE(2), rE(3)], title: false, legend: true, cam: look(-8, 310, 24, 1.45), run: iterProblem },
      picture:  { show: ['found', 'tower', 'f0', 'f1', 'f2', 'f3', 'f4'], faded: [], caps: {}, routes: null, title: true, legend: false, cam: look(0, 46, 30, 1.3), run: iterPicture },
      decision: { show: ['found', 'tower', 'pad_m', 'm1', 'pad_a', 'a1'], faded: [], caps: { m1: 'Auto-debit switched off', a1: 'Auto-debit agent' },
                  routes: [rM(1), rA(1)], title: false, legend: false, cam: look(-105, 55, 30, 1.15), run: iterDecision },
      agents:   { show: ['found', 'tower', 'pad_a', 'a0', 'a1', 'a2', 'a3'], faded: [], caps: { a0: 'Welcome', a1: 'Auto-debit', a2: 'Birthday', a3: 'Voice bot' },
                  routes: [rA(0), rA(1), rA(2), rA(3)], title: false, legend: false, cam: look(14, 95, 30, 1.3), run: iterAgents },
      people:   { show: ['found', 'tower', 'pad_m', 'm3', 'pad_h', 'c4', 'pad_u', 'cust'], faded: [], caps: { m3: 'Severe complaint', c4: 'Human desk', cust: 'Madhuri' },
                  routes: [rM(3), rH(4), rE(4), rW(UF)], title: false, legend: false, cam: look(-60, 140, 20, 1.02), run: iterPeople },
      loop:     { show: ['found', 'tower', 'pad_u', 'cust', 'pad_x', 'ctl'], faded: [], caps: { cust: 'Contacted', ctl: { t: 'Control group', dx: 34, dy: 8 } },
                  routes: [rW(UF), rW(XF)], title: false, legend: false, cam: look(-4, 175, 28, 1.12), run: iterLoop },
      year:     { show: FULL, faded: [], caps: { lib: true, crm: true }, routes: null, title: true, legend: true, cam: WHOLE, run: iterYear },
      start:    { show: ['found', 'tower', 'pad_m', 'm1', 'pad_a', 'a1', 'pad_h', 'c0', 'pad_u', 'cust'],
                  faded: ['m0', 'm2', 'm3', 'a0', 'a2', 'a3', 'c1', 'c2', 'c3', 'c4'],
                  caps: { m1: 'Auto-debit off', a1: { t: 'Auto-debit agent', a: 'end', dx: 8, dy: 6 }, c0: 'Voice', cust: 'Madhuri' },
                  routes: [rM(1), rA(1), rC(1, 0), rE(0), rW(UF)], title: true, legend: true, cam: WHOLE, run: iterStart }
    };
    /* the inside views (see panels-*.js) sit over a quiet copy of the world, zoomed to the part they open up. Nothing runs behind them. */
    var idle = function () { return W(3600000); };
    var HUBS = ['pad_h', 'c0', 'c1', 'c2', 'c3', 'c4', 'pad_u', 'cust'];
    MODES.signal   = { show: ['found', 'tower', 'pad_m', 'm0'], faded: [], caps: { m0: 'Surrender value' }, routes: [rM(0)], title: false, legend: false, cam: look(-130, -40, 24, 1.45), run: idle };
    MODES.memory   = { show: ['found', 'tower', 'f0', 'f1', 'f2', 'f3', 'f4'], faded: [], caps: {}, routes: null, title: false, legend: false, cam: look(0, 46, 30, 1.5), run: idle };
    MODES.moments  = { show: ['found', 'tower', 'pad_m', 'm0', 'm1', 'm2', 'm3'], faded: [], caps: {}, routes: [rM(0), rM(1), rM(2), rM(3)], title: false, legend: false, cam: look(-70, 20, 26, 1.25), run: idle };
    MODES.showcase = { show: FULL, faded: [], caps: {}, routes: null, title: false, legend: false, cam: WHOLE, run: idle };
    MODES.brain    = { show: ['found', 'tower'], faded: [], caps: {}, routes: null, title: true, legend: false, cam: look(0, 34, 62, 1.5), run: idle };
    MODES.after    = { show: ['found', 'tower', 'pad_a', 'pad_s', 'a4', 'crm'].concat(HUBS), faded: ['a0', 'a1', 'a2', 'a3'], caps: { a4: true, crm: true }, routes: [rA(4), rK(), rE(0), rE(1), rE(2), rE(3), rE(4)], title: false, legend: false, cam: { x: 95, y: 72, s: 1.05 }, run: idle };
    MODES.inbound  = { show: HUBS, faded: [], caps: {}, routes: [rE(0), rE(1), rE(2), rE(3)], title: false, legend: false, cam: look(-8, 310, 24, 1.45), run: idle };
    MODES.learn    = { show: ['found', 'tower', 'pad_u', 'cust', 'pad_x', 'ctl'], faded: [], caps: {}, routes: [rW(UF), rW(XF)], title: false, legend: false, cam: look(-4, 175, 28, 1.12), run: idle };
    MODES.path     = { show: FULL, faded: [], caps: {}, routes: null, title: false, legend: false, cam: WHOLE, run: idle };
    MODES.start.run = idle;
    Object.keys(MODES).forEach(function (k) { var m = MODES[k]; m.pan = k === 'intro' ? null : (m.cam.x - VB.x) / VB.w; });

    async function repeat(tok, iter, gap) {
      while (tok === runTok) {
        reset();
        await iter(tok);
        if (tok !== runTok) return;
        await tween(gap == null ? 700 : gap);
      }
    }

    function mode(key) {
      var m = MODES[key] || MODES.intro;
      var wasKey = cur;
      cur = key;
      var tok = ++runTok;
      svg.classList.toggle('calm', calm());
      camOn = !(wrap && wrap.scrollWidth > wrap.clientWidth + 4);
      svg.setAttribute('data-mode', key);
      gHud.style.opacity = m.legend ? 1 : 0;
      gTitle.classList.toggle('off', !m.title);
      reset(); clearKeep();
      curText = '';
      setCam(m.cam.x, m.cam.y, m.cam.s);
      curCaps = m.caps; setCaps(curCaps);
      setPipes(m.routes);
      gNet.style.display = '';
      if (!started) {
        /* first time: the whole vision builds itself, piece by piece, from a slightly closer view */
        started = true;
        Object.keys(dim).forEach(function (k) { dim[k].forEach(function (e) { e.style.transition = 'none'; e.style.transitionDelay = '0s'; e.classList.add('off'); }); shown[k] = false; });
        svg.getBoundingClientRect();
        Object.keys(dim).forEach(function (k) { dim[k].forEach(function (e) { e.style.transition = ''; }); });
        if (camOn && !calm()) { cam = { x: CX + 40, y: CY - 10, s: 1.22 }; applyCam(); }
        applyLit(m.show, m.faded, { base: 0.15, gap: 0.05 });
      } else {
        applyLit(m.show, m.faded, { base: 0.45, gap: 0.08 });
      }
      if (key === 'intro') { introIdx = introFrom; introFrom = 0; }
      else { setChip(null); steps.forEach(function (li) { li.classList.remove('on', 'done'); }); }
      panTo(m.pan);
      if (key === 'start') { var tp = Q(nodes.m1.f, nodes.m1.l, nodes.m1.top + 4); var tg = el('g', { 'class': 'pill soft' }, gKeep); keeps.push(tg); pillTag(tg, 'Pilot', tp[0], tp[1] - 34); }
      var lead = (key === 'intro' && wasKey === 'intro' && !calm()) ? 500 : 0;
      var go = function () { if (tok === runTok && !dead) tween((calm() ? 300 : 700) + lead).then(function () { if (tok === runTok && !dead) repeat(tok, m.run, key === 'intro' ? 500 : 700); }); };
      if (document.fonts && document.fonts.status !== 'loaded' && document.fonts.ready) document.fonts.ready.then(go); else go();
    }
    /* a small outlined badge (used for "Pilot") */
    function pillTag(g, text, x, y) {
      var inner = el('g', { 'class': 'pill-in' }, g);
      var t = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central' }, inner);
      t.textContent = text;
      var w = t.getComputedTextLength() + 24, h = 26;
      var rectE = el('rect', { x: r1(-w / 2), y: -h / 2, width: r1(w), height: h, rx: 13 }, inner);
      inner.insertBefore(rectE, t);
      g.setAttribute('transform', 'translate(' + r1(x) + ' ' + r1(y) + ')');
    }

    function choose(i) { introFrom = i; paused = false; syncPause(); mode('intro'); }
    chips.forEach(function (c, i) { c.addEventListener('click', function () { if (cur !== 'intro') return; choose(i); }); });

    function syncPause() {
      svg.classList.toggle('still', paused);
      svg.classList.toggle('calm', calm());
      try { if (paused || calm()) svg.pauseAnimations(); else svg.unpauseAnimations(); } catch (e) { /* older browsers */ }
    }
    function pause(p) { paused = !!p; syncPause(); }

    if ('IntersectionObserver' in window && stageEl) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { threshold: 0.05 }).observe(stageEl);
    }

    /* soft shadows without a blur filter: each shadow is drawn three times, widest and faintest first. Cheap to repaint while the camera moves. */
    Array.prototype.forEach.call(svg.querySelectorAll('.sh'), function (g) {
      Array.prototype.slice.call(g.childNodes).forEach(function (p) {
        if (p.tagName !== 'polygon') return;
        [2, 1].forEach(function (n) { var c = p.cloneNode(false); c.setAttribute('class', 'sdw s' + n); g.insertBefore(c, p); });
        p.setAttribute('class', 'sdw s0');
      });
    });
    window.__vrm = { choose: choose, count: SC.length, mode: mode };
    setPal('grey');
    return {
      palette: setPal,
      refresh: function () { syncPause(); mode(cur); },
      mode: mode,
      pause: pause,
      stop: function () { dead = true; runTok++; cancelAnimationFrame(raf); }
    };
  }
})();
