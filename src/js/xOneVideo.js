// X: the full-screen video viewer is an endless vertical feed. Keep it on the video that was opened.
(function () {
  if (!/(^|\.)(x|twitter)\.com$/.test(location.hostname)) return;
  var FO = window.__feedoff;
  function on() { return !FO || !FO.enabled || FO.enabled.indexOf('onevideo') !== -1; }
  var SEL = '[data-testid="vss-scroll-view"]';
  var style = document.createElement('style');
  style.textContent = 'html.feedoff-x-onevideo ' + SEL + '{overflow-y:hidden!important;overscroll-behavior:none!important;}';
  (document.head || document.documentElement).appendChild(style);
  function apply() { document.documentElement.classList.toggle('feedoff-x-onevideo', on()); }
  // Belt and braces: if the viewer still moves (keyboard, script), put it back on the first video.
  document.addEventListener('scroll', function (e) {
    var t = e.target;
    if (on() && t && t.matches && t.matches(SEL) && t.scrollTop !== 0) t.scrollTop = 0;
  }, true);
  apply();
  FO && FO.onSweep && FO.onSweep(apply);
})();
