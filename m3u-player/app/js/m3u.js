/*
 * M3U / M3U8 playlist parser (ES5, no dependencies).
 *
 *   M3U.parse(text, baseUrl) -> { channels: [...], isStream: bool }
 *
 * Each channel: { name, url, logo, group, tvgId }.
 * Understands extended M3U (#EXTINF with tvg-* / group-title attributes, #EXTGRP),
 * plain lists of URLs, CRLF line endings and a UTF-8 BOM. Relative URLs are
 * resolved against baseUrl. If the text is itself an HLS stream playlist
 * (#EXT-X-* tags), isStream is true and the playlist URL is the only channel.
 */
var M3U = (function () {
  'use strict';

  var ATTR_RE = /([A-Za-z0-9_-]+)\s*=\s*"([^"]*)"/g;

  function trim(s) {
    return s.replace(/^\s+|\s+$/g, '');
  }

  // Index of the comma that separates #EXTINF attributes from the title,
  // ignoring commas inside quoted attribute values.
  function titleComma(line) {
    var inQuotes = false;
    for (var i = 0; i < line.length; i++) {
      var c = line.charAt(i);
      if (c === '"') inQuotes = !inQuotes;
      else if (c === ',' && !inQuotes) return i;
    }
    return -1;
  }

  function parseExtinf(line) {
    var body = line.substring(line.indexOf(':') + 1);
    var comma = titleComma(body);
    var attrsPart = comma >= 0 ? body.substring(0, comma) : body;
    var title = comma >= 0 ? trim(body.substring(comma + 1)) : '';

    var attrs = {};
    var m;
    ATTR_RE.lastIndex = 0;
    while ((m = ATTR_RE.exec(attrsPart)) !== null) {
      attrs[m[1].toLowerCase()] = m[2];
    }
    return {
      name: title || attrs['tvg-name'] || '',
      logo: attrs['tvg-logo'] || attrs['logo'] || '',
      group: attrs['group-title'] || '',
      tvgId: attrs['tvg-id'] || ''
    };
  }

  function isAbsolute(url) {
    return /^[a-z][a-z0-9+.-]*:/i.test(url);
  }

  // Resolve a relative URL with the browser's own parser (works on old webOS too).
  function resolve(url, base) {
    if (!base || isAbsolute(url)) return url;
    var a = document.createElement('a');
    a.href = base;
    if (url.charAt(0) === '/' && url.charAt(1) === '/') return a.protocol + url;
    if (url.charAt(0) === '/') return a.protocol + '//' + a.host + url;
    var dir = base.replace(/[?#].*$/, '').replace(/[^\/]*$/, '');
    return dir + url;
  }

  function nameFromUrl(url) {
    var clean = url.replace(/[?#].*$/, '').replace(/\/+$/, '');
    var last = clean.substring(clean.lastIndexOf('/') + 1);
    try {
      last = decodeURIComponent(last);
    } catch (e) { /* keep raw */ }
    return last || url;
  }

  function parse(text, baseUrl) {
    text = String(text || '').replace(/^﻿/, '');

    if (/#EXT-X-(TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE)/.test(text)) {
      return {
        isStream: true,
        channels: [{ name: nameFromUrl(baseUrl || ''), url: baseUrl, logo: '', group: '', tvgId: '' }]
      };
    }

    var lines = text.split(/\r\n|\r|\n/);
    var channels = [];
    var pending = null;
    var pendingGroup = '';

    for (var i = 0; i < lines.length; i++) {
      var line = trim(lines[i]);
      if (!line) continue;

      if (line.charAt(0) === '#') {
        var upper = line.toUpperCase();
        if (upper.indexOf('#EXTINF') === 0) {
          pending = parseExtinf(line);
        } else if (upper.indexOf('#EXTGRP:') === 0) {
          pendingGroup = trim(line.substring(8));
        }
        // Other tags (#EXTM3U, #EXTVLCOPT, #KODIPROP, comments) are ignored.
        continue;
      }

      var url = resolve(line, baseUrl);
      var info = pending || { name: '', logo: '', group: '', tvgId: '' };
      channels.push({
        name: info.name || nameFromUrl(url),
        url: url,
        logo: info.logo ? resolve(info.logo, baseUrl) : '',
        group: info.group || pendingGroup,
        tvgId: info.tvgId
      });
      pending = null;
      pendingGroup = '';
    }

    return { isStream: false, channels: channels };
  }

  return { parse: parse, resolve: resolve };
})();

if (typeof module !== 'undefined') module.exports = M3U;
