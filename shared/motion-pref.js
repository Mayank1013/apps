/* The visitor's motion choice, shared by every app on this site (the apps page pause switch writes it).
   Sets <html data-motion-paused> when motion is paused, so an app's CSS can stop its loops, and exposes
   MotionPref { paused, set(bool), toggle() }. A 'motionchange' event fires when it changes. */
(function () {
  'use strict';
  var K = 'apps.motion', h = document.documentElement;
  function read() { try { return localStorage.getItem(K) === 'paused'; } catch (e) { return false; } }
  function apply(p) {
    h.toggleAttribute('data-motion-paused', p);
    try { window.dispatchEvent(new CustomEvent('motionchange', { detail: { paused: p } })); } catch (e) {}
  }
  apply(read());
  window.MotionPref = {
    get paused() { return read(); },
    set: function (p) { try { localStorage.setItem(K, p ? 'paused' : 'on'); } catch (e) {} apply(!!p); },
    toggle: function () { this.set(!read()); }
  };
  addEventListener('storage', function (e) { if (e.key === K) apply(read()); });
})();
