# Publikacja w Homebrew Channel (webosbrew)

Jak wystawić „Asystenta AI” w [repozytorium aplikacji webosbrew](https://repo.webosbrew.org/), według [ich zasad](https://www.webosbrew.org/develop/guides/publishing/rules).

Repozytorium webosbrew nie przechowuje pliku IPK. Przechowuje tylko krótki plik YAML z linkiem do manifestu Twojej aplikacji. Wszystko, co da się przygotować bez telewizora, jest gotowe. Kroki 2 i 3 musisz wykonać sam.

## Co jest już przygotowane

| Wymóg webosbrew | Gdzie |
| --- | --- |
| ID aplikacji w Twojej przestrzeni nazw GitHuba | `io.github.msulikowski96-cmd.aiassistant` w `app/appinfo.json` |
| Licencja dla `pool: main` (otwarty kod) | `LICENSE` w głównym katalogu (MIT) |
| Publiczne źródło (`sourceUrl`) | https://github.com/msulikowski96-cmd/genkit (repozytorium publiczne) |
| IPK + manifest razem pod adresem HTTPS | `release/` (serwowane z `raw.githubusercontent.com`) |
| Ikona do listy (HTTPS) | `assets/icon160.png` |
| Plik pakietu dla apps-repo | `homebrew/io.github.msulikowski96-cmd.aiassistant.yml` |
| Zgodność z wersjami webOS | `webosbrew-ipk-verify`: ES5, zgodne z webOS 1.2–11 |

## Krok 1: wydanie (już zrobione)

IPK i manifest leżą w `release/` w tym repozytorium. Po scaleniu do `main` GitHub serwuje je przez HTTPS z `raw.githubusercontent.com`, i na nie wskazuje plik pakietu. Nie musisz niczego klikać.

Do zainstalowania na telewizorze (do testu z kroku 2):
https://raw.githubusercontent.com/msulikowski96-cmd/genkit/main/webos-app/release/io.github.msulikowski96-cmd.aiassistant_1.0.0_all.ipk

Kolejna wersja: podnieś `version` w `app/appinfo.json`, uruchom `npm run release` (wymaga `webosbrew-gen-manifest`, opis w `scripts/make-release.sh`) i scal zmiany w `release/` do `main`. Plik w apps-repo zostaje bez zmian.

Wolisz wydania na GitHubie (Releases)? Plik workflow czeka w `ci/webos-release.yml`. Przenieś go do `.github/workflows/` na GitHubie: otwórz plik, naciśnij ołówek i zmień ścieżkę w polu nazwy. Potem twórz tagi `webos-v<wersja>` i zmień `manifestUrl` w pliku pakietu na `https://github.com/msulikowski96-cmd/genkit/releases/latest/download/io.github.msulikowski96-cmd.aiassistant.manifest.json`.

## Krok 2: rzeczy, których nie zrobię za Ciebie (wymagane zasadami)

Zasada „No AI Slop” mówi, że aplikacja zrobiona głównie przez AI, bez Twojego przeglądu i testów, zostanie odrzucona. Ten kod napisał agent AI, więc przed zgłoszeniem:

- [ ] **Przetestuj na prawdziwym telewizorze LG.** Zainstaluj IPK (link w kroku 1) na czystym systemie, uruchom aplikację, zadaj kilka pytań, sprawdź przyciski Wstecz i kolorowe. Zapisz **model TV i wersję webOS**. Trzeba je podać w zgłoszeniu, a przeglądarka ani emulator się nie liczą.
- [ ] **Przejrzyj kod**, szczególnie `app/js/*.js` i `my-genkit-app/src/index.ts`. Recenzent może zapytać, dlaczego coś jest napisane tak, a nie inaczej. Odpowiedź „tak napisał model” jest odrzucana.
- [ ] **Napisz opis własnymi słowami.** W pliku YAML jest szkic z oznaczeniem `TODO`. Zasady oczekują, że opis (i najlepiej ikona) będą Twoją pracą.
- [ ] **Dodaj zrzuty ekranu z telewizora** do `screenshots/`, a potem odkomentuj pole `screenshots` w pliku YAML.
- [ ] (Opcjonalnie) jeśli testowałeś tylko na nowszych telewizorach, dopisz w YAML minimalną wersję: `requirements: { webosRelease: "…" }`.
- [ ] Sprawdź, czy licencja MIT Ci odpowiada. To mój wybór domyślny i możesz go zmienić.

## Krok 3: zgłoszenie (pull request do apps-repo)

1. Zrób fork https://github.com/webosbrew/apps-repo.
2. Skopiuj `homebrew/io.github.msulikowski96-cmd.aiassistant.yml` do `packages/` w swoim forku, bez zmiany nazwy pliku.
3. Otwórz pull request. W szablonie:
   - w opisie napisz, co robi aplikacja i że wymaga własnego serwera Genkit z kluczem Gemini;
   - zaznacz „I have tested this application on a real webOS TV” **tylko po teście** i dopisz model oraz wersję webOS;
   - **zaznacz „This application was built with a coding agent”**, bo tak było, i krótko opisz, jak przejrzałeś i przetestowałeś kod.
4. Automat webosbrew sprawdzi plik, pobierze IPK i przetestuje zgodność. Potem aplikację oceni i przetestuje opiekun repozytorium.
