# Dziennik pracy z AI

## Narzędzia

- **ChatGPT i Codex** wspierały odczyt wymagań, implementację, testy oraz konfigurację wdrożenia.
- **Google Gemini** jest modelem używanym przez aplikację do podsumowania i ekstrakcji faktów.

## Kluczowe prompty

Pięć poleceń z pracy nad aplikacją przedstawiono w polskiej parafrazie. Dwa z nich przytoczono również w oryginalnej pisowni.

1. Przygotuj fikcyjny PDF, na którym można samodzielnie sprawdzić podsumowanie i wynik JSON. Oryginalne polecenie brzmiało „згенеруй мені файл шоб я сам перевірив як це працює”.
2. Sprawdź limit żądań, CORS, informację o przekazywaniu tekstu do AI i miejsce przechowywania klucza API.
3. Dodaj OCR dla zeskanowanych stron dokumentu. Oryginalne polecenie brzmiało „так додай ocr чи це буде важко ?”.
4. Wyrównaj wysokość kart wgrywania i wyniku. Długi wynik powinien przewijać się wewnątrz prawej karty.
5. Porównaj gotowy projekt z briefem i wyjaśnij, jak kod przechodzi od wgrania pliku do eksportu wyniku.

Instrukcje wysyłane do Gemini są w `api/gemini.ts`. Określają m.in. język podsumowania, sposób opisu kwot i traktowanie tekstu dokumentu jako danych.

## Błędy wykryte podczas pracy

| Błąd                                                                                                                                                           | Jak go wykryto                                                                         | Korekta                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pierwszy kod ekstrakcji korzystał z eksportu `PasswordException` i opcji `isEvalSupported`, których używana wersja PDF.js nie udostępnia w publicznych typach. | Kompilacja TypeScript.                                                                 | Usunięto nieobsługiwaną opcję i rozpoznano błąd hasła po nazwie wyjątku.                                                                                                         |
| Pierwsza walidacja nazwy pliku używała jawnych znaków kontrolnych w wyrażeniu regularnym.                                                                      | ESLint zgłosił `no-control-regex`.                                                     | Zastąpiono zakres klasą Unicode `\p{Cc}`, zachowując sprawdzenie rozszerzenia i blokadę separatorów ścieżek.                                                                     |
| Pierwszy backend przesyłał schemat Zod w konfiguracji `responseJsonSchema`. Gemini odrzucił to żądanie.                                                        | Odpowiedź rzeczywistego API.                                                           | Backend prosi o `application/json` i umieszcza opis schematu w instrukcji systemowej. Pełny wynik nadal sprawdza Zod.                                                            |
| Pierwsze wdrożenie na Pages skończyło się błędem 404.                                                                                                          | W uruchomieniu Actions nr 1 kompilacja przeszła, a krok `Publish` zgłosił `Not Found`. | Po wybraniu GitHub Actions jako źródła Pages kolejne uruchomienie opublikowało demo.                                                                                             |
| Pliki modeli OCR trafiły do zagnieżdżonych katalogów w `dist`.                                                                                                 | Test w przeglądarce z wykrytym skanem nie zwrócił oczekiwanych kwot.                   | Konfiguracja Vite kopiuje pliki bez początkowych katalogów. Powtórny test odczytał tekst i kwoty ze skanu.                                                                       |
| `Intl.Segmenter` dzielił polski adres po `ul.`. Pełna nazwa języka w odpowiedzi Gemini mogła też przerwać walidację wyjątkiem.                                 | Test z pięcioma zdaniami zawierającymi adres oraz test API z wartością `język polski`. | Podczas liczenia zdań normalizujemy typowe polskie skróty. Niepoprawny format kodu języka kończy walidację pola przed wywołaniem `Intl`, a backend wykonuje jedną ponowną próbę. |

W próbie z tabelą miesięczną Gemini przypisał okresom pierwszy dzień miesiąca. Po doprecyzowaniu promptu błąd powtórzył się we wszystkich sześciu wierszach. Dodaliśmy więc sprawdzenie po stronie serwera. Każda zwrócona data wymaga cytatu z oryginalnego tekstu z potwierdzonym dniem, miesiącem i rokiem. Dzięki temu można zachować np. termin płatności przypadający pierwszego dnia miesiąca i pominąć wiersz opisujący cały miesiąc.

Ten sam prompt sprawdzono przez publiczne API na dwóch dodatkowych, fikcyjnych dokumentach. Dla angielskiego raportu terenowego Gemini zwrócił liczbę 47 zaobserwowanych ptaków i pustą listę kwot. Dla francuskiej faktury poprawnie rozróżnił cenę jednostkową 105 EUR i łączną należność 210 EUR.

Testy sprawdzają m.in. poprawność schematu, blokadę obcych originów, oddzielenie treści dokumentu od instrukcji i dokładnie jedno ponowienie wadliwej odpowiedzi.
