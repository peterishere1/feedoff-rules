// Facebook: mark the home page so its CSS can hide the News Feed, and show where to go instead.
// Groups, Marketplace, Messenger, events, profiles and notifications keep working.
(function () {
  if (!/facebook\.com$/.test(location.hostname)) return;
  var FO = window.__feedoff;
  function on() { return !FO || !FO.enabled || FO.enabled.indexOf('homefeed') !== -1; }
  var ID = '__feedoff_fb_hint';
  function isHome() { return /^\/(home\.php|\?.*)?$/.test(location.pathname) || location.pathname === '/' ; }
  function promoOn() { return !FO || !FO.enabled || FO.enabled.indexOf('apppromo') !== -1; }
  // The "Open app" bar is a fixed container with no label; find it by its text and hide the whole bar.
  function killOpenApp() {
    if (!promoOn()) return;
    var spans = document.querySelectorAll('span');
    for (var i = 0; i < spans.length; i++) {
      var sp = spans[i];
      if (sp.children.length || !/^open app$/i.test((sp.textContent || '').trim())) continue;
      var bar = sp.closest('[data-comp-id]');
      if (bar && bar.getAttribute('data-feedoff-promo') !== '1') { bar.setAttribute('data-feedoff-promo', '1'); bar.style.setProperty('display', 'none', 'important'); }
    }
  }
  // Sit below whatever Facebook keeps above the feed (composer, stories), never on top of it.
  function place(box) {
    if (!box) return;
    var vs = document.querySelector("[data-type='vscroller']"), bottom = -1;
    if (vs) {
      for (var i = 0; i < vs.children.length; i++) {
        var c = vs.children[i];
        if (c.hasAttribute('data-dcm-id') || c.hasAttribute('data-tracking-duration-id')) break;
        var r = c.getBoundingClientRect();
        if (r.height > 0) bottom = Math.max(bottom, r.bottom + window.scrollY);
      }
    }
    if (bottom < 0) return;
    var top = Math.round(bottom + 16) + 'px';
    if (box.style.position !== 'absolute' || box.style.top !== top) {
      box.style.position = 'absolute'; box.style.transform = 'none'; box.style.top = top;
    }
  }
  function apply() {
    killOpenApp();
    // Logged out, Facebook serves its login form on the home path. Never cover or restyle that.
    var home = on() && isHome() && !document.querySelector('input[type="password"], input[name="pass"]');
    document.documentElement.classList.toggle('feedoff-home', home);
    var hint = document.getElementById(ID);
    if (home && !hint) {
      var box = document.createElement('div');
      box.id = ID;
      box.style.cssText = 'position:fixed;left:16px;right:16px;top:45%;transform:translateY(-50%);box-sizing:border-box;padding:22px 18px;border-radius:16px;background:rgba(127,127,127,.12);text-align:center;font:15px/1.45 -apple-system,system-ui,sans-serif;color:inherit;z-index:2147483000;';
      var t = document.createElement('div'); t.style.cssText = 'font-weight:700;font-size:17px;margin-bottom:6px;'; t.textContent = 'Feed hidden';
      var s = document.createElement('div'); s.style.cssText = 'opacity:.75;margin-bottom:14px;'; s.textContent = 'In FeedOff, Facebook is for groups, Marketplace, messages and events. The News Feed stays off.';
      var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap;';
      [['Groups', '/groups/'], ['Marketplace', '/marketplace/'], ['Messages', '/messages/'], ['Events', '/events/']].forEach(function (pair) {
        var a = document.createElement('a'); a.href = pair[1]; a.textContent = pair[0];
        a.style.cssText = 'display:inline-block;padding:9px 16px;border-radius:999px;background:#FF6B4A;color:#fff;font-weight:600;text-decoration:none;font-size:14px;';
        row.appendChild(a);
      });
      box.appendChild(t); box.appendChild(s); box.appendChild(row);
      document.body.appendChild(box);
    } else if (!home && hint) {
      hint.remove();
    }
    if (home) place(document.getElementById(ID));
  }
  setTimeout(apply, 800);
  FO && FO.onSweep(apply);
  window.addEventListener('popstate', function () { setTimeout(apply, 50); });
})();
