// Sign-in: iOS only lets browsers and a site's own app use passkeys, so inside FeedOff a site's
// "confirm with face scan" step has a Continue button that does nothing. Tell the site passkeys
// aren't available here, so it offers a code or password instead. Runs at document start.
// Not in the Safari extension: Safari is a browser and passkeys work there.
(function () {
  try { if ((typeof browser !== 'undefined' && browser.runtime) || (typeof chrome !== 'undefined' && chrome.runtime)) return; } catch (e) {}
  try { delete window.PublicKeyCredential; } catch (e) {}
  if ('PublicKeyCredential' in window) {
    try { Object.defineProperty(window, 'PublicKeyCredential', { value: undefined, configurable: true, writable: true }); } catch (e) {}
  }
  var c = navigator.credentials;
  if (!c) return;
  ['get', 'create'].forEach(function (m) {
    var orig = c[m];
    if (typeof orig !== 'function') return;
    try {
      c[m] = function (o) {
        if (o && o.publicKey) return Promise.reject(new DOMException('Passkeys are not available in this browser.', 'NotSupportedError'));
        return orig.apply(c, arguments);
      };
    } catch (e) {}
  });
})();
