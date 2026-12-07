# Odtwarzacz M3U – aplikacja na telewizory LG (webOS)

Odtwarzacz list kanałów M3U / M3U8 (IPTV) z obsługą linków **Ace Stream**, sterowany pilotem. Działa podobnie do Ace Stream Media / „player IPTV”: lista grup, lista kanałów z logo, podgląd i pełny ekran.

Aplikacja **nie zawiera żadnych kanałów**. Odtwarza tylko listy, które sam wskażesz. Używaj jej wyłącznie z legalnymi źródłami.

## Funkcje

- Wczytywanie listy M3U/M3U8 z adresu `http(s)://…`: nazwy, logo (`tvg-logo`), grupy (`group-title`, `#EXTGRP`).
- Grupy, **Ulubione** (czerwony przycisk), wszystkie kanały z numerami.
- Podgląd w okienku, pełny ekran po drugim OK, pasek z nazwą kanału.
- **CH+/CH−** zmienia kanał na pełnym ekranie i przewija listę o stronę.
- **0–9** przełącza na kanał o danym numerze.
- **Ace Stream**: linki `acestream://<id>` (oraz `http://127.0.0.1:6878/ace/…` z list zrobionych na PC) są odtwarzane przez silnik Ace Stream w Twojej sieci.
- Szybka nawet przy listach z tysiącami kanałów: na ekranie istnieje tylko kilkanaście wierszy.
- Zapamiętuje listę, ulubione, ostatnią grupę i ostatni kanał. Po uruchomieniu wznawia oglądanie.
- Działa na webOS 1.2–11 (sprawdzone narzędziem webosbrew `ipk-verify`), obsługuje też wskaźnik Magic Remote.

## Pilot

| Przycisk | Na liście | Na pełnym ekranie |
| --- | --- | --- |
| ▲ ▼ | wybór | następny / poprzedni kanał |
| ◀ ▶ | grupy ↔ kanały (▶ na kanałach = pełny ekran) | ◀ wraca do listy |
| OK | odtwórz w podglądzie, drugi raz: pełny ekran | pokaż pasek kanału |
| CH+ / CH− | strona w górę / w dół | następny / poprzedni kanał |
| 0–9 | numer kanału | numer kanału |
| 🔴 czerwony | dodaj / usuń z ulubionych | dodaj / usuń z ulubionych |
| 🟢 zielony | ustawienia | ustawienia |
| Play/Pauza, Stop | pauza, zatrzymanie | pauza, zatrzymanie |
| Wstecz | krok wstecz, na grupach: wyjście | powrót do listy |

## Instalacja na telewizorze

1. Pobierz plik IPK:
   https://raw.githubusercontent.com/msulikowski96-cmd/genkit/main/m3u-player/release/io.github.msulikowski96-cmd.m3uplayer_1.0.0_all.ipk
2. Włącz na telewizorze **Developer Mode** (aplikacja z LG Content Store, konto na https://webostv.developer.lge.com).
3. Na komputerze zainstaluj **webOS Dev Manager** (https://github.com/webosbrew/dev-manager-desktop/releases), dodaj telewizor (IP i Passphrase z aplikacji Developer Mode) i w zakładce **Apps** zainstaluj pobrany plik.

Z wiersza poleceń (Node.js): `npm install`, potem `npx ares-setup-device` i `npm run deploy`.

## Pierwsze uruchomienie

Przy pierwszym starcie otworzą się Ustawienia (później zielony przycisk):

- **Lista kanałów**: adres pliku M3U, np. od dostawcy IPTV albo z własnego komputera. Plik leżący na komputerze udostępnisz np. komendą `python3 -m http.server 8000` w jego folderze, a adres to wtedy `http://IP-KOMPUTERA:8000/lista.m3u`. Możesz też wpisać pojedynczy link `acestream://…`.
- **Silnik Ace Stream**: potrzebny tylko dla kanałów Ace Stream (oznaczonych „ACE”).

Pole tekstowe: najedź na nie i naciśnij OK, pojawi się klawiatura ekranowa. OK na klawiaturze kończy wpisywanie.

## Ace Stream

Telewizor LG nie uruchomi silnika Ace Stream, bo działa on tylko na Windows, Androidzie i Linuksie. Odtwarzacz łączy się więc z silnikiem na innym urządzeniu w Twojej sieci:

1. Zainstaluj Ace Stream na komputerze, boksie z Androidem albo Raspberry Pi (https://www.acestream.org).
2. Pozwól silnikowi przyjmować połączenia z sieci lokalnej, nie tylko z tego samego urządzenia. Domyślnie słucha na porcie **6878**.
3. W Ustawieniach odtwarzacza wpisz adres tego urządzenia, np. `192.168.1.20`. Port 6878 dopisze się sam.

Odtwarzacz zamienia `acestream://<id>` na `http://<silnik>:6878/ace/manifest.m3u8?id=<id>`, czyli strumień HLS, który telewizor odtwarza natywnie. Pierwsze uruchomienie kanału P2P może potrwać kilkanaście sekund.

## Formaty

Telewizor odtwarza strumienie natywnie (bez dodatkowych bibliotek): HLS (`.m3u8`), MPEG-TS (`.ts`), MP4. To, co faktycznie zadziała, zależy od modelu TV i kodeków strumienia. Opcje `#EXTVLCOPT` (np. user-agent) są pomijane, bo przeglądarka telewizora nie pozwala ich ustawić.

## Dla programisty

```
m3u-player/
├── app/                 ← zawartość pakietu IPK
│   ├── appinfo.json
│   ├── index.html, css/app.css
│   └── js/
│       ├── config.js    ← domyślna lista i silnik (opcjonalnie)
│       ├── m3u.js       ← parser M3U
│       ├── acestream.js ← zamiana linków Ace Stream
│       ├── vlist.js     ← wirtualna lista (tylko widoczne wiersze)
│       ├── player.js    ← obsługa <video>
│       └── app.js       ← logika i pilot
├── release/             ← gotowy IPK + manifest Homebrew
├── scripts/             ← ikony, budowanie wydania
└── test/m3u.test.js     ← testy parsera (npm test)
```

Komendy: `npm test`, `npm run lint`, `npm run package`, `npm run release` (wymaga `webosbrew-gen-manifest`), `npm run deploy`.

Nie testowano na prawdziwym telewizorze. Testy automatyczne działały w Chromium na komputerze.
