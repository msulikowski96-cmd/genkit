/* Unit tests for the playlist parser and Ace Stream links. Run: npm test */
'use strict';
var assert = require('assert');
var url = require('url');

// m3u.js resolves relative URLs with an <a> element; give Node an equivalent.
global.document = {
  createElement: function () {
    var a = {};
    Object.defineProperty(a, 'href', {
      set: function (v) {
        var p = url.parse(v);
        a.protocol = p.protocol;
        a.host = p.host;
      }
    });
    return a;
  }
};

var M3U = require('../app/js/m3u.js');
var Ace = require('../app/js/acestream.js');
var passed = 0;

function test(name, fn) {
  fn();
  passed++;
  console.log('ok - ' + name);
}

test('extended M3U with attributes, groups and a comma inside quotes', function () {
  var text = '﻿#EXTM3U x-tvg-url="http://epg"\r\n' +
    '#EXTINF:-1 tvg-id="one.pl" tvg-name="One" tvg-logo="http://logo/1.png" group-title="News, PL",Kanał Jeden HD\r\n' +
    'http://stream/1.m3u8\r\n' +
    '#EXTVLCOPT:http-user-agent=Foo\r\n' +
    '#EXTINF:-1 group-title="Sport",Sport 2\r\n' +
    'http://stream/2.ts\r\n';
  var r = M3U.parse(text, 'http://host/list.m3u');
  assert.strictEqual(r.isStream, false);
  assert.strictEqual(r.channels.length, 2);
  assert.deepStrictEqual(r.channels[0], {
    name: 'Kanał Jeden HD', url: 'http://stream/1.m3u8', logo: 'http://logo/1.png',
    group: 'News, PL', tvgId: 'one.pl'
  });
  assert.strictEqual(r.channels[1].group, 'Sport');
  assert.strictEqual(r.channels[1].url, 'http://stream/2.ts');
});

test('plain list of URLs, relative paths and #EXTGRP', function () {
  var text = 'http://a/b/movie.mp4\n#EXTGRP:Filmy\n../video/clip%20one.mp4\n/abs/two.mp4\n//cdn/three.mp4\n';
  var r = M3U.parse(text, 'https://host/lists/main.m3u?token=1');
  assert.deepStrictEqual(r.channels.map(function (c) { return c.url; }), [
    'http://a/b/movie.mp4',
    'https://host/lists/../video/clip%20one.mp4',
    'https://host/abs/two.mp4',
    'https://cdn/three.mp4'
  ]);
  assert.strictEqual(r.channels[0].name, 'movie.mp4');
  assert.strictEqual(r.channels[1].name, 'clip one.mp4');
  assert.strictEqual(r.channels[1].group, 'Filmy');
  assert.strictEqual(r.channels[2].group, '');
});

test('name falls back to tvg-name, then to the URL', function () {
  var r = M3U.parse('#EXTINF:-1 tvg-name="From Attr",\nhttp://x/a.m3u8\n#EXTINF:-1\nhttp://x/b.m3u8\n', '');
  assert.strictEqual(r.channels[0].name, 'From Attr');
  assert.strictEqual(r.channels[1].name, 'b.m3u8');
});

test('an HLS stream playlist is one channel, not a list', function () {
  var r = M3U.parse('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nlow/index.m3u8\n', 'http://h/live/master.m3u8');
  assert.strictEqual(r.isStream, true);
  assert.strictEqual(r.channels.length, 1);
  assert.strictEqual(r.channels[0].url, 'http://h/live/master.m3u8');
});

test('acestream:// entries are kept as they are', function () {
  var id = '0123456789abcdef0123456789abcdef01234567';
  var r = M3U.parse('#EXTINF:-1,Ace\nacestream://' + id + '\n', 'http://h/list.m3u');
  assert.strictEqual(r.channels[0].url, 'acestream://' + id);
});

test('empty or junk input gives no channels', function () {
  assert.strictEqual(M3U.parse('', '').channels.length, 0);
  assert.strictEqual(M3U.parse('#EXTM3U\n# just a comment\n', '').channels.length, 0);
});

test('Ace Stream links become engine HLS URLs', function () {
  var id = 'ABCDEF0123456789abcdef0123456789ABCDEF01';
  assert.strictEqual(Ace.normalizeEngine('192.168.1.5'), 'http://192.168.1.5:6878');
  assert.strictEqual(Ace.normalizeEngine('http://box:7000/'), 'http://box:7000');
  assert.strictEqual(Ace.contentId('acestream://' + id), id.toLowerCase());
  assert.strictEqual(Ace.contentId(id), id.toLowerCase());
  assert.strictEqual(Ace.contentId('http://x/y'), '');
  assert.strictEqual(Ace.playableUrl('acestream://' + id, '192.168.1.5'),
    'http://192.168.1.5:6878/ace/manifest.m3u8?id=' + id.toLowerCase());
  assert.strictEqual(Ace.playableUrl('acestream://' + id, ''), '');
  assert.strictEqual(Ace.playableUrl('http://127.0.0.1:6878/ace/getstream?id=' + id, 'box'),
    'http://box:6878/ace/getstream?id=' + id);
  assert.strictEqual(Ace.playableUrl('http://cdn/live.m3u8', 'box'), 'http://cdn/live.m3u8');
  assert.strictEqual(Ace.needsEngine('acestream://' + id), true);
  assert.strictEqual(Ace.needsEngine('http://cdn/live.m3u8'), false);
});

console.log(passed + ' tests passed');
