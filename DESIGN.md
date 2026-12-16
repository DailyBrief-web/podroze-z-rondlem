# DESIGN.md: Podróże z Rondlem

Kierunek ustalony przez właściciela: **wielowarstwowa strona w nocnej palecie**. Układ startu wzorowany na makiecie podróżniczej: czarny pasek z zielonym blokiem logo, po lewej zdjęcie (avatar z rondlem na głowie), po prawej wielki napis wchodzący na zdjęcie. Zamiast jednej długiej przewijanej strony są **warstwy**: start → świat (wycieczki planowane albo zakończone) → wycieczka → edycja. Każde przejście głębiej wsuwa nową warstwę z przodu, a poprzednia cofa się w głąb; powrót działa odwrotnie.

## Kolor (z palety właściciela)

| Token | Wartość | Rola |
|---|---|---|
| `ink` | `#E5EBE4` | tekst (Text), 16,8:1 na tle |
| `paper` | `#0D0114` | tło stron (Background) |
| `surface` | `#000000` | pasek nawigacji, panele, karty (Primary) |
| `deep` / `brand-soft` | `#002C0A` | ciemna zieleń: karta „Następna wycieczka”, tła ikon, hover (Secondary) |
| `brand` | `#00D538` | akcent: blok logo, główne przyciski, aktywne zakładki, trasa na mapie, atrakcje (Accent). Tekst na nim zawsze czarny (10,6:1) |
| `paper-2` | `#1B1024` | wypełnienia: porady, nieaktywne dni |
| `line` | `#2C2236` | linie i obramowania |
| `ink-soft` | `#A9B0AA` | tekst drugorzędny (9,2:1) |
| `food` | `#FF6B4A` | jedzenie, „jesteś w trasie” |
| `ok` | `#3DD6C0` | wykupione wycieczki, zrealizowane punkty, zakończone w kalendarzu |
| `danger` | `#FF5A5F` | usuwanie |

## Typografia

- **Unbounded** (variable): nagłówki. Tytuły stron i startu w wersalikach, waga 900, jak w makiecie.
- **Atkinson Hyperlegible Next** (variable): treść i interfejs.
- Liczby: `tabular-nums`.

## Warstwy i ruch

- Przejścia między poziomami: View Transitions (`src/lib/store.tsx`, CSS w `src/index.css`). W głąb: stara warstwa maleje i ciemnieje, nowa wjeżdża z dołu. Wstecz: odwrotnie. Przełączanie widoków w świecie planowanych (Przeglądaj, Kalendarz, Dodaj): przesunięcie w bok. Okładka wycieczki płynnie przechodzi z karty do nagłówka wycieczki.
- Start: trzy warstwy (avatar, napis, bilet z wyprawą) przesuwają się z różną prędkością za kursorem, plus jedna sekwencja wejścia przy otwarciu.
- Karuzela wycieczek: karta na środku prosto, sąsiednie obrócone i cofnięte w 3D. Palec, kółko, strzałki na klawiaturze, przyciski.
- `prefers-reduced-motion`: wszystkie animacje wyłączone, strona zmienia się od razu.

## Struktura

- `#/` start, `#/planowane` (karuzela), `#/planowane/kalendarz`, `#/planowane/dodaj`, `#/zakonczone` (karuzela, wyszukiwarka, mapa wspomnień), `#/trip/:id` (plan dnia i mapa, wspomnienia), `#/new?mode=form|paste`.
- Nawigacja u góry: tylko „Wycieczki planowane” i „Wycieczki zakończone”. Na telefonie dolny pasek: Start, Planowane, Zakończone, Dodaj.

## Kształt

Promienie: 4 px (odznaki), 6 px (przyciski, pola), 12 px (panele), 16 px (karty, okładki, mapa). Cienie tylko pod elementami unoszącymi się (bilet na starcie, menu, toast). Fokus: jasny obrys 3 px z odstępem.

## Mapa

Kafelki OpenStreetMap odwrócone filtrem do ciemnej wersji. Pinezki z czarnym numerem: zieleń atrakcje, koral jedzenie, turkus wycieczki, jasne transport i nocleg.
