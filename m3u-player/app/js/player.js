/*
 * Thin wrapper around the <video> element.
 *
 * webOS TVs play HLS (.m3u8), MPEG-TS and MP4 streams natively in <video>, so no
 * JavaScript player library is needed (and none would run on old webOS anyway).
 *
 *   var player = new Player(videoEl, function (state, message) {});
 *   player.play(channel); player.stop(); player.togglePause();
 *
 * States: 'idle', 'loading', 'playing', 'paused', 'error'.
 */
function Player(video, onState) {
  this.video = video;
  this.onState = onState;
  this.channel = null;
  this.state = 'idle';

  var self = this;
  function on(name, fn) {
    video.addEventListener(name, fn);
  }
  on('loadstart', function () { if (self.channel) self.set('loading'); });
  on('waiting', function () { if (self.channel) self.set('loading'); });
  on('playing', function () { self.set('playing'); });
  on('pause', function () { if (self.channel && self.state === 'playing') self.set('paused'); });
  on('error', function () {
    if (!self.channel) return; // errors after stop() are expected
    self.set('error', Player.errorText(video.error));
  });
}

Player.errorText = function (err) {
  var code = err && err.code;
  if (code === 2) return 'Błąd sieci – strumień nie odpowiada.';
  if (code === 3) return 'Nie udało się zdekodować strumienia.';
  if (code === 4) return 'Strumień jest niedostępny albo w nieobsługiwanym formacie.';
  return 'Nie można odtworzyć kanału.';
};

Player.prototype.set = function (state, message) {
  this.state = state;
  this.onState(state, message || '');
};

// `url` is what the video element loads; it differs from channel.url for Ace Stream links.
Player.prototype.play = function (channel, url) {
  this.channel = channel;
  this.set('loading');
  this.video.src = url || channel.url;
  this.video.load();
  var p = this.video.play();
  // play() returns a promise on newer engines; failures also fire 'error'.
  if (p && typeof p['catch'] === 'function') p['catch'](function () {});
};

Player.prototype.stop = function () {
  this.channel = null;
  this.video.pause();
  this.video.removeAttribute('src');
  this.video.load();
  this.set('idle');
};

Player.prototype.togglePause = function () {
  if (!this.channel) return;
  if (this.video.paused) {
    var p = this.video.play();
    if (p && typeof p['catch'] === 'function') p['catch'](function () {});
  } else {
    this.video.pause();
  }
};
