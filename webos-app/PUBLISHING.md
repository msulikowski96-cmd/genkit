# Publikacja w Homebrew Channel (webosbrew)

Jak wystawić „Asystenta AI” w [repozytorium aplikacji webosbrew](https://repo.webosbrew.org/), według [ich zasad](https://www.webosbrew.org/develop/guides/publishing/rules).

Repozytorium webosbrew nie przechowuje pliku IPK. Przechowuje tylko krótki plik YAML z linkiem do Twojego wydania na GitHubie. Wszystko, co da się przygotować w kodzie, jest gotowe. Kroki poniżej musisz wykonać sam.

## Co jest już przygotowane

| Wymóg webosbrew | Gdzie |
| --- | --- |
| ID aplikacji w Twojej przestrzeni nazw GitHuba | `io.github.msulikowski96-cmd.aiassistant` w `app/appinfo.json` |
| Licencja dla `pool: main` (otwarty kod) | `LICENSE` w głównym katalogu (MIT) |
| Publiczne źródło (`sourceUrl`) | https://github.com/msulikowski96-cmd/genkit (repozytorium publiczne) |
| IPK + manifest w jednym wydaniu przez HTTPS | `ci/webos-release.yml`, do przeniesienia do `.github/workflows/` (krok 0) |
| Ikona do listy (HTTPS) | `assets/icon160.png` |
| Plik pakietu dla apps-repo | `homebrew/io.github.msulikowski96-cmd.aiassistant.yml` |
| Zgodność z wersjami webOS | `webosbrew-ipk-verify`: ES5, zgodne z webOS 1.2–11 |

## Krok 0: włącz automatyczne wydanie (jednorazowo)

GitHub uruchamia workflow tylko z folderu `.github/workflows/`. Claude nie miał uprawnień, żeby tam zapisać plik, więc leży w `webos-app/ci/webos-release.yml`. Przenieś go na GitHubie (działa też w przeglądarce w telefonie):

1. Po scaleniu PR otwórz plik `webos-app/ci/webos-release.yml` w gałęzi `main` i naciśnij ołówek (**Edit**).
2. W polu z nazwą pliku na górze usuń początek ścieżki i wpisz `.github/workflows/webos-release.yml`. Każdy `/` tworzy folder, a Backspace na początku pola cofa się o folder wyżej.
3. Naciśnij **Commit changes** i zapisz do `main`.

## Krok 1: wydanie na GitHubie

1. Scal ten PR do `main`. Ikona i licencja muszą być w `main`, bo linkują do nich manifest i plik pakietu.
2. Utwórz tag z wersją z `app/appinfo.json`:
   ```bash
   git checkout main && git pull
   git tag webos-v1.0.0
   git push origin webos-v1.0.0
   ```
   Bez komputera: na GitHubie wejdź w **Releases → Draft a new release**, w polu tagu wpisz `webos-v1.0.0` (cel: `main`) i opublikuj. Workflow sam doda pliki.
3. W zakładce **Actions** poczekaj, aż „webOS app release” skończy się na zielono. Wydanie będzie miało dwa pliki: `…_1.0.0_all.ipk` i `io.github.msulikowski96-cmd.aiassistant.manifest.json`.

Przy kolejnej wersji podnieś `version` w `app/appinfo.json` i dodaj nowy tag `webos-v<wersja>`. Plik w apps-repo zostaje bez zmian, bo zawsze wskazuje najnowsze wydanie.

## Krok 2: rzeczy, których nie zrobię za Ciebie (wymagane zasadami)

Zasada „No AI Slop” mówi, że aplikacja zrobiona głównie przez AI, bez Twojego przeglądu i testów, zostanie odrzucona. Ten kod napisał agent AI, więc przed zgłoszeniem:

- [ ] **Przetestuj na prawdziwym telewizorze LG.** Zainstaluj IPK z wydania na czystym systemie, uruchom aplikację, zadaj kilka pytań, sprawdź przyciski Wstecz i kolorowe. Zapisz **model TV i wersję webOS**. Trzeba je podać w zgłoszeniu, a przeglądarka ani emulator się nie liczą.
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
