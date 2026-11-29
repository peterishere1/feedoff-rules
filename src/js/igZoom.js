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
})();
