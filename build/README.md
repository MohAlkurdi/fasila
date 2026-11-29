# Build

The finished fonts are in `fonts/`. The scripts here turn them into data for the website.

    uv venv venv && uv pip install --python venv/bin/python "fonttools[woff]==4.66.1" uharfbuzz==0.56.3
    venv/bin/python -I export_outlines.py ../fonts ../web/public/outlines.json   # outlines for the hero
    venv/bin/python -I export_specimen.py ../fonts ../web/src/data/specimen.json # outlines drawn on the book's pages

## Website (web/)

Astro site with the outline hero, the WebGL specimen book and the type tools.

    cd ../web && npm install && npm run dev        # http://localhost:4321
    npm run build                                  # static site in web/dist/ (base /fasila, see astro.config.mjs)
    npm run build && node scripts/render-pages.mjs && npm run build   # after changing a book page or the share card
    python3 ../build/make_artifact.py dist artifact/index.html   # one-file copy of the site

Fonts for the site live in `web/public/fonts/` (copies of the WOFF2 files in fonts/, renamed fasila-<family>[-italic].woff2).
Pushing to main deploys the site to GitHub Pages (.github/workflows/pages.yml).
