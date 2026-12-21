/* Page 2: the 34 moments and the path. Three columns, one per stage (VSM, VEM, VRM).
   Each moment sits under the stage it goes live in, grouped by where it falls in a customer's life.
   Select a moment and it opens in place: who it reaches, and what it needs before it can go live. */
(function () {
  'use strict';
  var $ = VRM.$, $$ = VRM.$$, ic = VRM.ic, esc = VRM.esc;
  var M = VRM.MOMENTS, FAMS = VRM.FAMS, STAGES = VRM.STAGES, TIERS = VRM.TIERS;

  var PATH = [
    { t: 1, name: 'Prove it',           line: 'Auto-debit off and welcome calling. A pilot of about 1,000 cases, with a control group.' },
    { t: 2, name: 'Date-driven',        line: 'Reminders, renewals and service rules that follow the calendar.' },
    { t: 3, name: 'Behaviour and asks', line: 'What customers do and ask, and what happens in the world.' }
  ];

  /* what a moment needs before it can go live: its channels, its kind, and its stage */
  var CHN = { voice: 'Approved call script', wa: 'WhatsApp consent on file', sms: 'Approved SMS template', mail: 'Approved email template', human: 'A desk with capacity' };
  var FAMN = { signal: 'MyAccount events in hours', world: 'An outside event feed', ask: 'Answers from approved content', grow: 'Customer consent to be offered', policy: 'Policy dates in Customer 360', service: 'Request tracking with a TAT', personal: 'Her goal captured in Customer 360', ai: 'A scoped, consented customer AI' };
  var TIERN = { 1: 'A control group', 2: 'One contact ledger', 3: 'A decision log' };
  function needs(m) {
    var out = [], seen = {};
    m.ch.slice(0, 2).map(function (c) { return CHN[c]; }).concat([FAMN[m.f], TIERN[m.t]]).forEach(function (n) { if (n && !seen[n]) { seen[n] = 1; out.push(n); } });
    return out;
  }
  function dots(m) { return m.ch.map(function (c) { return '<b style="background:' + VRM.CH[c].color + '"></b>'; }).join(''); }

  /* the groups inside a column: the eight life stages in order, then what the customer starts, then what waits for her own AI */
  var GROUPS = STAGES.map(function (s, i) { return { h: s, has: function (m) { return m.st === i; } }; });
  GROUPS.push({ h: 'Customer asks', sub: 'any time', has: function (m) { return m.f === 'ask'; } });
  GROUPS.push({ h: 'Her own AI asks', sub: 'later', fut: true, has: function (m) { return m.f === 'ai'; } });

  function item(m) {
    var T = TIERS[m.t], st = m.st >= 0 ? STAGES[m.st] : (m.fut ? 'Later' : 'Any time');
    var tags = [];
    if (m.pilot) tags.push('In the VSM pilot');
    if (m.bot) tags.push('A bot does this today');
    if (m.fut) tags.push('Not live today');
    if (m.hero) tags.push('The moment on the Vision page');
    return '<div class="mm-i" data-id="' + m.id + '">' +
      '<button type="button" class="mm-p" aria-expanded="false" aria-controls="mx-' + m.id + '" title="' + esc(m.n) + '">' +
        '<span class="mm-n">' + esc(m.s) + '</span><span class="mm-d">' + dots(m) + '</span><span class="mm-v">' + ic('next', 14) + '</span></button>' +
      '<div class="mm-x" id="mx-' + m.id + '"><div class="mm-xi"><div class="mm-xb">' +
        '<h3>' + esc(m.n) + '</h3>' +
        '<p class="mm-xm">' + esc(FAMS[m.f].n) + ' · ' + esc(st) + '</p>' +
        (m.ch.length ? '<div><h5>Reaches by</h5><div class="mm-cl">' + m.ch.map(function (c) { return VRM.chip(c); }).join('') + '</div></div>' : '') +
        '<div><h5>Needs to go live</h5><ul class="mm-nl">' + needs(m).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></div>' +
        (tags.length ? '<div class="mm-tgs">' + tags.map(function (t) { return '<span class="mm-tg">' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
      '</div></div></div></div>';
  }

  VRM.pages.moments = {
    nav: 'Moments and path', short: 'Moments', icon: 'features', title: 'Moments and path', noHead: true,
    mount: function (el) {
      var total = M.length, cum = 0;
      var cols = PATH.map(function (p) {
        var own = M.filter(function (m) { return m.t === p.t; });
        var later = own.filter(function (m) { return m.fut; }).length;
        cum += own.length;
        var T = TIERS[p.t];
        var groups = GROUPS.map(function (g) {
          var list = own.filter(g.has);
          if (!list.length) return '';
          return '<div class="mm-g' + (g.fut ? ' fut' : '') + '"><h5>' + esc(g.h) + (g.sub ? '<em>' + g.sub + '</em>' : '') + '</h5>' + list.map(item).join('') + '</div>';
        }).join('');
        return '<section class="mm-col" style="--tc:' + T.c + '" aria-label="' + T.code + ', ' + esc(p.name) + '">' +
          '<header class="mm-ch">' +
            '<span class="mm-sh"><b>' + T.code + '</b><em>' + esc(p.name) + '</em></span>' +
            '<span class="mm-sl">' + esc(p.line) + '</span>' +
            '<span class="mm-sf"><span class="mm-bar"><i style="width:' + (cum / total * 100).toFixed(1) + '%"></i></span>' +
              '<span><b>' + own.length + '</b> new' + (later ? ' (' + later + ' later)' : '') + ' · ' + cum + ' of ' + total + '</span></span>' +
          '</header><div class="mm-gs">' + groups + '</div></section>';
      }).join('');

      var key = ['voice', 'wa', 'sms', 'mail', 'human'].map(function (c) { return '<li><b style="background:' + VRM.CH[c].color + '"></b>' + esc(VRM.CH[c].short) + '</li>'; }).join('');
      el.innerHTML =
        '<div class="mm" id="mm">' +
          '<header class="mm-h"><div>' +
            '<p class="sty-e">Moments and path</p>' +
            '<h1 class="sty-h">34 moments, going live in three stages</h1>' +
            '<p class="sty-p">VSM proves one. VEM adds the calendar. VRM adds behaviour.</p>' +
          '</div><div class="mm-side"><ul class="mm-key" aria-label="Channel colours">' + key + '</ul><p class="mm-hint">Select a moment to see what it needs.</p></div></header>' +
          '<div class="mm-board">' + cols + '</div>' +
        '</div>';

      var items = $$('.mm-i', el), openItem = null;
      function setOpen(it, on) {
        it.classList.toggle('open', on);
        $('.mm-p', it).setAttribute('aria-expanded', on ? 'true' : 'false');
      }
      function toggle(it) {
        var was = it === openItem;
        if (openItem) setOpen(openItem, false);
        openItem = was ? null : it;
        if (openItem) setOpen(openItem, true);
      }
      items.forEach(function (it) { $('.mm-p', it).addEventListener('click', function () { toggle(it); }); });
      function key2(e) { if (e.key === 'Escape' && openItem) toggle(openItem); }
      document.addEventListener('keydown', key2);
      return function () { document.removeEventListener('keydown', key2); };
    }
  };
})();
