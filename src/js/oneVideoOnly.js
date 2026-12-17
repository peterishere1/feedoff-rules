// On a single reel/short page (/reel/ID, /reels/ID or /shorts/ID), watch that one video only:
// block the vertical swipe that loads the next one. Comments still scroll, and a different video
// the person taps or opens from somewhere else still opens.
(function () {
  const RX = /^\/(?:reels?|shorts)\/([A-Za-z0-9_-]{6,})(?:\/|$)/;
  const IG = /instagram\.com$/.test(location.hostname);
  function idOf(p) { const m = RX.exec(p); return m ? m[1] : null; }

  // The drag belongs to something other than the list of videos: a comments or share sheet.
  function mayScroll(el) {
    if (!el || !el.closest) return false;
    const sheet = el.closest('[role="dialog"]');
    if (sheet && !sheet.querySelector('video')) return true;
    for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (n.scrollHeight > n.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(n).overflowY)) {
        return !n.querySelector('video');
      }
    }
    // Instagram also shows a reel as an ordinary page with its comments underneath.
    return IG && document.querySelectorAll('video').length < 2
      && document.documentElement.scrollHeight > innerHeight + 20;
  }
  function block(e) {
    if (!idOf(location.pathname) || mayScroll(e.target)) return;
    e.stopImmediatePropagation();
    if (e.cancelable) e.preventDefault();
  }
  document.addEventListener('touchmove', block, { capture: true, passive: false });
  document.addEventListener('wheel', block, { capture: true, passive: false });

  // A link the person tapped is their choice, not the site moving on by itself.
  let tapped = null;
  window.addEventListener('click', (e) => {
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    try { tapped = a ? idOf(new URL(a.href, location.href).pathname) : null; } catch (_) { tapped = null; }
  }, true);

  // If the site advances to another video while one is open, ignore it. Judged against the page that
  // is open now, so leaving a video and opening another one works.
  const origPush = history.pushState.bind(history);
  const origReplace = history.replaceState.bind(history);
  function guard(url) {
    try {
      const now = idOf(location.pathname);
      const next = idOf(new URL(url, location.href).pathname);
      if (now && next && next !== now && next !== tapped) return false;
    } catch (_) {}
    return true;
  }
  history.pushState = function (s, t, url) { if (url && !guard(url)) return; return origPush(s, t, url); };
  history.replaceState = function (s, t, url) { if (url && !guard(url)) return; return origReplace(s, t, url); };
})();
