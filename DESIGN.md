# DESIGN.md — Podróże z Rondlem

Kierunek: **magazyn podróżniczo-kulinarny**. Ciepłe, papierowe tło, czytelne w pełnym słońcu; nagłówki jak w czasopiśmie (szeryf), treść i godziny w spokojnym bezszeryfowym kroju. Kolor niesie znaczenie: terakota = trasa i działanie, szafran = jedzenie, szałwia = potwierdzone, granat = tekst i transport.

Kierunek nie jest oparty na analizie konkretnych stron (UXKIN nie był podłączony), tylko na palecie z briefu i zasadach poniżej.

Tryb ciemny: **brak, świadomie**. Aplikacja ma być czytana na telefonie w słońcu; jasny papier ma tu przewagę. Wszystkie kolory są tokenami, więc tryb ciemny da się dodać później.

## Kolor

| Token | Wartość | Rola |
|---|---|---|
| `paper` | `#FAF7F2` | tło aplikacji |
| `paper-2` | `#F3EDE4` | wypełnienia pomocnicze, hover wierszy, tło chipów |
| `surface` | `#FFFFFF` | karty, panele, tabele |
| `line` | `#E8E0D5` | obramowania kart i podziały |
| `ink` | `#1C2A39` | nagłówki i tekst (13,6:1 na `paper`) |
| `ink-soft` | `#5B6673` | tekst drugorzędny, opisy, etykiety (5,5:1) |
| `copper` | `#C85A32` | marka: aktywny dzień, linia trasy, pinezki atrakcji, akcenty, ikony |
| `copper-btn` | `#B8501F` | tło przycisku głównego z białym tekstem (5,0:1 — `#C85A32` daje tylko 4,2:1) |
| `copper-deep` | `#A94622` | hover przycisku, linki w tekście (5,5:1) |
| `saffron` | `#D98A2B` | wypełnienia i pinezki gastronomiczne, tylko z tekstem `ink` (5,3:1) |
| `saffron-ink` | `#9A5A14` | tekst w sekcjach kulinarnych na białym (5,5:1) |
| `saffron-soft` | `#FBF0E1` | tło kart restauracji, chipy potraw |
| `sage` | `#2E6F56` | statusy: „Wycieczka wykupiona”, „Zrealizowano”, rezerwacja potwierdzona |
| `sage-soft` | `#E6F0EB` | tło odznak statusu |
| `danger` | `#B42318` | usuwanie, błędy |

Zasada: nigdy biały tekst na `saffron` ani na `copper` w małym rozmiarze. Brak gradientów w UI; jedyne gradienty są w ilustracjach okładek.

## Typografia

- Nagłówki: **Fraunces** (variable, szeryf z charakterem), waga 600, lekko zawężony tracking na dużych rozmiarach.
- Treść, godziny, UI: **Plus Jakarta Sans** (variable), 400 / 500 / 600 / 700.
- Godziny i GPS: cyfry tabelaryczne (`tabular-nums`).

| Rozmiar | px / line-height | Użycie |
|---|---|---|
| `xs` | 12 / 16 | etykiety, meta, legenda mapy |
| `sm` | 14 / 20 | opisy, chipy, przyciski drugorzędne |
| `base` | 16 / 24 | treść |
| `lg` | 18 / 28 | wyróżniona treść, nazwy punktów |
| `xl` | 22 / 28 | nagłówki kart (Fraunces) |
| `2xl` | 28 / 34 | nagłówek dnia (Fraunces) |
| `3xl` | 36 / 42 | tytuł podróży (Fraunces) |
| `4xl` | 48 / 52 | hero (Fraunces) |

Treść ciągła maks. ~68 znaków w linii.

## Odstępy i układ

Skala 4 px: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Odstęp między sekcjami strony 48–64 px, wewnątrz kart 16–24 px. Szerokość treści maks. 1200 px; w kokpicie podróży widok dzielony: plan 7/12, mapa 5/12 (mapa przyklejona). Na telefonie margines 16 px i przełącznik Lista ↔ Mapa.

## Kształt i głębia

- Promienie: 8 px (pola, małe przyciski), 12 px (chipy kart, miniatury), 16 px (`rounded-2xl` — karty, panele, mapa), pełne zaokrąglenie dla pigułek i odznak.
- Cienie: `card` = `0 1px 2px rgba(28,42,57,.06)`; `float` = `0 12px 32px -12px rgba(28,42,57,.25)` dla dymków mapy, menu i dolnego paska. Nic więcej.

## Komponenty

- **Przycisk główny**: tło `copper-btn`, biały tekst 600, hover `copper-deep`, focus: pierścień 2 px `copper` z odstępem 2 px, disabled: 45% krycia.
- **Przycisk drugorzędny**: biały, obramowanie `line`, tekst `ink`; hover tło `paper-2`.
- **Przycisk cichy**: bez tła i ramki, tekst `ink-soft`, hover `ink`.
- **Link**: `copper-deep`, podkreślenie przy hover.
- **Pole**: białe, ramka `line`, promień 8 px, focus ramka `copper`.
- **Karta**: `surface`, ramka `line`, `rounded-2xl`, cień `card`.
- **Odznaka statusu**: pigułka `sage-soft` + tekst `sage`, ikona 14 px.
- **Chip dnia**: pigułka; aktywny = tło `copper`, tekst biały 600 (≥ 14 px bold w dużym kontekście — jedyny wyjątek, bo chip zawiera też datę 600); nieaktywny = `surface` + ramka.
- **Pinezka**: koło 28 px z numerem kolejności, biała obwódka 2 px; kolor wg kategorii (terakota atrakcje, szafran jedzenie, granat transport/nocleg, szałwia wycieczka).
- **Linia trasy**: `copper`, 3 px, przerywana `6 8`.
- **Nawigacja**: górny pasek biały z ramką dolną; na telefonie dolny pasek z 4 ikonami.

## Ikony i obrazy

- Ikony: **Lucide**, 18 px w UI, 16 px w chipach, obrys 2. Żadnych emoji jako ikon.
- Logo: autorski znak — rondel (garnek z rączką) z pinezką mapy w środku, kreska `ink`, pinezka `copper`.
- Okładki: zdjęcie użytkownika albo generowana ilustracja (warstwy gór/morza w kolorach palety), zawsze z napisem na stałym tle, nie na zdjęciu bez przyciemnienia.
- Mapa: kafelki OpenStreetMap (bez klucza API), przygaszone filtrem CSS, żeby nie kłóciły się z paletą.
