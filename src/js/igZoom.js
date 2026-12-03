// Instagram's mobile page forbids pinch-to-zoom (user-scalable=no). Allow it, so photos and small
// text can be enlarged with two fingers as in any other page. Instagram rewrites the tag now and
// then, so it is checked again on every sweep.
(function () {
  if (!/instagram\.com$/.test(location.hostname)) return;
  var FO = window.__feedoff;
  function allow() {
    var m = document.querySelector('meta[name="viewport"]');
    if (!m) return;
    var c = m.getAttribute('content') || '';
    if (/user-scalable=yes/.test(c) && /maximum-scale=5/.test(c)) return;
    // Keep whatever else the page asked for (width, viewport-fit); replace only the zoom limits.
    var keep = c.split(',').map(function (p) { return p.trim(); }).filter(function (p) {
      return p && !/^(user-scalable|maximum-scale|minimum-scale)\s*=/.test(p);
    });
    keep.push('minimum-scale=1', 'maximum-scale=5', 'user-scalable=yes');
    m.setAttribute('content', keep.join(', '));
  }
  allow();
  setTimeout(allow, 800);
  FO && FO.onSweep(allow);
  // Stories and other full-screen viewers turn browser gestures off (touch-action) and cancel touches
  // for their own tap and swipe handling, which also blocks pinch. For two-finger touches only: give
  // pinch back on the elements under the fingers and keep the page from cancelling the gesture.
  function allowPinch(el) {
    for (var n = el; n && n.nodeType === 1 && n !== document.documentElement; n = n.parentElement) {
      if (n.__foPinch) continue;
      var ta = getComputedStyle(n).touchAction || '';
      if (ta === 'none') n.style.setProperty('touch-action', 'pinch-zoom', 'important');
      else if (/^pan-/.test(ta) && ta.indexOf('pinch-zoom') === -1) n.style.setProperty('touch-action', ta + ' pinch-zoom', 'important');
      n.__foPinch = true;
    }
  }
  // One finger down already decides touch-action for the gesture, so prepare the elements on every touch.
  window.addEventListener('touchstart', function (e) {
    try { allowPinch(e.target); } catch (err) {}
    if (e.touches.length > 1) e.stopImmediatePropagation();
  }, true);
  window.addEventListener('touchmove', function (e) {
    if (e.touches.length > 1) e.stopImmediatePropagation();
  }, true);
})();
