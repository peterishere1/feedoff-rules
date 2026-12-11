// YouTube: the site's player notices Picture in Picture and pulls the video back inline a moment later.
// Keep the player from noticing, so a video the viewer put in PiP stays there.
(function () {
  if (!/(^|\.)youtube\.com$/.test(location.hostname)) return;
  if (window.__feedoffKeepPip) return;
  window.__feedoffKeepPip = true;
  function on() { var FO = window.__feedoff; return !FO || !FO.enabled || FO.enabled.indexOf('pip') !== -1; }
  var VP = HTMLVideoElement.prototype;
  var modeDesc = Object.getOwnPropertyDescriptor(VP, 'webkitPresentationMode');
  function realMode(v) { try { return modeDesc && modeDesc.get ? modeDesc.get.call(v) : 'inline'; } catch (e) { return 'inline'; } }
  var pipEl = Object.getOwnPropertyDescriptor(Document.prototype, 'pictureInPictureElement');
  function realPipEl() { try { return pipEl && pipEl.get ? pipEl.get.call(document) : null; } catch (e) { return null; } }
  function inPip(v) {
    if (v && v.tagName === 'VIDEO') return realMode(v) === 'picture-in-picture' || realPipEl() === v;
    if (realPipEl()) return true;
    var vs = document.querySelectorAll('video');
    for (var i = 0; i < vs.length; i++) if (realMode(vs[i]) === 'picture-in-picture') return true;
    return false;
  }
  // A tap on the page's own PiP button should still be able to leave PiP.
  function userDid() { var ua = navigator.userActivation; return !!(ua && ua.isActive); }

  try {
    if (modeDesc && modeDesc.get) Object.defineProperty(VP, 'webkitPresentationMode', {
      configurable: true, enumerable: modeDesc.enumerable,
      get: function () { var m = realMode(this); return on() && m === 'picture-in-picture' ? 'inline' : m; },
    });
    if (pipEl && pipEl.get) Object.defineProperty(Document.prototype, 'pictureInPictureElement', {
      configurable: true, enumerable: pipEl.enumerable,
      get: function () { return on() ? null : realPipEl(); },
    });
  } catch (e) {}

  var setMode = VP.webkitSetPresentationMode;
  if (typeof setMode === 'function') VP.webkitSetPresentationMode = function (mode) {
    if (on() && mode === 'inline' && realMode(this) === 'picture-in-picture' && !userDid()) return;
    return setMode.apply(this, arguments);
  };
  var exitPip = Document.prototype.exitPictureInPicture;
  if (typeof exitPip === 'function') Document.prototype.exitPictureInPicture = function () {
    if (on() && realPipEl() && !userDid()) return Promise.resolve();
    return exitPip.apply(this, arguments);
  };
  // With the app in the background the page is hidden; the player pauses on that. Not while in PiP.
  var hiddenDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
  var visDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
  function reallyHidden() { try { return hiddenDesc.get.call(document); } catch (e) { return false; } }
  try {
    if (hiddenDesc && hiddenDesc.get) Object.defineProperty(Document.prototype, 'hidden', { configurable: true, enumerable: hiddenDesc.enumerable, get: function () { return on() && inPip() ? false : hiddenDesc.get.call(this); } });
    if (visDesc && visDesc.get) Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, enumerable: visDesc.enumerable, get: function () { return on() && inPip() ? 'visible' : visDesc.get.call(this); } });
  } catch (e) {}
  var pause = HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.pause = function () {
    if (on() && this.tagName === 'VIDEO' && inPip(this) && reallyHidden() && !this.ended) return;
    return pause.apply(this, arguments);
  };

  var wasPip = false;
  function swallow(e) {
    if (!on()) return;
    var t = e.type, hide = false;
    if (t === 'webkitpresentationmodechanged') {
      var now = inPip(e.target);
      hide = now || wasPip; // entering PiP, or coming back from it
      wasPip = now;
    } else if (t === 'enterpictureinpicture' || t === 'leavepictureinpicture') {
      hide = true;
    } else if (inPip()) {
      // visibilitychange, pagehide, blur, and the video's own resize while it sits in the PiP window
      hide = t !== 'resize' || (e.target && e.target.tagName === 'VIDEO');
    }
    if (hide) e.stopImmediatePropagation();
  }
  ['webkitpresentationmodechanged', 'enterpictureinpicture', 'leavepictureinpicture', 'visibilitychange', 'webkitvisibilitychange', 'pagehide', 'blur', 'resize']
    .forEach(function (t) { window.addEventListener(t, swallow, true); });
})();
