# PDF Insight

PDF Insight odczytuje dokument PDF w przeglądarce. Gemini tworzy podsumowanie w języku dokumentu i wyodrębnia dane, które można przejrzeć, skopiować lub pobrać jako JSON.

[Otwórz demo na GitHub Pages](https://matafox.github.io/pdf-insight/)

![PDF Insight z wynikiem analizy przykładowej oferty](docs/pdf-insight.jpg)

Interfejs używa kroju Inter i grafik z pakietu News Emoji

## Użycie

1. Przeciągnij PDF do pola wgrywania albo wybierz plik z urządzenia. Limit wynosi 10 MB.
2. Wybierz **Analizuj dokument**. Odczytany tekst oraz nazwa i liczba stron trafiają do API aplikacji. Do Gemini przekazywany jest tekst.
3. Otwórz zakładkę **JSON** lub użyj przycisku **Pobierz JSON**. **Zobacz przykładowy wynik** wyświetla fikcyjny wynik bez wywołania usługi.

Historię można włączyć w menu **Historia**. Przeglądarka przechowuje do pięciu ostatnich wyników i pozwala je usunąć.

## Architektura

- React, TypeScript w trybie strict oraz Vite tworzą statyczny frontend. PDF.js odczytuje warstwę tekstową we własnym workerze. Vite umieszcza jego adres pod ścieżką repozytorium podczas budowania GitHub Pages.
- Tesseract.js rozpoznaje tekst na stronach bez warstwy tekstowej w przeglądarce. Te strony są renderowane lokalnie z PDF, a do API trafia odczytany tekst.
- Funkcja Netlify przyjmuje JSON z tekstem i weryfikuje pochodzenie, rozmiar oraz pola żądania. Reguła Netlify ogranicza wywołania do ośmiu żądań na minutę dla danego IP i domeny. Każda instancja funkcji dodatkowo stosuje ten limit od razu, przed wysłaniem tekstu do Gemini.
- Proxy wywołuje Gemini z kluczem runtime. Instrukcje systemowe i tekst PDF trafiają do osobnych pól zapytania. Model otrzymuje schemat JSON. Serwer dodatkowo waliduje wynik Zodem, jednokrotnie ponawia nieprawidłowy wynik i wpisuje nazwę pliku oraz liczbę stron z PDF. Przeglądarka ponownie waliduje odpowiedź przed wyświetleniem.
- Dla daty dokumentu i każdej pozycji w `dates` Gemini podaje krótki cytat. Serwer sprawdza, czy cytat pochodzi z odczytanego tekstu i zawiera dzień, miesiąc i rok zgodne z datą w JSON. Przy braku potwierdzenia pomija pozycję lub zwraca `null` dla daty dokumentu.
- Tekst dłuższy niż 60 000 znaków jest dzielony przy granicach stron lub wierszy. API analizuje fragmenty równolegle, a potem scala wyniki. Jedno żądanie ma wspólny limit czasu dla wszystkich wywołań.
- GitHub Actions uruchamia ESLint, kontrolę formatowania, Vitest i kompilację TypeScript/Vite, po czym wdraża statyczne pliki na GitHub Pages.

## Uruchomienie lokalne

Wymagany jest Node.js 22.13+.

```sh
npm ci
cp .env.example .env
```

Ustaw `GEMINI_API_KEY` w lokalnym `.env`. W osobnych terminalach uruchom:

```sh
npm run dev:full
npm run dev
```

Otwórz `http://localhost:5173`. Vite przekazuje `/api/analyze` do lokalnego serwera na porcie 8787.

```sh
npm run lint
npm run format:check
npm test
npm run build
```

## Zmienne środowiskowe i publikacja

| Zmienna          | Miejsce                                                | Zastosowanie                                                                                         |
| ---------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `GEMINI_API_KEY` | Netlify Functions lub lokalny `.env`                   | Sekret potrzebny do wywołania Gemini.                                                                |
| `GEMINI_MODEL`   | Netlify Functions lub lokalny `.env`                   | Opcjonalny identyfikator. Domyślnie `gemini-3.5-flash-lite`.                                         |
| `ALLOWED_ORIGIN` | Netlify Functions lub lokalny `.env`                   | Dokładny origin frontendu, bez ścieżki. Produkcyjnie domyślnie `https://matafox.github.io`.          |
| `VITE_API_URL`   | Zmienna repozytorium GitHub Actions lub lokalny `.env` | Publiczny adres endpointu. Workflow domyślnie używa backendu projektu. Lokalnie może pozostać pusta. |

Połącz repozytorium z Netlify i dodaj sekret w zakresie Functions. Netlify udostępnia `/api/analyze`, a jego strona główna przekierowuje do demo na GitHub Pages. Ustaw w GitHub **Settings → Pages → Source → GitHub Actions**. Push do `main` uruchamia publikację.

## Ograniczenia

- OCR obsługuje język polski i angielski. Jego czas zależy od liczby zeskanowanych stron i urządzenia. Strony, których tekstu nie udało się rozpoznać, są oznaczane w wyniku.
- Analiza obsługuje do 320 000 znaków odczytanego tekstu. Czas zależy od wielkości dokumentu, połączenia i dostępności Gemini.
- Podsumowanie jest generowane przez model. Schemat sprawdza format, a informacje mające wpływ na decyzje warto porównać z oryginalnym dokumentem.
- Data zapisana w nietypowym formacie lub zniekształcona przez OCR może zostać pominięta. Sprawdzenie cytatów dotyczy pól z datami. Treść podsumowania nadal generuje Gemini.
