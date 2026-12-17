// Instagram: when a voice note stops recording, the page puts it in an off-screen audio player and
// only sends it once that player fires "canplay". WebKit may stop after reading the length of a
// recording unless something asks for the rest, so the event never comes and Send does nothing.
// If a recording in messages is still not ready shortly after it was made, ask for it.
(function () {
  if (!/(^|\.)instagram\.com$/.test(location.hostname)) return;
  var Native = window.Audio;
  if (!Native || Native.__feedoff) return;
  function nudge(a) {
    // Leave it alone once it is ready, playing, failed or thrown away.
    if (a.readyState >= 3 || !a.paused || a.error || !/^blob:/.test(a.src)) return;
    try { a.load(); } catch (e) {}
  }
  function FOAudio(src) {
    var a = arguments.length ? new Native(src) : new Native();
    if (/^blob:/.test(String(src)) && /^\/direct(\/|$)/.test(location.pathname)) {
      setTimeout(function () { nudge(a); }, 300);
      setTimeout(function () { nudge(a); }, 1500);
    }
    return a;
  }
  FOAudio.prototype = Native.prototype;
  FOAudio.__feedoff = true;
  window.Audio = FOAudio;
})();
