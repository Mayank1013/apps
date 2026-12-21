/*
 * Private vault, browser side.
 *
 * Pages in /vault are stored encrypted (AES-256-GCM, key made from a 4-digit code with PBKDF2-SHA256).
 * That keeps them, and their names, out of casual view on a public site. It is not strong security:
 * a 4-digit code has only 10,000 possibilities, so a determined person could still guess it offline.
 *
 * API
 *   Vault.resume()  -> Promise<{apps}|null>   reopen with the key kept for this tab, if any
 *   Vault.ask()     -> Promise<{apps}|null>   show the keypad; null if the person closes it
 *   Vault.page(k)   -> Promise<string>        decrypted HTML of one private page
 *   Vault.lock()                              forget the key
 */
(function (global) {
  'use strict';

  var script = document.currentScript;
  var ROOT = new URL('../vault/', script ? script.src : location.href).href;
  var STORE = 'apps.vault.key';
  var enc = new TextEncoder();
  var dec = new TextDecoder();
  var key = null;
  var head = null;

  function fromB64(s) {
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) { out[i] = bin.charCodeAt(i); }
    return out;
  }
  function toB64(u8) {
    var s = '';
    for (var i = 0; i < u8.length; i++) { s += String.fromCharCode(u8[i]); }
    return btoa(s);
  }
  function fail(code) { return Promise.reject(new Error(code)); }

  function get(name) {
    return fetch(ROOT + name, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) { throw new Error('missing'); }
      return r.json();
    });
  }
  function header() {
    return head ? Promise.resolve(head) : get('index.json').then(function (h) { head = h; return h; });
  }
  function decrypt(item) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(item.iv) }, key, fromB64(item.ct));
  }
  function manifest(h) {
    return decrypt(h.manifest).then(function (b) { return JSON.parse(dec.decode(b)); });
  }
  function derive(code, h) {
    return crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']).then(function (m) {
      return crypto.subtle.deriveKey(
        { name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(h.salt), iterations: h.iter },
        m, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
    });
  }

  function unlock(code) {
    if (!global.crypto || !crypto.subtle) { return fail('insecure'); }
    return header().then(function (h) {
      return derive(code, h).then(function (k) {
        key = k;
        return manifest(h).then(function (m) {
          return crypto.subtle.exportKey('raw', k).then(function (raw) {
            try { sessionStorage.setItem(STORE, toB64(new Uint8Array(raw))); } catch (e) { /* private mode */ }
            return m;
          });
        }, function () { key = null; throw new Error('wrong'); });
      });
    });
  }

  function lock() {
    key = null;
    try { sessionStorage.removeItem(STORE); } catch (e) { /* ignore */ }
  }

  function resume() {
    var saved = null;
    try { saved = sessionStorage.getItem(STORE); } catch (e) { /* ignore */ }
    if (!saved || !global.crypto || !crypto.subtle) { return Promise.resolve(null); }
    return header().then(function (h) {
      return crypto.subtle.importKey('raw', fromB64(saved), 'AES-GCM', false, ['decrypt']).then(function (k) {
        key = k;
        return manifest(h);
      });
    }).catch(function () { lock(); return null; });
  }

  function page(k) {
    if (!key) { return fail('locked'); }
    if (!/^[0-9a-f]{16}$/.test(String(k))) { return fail('missing'); }
    return get(k + '.json').then(decrypt).then(function (b) { return dec.decode(b); });
  }

  /* ---------- Keypad ---------- */

  var CSS =
    '.vk{border:1px solid var(--line,#E7E5DE);border-radius:22px;padding:0;background:var(--surface,#fff);color:var(--ink,#14171A);' +
    'width:min(300px,calc(100vw - 32px));box-shadow:0 24px 60px -24px rgba(20,23,26,.35);outline:none;' +
    'font:16px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}' +
    '.vk::backdrop{background:rgba(20,23,26,.32)}' +
    '.vk[open]{animation:vk-in .18s ease-out}' +
    '@keyframes vk-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}' +
    '.vk-in{position:relative;padding:24px 20px 20px;text-align:center}' +
    '.vk h2{margin:0;font-size:17px;font-weight:620;letter-spacing:-.01em}' +
    '.vk-sub{margin:4px 0 0;color:var(--muted,#62656D);font-size:13.5px}' +
    '.vk-dots{display:flex;justify-content:center;gap:14px;margin:22px 0 10px}' +
    '.vk-dot{width:12px;height:12px;border-radius:50%;border:1.5px solid color-mix(in srgb,var(--ink,#14171A) 35%,transparent);transition:background .12s,border-color .12s}' +
    '.vk-dot.on{background:var(--accent,#1F6F5B);border-color:var(--accent,#1F6F5B)}' +
    '.vk-msg{min-height:20px;margin:0 0 10px;font-size:13px;color:var(--muted,#62656D)}' +
    '.vk-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}' +
    '.vk-key{height:56px;border:0;border-radius:16px;background:var(--bg,#F6F5F1);color:inherit;font:inherit;font-size:20px;font-weight:550;' +
    'font-variant-numeric:tabular-nums;cursor:pointer;display:grid;place-items:center;transition:background .12s,transform .08s;-webkit-tap-highlight-color:transparent}' +
    '.vk-key:hover{background:color-mix(in srgb,var(--ink,#14171A) 8%,var(--bg,#F6F5F1))}' +
    '.vk-key:active{transform:scale(.96)}' +
    '.vk-key[hidden]{display:block;visibility:hidden}' +
    '.vk-key svg,.vk-x svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}' +
    '.vk-x{position:absolute;top:6px;right:6px;width:44px;height:44px;border:0;border-radius:12px;background:none;color:var(--muted,#62656D);cursor:pointer;display:grid;place-items:center}' +
    '.vk-x:hover{background:color-mix(in srgb,var(--ink,#14171A) 6%,transparent)}' +
    '.vk-key:focus-visible,.vk-x:focus-visible{outline:2px solid var(--accent,#1F6F5B);outline-offset:2px}' +
    '.vk.busy .vk-pad,.vk.busy .vk-dots{opacity:.55}' +
    '.vk.shake .vk-dots{animation:vk-shake .32s}' +
    '@keyframes vk-shake{20%{transform:translateX(-7px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}' +
    '@media (prefers-reduced-motion:reduce){.vk[open],.vk.shake .vk-dots{animation:none}.vk-key,.vk-dot{transition:none}.vk-key:active{transform:none}}';

  var BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6H9l-5 6 5 6h11a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1zM12.5 10l4 4M16.5 10l-4 4"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function styles() {
    if (document.getElementById('vk-css')) { return; }
    var s = document.createElement('style');
    s.id = 'vk-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function ask() {
    styles();
    return new Promise(function (resolve) {
      var d = document.createElement('dialog');
      d.className = 'vk';
      d.tabIndex = -1;
      d.setAttribute('aria-labelledby', 'vk-title');
      var keys = '';
      for (var n = 1; n <= 9; n++) { keys += '<button class="vk-key" type="button" data-n="' + n + '" aria-label="' + n + '">' + n + '</button>'; }
      keys += '<span class="vk-key" hidden></span><button class="vk-key" type="button" data-n="0" aria-label="0">0</button>' +
              '<button class="vk-key" type="button" data-back aria-label="Delete">' + BACK + '</button>';
      d.innerHTML =
        '<div class="vk-in"><button class="vk-x" type="button" data-close aria-label="Close">' + CLOSE + '</button>' +
        '<h2 id="vk-title">Private</h2><p class="vk-sub">Enter your 4-digit code</p>' +
        '<div class="vk-dots" aria-hidden="true"><i class="vk-dot"></i><i class="vk-dot"></i><i class="vk-dot"></i><i class="vk-dot"></i></div>' +
        '<p class="vk-msg" role="status" aria-live="polite"></p>' +
        '<div class="vk-pad">' + keys + '</div></div>';
      document.body.appendChild(d);

      var dots = d.querySelectorAll('.vk-dot');
      var msg = d.querySelector('.vk-msg');
      var code = '', busy = false, done = false;

      function paint() {
        for (var i = 0; i < dots.length; i++) { dots[i].classList.toggle('on', i < code.length); }
      }
      function finish(value) {
        if (done) { return; }
        done = true;
        if (d.open) { d.close(); }
        d.remove();
        resolve(value);
      }
      function submit() {
        busy = true;
        d.classList.add('busy');
        msg.textContent = 'Unlocking…';
        unlock(code).then(finish, function (e) {
          busy = false;
          d.classList.remove('busy');
          code = '';
          paint();
          msg.textContent = e.message === 'wrong'
            ? 'That code didn’t work. Try again.'
            : e.message === 'insecure'
              ? 'This needs a secure (https) page.'
              : 'Couldn’t open the private area. Check your connection and try again.';
          d.classList.remove('shake');
          void d.offsetWidth;
          d.classList.add('shake');
        });
      }
      function push(digit) {
        if (busy || code.length >= 4) { return; }
        code += digit;
        msg.textContent = '';
        paint();
        if (code.length === 4) { submit(); }
      }
      function pop() {
        if (busy) { return; }
        code = code.slice(0, -1);
        paint();
      }

      d.addEventListener('click', function (e) {
        if (e.target === d) { d.close(); return; }
        var b = e.target.closest ? e.target.closest('button') : null;
        if (!b) { return; }
        if (b.hasAttribute('data-close')) { d.close(); }
        else if (b.hasAttribute('data-back')) { pop(); }
        else if (b.hasAttribute('data-n')) { push(b.getAttribute('data-n')); }
      });
      d.addEventListener('keydown', function (e) {
        if (/^[0-9]$/.test(e.key)) { push(e.key); e.preventDefault(); }
        else if (e.key === 'Backspace') { pop(); e.preventDefault(); }
      });
      d.addEventListener('close', function () { finish(null); });

      d.showModal();
      d.focus();
    });
  }

  global.Vault = { resume: resume, ask: ask, page: page, lock: lock };
})(window);
