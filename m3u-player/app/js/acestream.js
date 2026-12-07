/*
 * Ace Stream support.
 *
 * A TV cannot run the Ace Stream engine itself. The engine runs on another device in the
 * home network (PC, Android box, Raspberry Pi), and the TV plays the HLS stream the engine
 * serves over HTTP:
 *
 *   acestream://<content id>   ->  http://<engine>:6878/ace/manifest.m3u8?id=<content id>
 *
 * Playlists made for a PC often point at the engine on the same machine
 * (http://127.0.0.1:6878/ace/...); those are redirected to the configured engine too.
 */
var AceStream = (function () {
  'use strict';

  var ACE_SCHEME = /^acestream:\/\/([0-9a-f]{40})/i;
  var LOCAL_ENGINE = /^https?:\/\/(127\.0\.0\.1|localhost):6878(\/.*)$/i;
  var BARE_ID = /^[0-9a-f]{40}$/i;

  function normalizeEngine(address) {
    address = (address || '').replace(/^\s+|\s+$/g, '').replace(/\/+$/, '');
    if (!address) return '';
    if (!/^https?:\/\//i.test(address)) address = 'http://' + address;
    // Default engine port when only a host was given.
    if (!/:\d+$/.test(address)) address += ':6878';
    return address;
  }

  // The content id of an Ace Stream link (acestream://<id> or a bare 40-character id), or ''.
  function contentId(url) {
    url = (url || '').replace(/^\s+|\s+$/g, '');
    var m = ACE_SCHEME.exec(url);
    if (m) return m[1].toLowerCase();
    return BARE_ID.test(url) ? url.toLowerCase() : '';
  }

  function needsEngine(url) {
    return !!contentId(url) || LOCAL_ENGINE.test(url || '');
  }

  // URL the <video> element should load, or '' when an engine is needed but not set.
  function playableUrl(url, engine) {
    engine = normalizeEngine(engine);
    var id = contentId(url);
    if (id) return engine ? engine + '/ace/manifest.m3u8?id=' + id : '';
    var local = LOCAL_ENGINE.exec(url || '');
    if (local) return engine ? engine + local[2] : url;
    return url;
  }

  return {
    normalizeEngine: normalizeEngine,
    contentId: contentId,
    needsEngine: needsEngine,
    playableUrl: playableUrl
  };
})();

if (typeof module !== 'undefined') module.exports = AceStream;
