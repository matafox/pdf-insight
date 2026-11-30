# Dziennik pracy z AI

## Narzędzia

- **ChatGPT i Codex** wspierały odczyt wymagań, implementację, testy oraz konfigurację wdrożenia.
- **Google Gemini** jest modelem używanym przez aplikację do podsumowania i ekstrakcji faktów.

## Kluczowe prompty

Poniżej pięć poleceń z pracy nad aplikacją, zredagowanych po polsku. Przy każdym doprecyzowano, jak sprawdzić efekt.

1. **Plik do samodzielnego testu.** Przygotuj PDF z krótką, fikcyjną ofertą. Podaj w niej cenę z walutą i termin ważności, żebym po pobraniu JSON mógł porównać kwotę i datę z oryginałem.
2. **Dostęp do API.** Prześledź, co dzieje się po kliknięciu „Analizuj dokument”. Sprawdź, czy użytkownik wcześniej widzi, jakie dane trafią do Gemini, i gdzie backend odczytuje klucz API. Sprawdź też odpowiedź serwera na żądanie z obcej domeny oraz na przekroczenie limitu wywołań.
3. **OCR w dokumencie mieszanym.** Dodaj obsługę PDF, w którym część stron ma warstwę tekstową, a jedna jest skanem. Uruchom OCR na stronie bez tekstu. W wyniku wskaż numer tej strony i sprawdź, czy informacja widoczna tylko na skanie trafiła do analizy.
4. **Długi wynik na ekranie.** W widoku dwukolumnowym wyrównaj wysokość karty wyniku z kartą wgrywania. Otwórz długie podsumowanie, a potem zakładkę JSON. W obu przypadkach treść ma się przewijać wewnątrz karty, a przełącznik zakładek i przycisk pobierania mają pozostać widoczne.
5. **Sprawdzenie przed oddaniem.** Przejdź na publicznym demo od wyboru testowego PDF do pobrania JSON. Zmierz czas do wyświetlenia wyniku i porównaj kwoty oraz daty z dokumentem. Wskaż rozbieżności i pokaż w kodzie, gdzie kończy się odczyt PDF, gdzie zaczyna się wywołanie Gemini i gdzie odpowiedź przechodzi walidację.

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
