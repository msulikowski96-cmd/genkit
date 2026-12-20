/*
 * Defaults used until the viewer sets their own in Settings (green button).
 * You can fill them in before packaging, so the app works right after install.
 *   defaultPlaylistUrl: 'http://192.168.1.20/lista.m3u'
 *   defaultEngine:      '192.168.1.20'   (Ace Stream engine; port 6878 is added if missing)
 */
var APP_CONFIG = {
  defaultPlaylistUrl: '',
  defaultEngine: '',
  requestTimeoutMs: 30000
};
