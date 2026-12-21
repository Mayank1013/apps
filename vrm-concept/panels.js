/* Inside views for the Vision story.
   When a slide zooms into something (the profile, the brain, the next owner...), a panel opens over the 3D world and shows
   that part up close. This file holds the moment data, the panel host and a small pausable clock the panels run on.
   The panels themselves live in panels-a.js, panels-b.js and panels-c.js and register into VRM.panelDefs. */
(function () {
  'use strict';

  /* ---------- the moments ---------- */
  var STAGES = ['Purchase', 'Onboarding', 'Early life', 'Servicing', 'Renewal', 'Engagement', 'Claims', 'Maturity'];

  /* families: the kind of moment and the rule it plays by. Shape (icon) tells them apart; colour is kept for channels. */
  var FAMS = {
    policy:   { n: 'Policy moments',   r: 'Timely, never repetitive',                       i: 'doc' },
    service:  { n: 'Service moments',  r: 'Never make anyone repeat themselves',                  i: 'tick' },
    signal:   { n: 'Behaviour signals', r: 'What she does tells us what she needs. A hypothesis, never a conclusion', i: 'vision' },
    personal: { n: 'Personal moments', r: 'Recognise the person, no cross-selling',         i: 'person' },
    world:    { n: 'World moments',    r: 'Act only when it truly affects them',             i: 'bell' },
    ask:      { n: 'Customer asks',         r: 'Answer first, always',                           i: 'chat' },
    grow:     { n: 'Growth',           r: 'Earned and consented, never cold',               i: 'gift' },
    ai:       { n: 'Customer\'s own AI',       r: 'Scoped, consented, audited. Not live today',     i: 'link' }
  };

  /* tier: 1 = VSM (the pilot: auto-debit off and welcome calling), 2 = VEM (date-driven outreach and call-log rules), 3 = VRM (behaviour, world, growth, inbound).
     n = the full name, s = a short name for chips. bot = a bot already does this today. st = stage index, or -1 for "any time". */
  var M = [
    { id: 'welcome',  f: 'policy',   st: 0, n: 'Welcome call after the policy is issued', s: 'Welcome calling', ch: ['voice', 'wa'],        t: 1, bot: 1 },
    { id: 'goal',     f: 'personal', st: 0, n: 'Goal stated at sale',            s: 'Goal at sale',       ch: [],                     t: 3 },
    { id: 'freelook', f: 'policy',   st: 1, n: 'Free-look closing',              s: 'Free-look closing',  ch: ['voice'],              t: 2 },
    { id: 'docs',     f: 'service',  st: 1, n: 'Document still pending',         s: 'Pending document',   ch: ['wa'],                 t: 2 },
    { id: 'pdf',      f: 'signal',   st: 1, n: 'Opens the policy PDF often',     s: 'Rereads the PDF',    ch: ['wa'],                 t: 3 },
    { id: 'flpage',   f: 'signal',   st: 1, n: 'Reads the free-look page',       s: 'Free-look page',     ch: ['voice', 'wa'],        t: 3 },
    { id: 'first',    f: 'policy',   st: 2, n: 'First premium due',              s: 'First premium',      ch: ['wa'],                 t: 2 },
    { id: 'detag',    f: 'policy',   st: 2, n: 'Auto-debit switched off',        s: 'Auto-debit off',     ch: ['voice', 'wa'],        t: 1, bot: 1, pilot: 1 },
    { id: 'adfail',   f: 'world',    st: 2, n: 'Auto-debit fails at the bank',   s: 'Debit fails',        ch: ['wa', 'sms'],          t: 2 },
    { id: 'login',    f: 'signal',   st: 2, n: 'Keeps failing to log in',        s: 'Login trouble',      ch: ['wa', 'voice'],        t: 3 },
    { id: 'status',   f: 'signal',   st: 3, n: 'Repeated status checks',         s: 'Status checks',      ch: ['wa', 'human'],        t: 3 },
    { id: 'tat',      f: 'service',  st: 3, n: 'Request past its TAT',           s: 'Past TAT',           ch: ['wa', 'mail'],         t: 2 },
    { id: 'repeat',   f: 'service',  st: 3, n: 'Calls twice on the same issue',  s: 'Repeat caller',      ch: ['voice', 'human'],     t: 2 },
    { id: 'grieve',   f: 'signal',   st: 3, n: 'Reads the grievance page',       s: 'Grievance page',     ch: ['voice', 'human'],     t: 3 },
    { id: 'due',      f: 'policy',   st: 4, n: 'Premium due, D-7 and D-3',       s: 'Premium due',        ch: ['wa', 'voice'],        t: 2, bot: 1 },
    { id: 'lapse',    f: 'policy',   st: 4, n: 'Grace period, then revival',     s: 'Grace and revival',  ch: ['voice', 'wa', 'sms'], t: 2, bot: 1 },
    { id: 'surr',     f: 'signal',   st: 4, n: 'Checks surrender value on MyAccount', s: 'Surrender value', ch: ['voice', 'wa'], t: 3, hero: 1 },
    { id: 'paidup',   f: 'signal',   st: 4, n: 'Explores paid-up or stopping',   s: 'Thinks of stopping', ch: ['voice', 'human'],     t: 3 },
    { id: 'cyclone',  f: 'world',    st: 4, n: 'Cyclone in their region',          s: 'Cyclone',            ch: ['sms', 'wa'],          t: 3 },
    { id: 'bday',     f: 'personal', st: 5, n: 'Birthday, anniversary, 5 years', s: 'Birthday',           ch: ['wa', 'mail'],         t: 2 },
    { id: 'tax',      f: 'world',    st: 5, n: 'Tax rule change',                s: 'Tax change',         ch: ['mail'],               t: 3 },
    { id: 'fund',     f: 'signal',   st: 5, n: 'Checks fund value after a market fall', s: 'Fund value worry', ch: ['wa', 'voice'],    t: 3 },
    { id: 'need',     f: 'grow',     st: 5, n: 'Cover gap after a life event',   s: 'Cover gap',          ch: ['wa', 'human'],        t: 3 },
    { id: 'advisor',  f: 'grow',     st: 5, n: 'Invite to become an advisor',    s: 'Advisor invite',     ch: ['wa', 'human'],        t: 3 },
    { id: 'claim',    f: 'policy',   st: 6, n: 'Claim intimated',                s: 'Claim intimated',    ch: ['voice', 'wa'],        t: 3 },
    { id: 'stuck',    f: 'service',  st: 6, n: 'Claim stuck in review',          s: 'Claim stuck',        ch: ['voice', 'human'],     t: 3 },
    { id: 'mat',      f: 'policy',   st: 7, n: '90, 60, 30 days to maturity',    s: 'Maturity countdown', ch: ['mail', 'voice'],      t: 2 },
    { id: 'retire',   f: 'personal', st: 7, n: 'Retirement approaching',         s: 'Retirement near',    ch: ['voice'],              t: 3 },
    { id: 'askpol',   f: 'ask',      st: -1, n: 'Asks about their policy',         s: 'Asks: policy',       ch: ['voice', 'wa'],        t: 3 },
    { id: 'askprod',  f: 'ask',      st: -1, n: 'Asks about a product',          s: 'Asks: product',      ch: ['voice', 'wa'],        t: 3 },
    { id: 'stop',     f: 'ask',      st: -1, n: 'Wants to stop or pay less',     s: 'Asks: stop or pay less', ch: ['voice', 'human'], t: 3 },
    { id: 'aistat',   f: 'ai',       st: -1, n: 'Policy status',                 s: 'Policy status',      ch: [],                     t: 3, fut: 1 },
    { id: 'aiprem',   f: 'ai',       st: -1, n: 'Premium due date',              s: 'Premium date',       ch: [],                     t: 3, fut: 1 },
    { id: 'aiclaim',  f: 'ai',       st: -1, n: 'Claim status',                  s: 'Claim status',       ch: [],                     t: 3, fut: 1 }
  ];
  VRM.STAGES = STAGES; VRM.FAMS = FAMS; VRM.MOMENTS = M;
  VRM.TIERS = { 1: { code: 'VSM', c: '#0A2F6E' }, 2: { code: 'VEM', c: '#2E7BEA' }, 3: { code: 'VRM', c: '#8FB8F3' } };

  /* ---------- the panel host ---------- */
  var cur = null;
  VRM.panelDefs = {};
  VRM.panels = {
    has: function (id) { return !!VRM.panelDefs[id]; },
    open: function (id, host, base) {
      VRM.panels.close(host);
      var def = VRM.panelDefs[id];
      if (!def) return;
      var ctx = { tls: [], paused: base.paused, hold: base.hold, calm: base.calm };
      var inst = def(ctx);
      host.innerHTML = '<div class="pn pn-' + id + (ctx.calm() ? ' calm' : '') + '">' + inst.html + '</div>';
      var root = host.firstChild;
      cur = { inst: inst, ctx: ctx, host: host };
      try { if (inst.start) inst.start(root); } catch (e) { if (window.console) console.error(e); }
    },
    close: function (host, keepHtml) {
      if (cur) {
        cur.ctx.tls.forEach(function (t) { t.stop(); });
        try { if (cur.inst.stop) cur.inst.stop(); } catch (e) { /* already gone */ }
        cur = null;
      }
      if (host && !keepHtml) host.innerHTML = '';
    }
  };

  /* A scenario player. build(k, at) registers events with at(ms, fn) and returns the scenario length in ms.
     It runs on a 50 ms clock that stops while the story is paused or the tab is hidden, and moves to the next scenario by itself. */
  VRM.player = function (ctx, count, build, opt) {
    opt = opt || {};
    var once = opt.once != null ? opt.once : count === 1, rest = !!opt.rest;
    var k = 0, t = 0, evs = [], idx = 0, dur = 0, hold = opt.hold == null ? 1400 : opt.hold, step = 50, iv = 0, fresh = true;
    function load(n) {
      k = ((n % count) + count) % count; t = 0; idx = 0; evs = []; fresh = true;
      dur = build(k, function (ms, fn) { evs.push([ms, fn]); }) || 0;
      evs.sort(function (a, b) { return a[0] - b[0]; });
      if (opt.onLoad) opt.onLoad(k);
    }
    function run() { while (idx < evs.length && evs[idx][0] <= t) { try { evs[idx][1](); } catch (e) { if (window.console) console.error(e); } idx++; } }
    function tick() {
      if (ctx.paused() || document.hidden) return;
      t += step; run();
      if (t >= dur + hold) { if (rest || (once && k === count - 1)) return; load(k + 1); }
    }
    load(opt.start || 0);
    iv = setInterval(tick, step);
    var api = {
      select: function (n) { if (ctx.hold) ctx.hold(); load(n); t = 0; run(); },
      stop: function () { clearInterval(iv); },
      index: function () { return k; }
    };
    ctx.tls.push(api);
    return api;
  };

  /* small shared bits the panels use */
  VRM.pnx = {
    dot: function (ch) { return '<i class="cd" style="--c:' + VRM.CH[ch].color + '"></i>'; },
    chIcon: function (ch, s) { var c = VRM.CH[ch]; return '<span class="ci" style="--c:' + c.color + ';--t:' + c.tint + '">' + VRM.ic(c.icon, s || 14) + '</span>'; },
    /* a person drawn flat, in the same clay style as the 3D customer */
    person: function (size, col) {
      return '<svg class="avf" width="' + size + '" height="' + size + '" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#EDF2FA"/>' +
        '<path d="M8 44c0-9 7-15 16-15s16 6 16 15z" style="fill:' + (col || '#0B5CC4') + '"/><rect x="21" y="25" width="6" height="6" rx="2" fill="#E9C9B0"/>' +
        '<circle cx="24" cy="19" r="8" fill="#F4D7C0"/><path d="M15.5 18.5c0-6 3.8-9 8.5-9s8.5 3 8.5 9c-2-3-5-4.4-8.5-4.4s-6.500 1.400-8.500 4.400z" fill="#2C3E66"/></svg>';
    }
  };
})();
