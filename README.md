# Podróże z Rondlem

Plany wypraw dzień po dniu: oś czasu, mapa z numerowanymi pinezkami, restauracje, wycieczki z linkami, archiwum wspomnień i importer planów z ChatGPT.

**Strona:** https://dailybrief-web.github.io/podroze-z-rondlem/

Każda zmiana w gałęzi `main` (np. edycja `public/trips.json`) sama przebudowuje stronę przez GitHub Actions w 1–2 minuty.

### Ikona na telefonie

- iPhone (Safari): Udostępnij → **Do ekranu początkowego**.
- Android (Chrome): menu ⋮ → **Dodaj do ekranu głównego**.

Otwiera się wtedy na pełnym ekranie, z ikoną rondla.

## Jak dodawać i zmieniać podróże

- W aplikacji: **Dodaj nową podróż** → wklej plan z ChatGPT albo wgraj zapisany plik HTML rozmowy (Ctrl+S na stronie czatu). Popraw, zapisz.
- Zmiany zapisują się **w Twojej przeglądarce**. Żeby zobaczyli je znajomi: na stronie głównej **Pobierz trips.json**, potem w repozytorium wejdź do folderu `public`, **Add file → Upload files** i wgraj nowy `trips.json` (zastąpi stary). Strona odświeży się sama po minucie.
- Szybciej, bez GitHuba: w podróży **Więcej → Udostępnij link**. Cała podróż jest zapisana w linku (bez zdjęć z galerii).

## Rozwijanie kodu (opcjonalnie, np. z Claude Code)

Folder `kod-zrodlowy` zawiera projekt React + TypeScript + Tailwind + Leaflet.

```bash
npm install
npm run dev      # podgląd na komputerze
npm run build    # gotowa strona w folderze dist/
```

Jeśli wrzucisz do repozytorium cały kod źródłowy (razem z ukrytym folderem `.github`), w **Settings → Pages** wybierz **GitHub Actions** — strona zbuduje się sama po każdej zmianie.

- `public/trips.json` — wszystkie podróże (to edytujesz),
- `DESIGN.md` — kolory, typografia i komponenty,
- `src/lib/parser.ts` — importer planów z ChatGPT.

Mapa: © OpenStreetMap, kafelki CARTO.
