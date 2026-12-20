/*
 * Odtwarzacz M3U – IPTV / Ace Stream playlist player for LG webOS TVs.
 * ES5 only, so it runs on old webOS Chromium/WebKit builds.
 */
(function () {
  'use strict';

  var KEY = {
    ENTER: 13, ESC: 27, LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40,
    PAGE_UP: 33, PAGE_DOWN: 34, // CH+ / CH- on the LG remote
    BACK: 461, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406,
    PLAY: 415, PAUSE: 19, PLAY_PAUSE: 10252, STOP: 413
  };

  var GROUP_ALL = 'Wszystkie kanały';
  var GROUP_FAV = 'Ulubione';
  var NO_GROUP = 'Bez grupy';
  var OSD_MS = 4000;
  var NUMBER_MS = 1500;

  var $ = function (id) { return document.getElementById(id); };

  // ---------- Storage ----------

  var Store = {
    get: function (key, fallback) {
      try {
        var raw = window.localStorage.getItem('m3u.' + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    set: function (key, value) {
      try {
        window.localStorage.setItem('m3u.' + key, JSON.stringify(value));
      } catch (e) { /* storage full or unavailable */ }
    }
  };

  // ---------- State ----------

  var settings = Store.get('settings', {
    playlistUrl: APP_CONFIG.defaultPlaylistUrl,
    engine: APP_CONFIG.defaultEngine
  });
  var favorites = {};
  (function () {
    var list = Store.get('favorites', []);
    for (var i = 0; i < list.length; i++) favorites[list[i]] = true;
  })();

  var state = {
    channels: [], // all channels, in playlist order, with .num
    groups: [], // [{ name, items }]
    zone: 'groups', // groups | channels | top | fullscreen | dialog
    lastListZone: 'groups',
    fullscreen: false,
    playing: null,
    loading: null, // in-flight XHR
    numberBuffer: '',
    numberTimer: null,
    osdTimer: null,
    dialog: null // { el, items: [[el, el], ...], row, col, onBack }
  };

  // ---------- Helpers ----------

  function plural(n, one, few, many) {
    if (n === 1) return one;
    var t = n % 10, h = n % 100;
    return t >= 2 && t <= 4 && (h < 12 || h > 14) ? few : many;
  }

  // Identifies a channel across reloads. Name and URL together, because playlists
  // can list the same stream URL under several names.
  function channelKey(ch) {
    return ch.name + '\n' + ch.url;
  }

  function safeImageUrl(url) {
    return /^(https?:|data:image\/)/i.test(url || '') ? url : '';
  }

  function saveFavorites() {
    var list = [];
    for (var key in favorites) {
      if (favorites.hasOwnProperty(key)) list.push(key);
    }
    Store.set('favorites', list);
  }

  // ---------- Lists ----------

  var groupList = new VList($('groups'), {
    rowHeight: 76,
    render: function (row, group) {
      if (!row._name) {
        row.innerHTML = '';
        row._name = document.createElement('span');
        row._name.className = 'g-name';
        row._count = document.createElement('span');
        row._count.className = 'g-count';
        row.appendChild(row._name);
        row.appendChild(row._count);
      }
      row._name.textContent = group.name;
      row._count.textContent = String(group.items.length);
    },
    onSelect: function () { showGroup(0); },
    onActivate: function () { setZone('channels'); }
  });

  var channelList = new VList($('channels'), {
    rowHeight: 84,
    render: function (row, ch) {
      if (!row._name) {
        row.innerHTML = '';
        row._num = document.createElement('span');
        row._num.className = 'c-num';
        row._logo = document.createElement('img');
        row._logo.className = 'c-logo';
        row._logo.alt = '';
        row._logo.onerror = function () { this.className = 'c-logo hidden'; };
        row._name = document.createElement('span');
        row._name.className = 'c-name';
        row._mark = document.createElement('span');
        row._mark.className = 'c-mark';
        row.appendChild(row._num);
        row.appendChild(row._logo);
        row.appendChild(row._name);
        row.appendChild(row._mark);
      }
      row._num.textContent = String(ch.num);
      var logo = safeImageUrl(ch.logo);
      if (row._logoUrl !== logo) {
        row._logoUrl = logo;
        row._logo.className = 'c-logo' + (logo ? '' : ' hidden');
        if (logo) row._logo.src = logo;
        else row._logo.removeAttribute('src');
      }
      row._name.textContent = ch.name;
      var marks = '';
      if (favorites[channelKey(ch)]) marks += '★';
      if (AceStream.needsEngine(ch.url)) marks += ' ACE';
      row._mark.textContent = marks;
      if (state.playing === ch) row.className += ' playing';
    },
    onActivate: function (ch) { activateChannel(ch); }
  });

  function buildGroups() {
    var byName = {};
    var order = [];
    for (var i = 0; i < state.channels.length; i++) {
      var ch = state.channels[i];
      var name = ch.group || NO_GROUP;
      if (!byName[name]) {
        byName[name] = { name: name, items: [] };
        order.push(byName[name]);
      }
      byName[name].items.push(ch);
    }
    state.groups = [
      { name: GROUP_ALL, items: state.channels },
      { name: GROUP_FAV, items: favoriteChannels() }
    ].concat(order.length > 1 ? order : []);
  }

  function favoriteChannels() {
    var list = [];
    for (var i = 0; i < state.channels.length; i++) {
      if (favorites[channelKey(state.channels[i])]) list.push(state.channels[i]);
    }
    return list;
  }

  function currentGroup() {
    return groupList.current() || { name: GROUP_ALL, items: [] };
  }

  // Show the selected group's channels, selecting `index` (or the playing channel).
  function showGroup(index) {
    var group = currentGroup();
    var items = group.items;
    var playingIndex = state.playing ? items.indexOf(state.playing) : -1;
    var empty = group.name === GROUP_FAV
      ? 'Brak ulubionych. Wybierz kanał i naciśnij czerwony przycisk.'
      : 'Brak kanałów.';
    channelList.setItems(items, playingIndex >= 0 ? playingIndex : index || 0, empty);
    $('channels-title').textContent = group.name;
    Store.set('lastGroup', group.name);
  }

  // ---------- Playback ----------

  var player = new Player($('video'), function (playerState, message) {
    var status = $('video-status');
    var text = '';
    if (playerState === 'loading') text = 'Ładowanie…';
    else if (playerState === 'error') text = message;
    else if (playerState === 'paused') text = 'Pauza';
    else if (playerState === 'idle') text = state.channels.length ? 'Wybierz kanał i naciśnij OK' : '';
    status.textContent = text;
    status.className = 'video-status' + (text ? '' : ' hidden') + (playerState === 'error' ? ' error' : '');
  });

  function playChannel(ch) {
    var url = AceStream.playableUrl(ch.url, settings.engine);
    state.playing = ch;
    channelList.refresh();
    updateNowPlaying();
    Store.set('lastChannel', channelKey(ch));
    if (!url) {
      player.stop();
      var status = $('video-status');
      status.textContent = 'To kanał Ace Stream. Ustaw adres silnika Ace Stream w Ustawieniach (zielony przycisk).';
      status.className = 'video-status error';
      return;
    }
    player.play(ch, url);
    showOsd();
  }

  function activateChannel(ch) {
    if (state.playing === ch && player.state !== 'error') setFullscreen(true);
    else playChannel(ch);
  }

  // Next/previous channel within the shown list (CH+/CH- while watching).
  function stepChannel(delta) {
    var items = channelList.items;
    if (!items.length) return;
    var index = state.playing ? items.indexOf(state.playing) : channelList.selected;
    if (index < 0) index = channelList.selected;
    index = (index + delta + items.length) % items.length;
    channelList.select(index);
    playChannel(items[index]);
  }

  function updateNowPlaying() {
    var ch = state.playing;
    $('now-name').textContent = ch ? ch.num + '. ' + ch.name : 'Nic nie gra';
    $('now-group').textContent = ch ? (ch.group || NO_GROUP) : '';
  }

  function showOsd() {
    var ch = state.playing;
    if (!ch) return;
    $('osd-num').textContent = String(ch.num);
    $('osd-name').textContent = ch.name;
    $('osd-group').textContent = ch.group || '';
    var osd = $('osd');
    osd.className = 'osd';
    clearTimeout(state.osdTimer);
    state.osdTimer = setTimeout(function () { osd.className = 'osd hidden'; }, OSD_MS);
  }

  function setFullscreen(on) {
    state.fullscreen = on;
    if (on) {
      document.body.classList.add('fullscreen');
      setZone('fullscreen');
      showOsd();
    } else {
      document.body.classList.remove('fullscreen');
      setZone('channels');
    }
  }

  // ---------- Number entry (0-9 on the remote) ----------

  function numberKey(digit) {
    if (state.numberBuffer.length >= 4) state.numberBuffer = '';
    state.numberBuffer += digit;
    var box = $('numentry');
    box.textContent = state.numberBuffer;
    box.className = 'numentry';
    clearTimeout(state.numberTimer);
    state.numberTimer = setTimeout(commitNumber, NUMBER_MS);
  }

  function commitNumber() {
    var num = parseInt(state.numberBuffer, 10);
    state.numberBuffer = '';
    $('numentry').className = 'numentry hidden';
    var ch = state.channels[num - 1];
    if (!ch) return;
    var index = channelList.items.indexOf(ch);
    if (index < 0) {
      groupList.select(0); // "all channels" contains every number
      index = num - 1;
    }
    channelList.select(index);
    playChannel(ch);
  }

  // ---------- Playlist loading ----------

  function setPlaylistInfo(text) {
    $('playlist-info').textContent = text;
  }

  function applyChannels(channels) {
    for (var i = 0; i < channels.length; i++) channels[i].num = i + 1;
    state.channels = channels;
    buildGroups();

    var lastGroup = Store.get('lastGroup', GROUP_ALL);
    var groupIndex = 0;
    for (var g = 0; g < state.groups.length; g++) {
      if (state.groups[g].name === lastGroup) groupIndex = g;
    }
    groupList.setItems(state.groups, groupIndex);
    showGroup(0);

    var groupCount = state.groups.length - 2;
    setPlaylistInfo(channels.length + ' ' + plural(channels.length, 'kanał', 'kanały', 'kanałów') +
      (groupCount > 0 ? ' · ' + groupCount + ' ' + plural(groupCount, 'grupa', 'grupy', 'grup') : ''));

    var lastKey = Store.get('lastChannel', '');
    for (var c = 0; c < channels.length; c++) {
      if (channelKey(channels[c]) === lastKey) {
        var idx = channelList.items.indexOf(channels[c]);
        if (idx >= 0) channelList.select(idx);
        playChannel(channels[c]);
        break;
      }
    }
    if (!state.playing) player.stop();
    setZone(channels.length ? 'channels' : 'groups');
  }

  function loadPlaylist() {
    var source = (settings.playlistUrl || '').replace(/^\s+|\s+$/g, '');
    if (state.loading) {
      state.loading.abort();
      state.loading = null;
    }
    player.stop();
    state.playing = null;
    updateNowPlaying();

    if (!source) {
      state.channels = [];
      groupList.setItems([], 0);
      channelList.setItems([], 0, 'Dodaj listę M3U w Ustawieniach (zielony przycisk).');
      setPlaylistInfo('Brak listy');
      return;
    }

    // A single Ace Stream link or id instead of a playlist.
    if (AceStream.contentId(source)) {
      applyChannels([{ name: 'Ace Stream ' + AceStream.contentId(source).substring(0, 8), url: source,
        logo: '', group: '', tvgId: '' }]);
      return;
    }

    groupList.setItems([], 0);
    channelList.setItems([], 0, 'Wczytywanie listy…');
    setPlaylistInfo('Wczytywanie…');

    var xhr = new XMLHttpRequest();
    state.loading = xhr;
    xhr.open('GET', source, true);
    xhr.timeout = APP_CONFIG.requestTimeoutMs;
    xhr.onload = function () {
      state.loading = null;
      if (xhr.status && (xhr.status < 200 || xhr.status >= 300)) {
        return loadFailed('serwer odpowiedział kodem ' + xhr.status);
      }
      var result = M3U.parse(xhr.responseText, source);
      if (!result.channels.length) return loadFailed('lista nie zawiera żadnych kanałów');
      applyChannels(result.channels);
    };
    xhr.onerror = function () {
      state.loading = null;
      loadFailed('brak połączenia z ' + source);
    };
    xhr.ontimeout = function () {
      state.loading = null;
      loadFailed('serwer nie odpowiedział na czas');
    };
    xhr.send();
  }

  function loadFailed(reason) {
    state.channels = [];
    groupList.setItems([], 0);
    channelList.setItems([], 0, 'Nie udało się wczytać listy: ' + reason + '. Sprawdź adres w Ustawieniach.');
    setPlaylistInfo('Błąd listy');
  }

  // ---------- Focus zones ----------

  function setZone(zone) {
    if (zone === 'groups' || zone === 'channels') state.lastListZone = zone;
    state.zone = zone;
    groupList.setActive(zone === 'groups');
    channelList.setActive(zone === 'channels');
    var btn = $('settings-btn');
    if (zone === 'top') btn.classList.add('focused');
    else btn.classList.remove('focused');
  }

  // ---------- Dialogs ----------
  // Items are laid out in rows; arrows move between them. Text fields are wrappers:
  // OK starts editing the <input> inside (opening the webOS on-screen keyboard).

  var editing = null;

  function focusDialogItem(row, col) {
    var d = state.dialog;
    var rows = d.items;
    row = Math.max(0, Math.min(row, rows.length - 1));
    col = Math.max(0, Math.min(col, rows[row].length - 1));
    if (d.current) d.current.classList.remove('focused');
    d.row = row;
    d.col = col;
    d.current = rows[row][col];
    d.current.classList.add('focused');
  }

  function openDialog(el, items, onBack) {
    state.dialog = { el: el, items: items, row: 0, col: 0, current: null, onBack: onBack, prevZone: state.zone };
    el.classList.remove('hidden');
    setZone('dialog');
    focusDialogItem(0, 0);
  }

  function closeDialog() {
    var d = state.dialog;
    stopEditing();
    if (d.current) d.current.classList.remove('focused');
    d.el.classList.add('hidden');
    state.dialog = null;
    setZone(d.prevZone === 'dialog' ? state.lastListZone : d.prevZone);
  }

  function startEditing(field) {
    editing = field;
    field.classList.add('editing');
    var input = field.querySelector('input');
    input.focus();
    try {
      input.setSelectionRange(input.value.length, input.value.length);
    } catch (e) { /* not supported for every input type */ }
  }

  function stopEditing() {
    if (!editing) return;
    var field = editing;
    editing = null;
    field.classList.remove('editing');
    field.querySelector('input').blur();
  }

  function activateDialogItem(item) {
    if (item.classList.contains('field')) startEditing(item);
    else item.click();
  }

  function dialogKey(code) {
    var d = state.dialog;
    if (editing) {
      if (code === KEY.ENTER || code === KEY.BACK || code === KEY.ESC ||
          code === KEY.UP || code === KEY.DOWN) {
        stopEditing();
        if (code === KEY.UP) focusDialogItem(d.row - 1, 0);
        if (code === KEY.DOWN) focusDialogItem(d.row + 1, 0);
        return true;
      }
      return false; // let the input handle typing and the caret
    }
    switch (code) {
      case KEY.UP: focusDialogItem(d.row - 1, 0); return true;
      case KEY.DOWN: focusDialogItem(d.row + 1, 0); return true;
      case KEY.LEFT: focusDialogItem(d.row, d.col - 1); return true;
      case KEY.RIGHT: focusDialogItem(d.row, d.col + 1); return true;
      case KEY.ENTER: activateDialogItem(d.current); return true;
      case KEY.BACK:
      case KEY.ESC:
        if (d.onBack) d.onBack();
        else closeDialog();
        return true;
    }
    return true; // swallow other keys while a dialog is open
  }

  function openSettings() {
    if (state.dialog) return;
    $('playlist-input').value = settings.playlistUrl || '';
    $('engine-input').value = settings.engine || '';
    openDialog($('settings'), [
      [$('playlist-field')],
      [$('engine-field')],
      [$('load-btn'), $('cancel-btn')]
    ]);
  }

  function saveSettings() {
    settings = {
      playlistUrl: $('playlist-input').value.replace(/^\s+|\s+$/g, ''),
      engine: AceStream.normalizeEngine($('engine-input').value)
    };
    Store.set('settings', settings);
    closeDialog();
    loadPlaylist();
  }

  function openExitDialog() {
    openDialog($('exit-dialog'), [[$('exit-yes'), $('exit-no')]]);
  }

  function exitApp() {
    player.stop();
    if (window.webOS && typeof window.webOS.platformBack === 'function') window.webOS.platformBack();
    else window.close();
  }

  // ---------- Remote control ----------

  function toggleFavorite(ch) {
    if (!ch) return;
    if (favorites[channelKey(ch)]) delete favorites[channelKey(ch)];
    else favorites[channelKey(ch)] = true;
    saveFavorites();
    // Keep the favourites group in step without moving the user.
    for (var i = 0; i < state.groups.length; i++) {
      if (state.groups[i].name === GROUP_FAV) state.groups[i].items = favoriteChannels();
    }
    groupList.refresh();
    if (currentGroup().name === GROUP_FAV) showGroup(channelList.selected);
    else channelList.refresh();
  }

  function listKey(code, list) {
    switch (code) {
      case KEY.UP:
        if (list.selected === 0) setZone('top');
        else list.move(-1);
        return true;
      case KEY.DOWN: list.move(1); return true;
      case KEY.PAGE_UP: list.move(-list.pageSize()); return true;
      case KEY.PAGE_DOWN: list.move(list.pageSize()); return true;
    }
    return false;
  }

  function onKeyDown(e) {
    var code = e.keyCode;
    var handled = false;

    if (state.zone === 'dialog') {
      handled = dialogKey(code);
      if (handled) e.preventDefault();
      return;
    }

    if (code >= 48 && code <= 57) {
      numberKey(String(code - 48));
      e.preventDefault();
      return;
    }

    switch (code) {
      case KEY.GREEN: openSettings(); handled = true; break;
      case KEY.PLAY: case KEY.PAUSE: case KEY.PLAY_PAUSE: player.togglePause(); handled = true; break;
      case KEY.STOP:
        player.stop();
        state.playing = null;
        channelList.refresh();
        updateNowPlaying();
        if (state.fullscreen) setFullscreen(false);
        handled = true;
        break;
    }

    if (!handled) {
      if (state.zone === 'fullscreen') handled = fullscreenKey(code);
      else if (state.zone === 'groups') handled = groupsKey(code);
      else if (state.zone === 'channels') handled = channelsKey(code);
      else if (state.zone === 'top') handled = topKey(code);
    }
    if (handled) e.preventDefault();
  }

  function fullscreenKey(code) {
    switch (code) {
      case KEY.UP: case KEY.PAGE_UP: stepChannel(1); return true;
      case KEY.DOWN: case KEY.PAGE_DOWN: stepChannel(-1); return true;
      case KEY.ENTER: showOsd(); return true;
      case KEY.RED: toggleFavorite(state.playing); showOsd(); return true;
      case KEY.BACK: case KEY.ESC: case KEY.LEFT: setFullscreen(false); return true;
    }
    return false;
  }

  function groupsKey(code) {
    if (listKey(code, groupList)) return true;
    switch (code) {
      case KEY.RIGHT: case KEY.ENTER:
        if (channelList.items.length) setZone('channels');
        return true;
      case KEY.BACK: case KEY.ESC: openExitDialog(); return true;
    }
    return false;
  }

  function channelsKey(code) {
    if (listKey(code, channelList)) return true;
    switch (code) {
      case KEY.ENTER: activateChannel(channelList.current()); return true;
      case KEY.RIGHT: if (state.playing) setFullscreen(true); return true;
      case KEY.LEFT: case KEY.BACK: case KEY.ESC: setZone('groups'); return true;
      case KEY.RED: toggleFavorite(channelList.current()); return true;
    }
    return false;
  }

  function topKey(code) {
    switch (code) {
      case KEY.ENTER: openSettings(); return true;
      case KEY.DOWN: case KEY.BACK: case KEY.ESC: setZone(state.lastListZone); return true;
    }
    return true;
  }

  // ---------- Setup ----------

  function tickClock() {
    var d = new Date();
    var m = d.getMinutes();
    $('clock').textContent = d.getHours() + ':' + (m < 10 ? '0' : '') + m;
  }

  function init() {
    document.addEventListener('keydown', onKeyDown, true);

    $('settings-btn').addEventListener('click', openSettings);
    $('load-btn').addEventListener('click', saveSettings);
    $('cancel-btn').addEventListener('click', closeDialog);
    $('exit-yes').addEventListener('click', exitApp);
    $('exit-no').addEventListener('click', closeDialog);
    // Magic Remote: pointing at a list or the settings button moves the focus there.
    function hoverZone(id, zone) {
      $(id).addEventListener('mouseover', function () {
        if (state.zone === 'groups' || state.zone === 'channels' || state.zone === 'top') setZone(zone);
      });
    }
    hoverZone('groups', 'groups');
    hoverZone('channels', 'channels');
    hoverZone('settings-btn', 'top');

    $('stage').addEventListener('click', function () {
      if (state.playing) setFullscreen(!state.fullscreen);
    });

    var fields = [$('playlist-field'), $('engine-field')];
    for (var i = 0; i < fields.length; i++) {
      (function (field) {
        field.addEventListener('click', function () { if (editing !== field) startEditing(field); });
        field.querySelector('input').addEventListener('blur', function () {
          if (editing === field) {
            editing = null;
            field.classList.remove('editing');
          }
        });
      })(fields[i]);
    }

    // Free the video decoder while the app is in the background, resume after.
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (player.channel) player.stop();
      } else if (state.playing && player.state === 'idle') {
        playChannel(state.playing);
      }
    });

    tickClock();
    setInterval(tickClock, 15000);

    setZone('groups');
    loadPlaylist();
    if (!settings.playlistUrl) openSettings();
  }

  init();
})();
