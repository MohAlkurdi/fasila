# Fasila website

Astro, no UI framework. One page: `src/pages/index.astro`.

- `src/components/` — Hero (live outlines), Book (the specimen book stage), Tools (Riyal, features, Mono terminal, glyphs, tester); Side + Outline draw the book's pages
- `src/pages/sheets.astro` — the book's 12 printed sides at 1200 × 1652 px (SVG outlines from `src/data/specimen.json`, HTML text)
- `src/scripts/book.js` — three.js: each sheet is a plane that curls around a tilted fold line and turns about the spine; the sides are images from `public/pages/`
- `src/scripts/` — `main.js` is the single entry; `hero.js`, `book.js`, `tools.js`, `shared.js`
- `src/styles/global.css` — all styles, global on purpose: most UI is created by scripts
- `public/fonts/`, `public/outlines.json`, `src/data/specimen.json` — generated; see `../build/README.md`
- `public/pages/NN.jpg` — generated from `/sheets/`; re-run after changing a page:

      npm run build && node scripts/render-pages.mjs && npm run build

    npm install
    npm run dev
    npm run build
