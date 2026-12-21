/* Panels 4 to 6: inside the brain, after the call, when she asks. */
(function () {
  'use strict';
  var $ = VRM.$, ic = VRM.ic, esc = VRM.esc, P = VRM.pnx, D = VRM.panelDefs;
  function $$(s, r) { return VRM.$$(s, r); }
  var I = VRM.icons;

  /* =====================================================================
     4. Inside the brain: four questions, in order
     ===================================================================== */
  var CX = 330, Y = [124, 224, 324, 424], A = 112, B = 56, T = 12;
  var GATE = [
    { q: 'Can we?', who: 'Compliance owns it', icon: 'shield' },
    { q: 'Should we?', who: 'Business owns it', icon: 'scale' },
    { q: 'How?', who: 'Learned, within the rules', icon: 'sliders' },
    { q: 'Then what?', who: 'The playbook', icon: 'flow' }
  ];
  /* each scenario: the moment, what each gate says (status, line 1, line 2), and where it ends up */
  var BR = [
    { tab: 'Checks surrender value', moment: 'Checks surrender value on MyAccount · Madhuri', end: 'Voice call · 7:10 pm · Hindi', endCh: 'voice',
      g: [['ok', 'Passed. Consent, quiet hours.', 'No open complaint. 0 of 3 touches.'],
          ['ok', 'Priority 1: she may be unsure.', 'Three visits in five days. A hunch.'],
          ['ok', 'Friendly call, 7:10 pm, in Hindi.', 'A senior executive. Not a sales call.'],
          ['ok', 'Unsure: the senior desk takes over.', 'Settled: quiet for 30 days.']] },
    { tab: 'Auto-debit switched off', moment: 'Auto-debit switched off · month 13 · the pilot', end: 'Voice call · 7:10 pm · Hindi', endCh: 'voice',
      g: [['ok', 'Passed. Consent, quiet hours.', 'Touches this week: 1 of 3.'],
          ['ok', 'Priority 2 of 3 moments today.', 'Policy at risk, not yet called.'],
          ['ok', 'Voice call, 7:10 pm, in Hindi.', 'Script for "changed bank".'],
          ['ok', 'Restored: thank her.', 'Not yet: WhatsApp link.']] },
    { tab: 'A cross-sell offer', moment: 'Cross-sell offer · a customer with a complaint open', end: 'Held · nothing is sent', endCh: 'alert',
      g: [['bad', 'Held. A complaint is open.', 'No promotional consent either.'],
          ['skip', 'Not reached.', ''],
          ['skip', 'Not reached.', ''],
          ['bad', 'The offer waits. The desk is told.', 'They can see exactly why.']] }
  ];

  function slab(i) {
    var y = Y[i], g = GATE[i], ix = CX, iy = y;
    var top = [[CX, y - B], [CX + A, y], [CX, y + B], [CX - A, y]].map(function (p) { return p.join(','); }).join(' ');
    var lf = [[CX - A, y], [CX, y + B], [CX, y + B + T], [CX - A, y + T]].map(function (p) { return p.join(','); }).join(' ');
    var rt = [[CX, y + B], [CX + A, y], [CX + A, y + T], [CX, y + B + T]].map(function (p) { return p.join(','); }).join(' ');
    var s = 0.6, inn = [[CX, y - B * s], [CX + A * s, y], [CX, y + B * s], [CX - A * s, y]].map(function (p) { return p.join(','); }).join(' ');
    return '<g class="sl" data-i="' + i + '"><ellipse class="sh" cx="' + CX + '" cy="' + (y + T + 14) + '" rx="' + (A * 0.8) + '" ry="12"/>' +
      '<polygon class="fl" points="' + lf + '"/><polygon class="fr" points="' + rt + '"/><polygon class="ft" points="' + top + '"/>' +
      '<polygon class="fi" points="' + inn + '"/>' +
      '<g class="fic" transform="translate(' + (ix - 11) + ' ' + (iy - 14) + ') scale(.92)" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + I[g.icon] + '</g>' +
      '<circle class="fb" cx="' + (CX - A + 30) + '" cy="' + (y + 3) + '" r="9"/><text class="fn" x="' + (CX - A + 30) + '" y="' + (y + 3) + '">' + (i + 1) + '</text></g>';
  }
  function card(i) {
    var y = Y[i], g = GATE[i], x = 470, w = 282, h = 84, top = y - 38;
    return '<g class="gc" data-i="' + i + '"><line class="cn" x1="' + (CX + A) + '" y1="' + (y + 4) + '" x2="' + x + '" y2="' + (y + 4) + '"/>' +
      '<rect class="cr" x="' + x + '" y="' + top + '" width="' + w + '" height="' + h + '" rx="14"/>' +
      '<text class="cq" x="' + (x + 16) + '" y="' + (top + 24) + '">' + g.q + '</text>' +
      '<text class="cw" x="' + (x + w - 16) + '" y="' + (top + 24) + '" text-anchor="end">' + g.who + '</text>' +
      '<text class="cv" x="' + (x + 16) + '" y="' + (top + 47) + '"></text><text class="cl" x="' + (x + 16) + '" y="' + (top + 65) + '"></text></g>';
  }

  D.brain = function (ctx) {
    var svg =
      '<svg class="br" viewBox="0 0 760 540" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Inside the VRM brain: four questions, asked in order for every moment">' +
        '<defs>' +
          '<linearGradient id="brT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#EEF4FC"/></linearGradient>' +
          '<linearGradient id="brTon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2F8FF"/><stop offset="1" stop-color="#CFE2FF"/></linearGradient>' +
          '<linearGradient id="brTbad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF5F5"/><stop offset="1" stop-color="#FFD6D8"/></linearGradient>' +
          '<linearGradient id="brThu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF4F9"/><stop offset="1" stop-color="#F9CFE3"/></linearGradient>' +
          '<linearGradient id="brL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#D8E3F4"/><stop offset="1" stop-color="#CBD9EE"/></linearGradient>' +
          '<linearGradient id="brR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#C5D4EC"/><stop offset="1" stop-color="#B7C9E4"/></linearGradient>' +
          '<linearGradient id="brC" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#E4ECF8"/><stop offset=".5" stop-color="#F8FBFF"/><stop offset="1" stop-color="#D5E1F3"/></linearGradient>' +
          '<radialGradient id="brK" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#9CC4FF"/><stop offset="1" stop-color="#1E6FE0"/></radialGradient>' +
        '</defs>' +
        /* Customer 360 */
        '<g class="c360" transform="translate(54 ' + Y[1] + ')"><path d="M-27 -26v52a27 10 0 0 0 54 0v-52" fill="url(#brC)" stroke="#C9D7EE"/><ellipse cy="-26" rx="27" ry="10" fill="#fff" stroke="#C9D7EE"/><path d="M-27 -8a27 10 0 0 0 54 0M-27 10a27 10 0 0 0 54 0" fill="none" stroke="#C9D7EE"/>' +
          '<text class="lb" y="52" text-anchor="middle" style="font-size:12px">Customer 360</text><text class="ls" y="67" text-anchor="middle" style="font-size:10px">who they are,</text><text class="ls" y="80" text-anchor="middle" style="font-size:10px">and their history</text></g>' +
        '<path class="bus" d="M80 ' + Y[1] + 'H100V' + Y[0] + 'M100 ' + Y[1] + 'V' + Y[3] + '"/>' +
        Y.map(function (y) { return '<path class="bus tick" d="M100 ' + y + 'H' + (CX - A - 6) + '"/>'; }).join('') +
        '<text class="bl" x="108" y="' + (Y[0] - 40) + '">Every gate reads it</text>' +
        /* the four slabs, drawn bottom first so the upper ones sit in front */
        [3, 2, 1, 0].map(slab).join('') +
        [0, 1, 2, 3].map(card).join('') +
        /* the moment, as a token */
        '<text class="mo" id="brmo" x="' + CX + '" y="22" text-anchor="middle"></text>' +
        '<g class="tk" id="brtk"><circle class="tr" r="17"/><circle class="tc" r="8.5"/></g>' +
        /* where it ends */
        '<g class="end" id="brend" transform="translate(' + CX + ' 500)"><rect class="er" x="-120" y="-17" width="240" height="34" rx="17"/><text class="et" id="bret" text-anchor="middle" y="1"></text></g>' +
        '<g class="lgb" id="brlg"><rect x="470" y="478" width="282" height="42" rx="14"/><g transform="translate(486 490) scale(.75)" fill="none" stroke="#2E7BEA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + I.doc + '</g><text x="514" y="496">Saved to the decision log:</text><text x="514" y="511">what it saw, which rule, what it did</text></g>' +
      '</svg>';
    var html =
      '<header class="pn-h"><span class="pn-k">Inside the brain · four questions, always in this order</span><button class="pn-rp" type="button" aria-label="Replay this scenario">' + ic('replay', 13) + 'Replay</button></header>' +
      '<div class="sh-tabs sm" role="tablist">' + BR.map(function (b, k) { return '<button type="button" class="sh-t" data-k="' + k + '"><b>' + b.tab + '</b><i></i></button>'; }).join('') + '</div>' +
      '<div class="br-wrap">' + svg + '</div>' +
      '<ol class="br-m" aria-hidden="true">' + GATE.map(function (g, i) { return '<li class="g" data-s=""><span class="g-n">' + (i + 1) + '</span><div><b>' + g.q + ' <em>' + g.who + '</em></b><p class="m1"></p><p class="m2"></p></div></li>'; }).join('') + '</ol>';
    return {
      html: html,
      start: function (root) {
        var ml = $$('.br-m .g', root);
        var tabs = $$('.sh-t', root), sl = $$('.sl', root).sort(function (a, b) { return +a.getAttribute('data-i') - +b.getAttribute('data-i'); }), cd = $$('.gc', root), tk = $('#brtk', root), mo = $('#brmo', root), end = $('#brend', root), et = $('#bret', root), lg = $('#brlg', root);
        function at(el, x, y) { el.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
        function setCard(i, g) {
          var c = cd[i], st = g[0];
          c.setAttribute('data-s', st);
          var v = $('.cv', c), l = $('.cl', c);
          v.textContent = g[1]; l.textContent = g[2] || '';
          c.classList.add('on');
          var m = ml[i]; m.classList.add('on'); m.setAttribute('data-s', st); $('.m1', m).textContent = g[1]; $('.m2', m).textContent = g[2] || '';
        }
        var STEP = 2600;
        var pl = VRM.player(ctx, BR.length, function (k, a) {
          var s = BR[k], blocked = s.g[0][0] === 'bad', len = blocked ? 8600 : 13600;
          a(0, function () {
            tabs.forEach(function (t, i) { t.classList.toggle('on', i === k); });
            sl.forEach(function (x) { x.classList.remove('on', 'bad', 'hu', 'cur'); });
            cd.forEach(function (c) { c.classList.remove('on'); c.removeAttribute('data-s'); $('.cv', c).textContent = ''; $('.cl', c).textContent = ''; });
            ml.forEach(function (m) { m.classList.remove('on'); m.removeAttribute('data-s'); $('.m1', m).textContent = ''; $('.m2', m).textContent = ''; });
            tk.classList.remove('bad', 'hu', 'show'); tk.style.transition = 'none'; at(tk, CX, 54); void tk.getBoundingClientRect(); tk.style.transition = '';
            end.classList.remove('on'); end.setAttribute('data-c', ''); lg.classList.remove('on');
            mo.textContent = s.moment; mo.classList.remove('on');
          });
          a(400, function () { mo.classList.add('on'); tk.classList.add('show'); });
          for (var i = 0; i < 4; i++) (function (i) {
            var t0 = 1500 + i * STEP, g = s.g[i], st = g[0];
            if (blocked && i > 0) return;
            a(t0, function () { at(tk, CX, Y[i] - 10); });
            a(t0 + 900, function () {
              sl.forEach(function (x) { x.classList.remove('cur'); });
              sl[i].classList.add('on', 'cur'); if (st === 'bad') { sl[i].classList.add('bad'); tk.classList.add('bad'); } if (st === 'human') { sl[i].classList.add('hu'); tk.classList.add('hu'); }
              setCard(i, g);
            });
          })(i);
          if (blocked) {
            a(3600, function () { setCard(1, s.g[1]); });
            a(4200, function () { setCard(2, s.g[2]); });
            a(4900, function () { at(tk, CX, Y[3] - 10); sl[3].classList.add('bad'); });
            a(5900, function () { sl.forEach(function (x) { x.classList.remove('cur'); }); sl[3].classList.add('cur'); setCard(3, s.g[3]); });
            a(7400, function () { tk.classList.remove('show'); end.setAttribute('data-c', s.endCh); et.textContent = s.end; end.classList.add('on'); lg.classList.add('on'); });
            return len;
          }
          a(11700, function () { at(tk, CX, 478); });
          a(12500, function () { tk.classList.remove('show'); end.setAttribute('data-c', s.endCh); et.textContent = s.end; end.classList.add('on'); lg.classList.add('on'); });
          return len;
        }, { hold: 0, rest: true });
        tabs.forEach(function (t) { t.addEventListener('click', function () { pl.select(+t.getAttribute('data-k')); }); });
        $('.pn-rp', root).addEventListener('click', function () { pl.select(pl.index()); });
      }
    };
  };

  /* =====================================================================
     5. After the call: one example, start to finish
     ===================================================================== */
  D.after = function (ctx) {
    var PK = ['What she checked, and when', 'What she said on the call', 'Her policy, premium and goal', 'Nothing promised yet, apart from the call-back'];
    var html =
      '<header class="pn-h"><span class="pn-k">After the call · one example, start to finish</span><button class="pn-rp" type="button" aria-label="Replay this view">' + ic('replay', 13) + 'Replay</button></header>' +
      '<div class="fwr"><div class="fw" id="fw">' +
        '<section class="ac" id="ac1"><div class="ac-t"><small><b>1</b>The call ends</small>' + VRM.art.spot('call', 40) + '</div>' +
          '<div class="ac-d">Unsure about her policy</div>' +
          '<div class="kv"><span>She said</span><b>"I was told I could take it all back after three years."</b></div>' +
          '<div class="kv"><span>Mood</span><b>Worried</b></div>' +
          '<div class="kv"><span>Length</span><b>3 min 12 s</b></div>' +
          '<p class="ac-w">' + ic('db', 13) + 'Written to Customer 360</p>' +
        '</section>' +
        '<span class="fa" id="fa1"><i></i></span>' +
        '<section class="ac" id="ac2"><div class="ac-t"><small><b>2</b>The next owner</small></div>' +
          '<div class="ac-o"><span class="ac-oi av">' + VRM.art.avatar('exec', 46) + '</span><div><b>Senior service desk</b><em>Calls back within 4 hours</em></div></div>' +
          '<p class="ac-c">' + ic('bot', 13) + '<span><b>VRM starts the CRM agent.</b> It creates this task in the CRM.</span></p>' +
          '<h5>Context packet, already attached</h5>' +
          '<ul class="pk">' + PK.map(function (p, i) { return '<li style="--i:' + i + '">' + ic('tick', 12) + p + '</li>'; }).join('') + '</ul>' +
          '<p class="ac-q">' + ic('shield', 13) + 'Sales quality is asked to review how it was sold.</p>' +
        '</section>' +
        '<span class="fa" id="fa2"><i></i></span>' +
        '<section class="ac" id="ac3"><div class="ac-t"><small><b>3</b>The result</small>' + VRM.art.spot('kept', 40) + '</div>' +
          '<div class="ac-d ok">Explained. She keeps the policy.</div>' +
          '<ul class="rs">' +
            '<li>' + ic('db', 13) + 'Written to Customer 360</li>' +
            '<li>' + ic('bot', 13) + 'CRM agent updates the case in the CRM</li>' +
            '<li>' + ic('bell', 13) + 'Quiet for 30 days</li>' +
            '<li>' + ic('flask', 13) + 'VRM learns: this signal, handled this way, kept the policy</li>' +
          '</ul>' +
        '</section>' +
      '</div>' +
      '<div class="fw-g" id="fwg">' + ic('bot', 15) + '<p><b>The CRM agent only makes changes from an approved list.</b> Each one is logged. Today a person makes the call in step 2.</p></div></div>';
    return {
      html: html,
      start: function (root) {
        var c1 = $('#ac1', root), c2 = $('#ac2', root), c3 = $('#ac3', root), a1 = $('#fa1', root), a2 = $('#fa2', root), g = $('#fwg', root);
        var all = [c1, c2, c3, a1, a2, g];
        var pl = VRM.player(ctx, 1, function (k, at) {
          at(0, function () { all.forEach(function (e) { e.classList.remove('on'); }); });
          at(900, function () { c1.classList.add('on'); });
          at(3400, function () { a1.classList.add('on'); });
          at(4400, function () { c2.classList.add('on'); });
          at(9200, function () { a2.classList.add('on'); });
          at(10200, function () { c3.classList.add('on'); });
          at(13200, function () { g.classList.add('on'); });
          return 14000;
        }, { hold: 0, rest: true });
        $('.pn-rp', root).addEventListener('click', function () { pl.select(0); });
      }
    };
  };

  /* =====================================================================
     6. When she asks: three asks, side by side, all at once
     ===================================================================== */
  var ASKS = [
    { n: 'Ask 1', tag: 'A service question', her: 'When is my next premium due?', bot: '12 January, ₹12,500. Want a reminder a week before?',
      rows: [['Reads', 'Her policy record'], ['Checks', 'Nothing to sell here'], ['Does', 'Answers in one line']], out: 'Answered', icon: 'tick' },
    { n: 'Ask 2', tag: 'A product question', her: 'Can I add some cover for my daughter?', bot: 'Yes, that is possible. Shall an advisor call you tomorrow at 7 pm?', btn: 'Yes, call me',
      rows: [['Reads', 'Product guide, her goal on file'], ['Checks', 'Consent, no complaint, last offer 140 days ago'], ['Does', 'Offers a needs check, with her yes']], out: 'Offer made, with consent', icon: 'gift' },
    { n: 'Ask 3', tag: 'A signal she may fit', her: 'My friends keep asking me about insurance.', bot: 'Lovely to hear. Many customers help friends as HDFC Life advisors. Want a short note?', btn: 'Send me the note',
      rows: [['Reads', 'Five years with us, two referrals'], ['Checks', 'After her question, once in 90 days'], ['Does', 'Invites her to become an advisor']], out: 'Invited, with consent', icon: 'users' }
  ];
  D.inbound = function (ctx) {
    var html =
      '<header class="pn-h"><span class="pn-k">When a customer asks · they can ask anything</span><span class="pn-n">WhatsApp or a phone call, the same brain</span></header>' +
      '<div class="ib">' + ASKS.map(function (a, i) {
        return '<article class="ia" data-i="' + i + '"><h5><b>' + a.n + '</b>' + a.tag + '</h5>' +
          '<div class="ia-c"><div class="ia-bar">' + ic('chat', 13) + '<span>HDFC Life · WhatsApp</span></div><div class="ia-body">' +
            '<div class="ib-r"><div class="ib-b her"><small>Madhuri</small>' + esc(a.her) + '</div>' + VRM.art.avatar('customer', 26) + '</div>' +
            '<div class="ib-r l"><span class="ib-a">' + ic('bot', 13) + '</span><div class="ib-b bot"><small>HDFC Life</small>' + esc(a.bot) + (a.btn ? '<span class="bt">' + esc(a.btn) + '</span>' : '') + '</div></div>' +
          '</div></div>' +
          '<div class="ia-t"><small>What VRM does</small>' + a.rows.map(function (r) { return '<div class="kv"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('') + '</div>' +
          '<p class="ia-o">' + ic(a.icon, 13) + a.out + '</p></article>';
      }).join('') + '</div>' +
      '<p class="ib-f">' + ic('shield', 14) + '<span><b>Answer first.</b> A suggestion comes only after the answer, only with her consent, and never more than once in 90 days.</span></p>';
    return {
      html: html,
      start: function (root) {
        var cols = $$('.ia', root), foot = $('.ib-f', root);
        VRM.player(ctx, 1, function (k, at) {
          at(0, function () { cols.forEach(function (c) { c.classList.remove('on'); }); foot.classList.remove('on'); });
          at(700, function () { cols[0].classList.add('on'); });
          at(1700, function () { cols[1].classList.add('on'); });
          at(2700, function () { cols[2].classList.add('on'); });
          at(4200, function () { foot.classList.add('on'); });
          return 5000;
        }, { hold: 0, rest: true });
      }
    };
  };
})();
