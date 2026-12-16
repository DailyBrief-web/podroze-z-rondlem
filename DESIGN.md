# DESIGN.md: Podróże z Rondlem

Kierunek: **emaliowany rondel i tablica odjazdów.** Biała emalia z kobaltowym rantem (jak garnki i kubki z polskich kuchni) spotyka wąskie, gęste liternictwo dworcowych tablic. Aplikacja jest czytana na telefonie w pełnym słońcu, więc tło jest czysto białe, kontrasty wysokie, a treść składana krojem projektowanym pod czytelność.

Czego świadomie unikamy: kremowego tła, szeryfowych nagłówków, terakoty, etykiet WERSALIKAMI nad nagłówkami, wyróżniania jednego słowa kursywą, kafelków z ikonką w kółku, łączenia meta kropkami „·”, strzałek „→” w przyciskach.

Tryb ciemny: brak, świadomie (czytelność w słońcu). Wszystkie kolory są tokenami.

## Kolor

| Token | Wartość | Rola |
|---|---|---|
| `paper` / `surface` | `#FFFFFF` | biała emalia: tło i powierzchnie |
| `paper-2` | `#EEF2F8` | emalia w cieniu: wypełnienia, porady, nieaktywne dni |
| `line` | `#D9E0EA` | podziały list, obramowania pól |
| `ink` | `#14213D` | tekst i nagłówki (granat) |
| `ink-soft` | `#4B5872` | tekst drugorzędny (7:1 na białym) |
| `brand` | `#2245B5` | kobaltowy rant: pasek nagłówka, numery dni, trasa, przyciski, atrakcje na mapie (biały tekst 8:1) |
| `brand-deep` | `#193690` | hover, linki w tekście |
| `brand-soft` | `#E6ECFA` | tło hover |
| `food` | `#D4321F` | pomidor: jedzenie (pinezki), „dzisiaj”, baner „jesteś w trasie” |
| `food-ink` / `food-soft` | `#B3261A` / `#FCEBE8` | tekst i tło bloków restauracji |
| `ok` / `ok-soft` | `#3F7A2A` / `#E8F2E2` | groszek: wykupione wycieczki, zrealizowane punkty |
| `danger` | `#B42318` | usuwanie, błędy |

Gwiazdki ocen: musztarda `#E0A526`. Brak gradientów w UI (jedynie niebo w ilustracjach okładek).

## Typografia

- **Big Shoulders** (variable, 800): nagłówki, numery dni, godziny w planie, liczby w statystykach. Wąski krój z tablic informacyjnych; numer dnia i godzina mają być widoczne z wyciągniętej ręki.
- **Atkinson Hyperlegible Next** (variable): treść i UI. Rozróżnialne znaki (0/O, 1/l/I), dobre w słońcu.
- Wszystkie liczby: `tabular-nums`.

| Token | px / interlinia | Użycie |
|---|---|---|
| `xs` | 13 / 18 | meta, podpisy |
| `sm` | 15 / 22 | opisy, przyciski |
| `base` | 17 / 26 | treść |
| `lg` | 19 / 28 | wyróżniona treść |
| `xl` | 26 / 28 | nagłówki małych sekcji |
| `2xl` | 34 / 36 | nagłówki sekcji |
| `3xl` | 46 / 46 | tytuł dnia i podróży w liście |
| `4xl` | 72 / 68 | tytuł strony (na telefonie 56) |

Treść ciągła maks. ~68 znaków w linii. Bez wersalików i rozstrzelonych etykiet.

## Układ

- Szerokość maks. 1200 px, margines 16 px na telefonie.
- Listy zamiast siatek kafelków: podróże, dni i etapy to wiersze rozdzielone linią `line`.
- Miasta podróży to **linia trasy** (`RouteLine`): nazwy połączone krótką kreską, bo to faktyczna sekwencja.
- Dzień: wielka cyfra dnia w kobalcie obok daty i tytułu. Oś czasu: godziny w Big Shoulders po lewej, pinezka z numerem, treść.
- Kokpit podróży: plan 7/12, mapa 5/12 (przyklejona); na telefonie przełącznik Lista/Mapa.

## Kształt

- Promienie: 4 px (odznaki, chipy GPS), 6 px (przyciski, pola), 8 px (bloki), 12 px (okładki, mapa). Pełne koło tylko dla pinezek i znacznika „zrobione”.
- Cieni nie ma poza elementami pływającymi (menu, toast, przełącznik Lista/Mapa).
- Rant: pełny pasek `brand` w nagłówku, 4 px kobaltowa ramka wokół okładki podróży, 4 px linia pod aktywną zakładką, 4 px górna krawędź dolnej nawigacji.

## Komponenty

- **Przycisk główny**: `brand`, biały tekst 700, hover `brand-deep`. Drugorzędny: biały z ramką `line`.
- **Wycieczka wykupiona**: blok z ramką 2 px `ok` i pełnym paskiem `ok` z godziną.
- **Restauracja**: tło `food-soft`, posiłek i godzina w `food-ink`, dania jako białe etykiety.
- **Dzień w pasku**: numer w Big Shoulders + miasto + data; aktywny pełny `brand`.
- **Pinezka**: koło 30 px, numer w Big Shoulders; kobalt atrakcje, pomidor jedzenie, groszek wycieczki, granat transport i nocleg.
- **Linia trasy na mapie**: `brand`, 3 px, przerywana.
- **Fokus**: obrys 3 px `brand` z odstępem 2 px.

## Logo

Biały emaliowany rondel z granatowym rantem i pomidorową pinezką w środku, para nad garnkiem. Ikona aplikacji: ten sam znak na kobaltowym tle.
