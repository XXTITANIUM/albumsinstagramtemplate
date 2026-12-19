# Albums Collector Studio

A cross-platform desktop design studio for turning album covers, artist photos, videos and music metadata into polished editorial carousel slides for Instagram — in either **1080 × 1080 (1:1 square)** or **1080 × 1350 (4:5 vertical)** format.

Built with **Electron, React, TypeScript, Tailwind CSS and `html-to-image`**. Everything works offline: fonts are bundled, uploaded images, videos and custom audio tracks are inlined as data URLs, and PNG, MP4 and WebM exports embed the exact typography, text-layer placement, canvas preset and video edits you see in the live preview.

![Albums Collector Studio workspace](docs/screenshots/studio.png)

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/template-gallery.png" alt="Add a slide template gallery" /></td>
    <td width="50%"><img src="docs/screenshots/export-top5.png" alt="Exported Top 5 ranking slide" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Five live-previewed editorial slide templates</sub></td>
    <td align="center"><sub>Preset-sized 1080 × 1350 PNG export with embedded fonts</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/square-preset.png" alt="Square 1080 × 1080 canvas preset" /></td>
    <td width="50%"><img src="docs/screenshots/video-edits.png" alt="Video trimmer and edit controls in the inspector" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Square 1080 × 1080 and Vertical 1080 × 1350 presets</sub></td>
    <td align="center"><sub>Video trimmer, framing, fades, playback modes and custom audio</sub></td>
  </tr>
</table>

---

## Features

- **Five editorial templates**, each with a live thumbnail and an always-mounted export stage sized to the active canvas preset:
  - **Cover / Title** — dark purple-glow backdrop with a huge stacked condensed white headline fitted to the canvas, plus optional dimmed backdrop photo or looping video with its own opacity control.
  - **Single Album Showcase** — centred square cover, blurred oversized cover watermark, optional custom backdrop image or video, album title and accent-coloured artist billing below.
  - **Editorial Release / Portrait** — full-bleed portrait photo or looping video, a small date line with accent bar, a massive two-line white headline and a project-branded footer.
  - **Featured Hero** — full-bleed band photo or looping video with a bottom overlay bar holding a compact cover thumb, artist name, album title, genre/country line, **HYPE** pill and **PROJECTION** score pill.
  - **Top 5 Ranking** — five compact stacked rows with square cover art, accent artist name, album title, metadata and colour-coded hype/projection pills over a faint blurred watermark photo or video, plus a shortlist label and section heading.
- **Canvas presets — Square or Vertical**: switch the whole project between **Square 1080 × 1080** (1:1 feed post) and **Vertical 1080 × 1350** (4:5 carousel) from the toolbar. The live preview, sidebar thumbnails, template gallery, PNG exports and MP4/WebM video exports resize together. Text layers, font sizes, chrome, watermark scale and other non-text overlay geometry are stored in a 1080 × 1350 reference coordinate system and scaled proportionally (Vertical ratio 1, Square ratio 0.8) so layouts stay aligned when the preset changes. The choice round-trips as optional `settings.canvasFormat` (`"square"` or `"vertical"`); Vertical is the implicit default, switching back to Vertical removes the key, and older project files load as Vertical unchanged.
- **Consistent carousel chrome** on every slide: a purple vinyl record mark with stacked brand wordmark top-left, the project name as the top-right kicker with the optional year beneath it, circular prev/next arrows and bottom pagination dots (active white, inactive grey). The kicker follows the **Project name** field live (a trailing year such as `2026` is stripped so it does not duplicate the year line), and leaving **Year** blank hides the year line. In the centre workspace the arrows, dots and all text layers are clickable; chrome scales with the active canvas preset.
- **On-canvas text editing**: click any text layer in the centre workspace preview to select it. The selected layer shows a violet outline with four corner handles, and you can drag it freely anywhere on the active 1080 × 1080 or 1080 × 1350 canvas. Dragging snaps to canvas edges/centre lines and to the edges and centres of other text layers, with cyan alignment guides shown while dragging. Press `Esc` or click empty canvas to deselect. Chrome text (brand wordmark, project kicker, year), template text and Top 5 row text are all selectable and draggable.
- **Selected text inspector**: when a layer is selected, a **Selected text** panel appears at the top of the inspector with editable text content (for text layers whose copy is not generated from metadata), a font-size slider with synced numeric px input, numeric X/Y position inputs, Left/Center/Right alignment buttons, a line-height slider with numeric input, and **Reset Position & Size** to restore that layer's template position, font size, alignment and line height. Composite metadata rows (Featured metadata line and Top 5 row metadata) can be moved and restyled, while their copy continues to come from the album fields. Changes are saved per slide under `textOverrides` in reference 1080 × 1350 coordinates and apply identically (scaled proportionally) to the live preview, thumbnails, template previews, PNG exports and MP4/WebM exports.
- **Live preview** scaled responsively to any window size in the active square 1:1 or vertical 4:5 format, with a bottom status chip showing slide position, template name and canvas size (1080 × 1080 or 1080 × 1350).
- **Contextual inspector** for the selected slide: photo/video dropzones (click-to-browse and drag-and-drop; still images for album artwork), text fields, color-coded hype dropdown, projection slider + numeric input (1–100), watermark toggle/opacity slider for templates that support it, per-slide **Play video with sound** toggle and volume slider when the backdrop is a video, and a collapsible Top 5 repeater (up to five albums). Template fields stay in sync with on-canvas text edits; editing a template field clears that layer's text override while keeping any custom geometry.
- **Photo and video backgrounds**: background, backdrop, editorial photo and Featured hero dropzones accept still images plus **MP4, M4V, WEBM, OGV/OGG or MOV** clips up to 80 MB. Videos loop muted by default in the live preview. When a slide's backdrop is a video, turn on **Play video with sound** in the inspector to unmute that slide in the workspace preview and in MP4/WebM exports (with an optional volume slider); thumbnails, template previews, PNG exports and the export stage stay silent to avoid duplicate audio. PNG exports capture the currently displayed frame; MP4/WebM exports record the video with any edits applied.
- **Video trimmer & edits**: every slide with a video backdrop gets a **Video trimmer & edits** section in the inspector (before a video is added, a short hint under the dropzone points you there). Scrub the timeline with draggable in/out handles (keyboard arrows step 0.1 s, `Shift` 1 s, `Home`/`End` jump to limits) or type numeric **Start**/**End** seconds, with a live **Selected Duration** readout and an export-length preview that updates with playback speed. Edit speed (`0.5x / 1x / 1.5x / 2x`), framing (`Fill / crop` or `Fit`), crop zoom (`100–300%`), pan X/Y (`-50…50%`), fade in/out (0–30 s), playback mode (`Loop`, `Boomerang`, `Freeze frame`), export frame rate (`24 / 30 / 60` fps), original sound toggle/volume and a custom audio upload (MP3/M4A/AAC/OGG/FLAC/WAV up to 24 MB; when **Play video with sound** is on, a custom track replaces the original and loops across the clip; replace or remove it at any time). Edits are stored sparsely under `slide.videoEdit`, apply identically to the edited live preview and video exports, and **Reset** clears them. Untrimmed clips keep the legacy 5-second loop export; once Start/End define an explicit trim, the clip exports its selected range adjusted by speed (for example `0.2s–1.0s` at `0.5x` exports `1.6s`).
- **Slide deck sidebar**: add slides from the template gallery, select, duplicate, delete, drag to reorder, or reorder with the keyboard. Thumbnails re-render live in the active canvas format.
- **Project settings**: brand name, optional year, headline font, body font and accent color (seven presets plus a custom color picker). Choose from six bundled headline families with live `Aa` previews (**Anton**, **Bebas Neue**, **Oswald**, **Archivo Black**, **Playfair Display**, **Space Grotesk**) and four body families (**Inter**, **DM Sans**, **Space Grotesk**, **Oswald**). Every font ships locally via `@fontsource`, so selections apply instantly to the workspace, thumbnails, template gallery, PNG exports and MP4/WebM exports offline, and persist in saved projects and autosave. The default accent is Electric Violet `#6C5CE7`; changing it re-themes the chrome, highlights and hover states. Clear the **Year** field to hide the year from every slide (reloads and saved projects keep it blank). Changing a project-wide setting clears any per-slide text overrides for the chrome layers it owns so the new setting takes effect everywhere.
- **PNG export through Electron**:
  - **Export slide** writes the active slide as `slide-NN.png`.
  - **Export carousel** writes the whole deck in order as `slide-01.png`, `slide-02.png`, …
  - Output always matches the active canvas preset: **1080 × 1080** (1:1 Square) or **1080 × 1350** (4:5 Vertical), with the project's selected headline and body font files embedded as data URLs so exports look identical on any machine.
  - Exports supersample at the display's `devicePixelRatio` (capped at 2×) for crisp text and artwork, then downsample into a fixed preset-sized canvas so every PNG is exactly 1080 × 1080 or 1080 × 1350 on any display.
- **Slide video export through Electron (MP4 or WebM)**:
  - Choose `MP4` or `WebM` with the **Video format** select next to the **Export MP4** / **Export WebM** button in the toolbar; the active slide is written as `slide-NN.mp4` or `slide-NN.webm` (e.g. `slide-01.mp4`).
  - Output is **1080 × 1080** or **1080 × 1350** to match the canvas preset. MP4 is H.264 video + AAC audio in an MP4 container; WebM is VP8/VP9 video + Opus audio in an EBML/WebM container. Untrimmed clips and static slides export **5 seconds at 30 fps** by default; edited clips honour `videoEdit.trimStart`/`trimEnd`, `speed` and the chosen **FPS 24 / 30 / 60**.
  - Static slides hold a crisp clip. Video backdrops are composited under the slide's text, gradients, watermarks and chrome with their real opacity, blur, filter, framing (`Fill / crop` or `Fit`), zoom, pan, fades, speed and playback mode (`Loop`, `Boomerang` or `Freeze frame`), using the same deterministic playback sampler as the edited live preview. When **Play video with sound** is enabled, the slide's original audio or uploaded custom track (looped) is recorded at the selected volume; otherwise a silent audio track keeps the file compatible.
  - Works fully offline for bundled fonts, images and uploaded/data-URL media. Exports are saved through the native save dialog, with a browser download fallback in the web preview.
- **Full carousel video with custom duration**: the toolbar **Carousel video** button opens a small panel to export the whole deck as one continuous `carousel.mp4` or `carousel.webm`. Choose a total duration between `0.5` and `300` seconds (defaults to 5 s per slide and follows slide-count changes until you edit it) and format; duration is split evenly across slides, and each slide's video edits, trims, custom audio and sound toggle apply within its slice. Invalid durations show an inline message and disable export.
- **Project persistence**: Save/Load `.json` files, Copy JSON to the clipboard, start a fresh **New project** (a one-slide blank deck that keeps your year, brand, accent, font choices and canvas preset) or restore the six-slide demo, and automatic local autosave to IndexedDB so closing the app does not lose your work. Saved projects include per-slide `textOverrides`, `videoSound`/`videoVolume`, sparse `videoEdit` (with embedded custom audio) and optional `settings.canvasFormat`; older `version: 1` projects without them keep loading unchanged.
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
| **Toolbar** | Rename the project — the window title and the top-right kicker on every slide update live — see slide count, switch the canvas preset between **Square** (`1080 × 1080`) and **Vertical** (`1080 × 1350`), start a **New project** (blank deck or demo), Save / Load project JSON, Copy JSON, Batch import metadata, Export carousel (PNGs), open **Carousel video** (custom total duration + MP4/WebM), choose the individual slide video format (`MP4` / `WebM`), Export video (`Export MP4` / `Export WebM`), and Export slide (PNG). Export buttons show live progress (`Exporting 3/6`, `Rendering video`) and lock while rendering. Secondary labels collapse to icon buttons with tooltips on narrower windows so controls never overlap. |
| **Left sidebar** | Reorder the deck (drag a card, or focus its select button and use `Alt+↑` / `Alt+↓`), duplicate (`Alt+D`), delete (`Alt+Delete` / `Alt+Backspace`), and edit project-wide Brand name, Year (leave blank to hide the year on slides), Headline font, Body font and Accent color. |
| **Centre workspace** | Live scaled preview of the selected slide at the active preset (`1080 × 1080` square or `1080 × 1350` vertical), responsive via `max-width: 100%`. Click any text layer to select it, drag it to move with snapping alignment guides, or use the round side arrows, bottom dots, or `←` / `→` to move between slides. `Esc` or clicking empty canvas deselects the text layer. |
| **Right inspector** | Edits the selected slide only. When a text layer is selected, a **Selected text** panel appears first for editing its copy (when editable), font size, X/Y, alignment, line height and reset. Below it, template fields edit artwork, billing, metadata, watermarks, the collapsible Top 5 repeater and video controls: **Play video with sound**, volume, and the **Video trimmer & edits** section (Start/End trim inputs and draggable timeline handles, Selected Duration, speed, framing, crop zoom, pan, fades, playback mode, FPS, original/custom audio, Reset). Cover headlines and editorial headlines are one line per row and auto-fit to the active canvas. |
| **Template gallery** | Opened by **Add slide**. Pick one of five templates with a live sample preview at the active canvas preset; double-click a card or press **Add … slide** to append it. New slides inherit the current project settings. |
| **New project dialog** | Opened from **New** in the toolbar. Starts a blank one-slide project (Cover template; keeps Year, Brand name, Accent color, both font choices and the canvas preset) or restores the bundled six-slide demo project. |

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
| Canvas size | `1080 × 1080` (1:1 Square) or `1080 × 1350` (4:5 Vertical) — active canvas preset; text and overlays use the 1080 × 1350 reference layout scaled by `0.8` in Square |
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

- **Canvas:** exports match the active canvas preset — **1080 × 1080** (1:1 Square) or **1080 × 1350** (4:5 Vertical). PNGs render at `pixelRatio: getExportPixelRatio()` (display `window.devicePixelRatio`, clamped to 1–2) and are downsampled into an exact preset-sized `1080 × 1080` or `1080 × 1350` canvas with background `#090A10`. Video exports record natively at the preset dimensions. The live preview, sidebar thumbnails, template gallery and export stage all use the active preset's aspect ratio and stay responsive with CSS `max-width: 100%` / transform scaling.
- **Navigation chrome and static markup:** the workspace preview shows clickable side arrows and bottom pagination dots, while exported PNGs and videos omit them so the exported artwork is clean. Text selection outlines, corner handles and snap guides exist only in the interactive workspace preview. Thumbnails, template gallery previews, the export stage and static slide markup render plain elements — no `<button>` elements, outlines, handles or guides.
- **File names:** every exported PNG is named `slide-NN.png` (`slide-01.png`, `slide-02.png`, …), whether you export one slide or the full carousel. Single-slide videos are named `slide-NN.mp4` or `slide-NN.webm`; the full carousel video is `carousel.mp4` or `carousel.webm`. For the carousel PNG export, choose a destination folder once and all files are written there in deck order.
- **How it works (PNG):** `src/components/ExportStage.tsx` keeps an off-screen render of every slide mounted at the active preset dimensions. `src/lib/export.ts` waits for the selected fonts, images and videos to decode, builds a `@font-face` stylesheet from the bundled woff2 files for the project's headline and body families, calls `html-to-image`'s `toCanvas` at the device pixel ratio, then downsamples the raster into a fixed 1080 × 1080 or 1080 × 1350 canvas before returning the PNG data URL. The Electron main process validates the `data:image/png;base64,` payload and writes the PNG bytes to disk.
- **How it works (MP4 / WebM):** `src/lib/videoExport.ts` first rasterises the slide DOM once into a transparent overlay canvas at the active preset size (with the selected fonts embedded and the solid base + `<video>` filtered out), or a full still canvas for slides without video. Static slides draw that still each frame. For video backdrops it opens a hidden copy of the video (or custom audio track), composites its frames with CSS opacity/filter/transform on top of the slide's base colour, and draws the overlay every frame into a 1080 × 1080 or 1080 × 1350 canvas. Frames follow the shared deterministic playback sampler — trim range, speed, fades, `loop` / `boomerang` / `freeze` mode, `fill` / `fit` framing, zoom and pan. `canvas.captureStream(fps)` plus a WebAudio `MediaStreamDestination` feed `MediaRecorder`: MP4 records H.264 video + AAC audio, WebM records VP8/VP9 video + Opus audio, at the slide's chosen **FPS 24 / 30 / 60** (default 30). A zero-gain oscillator keeps a valid silent audio track unless sound is enabled. Untrimmed video clips and static slides export **5 seconds** by default; an explicit trim exports its selected duration adjusted by speed (`(trimEnd - trimStart) / speed`, at least 0.1 s). When **Play video with sound** is enabled, the original video audio (started at the trim in-point, respecting speed) or an uploaded custom track (looped) is routed through `createMediaElementSource` → gain (`videoVolume`) → destination; otherwise the export is silent. The recorder is stopped without a timeslice so Chromium finalises one clean container (MP4 `ftyp`/`moov`/`moof`/`mfra`; WebM EBML header). The Electron main process validates the `data:video/mp4;base64,` payload (including `ftyp`, `moov` and `mdat` boxes) or the `data:video/webm;base64,` payload (EBML `1A 45 DF A3` magic bytes) before writing the `.mp4` or `.webm` bytes.
- **How it works (carousel video):** `renderCarouselToVideo` opens the hidden media for every slide once, then records one continuous clip at the active preset size. The chosen total duration (0.5–300 s) is divided evenly across the slides and drawn in real time at the highest FPS among the slides (30 fps by default). Each slice draws its slide's static frame or its trimmed/edited video (including loop mode and fades), and each video slide's sound or custom track is routed with gain only during its own slice.
- **Images, videos and audio:** uploaded files are read as data URLs, and the bundled demo artwork is inlined by Vite, so offline previews and exports work without a server. Background, backdrop, editorial photo and Featured hero dropzones also accept looping video (MP4/M4V/WEBM/OGV/OGG/MOV, up to 80 MB); album artwork and cover thumbnails remain still images. Each slide's video is muted by default; when selected, **Play video with sound** (plus the volume slider) unmutes it in the live workspace preview and is honoured by MP4/WebM exports, while thumbnails, template previews, PNG exports and the export stage remain muted. Because PNG is a still format, exporting a slide with a video captures its current frame; **MP4/WebM** records the looping video with any edits applied for 5 seconds or the selected trim range (autoplay rejection safely falls back to muted video with a silent track). Custom audio (MP3/M4A/AAC/OGG/FLAC/WAV, up to 24 MB) is stored inline in `videoEdit.audioDataUrl` and replaces the original video sound whenever **Play video with sound** is enabled. If you reference remote `https://` image or video URLs in project or batch JSON, they must be reachable and CORS-accessible at export time.
- **Limits:** up to 80 slides per project; a single batch import accepts up to 60 albums; a carousel video total duration must be 0.5–300 seconds.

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
    "bodyFont": "Inter",
    "canvasFormat": "square"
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
      "backgroundImage": "data:video/mp4;base64,...",
      "videoSound": true,
      "videoVolume": 0.85,
      "videoEdit": {
        "trimStart": 0.2,
        "trimEnd": 1.0,
        "speed": 0.5,
        "fit": "fit",
        "zoom": 1.2,
        "panX": 10,
        "panY": -8,
        "fadeIn": 0.2,
        "fadeOut": 0.2,
        "loopMode": "boomerang",
        "fps": 24,
        "audioDataUrl": "data:audio/wav;base64,...",
        "audioName": "ambient.wav"
      }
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
- **Every slide type** also accepts the optional `videoSound`, `videoVolume` and `videoEdit` fields described below (plus `textOverrides`).
- `settings.year`: optional text; set it to `""` to hide the year line on slides. A missing `year` field defaults to `2026`, while an explicitly blank value stays blank.
- `settings.canvasFormat`: optional `"square"` or `"vertical"` (the alias `canvas_format` is also accepted). `"square"` switches the project to **1080 × 1080** for the live preview, thumbnails, template gallery and every PNG/MP4/WebM export; `"vertical"` or a missing field uses **1080 × 1350**. Unknown values fall back to `"vertical"`, and because Vertical is the default, saving a vertical project omits the key.
- `settings.headlineFont` and `settings.bodyFont`: optional bundled family names. Missing or unrecognised values fall back to `"Anton"` and `"Inter"`. Headline choices: `Anton`, `Bebas Neue`, `Oswald`, `Archivo Black`, `Playfair Display`, `Space Grotesk`. Body choices: `Inter`, `DM Sans`, `Space Grotesk`, `Oswald`.
- Any slide may set `videoSound: true` (default `false`) and `videoVolume` (`0`–`1`, default `1`) for its video backdrop. The workspace preview and MP4/WebM exports unmute the slide video at that volume; thumbnails, template previews and PNG exports stay silent. Explicit settings round-trip through JSON and autosave; older project files without them keep working unchanged.
- Any slide with a video backdrop may also set `videoEdit` (alias `video_edit`): a sparse object of optional playback/trim edits. Missing fields use their defaults, unknown keys are dropped, and an empty object is omitted when saving; **Reset** in the inspector removes `videoEdit` (including any custom audio). Custom audio only plays while **Play video with sound** is enabled.
- Image and background fields accept image data URLs/`https://` URLs plus video data URLs or video URLs (`.mp4`, `.m4v`, `.webm`, `.mov`, `.ogv`, `.ogg`) for background/backdrop/photo fields. Use `data:video/mp4;base64,…` or a reachable `https://…/clip.mp4` URL. The project name is rendered as the top-right kicker, with a trailing year stripped automatically.

**Per-slide `videoEdit` fields**

| Field | Type / range | Default / notes |
| --- | --- | --- |
| `trimStart` | seconds, `0 … 3600` | `0`. Aliases: `trim_start`, `start`. |
| `trimEnd` | seconds, `0 … 3600` | Full clip duration when absent. Aliases: `trim_end`, `end`. If it is not after `trimStart`, it is nudged to at least `trimStart + 0.1` (clamped at 3600). |
| `speed` | `0.5` \| `1` \| `1.5` \| `2` | `1`. Alias: `playbackSpeed`. |
| `fit` | `"fill"` \| `"fit"` | `"fill"` (crop to cover; `fit` letterboxes). Aliases: `fitMode`, `framing`. |
| `zoom` | `1 … 3` | `1` (crop zoom factor). |
| `panX`, `panY` | `-50 … 50` (%) | `0`. Aliases: `pan_x`/`pan_y`, `offsetX`/`offsetY`. |
| `fadeIn`, `fadeOut` | seconds, `0 … 30` | `0`; applied at the start/end of the exported clip. |
| `loopMode` | `"loop"` \| `"boomerang"` \| `"freeze"` | `"loop"` (restart; `boomerang` ping-pongs; `freeze` plays once and holds the last frame). Aliases: `loop_mode`, `playbackMode`. |
| `fps` | `24` \| `30` \| `60` | `30`; output frame rate for this slide's video export. Aliases: `outputFps`, `frameRate`. |
| `audioDataUrl` | audio data URL, max 45,000,000 characters | Absent = original video audio. An accepted `data:audio/…` (or audio-file URL `.mp3`/`.wav`/`.m4a`/`.aac`/`.ogg`/`.flac`) replaces the original track and loops while **Play video with sound** is on. Aliases: `audio_data_url`, `customAudio`. |
| `audioName` | string, up to 140 characters | Display name for the uploaded custom track; kept only alongside `audioDataUrl`. Aliases: `audio_name`, `audioFileName`. |

The individual-slide export duration rule: an untrimmed video slide (no `trimStart > 0` and no explicit `trimEnd`) keeps the legacy **5-second** export regardless of speed. Once a trim is set, the export runs for `max(0.1, (trimEnd - trimStart) / speed)` seconds — for example `trimStart: 0.2`, `trimEnd: 1.0`, `speed: 0.5` exports `1.6 s`, which is also the readout shown in the inspector. Static slides always export 5 seconds unless recorded as part of a carousel video with its own total duration.

### Per-element `textOverrides`

Every slide accepts an optional `textOverrides` map (the loader also accepts `text_overrides`) keyed by stable layer ID. Each entry is an object with any of these optional fields:

| Field | Type / range | Notes |
| --- | --- | --- |
| `text` | string, up to 600 characters | Editable text layers only. Explicit blank strings are preserved. Composite metadata rows ignore `text` while still honouring geometry overrides. |
| `x` | number, clamped to `-layerWidth + 60 … 1020` | Left edge of the layer box in reference 1080 × 1350 canvas pixels. |
| `y` | number, clamped to `-20 … 1326` | Top edge of the layer box in reference 1080 × 1350 canvas pixels. |
| `fontSize` | number, clamped to `8 … 400` | Font size in reference canvas pixels. |
| `align` | `"left"` \| `"center"` \| `"right"` | Text alignment within the layer box. |
| `lineHeight` | number, clamped to `0.6 … 2.4` | Multiplier. |

All `x`, `y` and `fontSize` values are stored in the **reference 1080 × 1350 coordinate space**, regardless of the active canvas preset. When the Square preset (`1080 × 1080`) is active, rendering scales reference geometry by `0.8`, and edits made on the square canvas are converted back to reference values before saving, so switching between Square and Vertical keeps text layers and overlays proportionally aligned. The clamp ranges in the table are reference pixels.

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
| **Single album slides** | One **Single Album** showcase slide per album (at the active canvas preset), appended to the deck. |
| **Top 5 slides** | Albums are grouped in fives into new Top 5 ranking slides. A batch with more than five albums creates headings such as `TOP 5 ALBUMS · PART 1`, `TOP 5 ALBUMS · PART 2`, … |
| **Replace Top 5** | Replaces the albums inside the selected (or first) Top 5 slide with the first five imported albums. If the project has no Top 5 slide, one is created. |

The import preview validates as you type and reports clear errors before anything is changed.

---

## Project structure

```
electron/
  main.ts                 BrowserWindow, IPC handlers (save PNG/MP4/WebM/project, open project, clipboard), secure navigation
  preload.ts              contextBridge API exposed as window.albumsAPI (savePng, saveMp4, saveVideo, …)
  tsconfig.json           CommonJS build → dist-electron/
src/
  App.tsx                 Project state, selection, autosave, canvas preset, dialogs, export & import orchestration
  main.tsx                React entry + bundled font CSS imports
  index.css               Tailwind layers, tokens, buttons, fields, range sliders, slide chrome utilities
  types/
    project.ts            Project / Slide unions, canvas + video edit types, text-layer override types, settings, batch import types, canvas constants
    electron.d.ts         Typed window.albumsAPI
  lib/
    canvas.ts             Canvas presets (Square 1080×1080 / Vertical 1080×1350), metrics/ratio helpers, format normalisation
    factories.ts          Slide/item factories, duplicateSlide, moveItem, blank project
    textLayers.ts         Stable layer IDs, reference 1080×1350 layout geometry, format-aware resolver, sparse patch/reset/clear helpers
    validate.ts           Project + batch JSON validation and normalisation (canvasFormat, videoEdit, textOverrides)
    media.ts              Video source detection and accepted video formats
    export.ts             html-to-image pipeline, waitForFonts / waitForMedia, file naming, preset-sized downsampling
    videoEdit.ts          Video edit normalisation/clamping, trim ranges, export durations, deterministic playback sampling, fades, transforms, file names
    videoExport.ts        Offline preset-sized MP4/WebM recording (single slide + carousel): overlay raster, live video compositing, WebAudio, trim/speed/loop/fades/FPS/custom audio
    fonts.ts              Collects selected bundled woff2 files into @font-face CSS for export
    typography.ts         Curated headline/body font options, normalisation and CSS stacks
    platform.ts           Electron IPC wrappers with browser-preview fallbacks (including saveVideoFile)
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
    Toolbar.tsx           Project name, canvas preset switch, video format/export, carousel video popover, actions and export progress
    Sidebar.tsx           Reorderable slide deck + project settings
    Workspace.tsx         Responsive active-preset centre preview with clickable chrome and text editing
    Inspector.tsx         Selected-text panel + contextual editor for all five templates
    VideoEditPanel.tsx    Video trimmer & edits panel (trim handles/inputs, speed, framing, fades, loop modes, FPS, audio) for video slides
    TemplatePicker.tsx    Add-slide gallery with live sample previews
    BatchImportModal.tsx  Metadata paste/upload, validation preview and modes
    NewProjectModal.tsx   Blank project / restore demo confirmation dialog
    ExportStage.tsx       Off-screen preset-sized (1080×1080 or 1080×1350) export renderer (PNG, MP4, WebM)
    slides/               SlideCanvas, SlideChrome, TextLayer, 5 template components, shared layers (SlideVideo), fit.ts
    ui/                   Modal, numeric/range fields, ImageDropzone, Toasts
tests/                    Vitest unit + server-rendered slide tests (fixtures/tiny-clip.webm for E2E)
scripts/e2e-smoke.mjs     Playwright-for-Electron end-to-end smoke test
scripts/create-desktop-shortcut.mjs
                          Windows per-user install + desktop shortcut helper (`npm run shortcut`)
build/icon.png            1024 × 1024 app icon used by electron-builder (macOS/Linux) and Electron
build/icon.ico            Multi-resolution Windows app/shortcut icon
docs/screenshots/         README screenshots (workspace, gallery, exports, square preset, video edits)
```

### Electron security

- `contextIsolation: true`, `nodeIntegration: false`, and only a narrow preload API (`savePng`, `savePngSequence`, `saveMp4`, `saveVideo`, `saveProject`, `openProject`, `copyText`) is exposed.
- The renderer has a Content Security Policy in `index.html`: scripts are restricted to the bundle, fonts are `self`/`data:`, images and media allow `self`, `data:`, `blob:` and `https:`, and remote connections are limited to the app origins. Navigation away from the app is blocked; external `http(s)` links open in the system browser via `shell.openExternal`.
- All file writes happen in the main process after a native dialog choice. PNG payloads are validated as `data:image/png;base64,`; video payloads are validated as `data:video/mp4;base64,` (with MP4 `ftyp`/`moov`/`mdat` boxes) or `data:video/webm;base64,` (with EBML magic bytes) before decoding and writing.

---

## Testing

```bash
npm test              # Vitest: 147 unit + rendered-markup tests (13 files)
npm run test:e2e      # end-to-end Electron smoke test (run `npm run build` first)
npm run typecheck     # tsc --noEmit for renderer + electron projects
```

**Unit tests (`tests/`)** cover:

- `canvas.test.ts` — Square `1080 × 1080` / Vertical `1080 × 1350` presets, proportional layout metrics, settings lookup and canvas-format normalisation (missing/unknown defaults to vertical, friendly aliases).
- `style.test.ts` — badge palettes, projection thresholds, hex/rgb colour normalisation, design tokens.
- `utils.test.ts` — headline/brand splitting, slugify, padding, export file names, slide summaries, chrome kicker.
- `media.test.ts` — video data/URL detection and MIME resolution for uploaded background media.
- `factories.test.ts` — slide defaults, Top 5 limits, deep duplication with fresh IDs, `textOverrides` preservation, moveItem, blank/demo project.
- `validate.test.ts` — project normalisation, duplicate IDs, clamping, blank year preservation, error messages, batch JSON shapes/aliases/modes, `settings.canvasFormat` round-trip, per-slide `videoEdit` and `textOverrides` normalisation/clamping/dropping.
- `typography.test.ts` — bundled headline/body font choices, name normalisation and fallback stacks/weights.
- `fit.test.ts` — display-font fallback measurement and headline auto-fit width/height limits.
- `export.test.ts` — 1080 × 1350 reference constants, preset-aware 1080 × 1080 / 1080 × 1350 export dimensions and device-pixel-ratio supersampling (clamped to 1–2×).
- `videoEdit.test.ts` — sparse `videoEdit` normalisation and clamping, aliases, trim-range repair/minimum gap, custom-audio validation, playback defaults, explicit-trim detection and export-duration rules, fade opacity, deterministic loop/boomerang/freeze sampling, framing transform composition, timecodes, slide/carousel file names and patch helpers.
- `videoExport.test.ts` — MP4/WebM file naming (slide and carousel), 5-second/30 fps/bitrate constants, H.264+AAC and VP8/VP9+Opus MIME preference/fallback, per-slide video sound/volume resolution, CSS matrix/transform-origin parsing against the canvas for video compositing.
- `textLayers.test.ts` — stable layer IDs for all five templates and chrome, reference-coordinate layout geometry, proportional scaling for Square (`0.8`), sparse override application/clamping, composite metadata text protection, patch/reset/clear helpers, text mirroring back to template fields and limit helpers.
- `slides.test.tsx` — server-rendered markup for the slide chrome (project-name kicker, optional year, selected font families), all five templates, static vs interactive buttons, hidden navigation chrome for exports, accent/footer highlighting, placeholder covers, muted-by-default video backdrops, badge colours, text-layer override parity between preview and export (selection outline/handles only when interactive, editable layers on every template, no `<button>` elements in static markup), and Square 1080 × 1080 preview/export rendering (including scaled text geometry and static markup with no buttons, outlines, handles or guides).

**E2E (`scripts/e2e-smoke.mjs`)** drives the built app with Playwright's Electron support and isolated throwaway user data. It:

1. Launches the app, confirms bundled Anton/Inter fonts, the six-slide demo project and a toolbar whose controls never overlap or clip.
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
12. Switches the canvas preset to **Square 1080 × 1080** and back to **Vertical 1080 × 1350**, checking the live preview aspect ratio, proportional text-layer geometry (reference layout × 0.8), a square 1080 × 1080 PNG, a square static MP4, preview/thumbnail/gallery sizing, JSON `settings.canvasFormat` (removed when back to Vertical), and that template gallery previews, sidebar thumbnails and the export stage contain no `<button>` elements, selection outlines, handles or guides.
13. Opens the **New project** dialog: starts a blank one-slide project (keeping the year, brand, accent and canvas preset), then restores the bundled six-slide demo project.
14. Renames the project, clears the year, chooses bundled headline/body fonts, uploads a real WebM clip as the Cover backdrop, confirms muted looping preview and **Play video with sound** (while the export stage stays muted), reloads to verify uploaded video, sound settings and fonts persist, and exports a PNG capturing the video frame.
15. Replaces the backdrop with a generated WebM carrying a 440 Hz tone and exercises the full video workflow: drags trim handles and types Start/End (checking Selected Duration and export-length readout), sets speed, framing, crop zoom, pan, fade in/out, each loop mode and FPS 24, uploads and removes custom WAV audio, verifies deterministic edited preview playback, exports trimmed edited MP4 and WebM clips (duration, animation, composited text and audible tail audio), exports 6-slide carousel MP4/WebM with custom total duration, confirms `videoEdit` JSON round-trip, save/load and autosave reload, then resets edits and verifies native playback resumes — with no renderer console errors or uncaught exceptions.

Test artifacts (screenshots and exported QA slides) are written to `.artifacts/e2e/` (gitignored); temporary user-data and export folders are removed automatically.

---

## Privacy

Albums Collector Studio runs locally. It has no accounts, analytics or telemetry, and makes no network requests on its own. Project data stays in local files you choose and in the app's local IndexedDB autosave; remote image or video URLs are fetched only if you add them yourself.

---

## License

MIT © 2026 Albums Collector Studio
