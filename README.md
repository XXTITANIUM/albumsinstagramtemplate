# Albums Collector Studio

A cross-platform desktop design studio for turning album covers, artist photos and music metadata into polished **1080 × 1350 (4:5)** vertical editorial carousel slides for Instagram.

Built with **Electron, React, TypeScript, Tailwind CSS and `html-to-image`**. Everything works offline: fonts are bundled, uploaded images and videos are inlined as data URLs, and PNG and MP4 exports embed the exact typography and text-layer placement you see in the live preview.

![Albums Collector Studio workspace](docs/screenshots/studio.png)

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/template-gallery.png" alt="Add a slide template gallery" /></td>
    <td width="50%"><img src="docs/screenshots/export-top5.png" alt="Exported Top 5 ranking slide" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Five live-previewed vertical slide templates</sub></td>
    <td align="center"><sub>1080 × 1350 PNG export with embedded fonts</sub></td>
  </tr>
</table>

---

## Features

- **Five vertical editorial templates**, each with a live thumbnail and an always-mounted 4:5 (1080 × 1350) export stage:
  - **Cover / Title** — dark purple-glow backdrop with a huge stacked condensed white headline fitted to the vertical canvas, plus optional dimmed backdrop photo or looping video with its own opacity control.
  - **Single Album Showcase** — centred square cover, blurred oversized cover watermark, optional custom backdrop image or video, album title and accent-coloured artist billing below.
  - **Editorial Release / Portrait** — full-bleed portrait photo or looping video, a small date line with accent bar, a massive two-line white headline and a project-branded footer.
  - **Featured Hero** — full-bleed band photo or looping video with a bottom overlay bar holding a compact cover thumb, artist name, album title, genre/country line, **HYPE** pill and **PROJECTION** score pill.
  - **Top 5 Ranking** — five compact stacked rows with square cover art, accent artist name, album title, metadata and colour-coded hype/projection pills over a faint blurred watermark photo or video, plus a shortlist label and section heading.
- **Consistent carousel chrome** on every vertical slide: a purple vinyl record mark with stacked brand wordmark top-left, the project name as the top-right kicker with the optional year beneath it, circular prev/next arrows and bottom pagination dots (active white, inactive grey). The kicker follows the **Project name** field live (a trailing year such as `2026` is stripped so it does not duplicate the year line), and leaving **Year** blank hides the year line. In the centre workspace the arrows, dots and all text layers are clickable.
- **On-canvas text editing**: click any text layer in the centre workspace preview to select it. The selected layer shows a violet outline with four corner handles, and you can drag it freely anywhere on the 1080 × 1350 canvas. Dragging snaps to canvas edges/centre lines and to the edges and centres of other text layers, with cyan alignment guides shown while dragging. Press `Esc` or click empty canvas to deselect. Chrome text (brand wordmark, project kicker, year), template text and Top 5 row text are all selectable and draggable.
- **Selected text inspector**: when a layer is selected, a **Selected text** panel appears at the top of the inspector with editable text content (for text layers whose copy is not generated from metadata), a font-size slider with synced numeric px input, numeric X/Y position inputs, Left/Center/Right alignment buttons, a line-height slider with numeric input, and **Reset Position & Size** to restore that layer's template position, font size, alignment and line height. Composite metadata rows (Featured metadata line and Top 5 row metadata) can be moved and restyled, while their copy continues to come from the album fields. Changes are saved per slide under `textOverrides` and apply identically to the live preview, thumbnails, template previews, PNG exports and MP4 exports.
- **Live preview** scaled responsively to any window size in the vertical 4:5 format, with a bottom status chip showing slide position, template name and canvas size.
- **Contextual inspector** for the selected slide: photo/video dropzones (click-to-browse and drag-and-drop; still images for album artwork), text fields, color-coded hype dropdown, projection slider + numeric input (1–100), watermark toggle/opacity slider for templates that support it, per-slide **Play video with sound** toggle and volume slider when the backdrop is a video, and a collapsible Top 5 repeater (up to five albums). Template fields stay in sync with on-canvas text edits; editing a template field clears that layer's text override while keeping any custom geometry.
- **Photo and video backgrounds**: background, backdrop, editorial photo and Featured hero dropzones accept still images plus **MP4, M4V, WEBM, OGV/OGG or MOV** clips up to 80 MB. Videos loop muted by default in the live preview. When a slide's backdrop is a video, turn on **Play video with sound** in the inspector to unmute that slide in the workspace preview and MP4 exports (with an optional volume slider); thumbnails, template previews and the export stage stay silent to avoid duplicate audio. PNG exports capture the currently displayed frame; MP4 exports record the looping video.
- **Slide deck sidebar**: add slides from the template gallery, select, duplicate, delete, drag to reorder, or reorder with the keyboard. Thumbnails re-render live in the 4:5 portrait format.
- **Project settings**: brand name, optional year, headline font, body font and accent color (seven presets plus a custom color picker). Choose from six bundled headline families with live `Aa` previews (**Anton**, **Bebas Neue**, **Oswald**, **Archivo Black**, **Playfair Display**, **Space Grotesk**) and four body families (**Inter**, **DM Sans**, **Space Grotesk**, **Oswald**). Every font ships locally via `@fontsource`, so selections apply instantly to the workspace, thumbnails, template gallery, PNG exports and MP4 exports offline, and persist in saved projects and autosave. The default accent is Electric Violet `#6C5CE7`; changing it re-themes the chrome, highlights and hover states. Clear the **Year** field to hide the year from every slide (reloads and saved projects keep it blank). Changing a project-wide setting clears any per-slide text overrides for the chrome layers it owns so the new setting takes effect everywhere.
- **PNG export through Electron**:
  - **Export slide** writes the active slide as `slide-NN.png`.
  - **Export carousel** writes the whole deck in order as `slide-01.png`, `slide-02.png`, …
  - Output is always **1080 × 1350** (4:5 vertical Instagram post) with the project's selected headline and body font files embedded as data URLs, so exports look identical on any machine.
  - Exports supersample at the display's `devicePixelRatio` (capped at 2×) for crisp text and artwork, then downsample into a fixed 1080 × 1350 canvas so every PNG is exactly 1080 × 1350 on any display.
- **MP4 export through Electron**:
  - **MP4** (in the toolbar, `aria-label="Export MP4"`) writes the active slide as `slide-NN.mp4`, e.g. `slide-01.mp4`.
  - Output is always **1080 × 1350, 30 fps, 5 seconds**, encoded as H.264 video + AAC audio in an MP4 container; the clip is rendered live, so allow ~5 seconds for recording plus rasterisation.
  - Static slides hold a crisp 5-second still clip. Video backdrops loop live for the full 5 seconds and are composited under the slide's text, gradients, watermarks and chrome with their real opacity, blur, filter and scale. When **Play video with sound** is enabled for the slide, its video audio is recorded at the selected volume; otherwise the MP4 carries a silent AAC track so the file stays broadly compatible.
  - Works fully offline for bundled fonts, images and uploaded/data-URL media. Exports are saved through the native save dialog, with a browser download fallback in the web preview.
- **Project persistence**: Save/Load `.json` files, Copy JSON to the clipboard, start a fresh **New project** (a one-slide blank deck that keeps your year, brand, accent and both font choices) or restore the six-slide demo, and automatic local autosave to IndexedDB so closing the app does not lose your work. Saved projects include per-slide `textOverrides` and load across app versions.
- **Batch metadata import**: paste or upload a JSON array of albums and generate slides in bulk — one Single Album slide per album, grouped Top 5 ranking slides, or replace the albums inside an existing Top 5 slide.
- **Polished studio UI**: dark charcoal base, subtle purple glows, accessible controls, toast notifications, responsive layout, and keyboard shortcuts.

---

## Quick start

**Requirements:** Node.js 20 or newer, npm, and a desktop session (Windows, macOS or Linux).

```bash
npm install
npm run dev
```

`npm run dev` builds the Electron main/preload scripts, starts Vite on `http://127.0.0.1:5173`, and launches Electron against the dev server.

### Production build & launch

```bash
npm run build     # typecheck + Vite renderer build + Electron main/preload compile
npm start         # builds and launches Electron from dist/
```

### Package a desktop app

```bash
npm run package:dir   # unpacked app in release/<platform>-unpacked
npm run package       # installer: NSIS on Windows, DMG on macOS, AppImage on Linux
```

Packaging uses **electron-builder** with the app icon in `build/icon.png` (macOS/Linux and runtime window icon) and `build/icon.ico` (multi-resolution Windows executable and shortcut icon). Build each platform on its own OS (cross-compiling installers is not configured).

### Desktop shortcut (Windows)

```bash
npm run shortcut
```

Creates the packaged app and places an **Albums Collector Studio** shortcut on the current user's desktop with the app icon. The app itself is installed per-user to `%LOCALAPPDATA%\Programs\Albums Collector Studio` (not inside the repository), so the shortcut keeps working after build folders and caches are cleaned. Re-run `npm run shortcut` after updating the project to refresh the installed copy and shortcut.

The helper is `scripts/create-desktop-shortcut.mjs`: it copies `release/win-unpacked` to the per-user Programs folder and writes the `.lnk` with `TargetPath`/`WorkingDirectory` pointing at `Albums Collector Studio.exe` (the shortcut always opens the latest installed build).

> In browsers (`npm run dev:web`) the app still runs as a web preview and falls back to browser downloads, but the full desktop experience — native save/open dialogs, carousel folder export and native clipboard — requires Electron.

---

## Using the studio

| Area | What you can do |
| --- | --- |
| **Toolbar** | Rename the project — the window title and the top-right kicker on every slide update live — see slide count, start a **New project** (blank deck or demo), Save / Load project JSON, Copy JSON, Batch import metadata, Export carousel, MP4, Export slide. Export buttons show live progress (`Exporting 3/6`, `Rendering video`) and lock while rendering. |
| **Left sidebar** | Reorder the deck (drag a card, or focus its select button and use `Alt+↑` / `Alt+↓`), duplicate (`Alt+D`), delete (`Alt+Delete` / `Alt+Backspace`), and edit project-wide Brand name, Year (leave blank to hide the year on slides), Headline font, Body font and Accent color. |
| **Centre workspace** | Live scaled preview of the selected vertical slide at 1080 × 1350 (4:5), responsive via `max-width: 100%`. Click any text layer to select it, drag it to move with snapping alignment guides, or use the round side arrows, bottom dots, or `←` / `→` to move between slides. `Esc` or clicking empty canvas deselects the text layer. |
| **Right inspector** | Edits the selected slide only. When a text layer is selected, a **Selected text** panel appears first for editing its copy (when editable), font size, X/Y, alignment, line height and reset. Below it, template fields edit artwork, billing, metadata, video sound/volume, watermarks and the collapsible Top 5 repeater. Cover headlines and editorial headlines are one line per row and auto-fit to the vertical canvas. |
| **Template gallery** | Opened by **Add slide**. Pick one of five templates with a live 4:5 sample preview; double-click a card or press **Add … slide** to append it. New slides inherit the current project settings. |
| **New project dialog** | Opened from **New** in the toolbar. Starts a blank one-slide project (Cover template; keeps Year, Brand name, Accent color and both font choices) or restores the bundled six-slide demo project. |

Edits update the preview and autosave to this device (IndexedDB `albums-collector-studio`). The first launch opens a six-slide demo project using every template; your autosaved workspace is restored on the next launch.

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+S` / `Cmd+S` | Save project as JSON |
| `←` / `→` | Previous / next slide (when not typing in a field) |
| `Esc` | Deselect the selected text layer, or close an open dialog |
| `Alt+↑` / `Alt+↓` | Move the focused slide card up / down |
| `Alt+D` | Duplicate the focused slide card |
| `Alt+Delete` / `Alt+Backspace` | Delete the focused slide card |
| `Enter` | Select the focused slide card |

---

## Design system

| Token | Value |
| --- | --- |
| Canvas size | `1080 × 1350` (4:5 vertical) |
| Canvas base | `#090A10` / workspace `#07080C` |
| Panel ink | `#0E1018` – `#12141D` |
| Accent default | Electric Violet `#6C5CE7` (also Indigo, Orchid, Hot Pink, Coral, Cyan, Mint or custom) |
| Display font (default) | **Anton** — ultra-condensed uppercase headlines; also Bebas Neue, Oswald, Archivo Black, Playfair Display, Space Grotesk (bundled via `@fontsource/*`) |
| UI/body font (default) | **Inter** — 400–800 weights; also DM Sans, Space Grotesk, Oswald (bundled via `@fontsource/*`) |

**Hype badges**

| Hype | Background | Text |
| --- | --- | --- |
| `VERY LOW` | `#E63946` | `#FFFFFF` |
| `LOW` | `#F4A261` | dark (`#211208`) |
| `MODERATE` | `#E76F51` | dark (`#1C0E08`) |
| `HIGH` | `#34D399` | dark (`#052E22`) |

**Projection badges** — colored by score: **red** below 40 (`#E63946`), **orange** 40–69 (`#F4A261`), **green** 70 and above (`#34D399`).

The accent is exposed as the CSS variable `--accent-rgb` on the app root, so Tailwind utilities such as `text-accent` and inline slide gradients re-theme instantly.

---

## Export details

- **Canvas:** fixed 1080 × 1350 CSS pixels (4:5 vertical), rendered at `pixelRatio: getExportPixelRatio()` (display `window.devicePixelRatio`, clamped to 1–2) and downsampled into an exact 1080 × 1350 PNG with background `#090A10`. The live preview and thumbnails keep the same vertical 4:5 aspect ratio and stay responsive with CSS `max-width: 100%` / transform scaling.
- **Navigation chrome:** workspace and thumbnail previews show the side arrows and bottom pagination dots, but both are omitted from exported PNGs and MP4s so the exported artwork is clean. Text selection outlines, corner handles and snap guides exist only in the interactive workspace preview and never appear in thumbnails or export renders.
- **File names:** every exported PNG is named `slide-NN.png` (`slide-01.png`, `slide-02.png`, …), whether you export one slide or the full carousel; MP4 exports are named `slide-NN.mp4`. For the carousel, choose a destination folder once and all files are written there in deck order.
- **How it works (PNG):** `src/components/ExportStage.tsx` keeps an off-screen 4:5 (1080 × 1350) render of every slide mounted. `src/lib/export.ts` waits for the selected fonts, images and videos to decode, builds a `@font-face` stylesheet from the bundled woff2 files for the project's headline and body families, calls `html-to-image`'s `toCanvas` at the device pixel ratio, then downsamples the raster into a fixed 1080 × 1350 canvas before returning the PNG data URL. The Electron main process validates the `data:image/png;base64,` payload and writes the PNG bytes to disk.
- **How it works (MP4):** `src/lib/videoExport.ts` first rasterises the slide DOM once into a transparent 1080 × 1350 overlay canvas (with the selected fonts embedded and the solid base + `<video>` filtered out), or a full still canvas for slides without video. It opens a hidden looping copy of the backdrop video, composites its frames with CSS opacity/filter/transform on top of the slide's base colour, then draws the overlay every frame into a 1080 × 1350 canvas. `canvas.captureStream(30)` plus a WebAudio `MediaStreamDestination` feed `MediaRecorder` for 5 seconds: silent by default (a zero-gain oscillator keeps a valid silent AAC track), or the video's own audio routed through `createMediaElementSource` → gain (`videoVolume`) → destination when the slide has `videoSound: true`. The recorder is stopped without a timeslice so Chromium finalises one clean MP4 (`ftyp`/`moov`/`moof`/`mfra`); the Electron main process validates the `data:video/mp4;base64,` payload (including `ftyp`, `moov` and `mdat` boxes) before writing the `.mp4` bytes.
- **Images and videos:** uploaded files are read as data URLs, and the bundled demo artwork is inlined by Vite, so offline previews and exports work without a server. Background, backdrop, editorial photo and Featured hero dropzones also accept looping video (MP4/M4V/WEBM/OGV/OGG/MOV, up to 80 MB); album artwork and cover thumbnails remain still images. Each slide's video is muted by default; when selected, **Play video with sound** (plus the volume slider) unmutes it in the live workspace preview and is honoured by MP4 exports, while thumbnails, template previews, PNG exports and the export stage remain muted. Because PNG is a still format, exporting a slide with a video captures its current frame; **MP4** records the looping video for 5 seconds with the selected sound setting (autoplay rejection safely falls back to muted video with a silent track). If you reference remote `https://` image or video URLs in project or batch JSON, they must be reachable and CORS-accessible at export time.
- **Limits:** up to 80 slides per project; a single batch import accepts up to 60 albums.

---

## Project JSON format

Use **Save** to write a project file and **Load** to open it. The loader is forgiving: missing optional fields get sensible defaults, duplicate slide IDs are regenerated, unknown slide types are reported with a clear error, and slide/watermark/projection/text-override values are clamped. `slugify`-based default file names look like `year-in-review-2026.json`.

```json
{
  "version": 1,
  "name": "Year in Review 2026",
  "settings": {
    "year": "2026",
    "brandName": "THE ALBUMS COLLECTOR",
    "accentColor": "#6C5CE7",
    "headlineFont": "Anton",
    "bodyFont": "Inter"
  },
  "slides": [
    {
      "id": "cover-best-rock",
      "type": "cover",
      "headline": "THE BEST\nROCK\nALBUMS\nOF THE YEAR",
      "backgroundImage": "data:image/jpeg;base64,...",
      "watermarkOpacity": 0.26,
      "textOverrides": {
        "headline": { "y": 220, "fontSize": 240 }
      }
    },
    {
      "id": "showcase-american-football",
      "type": "showcase",
      "title": "American Football",
      "artist": "AMERICAN FOOTBALL",
      "coverImage": "data:image/svg+xml;base64,...",
      "watermarkOpacity": 0.16,
      "textOverrides": {
        "title": { "x": 110, "y": 1000, "fontSize": 54, "align": "center", "lineHeight": 1.12 }
      }
    },
    {
      "id": "editorial-out-today",
      "type": "editorial",
      "dateLabel": "WEEK 49 · FRIDAY, DECEMBER 4",
      "headline": "NEW ALBUMS\nOUT TODAY",
      "backgroundImage": "data:image/jpeg;base64,..."
    },
    {
      "id": "featured-lumen-park",
      "type": "featured",
      "artist": "LUMEN PARK",
      "title": "Neon Weather",
      "coverImage": "data:image/svg+xml;base64,...",
      "backgroundImage": "data:image/jpeg;base64,...",
      "genre": "SYNTH ROCK",
      "country": "AUSTRALIA",
      "hype": "HIGH",
      "projection": 88
    },
    {
      "id": "top5-year-end",
      "type": "top5",
      "heading": "TOP 5 ALBUMS",
      "backgroundImage": null,
      "watermarkOpacity": 0.12,
      "textOverrides": {
        "row.0.artist": { "fontSize": 24 },
        "chrome.year": { "align": "center" }
      },
      "items": [
        {
          "id": "album-amber-dunes",
          "artist": "Nora Vale",
          "title": "Amber Dunes",
          "coverImage": "data:image/svg+xml;base64,...",
          "genre": "DREAM POP",
          "country": "USA",
          "hype": "HIGH",
          "projection": 93
        }
      ]
    }
  ]
}
```

**Slide types and fields**

| `type` | Fields |
| --- | --- |
| `cover` | `headline` (newline-separated rows), optional `backgroundImage`, `watermarkOpacity`, `textOverrides` |
| `showcase` | `title`, `artist`, optional `coverImage`, optional `backgroundImage`, `watermarkOpacity`, `textOverrides` |
| `editorial` | `dateLabel`, `headline` (newline-separated rows), optional `backgroundImage`, `textOverrides` |
| `featured` | `artist`, `title`, optional `coverImage` + `backgroundImage`, `genre`, `country`, `hype`, `projection`, `textOverrides` |
| `top5` | `heading` (empty string hides the heading), `items` (up to five albums — same fields as Featured without the hero photo), optional `backgroundImage`, `watermarkOpacity`, `textOverrides` |

- `hype`: `"VERY LOW"`, `"LOW"`, `"MODERATE"` or `"HIGH"` (aliases like `very_low`, `medium` and `mid` are normalised).
- `projection`: integer 1–100. Strings such as `"84%"` are accepted and clamped.
- `watermarkOpacity`: `0` disables the watermark. Template watermarks use a `0.04`–`0.38` slider; the Cover backdrop image has its own `0.04`–`0.5` opacity slider. Both values are applied directly as the rendered opacity, and the loader clamps values to `0`–`0.6`. Without a backdrop photo or video, the Cover slide uses the dark arc-glow background instead.
- `settings.year`: optional text; set it to `""` to hide the year line on slides. A missing `year` field defaults to `2026`, while an explicitly blank value stays blank.
- `settings.headlineFont` and `settings.bodyFont`: optional bundled family names. Missing or unrecognised values fall back to `"Anton"` and `"Inter"`. Headline choices: `Anton`, `Bebas Neue`, `Oswald`, `Archivo Black`, `Playfair Display`, `Space Grotesk`. Body choices: `Inter`, `DM Sans`, `Space Grotesk`, `Oswald`.
- Any slide may set `videoSound: true` (default `false`) and `videoVolume` (`0`–`1`, default `1`) for its video backdrop. The workspace preview and MP4 export unmute the slide video at that volume; thumbnails, template previews and PNG exports stay silent. Explicit settings round-trip through JSON and autosave; older project files without them keep working unchanged.
- Image and background fields accept image data URLs/`https://` URLs plus video data URLs or video URLs (`.mp4`, `.m4v`, `.webm`, `.mov`, `.ogv`, `.ogg`) for background/backdrop/photo fields. Use `data:video/mp4;base64,…` or a reachable `https://…/clip.mp4` URL. The project name is rendered as the top-right kicker, with a trailing year stripped automatically.

### Per-element `textOverrides`

Every slide accepts an optional `textOverrides` map (the loader also accepts `text_overrides`) keyed by stable layer ID. Each entry is an object with any of these optional fields:

| Field | Type / range | Notes |
| --- | --- | --- |
| `text` | string, up to 600 characters | Editable text layers only. Explicit blank strings are preserved. Composite metadata rows ignore `text` while still honouring geometry overrides. |
| `x` | number, clamped to `-layerWidth + 60 … 1020` | Left edge of the layer box in canvas pixels. |
| `y` | number, clamped to `-20 … 1326` | Top edge of the layer box in canvas pixels. |
| `fontSize` | number, clamped to `8 … 400` | Font size in px. |
| `align` | `"left"` \| `"center"` \| `"right"` | Text alignment within the layer box. |
| `lineHeight` | number, clamped to `0.6 … 2.4` | Multiplier. |

Layer IDs:

- **Chrome (all slides):** `chrome.brand`, `chrome.kicker`, `chrome.year`.
- **Cover:** `headline`.
- **Showcase:** `title`, `artist`.
- **Editorial:** `date`, `headline`, `footer`.
- **Featured:** `artist`, `title`, `metadata` (composite; generated from album metadata fields).
- **Top 5:** `shortlist` and `heading` (only when the heading is non-empty), plus `row.N.rank`, `row.N.artist`, `row.N.title`, `row.N.meta` for each row `N` from `0` to `4` (`row.N.meta` is composite).

Overrides are stored sparsely: only values that differ from the template defaults are kept, and an entry is removed entirely once it matches defaults again. **Reset Position & Size** removes only geometry overrides (position, font size, alignment, line height) while keeping edited text. Editing a template field in the inspector clears that layer's `text` override while keeping geometry overrides; changing a project-wide setting clears overrides for the chrome layers it controls. Unknown or malformed layer IDs/keys are dropped on load, at most 80 override entries are kept per slide, and an empty map is omitted when saving.

`Load` expects a project object; if you paste a project file into **Batch import**, it detects that and points you to **Load** instead.

---

## Batch metadata import

Open **Import metadata** in the toolbar, paste JSON (or upload a `.json` file up to 2 MB), preview the parsed albums, choose a mode and import.

```json
[
  {
    "artist": "Nora Vale",
    "title": "Amber Dunes",
    "genre": "DREAM POP",
    "country": "USA",
    "hype": "HIGH",
    "projection": 93,
    "coverImage": "data:image/svg+xml;base64,..."
  }
]
```

**Accepted shapes**

- A bare array of album objects
- `{ "albums": [...] }`, `{ "items": [...] }`, `{ "releases": [...] }` or `{ "metadata": [...] }`
- A single album object, or `{ "album": { ... } }`

Each album requires a title (`title`, `album`, `albumTitle` or `name`) and an artist (`artist`, `band` or `artistName`). Optional fields also accept friendly aliases: `cover_image` / `cover` / `artwork` / `image` / `artworkUrl` for `coverImage`, `background_image` / `photo` / `backdrop` for `backgroundImage`, `style` for genre, `origin` for country, `hypeLevel` for hype, and `score` / `projectionScore` for projection. Defaults: genre `ALTERNATIVE`, country `USA`, hype `MODERATE`, projection `50`.

**Import modes**

| Mode | Result |
| --- | --- |
| **Single album slides** | One 4:5 **Single Album** showcase slide per album, appended to the deck. |
| **Top 5 slides** | Albums are grouped in fives into new Top 5 ranking slides. A batch with more than five albums creates headings such as `TOP 5 ALBUMS · PART 1`, `TOP 5 ALBUMS · PART 2`, … |
| **Replace Top 5** | Replaces the albums inside the selected (or first) Top 5 slide with the first five imported albums. If the project has no Top 5 slide, one is created. |

The import preview validates as you type and reports clear errors before anything is changed.

---

## Project structure

```
electron/
  main.ts                 BrowserWindow, IPC file/clipboard handlers, secure navigation
  preload.ts              contextBridge API exposed as window.albumsAPI
  tsconfig.json           CommonJS build → dist-electron/
src/
  App.tsx                 Project state, selection, autosave, dialogs, export & import orchestration
  main.tsx                React entry + bundled font CSS imports
  index.css               Tailwind layers, tokens, buttons, fields, range sliders, slide chrome utilities
  types/
    project.ts            Project / Slide unions, text-layer override types, settings, batch import types, canvas constants
    electron.d.ts         Typed window.albumsAPI
  lib/
    factories.ts          Slide/item factories, duplicateSlide, moveItem
    textLayers.ts         Stable layer IDs, vertical layout constants, resolver, sparse patch/reset/clear helpers
    validate.ts           Project + batch JSON validation and normalisation (including textOverrides)
    media.ts              Video source detection and accepted video formats
    export.ts             html-to-image pipeline, waitForFonts / waitForMedia, file naming, 1080×1350 downsampling
    videoExport.ts        Offline 1080×1350 MP4 recording: overlay raster, live video compositing, WebAudio, MediaRecorder
    fonts.ts              Collects selected bundled woff2 files into @font-face CSS for export
    typography.ts         Curated headline/body font options, normalisation and CSS stacks
    platform.ts           Electron IPC wrappers with browser-preview fallbacks
    storage.ts            IndexedDB autosave (albums-collector-studio / workspace / current-project)
    style.ts              Accent presets, badge palettes, projection thresholds, template info
    utils.ts              Text splitting, slugify, labels, clamp, cn, chrome kicker
  data/
    demo.ts               Six-slide demo project + template samples
  assets/demo/            Bundled demo artwork (SVGs + JPGs, inlined by Vite)
  hooks/
    useElementSize.ts     ResizeObserver helper for responsive preview scaling
    useFontsReady.ts      Font loading helper for the selected headline/body families
  components/
    Toolbar.tsx           Project name, actions and export progress
    Sidebar.tsx           Reorderable slide deck + project settings
    Workspace.tsx         Responsive 4:5 centre preview with clickable chrome and text editing
    Inspector.tsx         Selected-text panel + contextual editor for all five templates
    TemplatePicker.tsx    Add-slide gallery with live sample previews
    BatchImportModal.tsx  Metadata paste/upload, validation preview and modes
    NewProjectModal.tsx   Blank project / restore demo confirmation dialog
    ExportStage.tsx       Off-screen 4:5 (1080×1350) export renderer (PNG and MP4)
    slides/               SlideCanvas, SlideChrome, TextLayer, 5 template components, shared layers, fit.ts
    ui/                   Modal, numeric/range fields, ImageDropzone, Toasts
tests/                    Vitest unit + server-rendered slide tests (fixtures/tiny-clip.webm for E2E)
scripts/e2e-smoke.mjs     Playwright-for-Electron end-to-end smoke test
scripts/create-desktop-shortcut.mjs
                          Windows per-user install + desktop shortcut helper (`npm run shortcut`)
build/icon.png            1024 × 1024 app icon used by electron-builder (macOS/Linux) and Electron
build/icon.ico            Multi-resolution Windows app/shortcut icon
docs/screenshots/         README screenshots
```

### Electron security

- `contextIsolation: true`, `nodeIntegration: false`, and only a narrow preload API (`savePng`, `savePngSequence`, `saveMp4`, `saveProject`, `openProject`, `copyText`) is exposed.
- The renderer has a Content Security Policy in `index.html`: scripts are restricted to the bundle, fonts are `self`/`data:`, images and media allow `self`, `data:`, `blob:` and `https:`, and remote connections are limited to the app origins. Navigation away from the app is blocked; external `http(s)` links open in the system browser via `shell.openExternal`.
- All file writes happen in the main process after a native dialog choice. PNG payloads are validated as `data:image/png;base64,` and MP4 payloads as `data:video/mp4;base64,` with MP4 `ftyp`/`moov`/`mdat` boxes before decoding and writing.

---

## Testing

```bash
npm test              # Vitest: 115 unit + rendered-markup tests (11 files)
npm run test:e2e      # end-to-end Electron smoke test (run `npm run build` first)
npm run typecheck     # tsc --noEmit for renderer + electron projects
```

**Unit tests (`tests/`)** cover:

- `style.test.ts` — badge palettes, projection thresholds, hex/rgb colour normalisation, design tokens.
- `utils.test.ts` — headline/brand splitting, slugify, padding, export file names, slide summaries, chrome kicker.
- `media.test.ts` — video data/URL detection and MIME resolution for uploaded background media.
- `factories.test.ts` — slide defaults, Top 5 limits, deep duplication with fresh IDs, `textOverrides` preservation, moveItem, demo project.
- `validate.test.ts` — project normalisation, duplicate IDs, clamping, blank year preservation, error messages, batch JSON shapes/aliases/modes, per-slide `textOverrides` normalisation/clamping/dropping.
- `typography.test.ts` — bundled headline/body font choices, name normalisation and fallback stacks/weights.
- `fit.test.ts` — display-font fallback measurement and headline auto-fit width/height limits.
- `export.test.ts` — fixed 1080 × 1350 canvas constants and device-pixel-ratio export supersampling (clamped to 1–2×).
- `videoExport.test.ts` — MP4 file naming, 5-second/30 fps/bitrate constants, H.264+AAC MIME preference/fallback, per-slide video sound/volume resolution, and CSS matrix/transform-origin parsing against the 1080×1350 canvas for video compositing.
- `textLayers.test.ts` — stable layer IDs for all five templates and chrome, vertical layout geometry, sparse override application/clamping, composite metadata text protection, patch/reset/clear helpers, text mirroring back to template fields and limit helpers.
- `slides.test.tsx` — server-rendered markup for the 1080×1350 slide chrome (project-name kicker, optional year, selected font families), all five templates, static vs interactive buttons, hidden navigation chrome for exports, accent/footer highlighting, placeholder covers, muted-by-default video backdrops, badge colours, and text-layer override parity between preview and export (selection outline/handles only when interactive, editable layers on every template, no `<button>` elements in static markup).

**E2E (`scripts/e2e-smoke.mjs`)** drives the built app with Playwright's Electron support and isolated throwaway user data. It:

1. Launches the app, confirms bundled Anton/Inter fonts and the six-slide demo project.
2. Edits the Showcase slide and toggles the watermark.
3. Navigates with arrows, dots and arrow keys.
4. Changes Featured Hero hype/projection and checks the resulting badge colours against thresholds.
5. Edits the Top 5 heading and repeater items; verifies the five-album cap.
6. Adds a slide from the template gallery, drag-reorders cards, then exercises `Alt+↑`, `Alt+D` and `Alt+Delete`.
7. Changes year, brand name and accent color, checking `--accent-rgb` and live preview text.
8. Batch imports invalid JSON, seven Top 5 albums, a Replace Top 5 batch and one Single Album slide.
9. Stubs only the native dialogs and exercises the real Electron IPC pipeline: single slide PNG, a static 5-second 1080 × 1350 MP4 (validated for H.264/AAC tracks, 1080 × 1350 `tkhd`, ~5 s `mvhd` duration, `mfra` finalisation, rendered text and silent audio), eight-slide carousel PNG export (1080 × 1350 dimensions and sequential names), Save/Load/Copy project JSON and `Ctrl+S`.
10. Verifies IndexedDB autosave restores the workspace across an app restart.
11. Selects a text layer on the live canvas (outline + four handles), drags it with snapping guides and verifies snapping/position updates, changes font size, line height, alignment and text content, checks preview/export parity and stored `textOverrides`, then resets geometry, deselects with `Esc` and clicks canvas background, and confirms chrome text layers are selectable/editable.
12. Opens the **New project** dialog: starts a blank one-slide project (keeping the year, brand and accent), then restores the bundled six-slide demo project.
13. Renames the project, clears the year, chooses Playfair Display + DM Sans from the project settings, reloads to verify name/year/fonts persist, and compares PNG exports across two selected headline fonts.
14. Uploads a real WebM clip as the Cover backdrop, confirms muted looping preview and the **Play video with sound** toggle (while the export stage stays muted), reloads to verify the uploaded video and sound setting persist, and verifies the exported PNG contains the video frame at 1080 × 1350.
15. Replaces the backdrop with a generated WebM carrying a 440 Hz tone, exports the video slide as MP4 with sound enabled, verifies the file plays in Chromium at 1080 × 1350 with animated video pixels under the composited slide text plus audible AAC audio spanning the clip, and confirms the renderer produced no console errors or uncaught exceptions.

Test artifacts (screenshots and exported QA slides) are written to `.artifacts/e2e/` (gitignored); temporary user-data and export folders are removed automatically.

---

## Privacy

Albums Collector Studio runs locally. It has no accounts, analytics or telemetry, and makes no network requests on its own. Project data stays in local files you choose and in the app's local IndexedDB autosave; remote image or video URLs are fetched only if you add them yourself.

---

## License

MIT © 2026 Albums Collector Studio
