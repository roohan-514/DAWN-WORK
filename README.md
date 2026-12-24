# Dawn Frozen Foods – website

Horizontal-scroll site (scroll / swipe / arrow keys move it left to right). Plain HTML, CSS and JavaScript,
served by a tiny npm static server.

## Run it

```bash
npm install
npm start
```

Open http://localhost:3001

## Owner mode (secret content editor)

Add `?owner=1` to any URL — e.g. http://localhost:3001/?owner=1

* Enter the passphrase (`dawn-owner-2026`) to unlock. Wrong guesses just show an error.
* Three tabs: **Site copy** (page text), **Products** (name / sub-range / pack / description / usage tip),
  **Data** (export, import, copy JSON, reset).
* Edits apply to the live page immediately and are kept in this browser's `localStorage`.
* **Data → Reset** throws the edits away and shows the shipped content again.
* Nothing is downloaded for normal visitors: `public/js/owner.js` is only requested when the URL
  carries `owner=1`.

### Publishing edits for everyone

`localStorage` only affects your own browser. To make an edit part of the site:

1. **Data → Export JSON** and save the file as `dawn-content.json` in the project root.
2. Run `npm run bake`.
3. Commit the updated `public/index.html` / `public/js/main.js`.

`npm run bake` only rewrites the fields you actually changed; running it with unchanged content is a
byte-for-byte no-op. A copy-only change touches `index.html`, a product change touches `main.js`.

### Changing the passphrase

```bash
npm run hashpass          # prints the SHA-256 of whatever you type in tools/hash_pass.mjs
```

Paste the printed hash into `OWNER_HASH` in `public/js/owner.js`.

### Tests

```bash
node qa.mjs … node qa6.mjs     # site behaviour
node qa7.mjs                   # owner mode (gate, live edits, persistence, isolation, bake)
node qa8.mjs                   # media (opening-frame reel + customer-engagement clips)
node qa9.mjs                   # two ranges, hover product menu, Recipes overlay
```

Every suite drives its own headless Chrome on ports 9444–9449 and exits non-zero on any failed
check. Leave ~3 s between runs — Chrome profiles are shared.

## Structure

```
dawn-foods-site/
├── package.json               <- start / dev / bake / hashpass
├── README.md
├── qa*.mjs                    <- headless-Chrome regression suites (port 9444-9449)
├── public/                    <- everything the browser loads
│   ├── index.html             <- all 7 panels (Home, About, Roots, Products, Product detail, Engagement, Contact)
│   ├── css/styles.css
│   ├── js/main.js             <- scrolling, home clips, flying products, range menu, product data
│   ├── js/owner.js            <- only loaded for ?owner=1
│   └── assets/
│       ├── images/
│       │   ├── logo.jpg
│       │   ├── roots.webp
│       │   ├── range.webp     <- poster for the contact-panel loop
│       │   ├── end-photo.jpg
│       │   ├── about/         <- about-base.webp + nugget-01..11.webp (the floating pieces)
│       │   ├── cats/          <- unused now (the range cards are plain cream)
│       │   ├── packs/         <- 66 files: 33 pack shots + a 360px -t.webp thumbnail of each
│       │   ├── shorts/        <- 45 YouTube Shorts thumbnails used by the Recipes overlay
│       │   └── products/      <- reveal-start / reveal-revealed layers for the SVG split
│       └── video/
│           ├── home-clips.mp4           <- product reel shown inside the "O" of GOOD (1460x1080)
│           ├── home-clips-poster.jpg    <- first-paint poster for the reel (1095x810)
│           ├── eng-1..4.mp4             <- customer-engagement clips (450x800, muted)
│           └── end-loop.mp4             <- contact / end panel loop
└── tools/
    ├── bake_owner.mjs         <- writes dawn-content.json back into the source
    ├── hash_pass.mjs          <- prints the owner passphrase hash
    ├── build_food_images.py   <- generates the pack shots and range-card art
    └── (python helpers)       <- build_home_clips.py, cut_about_nuggets.py …
```

## Replacing the video

**Opening frame** (the animation inside the “O” of GOOD) is one looping product reel:
`home-clips.mp4` — 1460×1080 (the blob's 935:692 crop of 1920×1080), 25 fps, ~33 s, no audio —
merged from the five product films (Nuggets, Burger Patties, Chapli Kabab, Kofta, Seekh Kabab).
`main.js` plays it in a master `<video id="homeClip">` parked inside `#blobRed` and copies every
frame into the 1200×888 canvas of both blob layers, so the red/cream cross-wipe stays in sync.
`home-clips-poster.jpg` is painted until the video has data; playback pauses whenever the home
panel is off screen and resumes when it comes back.

```bash
python tools/build_home_clips.py "path/to/Opening frame"     # optional: --crf 27
```

The edit list lives in `SEGMENTS` at the top of `tools/build_home_clips.py`: `(film, start, end,
crop)` in playback order. Times sit on verified shot boundaries (scene detection + frame
inspection) 0.02–0.08 s inside the clean footage; the crop picks left / centre / right of the
1920×1080 source (`l` = 0, `c` = 230, `r` = 460 px) so the pack and food stay inside the blob
frame. The script cuts each shot at CRF 10, checks its frame count, then concatenates into the
final H.264 High / yuv420p / faststart file and writes the poster. Note the Kofta source is
corrupt after ~13.8 s (decode errors) — keep its shots before that. Bump `?v=` on the video and
poster URLs in `public/js/main.js` afterwards, or browsers keep the cached file.

**Customer engagement** clips live in `public/assets/video/eng-1..4.mp4` (450×800, no audio).
The three cards rotate through them in `index.html` — card 1 `eng-1,eng-2`, card 2 `eng-3,eng-4`,
card 3 `eng-2,eng-3`, so no two cards ever show the same clip on the same 8-second step. Encode new
ones to match, then bump `?v=` on each `<video src>`.

`end-loop.mp4` (contact panel) and `assets/images/*` are not covered by this.

## Product ranges

The catalogue is **33 products in two ranges**:

| Range | Products | Sub-ranges |
|---|---|---|
| Ready to Cook (`c:0`) | 27 | Nugget Range, Patties Range, Snack Range, Paratha Range, Toppings |
| Ready to Eat (`c:1`) | 6 | Kabab Range |

Every row in `P=[…]` carries `r:'…'` — the sub-range it belongs to. Hovering either of the two
**Ready to Cook / Ready to Eat** tabs at the top of the product-detail panel opens a hover menu
(`#rangeMenu`) that lists that range's sub-ranges with every product under them; clicking one
selects that product. The menu is mouse-only (touch just taps the tab, as before).

The **Our Products** cards are plain click targets: they carry no menu — the panel stays the
original plain cream cards with the flying packs, only with two ranges instead of three. The
detail-panel `#tabs` are both the menu triggers *and* the category switches: clicking a tab
closes the menu and switches the category. The menu lives in `main.js` → `range menu`
(`rmOpen` / `rmClose` / `rmGroups` / `rmBind`) and is styled in `styles.css` → `#rangeMenu`.

Handy rules while editing:

* Renaming a range is just changing `r` on its products — the menu regroups itself on next hover.
* Reordering groups means reordering the rows in `P`, because groups are formed by adjacency.
* Adding a third top-level range means adding a `.pc` card, a `#tabs` button and a third `ART` entry;
  `qa9.mjs` currently asserts exactly two.

## Product images

`public/assets/images/packs/` holds the official pack shots for all 33 products: `<img>.webp`
(cutout on transparent background, trimmed, longest side 1000px) plus an `<img>-t.webp`
thumbnail (longest side 320px). The site references them with `?v=packs-2` — bump that suffix in
`main.js` (5 places) whenever pack files are replaced.

`tools/build_mockup_packs.py` builds the 17 pack shots that came from the official mockup folder:
PNG cutouts are trimmed/resized as-is; white-background mockup sheets are keyed (outer white
flood-filled to transparent, soft shadows kept as semi-transparent alpha) and saved as RGBA
WebP (`python tools/build_mockup_packs.py "path/to/mockup" [slug ...]`, default mockup folder
`D:\DAWN\mockup`). `tools/build_food_images.py` is the earlier builder that produced the
1200×1000 catalogue tiles and photos — kept for reference.

Swapping a pack is just replacing its two `.webp` files in `packs/` (and bumping `packs-N`);
the product's pack-size label (`pk`) lives in `P=[…]` in `main.js`.

## Recipes

The header (and the footer menu) has a **Recipes** entry. It is not one of the seven scroll
panels — it opens a full-screen overlay (`#recipes`) above the site, so the page never moves
while it is open: wheel, arrow keys and drag are short-circuited by `recipesOn()` in `main.js`,
and Escape or the ✕ closes it.

The overlay is a grid of all 45 clips from
<https://www.youtube.com/@DawnFrozenFoodsOfficial/shorts>. Every card links straight to its own
`https://www.youtube.com/shorts/<id>` in a new tab.

| What | Where |
|---|---|
| Clip ids + titles | `SHORTS=[{id,t},…]` in `public/js/main.js` (above the `recipes overlay` comment) |
| Thumbnails | `public/assets/images/shorts/<id>.jpg` — 1280×720, pulled from `i.ytimg.com` |
| Markup | the `#recipes` block near the end of `public/index.html` |
| Styles | `public/css/styles.css` → `#recipes`, `.rc-*` |

To refresh the list after new Shorts are posted, re-scrape the channel, re-download the
thumbnails, then bump the `?v=` on `main.js`.

## Where to edit things

| What | File |
|---|---|
| Product names, sub-ranges (`r`), descriptions, ingredients, bag sizes | `public/js/main.js` – the `P=[...]` list (between `/*owner-data-start*/` and `/*owner-data-end*/`) |
| Which top-level range a product sits in | `c:0` (Ready to Cook) or `c:1` (Ready to Eat) in the same list |
| Range names / card labels | `CATS` in `main.js`, `.pc` / `#tabs` markup in `index.html` |
| Usage tips, weights (900g / 500g), shelf life | `public/index.html` – the `<div class="tbl">` block |
| Colours, fonts, sizes | `public/css/styles.css` (`:root` variables at the top) |
| Page text (brand story, menu, etc.) | `public/index.html` |
| How far the product screen holds while scrolling | `PIN` in `public/js/main.js` |

Note: `assets/images/products/nuggets-*.webp`, `kofta-*.webp` and `samosa.webp` are left over from
an earlier layout and are no longer referenced — safe to delete.

After hand-editing `styles.css` or `main.js`, bump the `?v=` on its `<link>` / `<script>` tag in
`index.html`, otherwise browsers keep serving the cached copy. (`?v=ranges-4` on `main.js`,
`?v=ranges-3` on `styles.css`, `?v=packs-2` on pack images; the engagement videos deliberately
stay on `?v=media-1` — `qa8.mjs` asserts it.)

## Python tools (optional)

```bash
pip install -r tools/requirements.txt          # also needs ffmpeg installed
python tools/build_home_clips.py     "path/to/Opening frame"   # opening-frame reel + poster
python tools/cut_about_nuggets.py    path/to/video.mp4
python tools/build_mockup_packs.py   "path/to/mockup"          # official pack shots from mockups
```
