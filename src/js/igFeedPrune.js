// Instagram: take ads and suggested posts out of the feed data before the page draws them.
// Hiding them afterwards leaves Instagram's scroll maths counting posts that are no longer there,
// which is what made the feed jump. Runs at document start. Gated by the "suggested" toggle.
// Anything this misses is still caught by the text rules.
(function () {
  if (!/(^|\.)instagram\.com$/.test(location.hostname)) return;
  if (window.__feedoffIgPrune) return;
  window.__feedoffIgPrune = true;
  function on() { var FO = window.__feedoff; return !FO || !FO.enabled || FO.enabled.indexOf('suggested') !== -1; }
  var KEY = 'xdt_api__v1__feed__timeline__connection';
  var DROP = ['ad', 'explore_story', 'suggested_users', 'stories_netego', 'bloks_netego', 'ad4ad_in_webfeed', 'abra_icebreakers_in_feed_unit'];
  function keep(edge) {
    var n = edge && edge.node;
    if (!n || typeof n !== 'object') return true;
    for (var i = 0; i < DROP.length; i++) if (n[DROP[i]]) return false;
    return true;
  }
  function trim(conn) {
    if (!conn || !Array.isArray(conn.edges) || !conn.edges.length) return;
    var kept = conn.edges.filter(keep);
    // Never hand back an empty page: Instagram reads that as the end of the feed.
    if (kept.length) conn.edges = kept;
  }
  function walk(o, depth) {
    if (!o || typeof o !== 'object' || depth > 12) return;
    if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) walk(o[i], depth + 1); return; }
    if (o[KEY]) { trim(o[KEY]); return; }
    for (var k in o) { var v = o[k]; if (v && typeof v === 'object') walk(v, depth + 1); }
  }
  function prune(r) { try { if (on()) walk(r, 0); } catch (e) {} return r; }
  var origParse = JSON.parse;
  JSON.parse = function (text) {
    var r = origParse.apply(this, arguments);
    return typeof text === 'string' && text.length > 2000 && text.indexOf(KEY) !== -1 ? prune(r) : r;
  };
  if (window.Response && Response.prototype.json) {
    var origJson = Response.prototype.json;
    Response.prototype.json = function () { return origJson.apply(this, arguments).then(function (r) { return r && r.data && r.data[KEY] ? prune(r) : r; }); };
  }
})();
