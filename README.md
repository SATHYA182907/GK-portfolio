# Gautam Krishna, portfolio

A portrait made of your own work. Scroll to fly through it.

    npm install
    npm run dev      # local preview
    npm run build    # writes the site to dist/

## Change things
- **Cards:** `src/works.json` (title, category, text, links). Each `id` needs an image at `public/cards/<id>.webp`, 1024×768.
- **Tiles:** `public/atlas.png` is an 8×8 sheet of 128×96 thumbnails in the same order as the cards (64 at most). `src/atlas.json` holds each thumbnail's average brightness, 0 to 1.
- **About and Contact:** `src/pages.js`
- **Name, header, intro, logo, signature:** `index.html`. The signature is the `#sign` paths, a placeholder; swap in your own strokes.
- **Portrait:** `python3 scripts/portrait.py photo.jpg` (needs Pillow and NumPy; plain light-blue background). Your photo itself is not published, only the tile map.

`dist/` is a static site with relative paths, so it works on GitHub Pages or any host.
