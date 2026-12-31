# Changelog

## [Unreleased]

## [0.28.2] - 2026-12-31

### Fixed

- Presentation edits could be lost when a slower, older save finished after a
  newer one. `useDeckSync` now saves one snapshot at a time and queues the latest
  edits. Pending edits are saved on unmount; a failed last save gets one more
  attempt on unmount, without automatic retries while mounted.
  **Consumer action:** None for the built-in save. A custom `transport.persist`
  must resolve or reject; give its request a time limit so a stuck save cannot
  block later edits.

## [0.28.1] - 2026-12-30

### Fixed

- **Borders that say `dotted` are drawn dotted, and table borders that say `dashed` or `dotted` are no longer
  solid.** The readers of dark-slide return these words. Nothing to do.
- Editing a text box with a very long run of spaces in the middle of a line no longer holds the page. Nothing to do.

### Changed

- **The notes on `direction` in the types say what each value means,** for builds and for slide transitions: `left` comes from the left edge, `right` from the right edge, `up` from the bottom edge moving up, `down` from the top edge moving down. **Nothing to do:** only the notes changed.

## [0.28.0] - 2026-12-30

### Security

- **An element's `href` is checked before it becomes a link.** `http`, `https`, `mailto`, `tel` and addresses without a scheme are links. Anything else, such as `javascript:`, is drawn without a link, and so is an address with a control character in it or a space in front. The element itself is still drawn, and the inspector says why the link is missing. **To do:** nothing, unless a deck uses another scheme on purpose; that link is no longer clickable.

### Added

- **A shape can hold text.** `ShapeElement` takes `content`, `format` (`plain` by default, or `markdown`) and `style`, the same fields dark-slide writes to pptx. The words are drawn inside the shape, centred both ways unless `style` says otherwise, in the part of the shape PowerPoint uses for text. The inspector has a Label field with its format and typography. **Nothing to do:** a shape without `content` looks as before.
- **Text boxes draw `fill`, `border`, `radius`, `accentBar`, `padding`, `letterSpacing`, `caps`, `spaceBefore`, `spaceAfter` and `bullet`,** the fields dark-slide writes and reads. A text element without them looks as before.
- **Tables draw merged cells** (`colSpan`, `rowSpan`), a border per side with `outer` and `inner` rules, padding, letter spacing, capitals and stated row heights. New type exports: `TableBorders`, `TableRule`.
- **Code elements take `style.fontSize`** in design pixels, which scales with the slide. Without it the size is as before.

### Changed

- **BREAKING: `verticalAlign` works on markdown and HTML text.** The lines of such an element used to spread out over the whole box, so top, middle and bottom looked the same. Now they stand together, at the top unless `verticalAlign` says otherwise, as in the pptx file. **To do:** look at markdown text elements that are taller than their text. If you want the words lower, set `verticalAlign: "middle"` or `"bottom"`; if you want space between the lines, set `spaceBefore` or `spaceAfter`.
- **Text that states a `lineHeight` gets that line height in markdown too.** It was ignored there. **To do:** if a markdown text looks too tight or too loose now, change its `lineHeight`; text without one is unchanged.
- **Table borders replace each other whole,** from table to header or body to row to cell, as in the pptx file. A border set on a cell no longer takes a missing width or colour from the layer behind it. **To do:** give such a border its width and colour.

### Fixed

- **A table fills its box without Tailwind too.** The width came from a Tailwind class only; it is now in this package's stylesheet. Merged cells keep the column widths the table states.
- **A table row given as `{ cells, height }` is read,** with its cells keyed or in order, as dark-slide reads it. Its cells were empty.
- **A blank line in markdown text has the height of a line.**
- **A rotated element keeps its angle during and after a build animation.** It turned upright.

## [0.27.0] - 2026-12-26

### Changed

- **The toolbar's theme-name badge reads the kit's tokens** (`--fancy-surface-muted`, `--fancy-text-soft`, and their `-dark` pairs). It was the last interface colour that stayed fixed. **Nothing to do:** with no token set, it looks exactly as before.

## [0.26.0] - 2026-12-21

### Security

- Patch the cross-spawn development dependency tree for GHSA-ghv9-86vm-4v8m on Windows; the published package is unchanged.

- Patch the Vite development dependency tree for GHSA-p4f5-76q4-ffq7; dev-server only; the published package is unchanged.

### Changed

- **Chrome colours read the kit-wide `--fancy-*` tokens.** Hex colours in this package's own chrome (panels, borders, text, focus and selection) now resolve through react-fancy's semantic roles (`--fancy-surface`, `--fancy-text-muted`, `--fancy-border-dark`, ...) or a `--fancy-p-*` primitive, with the same hex as the fallback. Package-local variables keep working and still win when set. **Nothing to do:** with no token set, every colour is unchanged. Document content, data colours and colours handed to a canvas or editor engine stay literal.
- **The rest of the interface reads the tokens too.** The presenter's text, borders, notes panel and buttons; the viewer's counter and arrows; the selection outline, drop line and active thumbnail; the text element's toolbar; white panels (`--fancy-surface`); and the surround a slide sits on, which now reads `--fancy-surface-muted` in light and `--fancy-p-neutral-950` in dark ahead of Tailwind's palette. `--fs-stage-surface` still wins over both. **Nothing to do:** with no token set, every colour is unchanged.
- **Built-in colour props are react-fancy intents:** Delete / Remove buttons and the unreadable-deck notice are `danger`, Present is `accent`. They paint the same red and violet until a theme sets `--fancy-p-danger-*` or `--fancy-p-accent-*`.
- **Requires react-fancy 6.33.0 or newer** (`>=6.33.0 <7.0.0`, was `>=5.61.1`), the release that added those intents. **To do:** update `@particle-academy/react-fancy` with this package.
- Deck data holds no token: the built-in deck themes, a new shape's stroke, chart presets and table defaults are plain colours, because a deck is saved, exported and read as hex.
- **Palette colour classes read `--fancy-*` tokens.** Each class became the react-fancy semantic role whose default it already was (`--fancy-text-muted`, `--fancy-surface-dark`, ...) or the tier-1 primitive for its step (`--fancy-p-neutral-200`, added in react-fancy). The fallback is the exact colour the class painted. **Nothing to do:** with no token set, nothing changes. Set the tokens to retheme this package along with the rest of the kit.
- Use Vitest, jsdom and a local React createRoot/act test harness; remove testing-library development dependencies without changing assertions or test counts.

- **CI: the lab-certificate gate verifies against the lab's rotated key list.**
  The lab's first signing key is retired: certificates it already issued still
  verify, and nothing new it signs ever can. Consumers do nothing.

- Rebranded the display name to Fancy Dev Kit (README and package description). Package names, the npm scope, URLs and the `fancy-ui` MCP id are unchanged.
- **Docs:** `AGENTS.md` added: the guide to using this package (install, its entries on the Fancy MCP catalog server, API essentials, traps), and it ships in the package. `CONTRIBUTING.md` added for the contributor notes, with `CLAUDE.md` as a symlink to it. The README points to the MCP server and to `AGENTS.md`. No code changed; nothing to do.
- CI: re-pin org third-party allowlist to 2614224

### Fixed

- **A chart on a light slide no longer follows the page around it.** It is drawn with ECharts' default theme unless the element sets `chartTheme`. Before, on a machine set to dark mode it got ECharts' dark theme, light labels on a light slide; and with fancy-echarts 6.4 it would also have taken the host's `--fancy-*` tokens. **This is the one visible change with no token set**, and only on a dark-mode machine. Nothing to do.
- **README:** the Human+ section named bridge tools that do not exist (`deck_add_slide`, `slide_add_element`); it now names the real ones (`slide_add`, `element_add`) and the bridge, `registerSlidesBridge`. It also linked `docs/human-plus.md`, which is not in the repo; it now links `AGENTS.md`.

## [0.25.2] - 2026-11-13

### Changed

- **Releases need a lab-run certificate.** `publish.yml` gains a read-only
  `lab-certificate` job that every publishing job needs: a tag is published only
  when the fancy-labs lab has certified that exact version and commit. Consumers
  do nothing; this changes how releases are cut, not what the package does.

### Fixed

- **The viewer shows keyboard focus.** `SlideViewer`'s root (`.fs-viewer`,
  `tabIndex={0}`, also what `DeckFileView` renders) had no visible focus:
  `styles.css` set `.fs-viewer:focus { outline: none }`, so tabbing to it drew
  nothing (measured in Chromium with real Tab presses at 375, 768 and 1280 px).
  A keyboard focus now draws the kit focus ring, a 2px inset outline in
  `var(--fancy-focus)` (`var(--fancy-focus-dark)` under `.dark` /
  `[data-theme="dark"]`), injected by the component so it holds with or without
  `styles.css`. A mouse click on the viewer still draws no ring. Nothing to do on
  upgrade; set `--fancy-focus` to re-colour it.
- **`PresenterView`'s secondary text is readable** (axe `color-contrast`, lab
  run 601, K31). The status-bar labels (Slide, Elapsed, Clock) were the
  foreground at 40% on the presenter's `#0b1220`, 3.7:1 at 10px; "End of deck"
  (40%) and "No notes for this slide." (35%) were the same kind of thing. All
  now use 60%, at least 4.5:1. Nothing to do on upgrade.

## [0.25.1] - 2026-11-01

### Changed

- **The `@particle-academy/react-fancy` peer range now also accepts 6.x** (`>=5.61.1 <6.0.0` to `>=5.61.1 <7.0.0`). react-fancy 6.0.0 makes `Button` default to `type="button"` instead of submitting an enclosing form (Change Council CC-fancy-0003). Audited for that: its `Button`s (editor toolbar, element inspector, slide rail) are actions and none sits inside a form. No `Button` needed `type="submit"` and no `PromptInput` is used, so the package behaves the same on 5 and 6. On 6 its `Button`s also stop submitting a host form you happen to render it inside. The devDependency moved to `^6.0.0`, so this package's own suite, typecheck and build now run against 6. Widening only adds candidates, so the react-fancy you already have still resolves. **Consumer action:** none on react-fancy 5; on react-fancy 6 it works as-is.

- Test environment: jsdom moved to 30 (devDependency only), dropping the deprecated `whatwg-encoding`. Consumer action: none.

### Security

- Dev-only lockfile update: `vitest` 4.1.11 to 4.1.12, which brings `@vitest/mocker` 4.1.12 (GHSA-qxg6-89mg-rqv8, GHSA-xp26-3454-mjgp). Test tooling only; nothing ships in the package. Consumer action: none.

## [0.25.0] - 2026-10-26

### Added

- **Full screen on `DeckEditor`.** `fullScreen` + `onFullScreenChange`
  (controlled) or `defaultFullScreen` (uncontrolled), plus `fullScreenMode`
  (`"overlay"`, the default, or `"native"`), on `DeckEditor` and
  `DeckEditor.Provider`. The names and behaviour are react-fancy `Editor`'s,
  because it is the same primitive: react-fancy's `useFullScreen`. The editor
  root covers the viewport in place, lifted into the browser top layer where
  the popover API exists, so a transformed or filtered ancestor cannot trap
  it. Nothing remounts, so selection, an open inline text edit and the canvas
  measurement survive. The canvas takes the height left under the toolbar, and
  `"fit"` refits to the wider canvas. Escape leaves, focus goes back to where it
  was, and page scroll is locked meanwhile. The toolbar gains a toggle right
  after the zoom control (`data-fancy-slides-fullscreen-toggle`, plus
  react-fancy's `data-react-fancy-fullscreen-toggle`). `EditorToolbar.FullScreen`
  adds it to a composed toolbar and renders nothing outside a `DeckEditor`.
  `toolbarExtra` stays in the toolbar, so a host's Save / Cancel is still
  reachable in full screen. Toolbar dropdowns open inside the editor while it is
  full screen, not under it. `useDeckEditor()` exposes `fullScreen`,
  `setFullScreen` and `fullScreenTargetProps`; a bespoke composition under
  `DeckEditor.Provider` spreads the last one on the element that should go full
  screen. Full screen is a view state and never calls `onChange`. The editor
  has no `F` shortcut, and this adds none. `F` stays the viewer's / Present
  mode's. **What to do:** nothing. The editor starts out of full screen; the
  only visible change is the new toolbar button.

### Changed

- **The `@particle-academy/react-fancy` peer floor moved from 5.47.0 to
  5.61.1** (`>=5.61.1 <6.0.0`), because full screen is react-fancy's
  `useFullScreen` / `FullScreenProvider` / `FullScreen.Toggle`, and 5.61.1 is
  the first release with the top-layer overlay. Older 5.x has no such export.
  **What to do:** if your app pins react-fancy below 5.61.1, upgrade it within
  5.x. No react-fancy API changed between the two.

## [0.24.0] - 2026-10-26

### Added

- **Canvas zoom on `DeckEditor`.** `zoom` + `onZoomChange` (controlled) or
  `defaultZoom` (uncontrolled), on `DeckEditor` and `DeckEditor.Provider`.
  A `DeckZoom` is `"fit"`, `"fit-width"`, or a scale of the slide's design
  size (`theme.slideWidth`): `1` is 100%, `2` is 200%. At 100% and above the
  slide is drawn at its real size and the canvas scrolls, so a narrow panel
  can still read a 10.5pt title. The toolbar gains a zoom select
  (`data-fancy-slides-zoom-control`); `EditorToolbar.Zoom` adds it to a
  composed toolbar. Inside the editor, Ctrl/Cmd + `=` / `-` step through
  `DECK_ZOOM_STEPS` and Ctrl/Cmd + `0` returns to fit. The canvas carries
  `data-fancy-slides-canvas`, `data-fancy-slides-zoom` and
  `data-fancy-slides-zoom-scale`; `useDeckEditor()` exposes `zoom`,
  `setZoom`, `stepZoom` and `zoomScale`. The canvas is click-focusable
  (`tabIndex={-1}`: out of the tab order, no focus ring), so a click on the
  slide or the canvas puts focus inside the editor and the shortcuts reach
  it. Without that a click left focus on the page, and Ctrl/Cmd + `=` zoomed
  the page instead. The inline text editor still takes its own focus, and
  plain typing there is not intercepted. Zoom is a view state: it never
  calls `onChange`. Dragging and resizing stay exact at every zoom, because
  the slide is laid out at the zoomed width rather than CSS-scaled. The rail
  thumbnails are unchanged. **What to do:** nothing. The default is `"fit"`,
  which draws the slide exactly as before; nothing changes unless you opt in.

### Fixed

- **The area around a slide follows the host's light / dark mode.** The
  `SlideViewer` letterbox (`.fs-viewer`) was painted with the deck's own
  background, so in a dark host a white band surrounded a white slide and the
  slide's edges vanished. The letterbox, and the `DeckEditor` canvas around
  the slide, now use the host surface: zinc-100 (react-fancy's
  `--color-secondary-100`) in light, zinc-950 under `.dark` or
  `[data-theme="dark"]`. The slide keeps the deck's background. Re-point the
  surround with `--fs-stage-surface`. **What to do:** import
  `@particle-academy/fancy-slides/styles.css` if you don't already. The
  dark value is set there. Without it, a `.dark` host still goes dark through
  react-fancy's flipped `--color-secondary-100` (zinc-900), but
  `[data-theme="dark"]` does not. In a light host the letterbox is now
  zinc-100 rather than the deck colour.

## [0.23.0] - 2026-10-26

### Added

- **`onNormalize` on `DeckEditor` / `DeckEditor.Provider`.** Called once per
  deck id, after mount, with the deck `migrateDeck` upgraded, when the deck you
  passed is on an older schema (or has no `version`, as every deck dark-slide
  reads back from a pptx does). It is not an edit. Persist it if you want the
  stamped shape. Leave it out and the editor migrates nothing.

### Fixed

- **Opening a deck no longer calls `onChange`.** The editor stamped the schema
  `version` onto any deck that lacked one and reported that as an edit, once on
  mount and twice under StrictMode. A host could not tell "opened" from
  "edited": it marked a deck dirty, or saved it, the moment it was shown.
  `onChange` now fires only for a change a person or an op made. **What to do:**
  nothing, unless you relied on that first `onChange` to persist the upgraded
  deck. In that case, pass the same handler as `onNormalize`, or call
  `migrateDeck()` yourself when you load the deck.

### Security

- **Dev toolchain only — no runtime change, nothing for consumers to do.** The
  lockfile now resolves `vite` 8.3.5 (was 8.3.0), whose bundled
  `launch-editor` fixes GHSA-587h-7wmj-h5pm (HIGH, `fs.existsSync()` check
  bypassable on Windows), GHSA-698v-4r3x-3vcv (`escapeCmdArgs()` omits `%`
  escaping on Windows) and GHSA-r825-w8mm-5pxw (editor CLI flag
  misinterpretation). `vite` is only reached through the test/dev toolchain
  and the published package does not ship our lockfile, so the exposure was
  this repo's own dev server.

## [0.22.0] — 2026-10-19

### Added

- **`DeckFileView`**: a .pptx in fancy-code's `FileViewer`. Register it once at
  app start, `registerOfficeViewer("pptx", DeckFileView, { read: (b) => new
  PptxReader().read(b) })`, and `FileViewer` shows the deck in the framed
  `SlideViewer`, from the deck your server read (preferred) or by reading the
  file in the browser. A document that is not a deck says so instead of
  drawing an empty frame. No new dependency: the props match fancy-code's
  without importing it.

## [0.21.1] — 2026-10-19

### Fixed

- **A slide fits its viewer's box, height included.** It fitted the box's width
  and the WINDOW's height (`100vh`), so in a wide, short viewer (a docs example,
  a card) the slide ran out of the bottom and showed as a blank strip. It now
  fits whichever of the box's width or height runs out first.

## [0.21.0] — 2026-10-19

### Added

- **Click zones**: in `SlideViewer` a click on the left third of the slide goes
  back and a click anywhere else goes forward, as in a book. It used to go
  forward only, wherever you clicked. Previous and next buttons sit at the
  edges, hidden until the viewer is hovered (always shown on touch screens),
  with `data-fancy-slides-prev` / `data-fancy-slides-next` handles.

### Changed

- **BREAKING (look, not API): `SlideViewer` shows the deck in react-fancy's
  `FauxClient` device frame**, with a zoom bar and a full-screen button that
  stay out of sight until the frame is hovered. A slide shrunk to fit a panel
  could not be read and there was no way to look closer. `F` now puts the frame
  in full screen, so the controls come with it. `frameProps` reaches the frame
  (`variant`, a controlled `zoom`, `onFullscreenChange`). Zoom magnifies the
  slide itself and scrolls it inside the frame; the counter and the previous /
  next buttons stay where they are.
  **What to do:** nothing if you want the frame. To keep the bare viewer, pass
  `frame={false}`.
- **Requires react-fancy 5.47.0 or later** (peer `>=5.47.0 <6.0.0`, was `>=3`),
  for the frame. Every react-fancy 5.x consumer only needs to be on a current
  5.x.

## [0.20.2] — 2026-10-19

### Fixed

- **Every category label shows, and values sit above their bar**, as the
  exported deck prints them. ECharts hid category labels it guessed would
  collide (half the depots vanished from a four-bar chart) and put a bar's
  value inside it. Defaults only: an axis or label that sets its own
  `interval` or `position` keeps it.

## [0.20.1] — 2026-10-19

### Fixed

- **A chart lays out as a slide chart.** ECharts' default grid keeps about 60px
  above and below the plot, so a chart in a small frame was left a sliver of
  plot with its axis labels piled on each other; and the dark theme painted its
  own background where PowerPoint shows the slide. A chart now defaults to a
  tight grid that contains its labels (room kept for a title or legend) and a
  transparent background. **What to do: nothing**; an option that sets `grid`
  or `backgroundColor` keeps its own.

## [0.20.0] — 2026-10-19

### Changed

- **Text is set at PowerPoint's single spacing (1.2) and runs past its box**,
  as it does in PowerPoint and LibreOffice. It stood at 1.4 and was clipped at
  its box, so the viewer drew every text box taller than the exported deck and
  hid lines the file shows. **What to do:** nothing, unless a deck depended on
  the taller default; set `style.lineHeight: 1.4` on those text elements.
- **Theme faces get a generic fallback** (`fontStack()`): a face the browser
  does not have fell back to its default SERIF, so a Poppins or Inter deck drew
  its titles in Times. Now it falls back to the system sans (monospace for
  code), as PowerPoint and LibreOffice substitute.

### Fixed

- **A chart fills its frame.** fancy-echarts' 400px default height won, so
  every chart ran out of a smaller frame and its axis was cut off.

## [0.19.0] — 2026-10-19

### Added

- **Tables draw the way dark-slide writes them.** `TableElement` gains `style`
  (`header`, `stripe`, `body` bands and table-wide keys), columns take `width`
  and style keys, and a cell may be a `TableCell` object (`{text, fill, color,
  bold, italic, underline, align, anchor, fontSize, fontFamily, borders}`). The
  look resolves exactly as dark-slide's `TableResolver` does (cell > row >
  column > band > table > theme > default; `false` means off), with the same
  defaults: a header band in the theme accent, body text in the theme text
  colour, a stripe from the theme surface, and a light rule round every cell.
  Sizes are design pixels and scale with the slide like text. New types:
  `TableColumn`, `TableCell`, `TableCellStyle`, `TableStyle`.

### Fixed

- **A table no longer sits in a scroll box.** It was drawn inside
  `overflow: auto`, so on a slide (which cannot scroll) the last row hid behind
  a scrollbar; it now fits its frame. A cell given as an object used to print
  as raw JSON; it prints its text.
- **What to do: nothing**, unless you relied on tables taking react-fancy's
  default look: a table with no `style` now takes the theme's colours, as the
  same deck does in PowerPoint.

## [0.18.0] — 2026-10-07

### Added

- **A dev-time warning when a chart element's `option` declares nothing to plot.**
  `option` goes to ECharts verbatim, and ECharts draws an EMPTY CANVAS at the full
  size of the element for an option it cannot make a chart from -- no exception,
  nothing in the console. The same silent shape as a table row matching no column
  (#14): the surface renders, the data does not, and nothing says which.

  Once per element rather than once per render, since React re-renders the same
  element and a repeating warning is one people filter out. A `dataset` with no
  explicit `series` is a legitimate ECharts shape and is NOT warned about.

  The other half shipped in `dark-slide` 0.12.0 / 0.10.0 / 0.5.0, whose published
  deck schema now describes the chart `option` surface -- including what an option
  the pptx writer cannot translate becomes.

## [0.17.0] — 2026-10-07

### Changed

- **A table row given as an ARRAY is now read in COLUMN ORDER, so the shape an
  author guesses renders instead of silently rendering nothing.**
  `rows: [["Starter", "$49"]]` means `[{ plan: "Starter", price: "$49" }]` given
  columns `[{ key: "plan" }, { key: "price" }]`.

  `TableHost` read a cell as `row?.[c.key]`, so the contract was rows as OBJECTS
  keyed by each column's `key` -- and nothing published said so. The natural guess
  from a bare column list is a positional row, and that guess failed in the worst
  available way: every cell `undefined`, every cell rendered blank, and the table
  STILL DRAWN AT THE RIGHT SIZE, because the geometry comes from `columns` and
  `rows.length` rather than from any cell. No exception, nothing in the console. It
  reached a customer as "the table rows were empty" and read as a renderer bug
  rather than a malformed deck -- and it is intermittent, because an agent author
  lands on the keyed form some of the time.

  **Nothing a consumer did stops working**: a keyed row is unchanged, and an array
  row rendered a full-size grid of blank cells before. Surplus values past the last
  column are dropped; columns past the last value stay empty, exactly as a missing
  key does. Reported as #14 -- not #12, which was a CRASH on absent
  `columns`/`rows`; here both are present and well-formed.

  The matching rule ships in all three `dark-slide` writer engines (0.11.0 / 0.9.0 /
  0.4.0, which also publish the item shape in the deck schema) and is pinned
  cross-language by `fancy-conformance` 0.34.0 rows 0029–0033.

- **A column with no `label` now shows its `key` in the header** rather than a blank
  cell, which is how `dark-slide`'s writer has always resolved it and what its
  published schema now states. `label` is optional on `TableColumn` accordingly.

### Added

- **`tableCells`, `tableRowsAsRecords` and `unreadableTableRows` are exported.** One
  reading of a row, shared by the renderer, the inspector and any consumer drawing
  its own table -- two readings is how a deck renders one way and edits another. The
  inspector now reads rows through it, so editing a positionally-authored table
  saves it back in the canonical keyed form instead of writing a cell the renderer
  does not look at.

- **A dev-time warning for the one shape no rule can rescue: an OBJECT row that
  matches no column key** (a mis-cased or renamed key). It fails the same silent
  way, full-size grid and every cell empty, and nothing can infer which column it
  meant. Once per element, not once per render. `dark-slide`'s `Agent.validate()`
  reports the same row on the writer side, where an agent can act on it.

### Fixed

- **`CHANGELOG.md` is now in the published tarball.** `files` did not whitelist it, so npm never shipped it — and this package puts breaking changes in MINOR releases and tells you in the README to read the entry before taking one. The instruction existed for the author, who has the file, and not for the consumer, who is the only one being instructed. Nothing for you to do; the file simply arrives from this release on.
- Dropped `docs` from `files`: it was declared and never existed, so the package claimed to ship it and did not.

### Security

- `source-map-js` is pinned forward to `^1.2.2` via `overrides`. Versions up to
  1.2.1 allow an event-loop denial of service through indexed source-map section
  offsets, and it arrives here transitively through the build toolchain.
  **Nothing for a consumer to do, and no runtime change**: an npm package does
  not ship a lockfile, so this governs builds OF this repo, not anything
  installed FROM it. Recorded rather than left silent because the override it
  sits beside — `shell-quote` `^1.9.0`, added for an earlier advisory — was
  carried with no note of why, and had drifted back inside the vulnerable range
  before anyone looked.

## [0.16.2] — 2026-09-13

### Fixed

- **A `rounded-rect`'s `radius` is drawn in design pixels, as documented.** The
  shape renders into a 0..100 viewBox stretched to its box, and the corner was
  drawn as `rx = ry = radius` in those units, so `radius` was really a
  PERCENTAGE of the box on each axis: `8` on a wide box drew a long, flat
  elliptical corner, and the same value rounded differently on every box size.
  The type said "px", and `@particle-academy/dark-slide` writes it to pptx as
  pixels, so a deck rounded one way in the preview and another in PowerPoint.

  It is now `radius` design pixels (default 8) on both axes, capped at half the
  shorter side, which is where PowerPoint's `roundRect` stops. The type comment
  no longer claims a plain `rect` takes a radius; it never did.

  `ShapeElementRenderer` takes an optional `slideHeightPx` (the `Slide` passes
  it); without one it uses `theme.aspectRatio`.

  **Upgrade and check any rounded rectangle you tuned by eye:** its corners were
  a share of the box and are now a fixed length.

## [0.16.1] — 2026-08-07

### Fixed

- **The optional `fancy-echarts` peer excluded `fancy-echarts@6`.** The range
  was `^3.0.0 || ^4.0.0 || ^5.0.0` — an enumerated caret list, which locks the
  major. When `fancy-echarts` shipped 6.0.0 with the kit 0.5 floors, installing
  the two together failed to resolve.

  It is now `>=3`, matching how every other first-party sibling is declared
  here. A caret on a sibling means each new sibling major reads to the resolver
  as a **conflict** rather than an upgrade — and nothing reports it, because a
  resolver quietly choosing an older version looks exactly like success.

  **What you must do:** nothing. Widening only adds candidates, so whatever you
  have installed still resolves.

## [0.16.0] — 2026-08-07

### Changed

- **BREAKING — Node 22 is now declared as the floor.** `engines.node` is `>=22`, where this package previously declared **nothing at all**.

  Declaring nothing was not the same as supporting old Node: a consumer on 18 installed cleanly and found out at runtime.

  **What you must do:** on Node 22 or newer, nothing. Note npm only *warns* on an `engines` mismatch while **pnpm fails the install**, so this surfaces differently depending on your package manager. Node 18 is end-of-life and 20 is maintenance-only.

- **BREAKING — React 18 is no longer supported.** `peerDependencies.react` / `react-dom` are now `^19.0.0`.

  **What you must do:** on React 19, nothing. On React 18, stay on the previous release, or upgrade your app to 19 first.

  React 18 support was a claim nothing tested — every build and test in this package ran against 19, so the 18 half of the old range was never executed. An untested compatibility claim is worse than an absent one, because it reads as support.

### Why

These are the kit 0.5 platform floors, applied across every package at once so a consumer never has to resolve a mix. **No API changed, nothing was removed, nothing was renamed** — only what the package requires.

## [0.15.5] — 2026-07-29

### Fixed

- **A `table` element missing `columns` or `rows` crashed the whole deck.**
  `TableHost` mapped over both unconditionally, so
  `Cannot read properties of undefined (reading 'map')` was thrown *during
  render* — which means it was not contained by the element. It unmounted
  whatever the consumer wrapped `SlideViewer` in, and the error named none of the
  responsible code.

  Both fields are REQUIRED on `TableElement` and remain so; the type is a
  compile-time contract and this element also arrives as plain JSON — from
  storage, from an API, and above all from an **agent** authoring slides over the
  MCP bridge. `{ type: "table" }` with no `columns` is a predictable agent
  output, not an exotic one. A malformed element now degrades to blank instead of
  taking down the deck, and a table with no columns renders nothing rather than an
  empty bordered frame that reads as a styling bug.

  **No action needed** — well-formed tables are unaffected.

  Seven tests cover missing, null and wrong-typed `columns`/`rows`, a null row,
  and a well-formed table as the counter-case. Six of them fail against the
  previous release.

  Reported as #12.

## [0.15.4] — 2026-07-29

### Fixed

- **`fancy-echarts` and `fancy-code` were REQUIRED peers, so every consumer
  installed the chart engine and the code editor whether or not their slides used
  them.** The package had no `peerDependenciesMeta` at all, and npm 7+
  auto-installs required peers. A bare `npm i @particle-academy/fancy-slides`
  pulled `echarts` 6.1.0, `fancy-echarts` and `fancy-code` — **122 MB of
  `node_modules`**, measured, against zero after this change.

  Both are now marked `optional`, which is what the source already assumed: they
  load through guarded dynamic imports in `chart-host` / `code-host` /
  `CodeInput`, each wrapped in `try/catch` and falling back to a `PeerMissing`
  placeholder. Those files even carry the comment "fancy-echarts is an OPTIONAL
  peer". The implementation was right and only the manifest disagreed — the
  sibling packages that declare the same peer (`fancy-inertia`,
  `agent-integrations`) already marked it optional, making this one the outlier.

  **What you may need to DO.** If your decks contain `chart` or `code` elements
  and you were relying on the automatic peer install, add the peer explicitly:

  ```
  npm i @particle-academy/fancy-echarts   # chart elements
  npm i @particle-academy/fancy-code      # code elements
  ```

  Nothing crashes if you don't: the element renders a placeholder naming the
  package to install. Everyone else gets a much smaller install and no action.

  `react-fancy`, `react` and `react-dom` stay required — the base components
  import them statically.

  Reported as #13.

### Security

- **Dev tree pulled a vulnerable `echarts`** (GHSA-fgmj-fm8m-jvvx, XSS, medium;
  patched in 6.1.0). The `@particle-academy/fancy-echarts` **devDependency** was
  pinned `^4.0.0`, which resolves to fancy-echarts 4.0.1 and drags in
  `echarts@5.6.0` — while fancy-echarts 5.0.0 had already moved to the patched
  `echarts ^6.1.0`. The stale pin was the whole cause, so the fix is the pin, not
  an override: it now reads `^5.0.0` and the tree resolves `echarts@6.1.0`.

  **No action needed, and nothing shipped was affected** — this is a
  `devDependency`, so it never reached a published tarball or a consumer's tree.
  It is worth fixing anyway: it is what this package builds and tests against.

  The `peerDependencies` range still accepts `fancy-echarts ^3 || ^4 || ^5`, and
  that is deliberate — narrowing it would break installs without protecting
  anyone, since `echarts` is the consumer's own dependency to choose. If you
  supply fancy-echarts 3 or 4, supply `echarts >= 6.1.0` with it.

## [0.15.3] — 2026-07-28

### Changed

- Widened the `@particle-academy/fancy-code` requirement from `^0.4.0 || ^0.5.0` to `>=0.4 <2.0`, so a
  sibling minor release is an upgrade and not a resolver conflict. **No action
  needed** — widening a range only adds candidates; the version you have today
  still resolves.

  A caret on a `0.x` range locks the MINOR, so this pinned a sibling at
  whatever it happened to be on the day it was written, and each sibling
  release then read as a conflict to the resolver rather than an upgrade.
  Nothing here was using an API the newer minors removed — the range was the
  whole problem.

  This one was **already blocking**: the sibling had shipped past the cap,
  so installing the two together resolved to an old copy or refused
  outright. Nothing reported it, because a resolver quietly picking an older
  version looks exactly like success.

## 0.15.0 — 2026-06-16

### Added
- **Composable `DeckEditor` — compound parts sharing one controller** (#11,
  filed from Decksmith). The editor's full chrome is now a thin default layout
  over a shared controller, so you can compose a bespoke editor from the parts —
  reposition panels, drop an app panel *beside* them, restyle each — without
  re-implementing selection / ops / drag glue.
  - `DeckEditor.Provider` (`DeckEditorProvider`) runs the controller (op surface,
    slide + element selection, insert handlers, toolbar action surface) and
    provides it via context.
  - `useDeckEditor()` reads that controller from any panel of your own (throws a
    clear error outside the provider, mirroring `EditorToolbar`'s slot guard).
  - Slot parts `DeckEditor.Toolbar` / `.Rail` / `.Canvas` / `.Inspector` /
    `.Notes` each read the shared controller and accept `className` / `style`;
    new `DeckEditor.StatusBar` summarizes slide + selection (or takes a
    render-prop for a bespoke bar).
  - **Backward compatible:** `<DeckEditor>`'s public API, DOM, and classes are
    unchanged — it now composes the same slots internally.

## 0.14.2 — 2026-06-14

### Fixed
- **TextElement preview collapsed single newlines** (#10) — the static
  (non-build) markdown/html render path handed the whole multi-line `content`
  to react-fancy's `ContentRenderer`, where CommonMark folds a lone `"\n"` into
  a soft break (a space), collapsing bullet lists and "label + description"
  blocks onto one wrapped line. The path now renders line-by-line (new
  `textBlocks` helper, mirroring the by-paragraph reveal path), so a single
  `"\n"` is a hard break — matching the canonical line-based model
  (`splitParagraphs`, `normalizeSlideMarkdown`) and the dark-slide pptx export.
  Zero change to `ContentRenderer`. First vitest coverage for the package.

## 0.14.0 — 2026-06-09

Two "felt-while-using" follow-ups surfaced by Decksmith's adoption of the 0.13 API.

### Added
- **Strict-mode `reduce` / `reduceDeck`** (#8, twin of dark-slide #8) — pass
  `reduce(deck, op, { onMissing: "throw" })` to throw an `Error` naming the
  missing slide/element instead of silently returning the deck unchanged. The
  default stays `"skip"` (resilient replay); strict mode gives agent/MCP tool
  paths a correctable signal. New `ReduceOptions` export.

### Changed
- **`useDeckSync` — `transport.subscribe` now coexists with `persistUrl`** (#8).
  `DeckSyncTransport.persist` is now optional: provide only `subscribe` and the
  built-in `persistUrl` PUT (CSRF + headers + status mapping) still runs, so a
  Laravel + Echo consumer drops to a one-line subscribe instead of
  re-implementing persist. Backward-compatible — an explicit `transport.persist`
  still wins.

## 0.13.0 — 2026-06-08

The "one deck contract, two languages" release — resolving the whole open
issue set with the sibling `dark-slide` PHP package (Decksmith's asks).

### Changed (breaking)
- **Canonical `DeckOp` vocabulary.** Ops are now flat, language-neutral objects
  discriminated by a dotted `op` string (`slide.add`, `element.update`, …) with
  `slideId`/`elementId` everywhere — replacing the old `kind`-flavored ops. This
  is the contract `dark-slide`'s `Reducer`/`Differ` mirror byte-for-byte, so a
  server-authoritative host runs **one** reducer. `reduceDeck`, `useDeckState`,
  and `DeckEditor.onOp` all speak it.
  - **Migration:** `mapLegacyOp(oldOp)` converts a stored/streamed `kind`-op
    forward. `deckOpSchema()` is the JSON Schema of record.

### Added
- **`useDeckSync`** — the live-editing glue in one hook: controlled deck state,
  debounced full-deck persist, optional op-channel subscribe + replay, and a
  `'idle' | 'saving' | 'agent-active' | 'error'` status. Laravel default via
  `persistUrl`, or bring a `transport` for any stack. (FS #2)
- **`DeckEditor` / `useDeckState` `idStrategy`** — `'client'` (default) |
  `'optimistic'` | `'server'`; the latter two mint provisional `tmp_…` ids for
  collaborative/agent reconciliation. (FS #4)
- **Schema versioning on load** — `<DeckEditor>` runs `migrateDeck(value)` on
  mount and emits a normalized `onChange`; `registerDeckMigration(toVersion, fn)`
  registers consumer migrations. (FS #3)
- **Compositional toolbar** — `renderToolbar(api)` + `EditorToolbar.Title` /
  `.Insert` / `.InsertButton` / `.Themes` / `.Trailing` slots; `EditorToolbar`'s
  prop-driven mode is unchanged. (FS #5)
- **`themes` prop** on `DeckEditor` / `EditorToolbar` — merge user-authored
  themes into the picker. (FS #6)
- **`registerShortcut(combo, handler)` + `activeKeymap()`** on `useSlideKeyboard`
  — add `Mod+S` / `Cmd+K` / `/` shortcuts without forking. (FS #7)
- **`Slide.narration`** — plain-text narration script for AI-narrated decks
  (TTS reads `narration`, presenter view shows `notes`). (DS #7)

## 0.12.0 — 2026-05-31

### Changed
- **`DeckEditor`'s `toolbarExtra` now renders in the toolbar** (trailing edge,
  left of Present) instead of below the editor — matching its documentation.
  Lets a host inject custom toolbar actions (e.g. an export-engine picker)
  without forking the component. Threaded through to `EditorToolbar` via a new
  `toolbarExtra` prop.

### Added
- **Inspector code element edits in a live code editor.** The Code field now
  embeds the fancy-code `CodeEditor` (lazy-loaded like the slide renderer, with
  a textarea fallback when fancy-code isn't installed) instead of a plain
  textarea, and the Language field is a `Select` of common languages.

## 0.11.0 — 2026-05-30

### Changed
- **`@particle-academy/fancy-code` and `@particle-academy/fancy-echarts` are now
  required peer dependencies** (previously optional). The code and chart
  elements need them to render, so consumers should install them alongside
  fancy-slides. The registry's guarded dynamic imports remain as a safety net —
  a consumer still missing a peer degrades to a small placeholder instead of a
  build break — but they're no longer advertised as optional.

> Toolbar/inspector dropdowns that appeared "stuck" (menu mounted but parked
> off-screen) were a `react-fancy` popover-positioning race — the measurement
> ran on `requestAnimationFrame`, which fires after the menu's late mount (or
> never, in a backgrounded tab). Fixed in `@particle-academy/react-fancy@3.4.3`
> by measuring on a passive effect instead. **Update react-fancy to 3.4.3+
> alongside this release** (3.4.2 has a regression — skip it).

## 0.10.0 — 2026-05-29

### Added — stream a full presentation in / out
- **`deck_set` op** — a new `DeckOp` (+ `DeckStateApi.setDeck`) that replaces the
  entire deck atomically, so a host or agent can stream a full presentation IN
  in one step instead of reconstructing it from N granular ops. The prior deck
  is what an undo entry snapshots.
- **Serialization helpers** — `serializeDeck(deck, pretty?)`, `parseDeck(json)`,
  `validateDeck(deck)` (forgiving structural check → `{ ok, errors }`), and
  `migrateDeck(deck)` (forward-migration shim keyed on `Deck.version` /
  `SCHEMA_VERSION`). `parseDeck` migrates + validates and throws a descriptive
  error on malformed input. Streaming OUT stays `value` / `onChange` (or
  `serializeDeck`); streaming IN is `parseDeck` → `value`, or the `deck_set` op.

The companion `deck_set` MCP tool ships in `agent-integrations` so agents have
the same full-state import the human editor has.

## 0.9.0 — 2026-05-29

### Added — represent + edit a fuller deck (pptx round-trip)
The editor already renders + edits everything `dark-slide`'s `PptxReader`
extracts (text / image / shape / table + geometry, z-order, rotation,
background, notes). This release rounds out the schema for richer decks:
- **Whole-element hyperlinks** — new optional `ElementBase.href`. The viewer
  makes the element a click target (opens a new tab); the inspector's Layout tab
  has a "Link (href)" field. For inline links *inside* text, use markdown
  `[label](url)`. Mirrored in `dark-slide`'s schema (0.5.1).
- **Z-order convenience** — "Front" / "Back" buttons in the Layout tab that set
  `z` above / below all siblings (no more hand-typing a z-index for overlapping
  elements from an imported deck). The renderer already sorts by `z` + applies
  `rotation`.
- **Schema version** — new optional `Deck.version` + exported `SCHEMA_VERSION`
  constant (foundation for the serialize / parse / migrate helpers landing next),
  kept in lockstep with `dark-slide`.

## 0.8.0 — 2026-05-29

### Added — editor parity with the dark-slide pptx writer
The ElementInspector now exposes every authoring knob the sibling `dark-slide`
writer can emit, so a human (or agent) can compose anything the export supports:
- **Slide layout picker** — all 8 presets (blank / title / title-content /
  two-column / section-divider / image-text / text-image / quote) in slide
  settings, wired to `slide_set_layout`.
- **Backgrounds beyond solid color** — a type switch for solid color / CSS
  gradient / image (+ cover/contain/fill `imageFit`), matching the writer's
  `<p:bg>` gradient + blipFill support.
- **Shape: dashed stroke** toggle.
- **Code: line numbers** toggle (editor/viewer preview; default on).
- **Text: vertical align, line height, italic & underline** toggles — rounding
  out `TextStyle` so box typography matches what the writer emits.

Already complete and unchanged: the Build (animation) tab covers every
`AnimationEffect` (fade / fly-in / zoom / wipe), trigger, direction, duration,
delay, order, and by-paragraph; theme switching lives in the toolbar.

## 0.7.0 — 2026-05-29

### Changed
- **Inline text editing now uses react-fancy's `Editor`** (a WYSIWYG rich-text
  surface) instead of a raw-source `<textarea>`. Selecting a text element on the
  canvas opens the Editor with a presentation-tuned toolbar — **bold / italic /
  heading / paragraph / bullet list** — so authors format text visually and see
  the result as they type. The toolbar is intentionally limited to commands that
  round-trip through markdown; box-level typography (alignment, color, font size,
  line height) stays in the ElementInspector as `TextStyle` properties.
- Edited text commits as `format: "markdown"`. The Editor's markdown output is
  normalized to the **line-based paragraph model** the slide content + the
  sibling `dark-slide` pptx writer commit to (`normalizeSlideMarkdown` collapses
  the editor's blank-line paragraph separators to a single `\n`), so
  "by paragraph" build reveals and per-paragraph pptx animations stay correct —
  bullets are already one-per-line and unaffected. New exports:
  `PRESENTATION_EDITOR_ACTIONS`, `normalizeSlideMarkdown`.
- The inline Editor is scoped CSS-styled to drop its card chrome and match the
  element's scaled typography, so editing looks like the live slide.

## 0.6.1 — 2026-05-29

### Fixed
- **Slide thumbnails now scale every element type uniformly.** `SlideThumbnail`
  rendered the slide *at* the thumbnail width, which scaled font sizes and SVG
  strokes (text / shape / image) but left embedded surfaces that render at fixed
  internal font sizes — ECharts charts and the fancy-code editor — oversized and
  overflowing inside the thumb. The thumbnail now renders the slide at its full
  design width and applies a single CSS `transform: scale()` to the whole
  output (the approach fancy-artboard uses for its piece previews), so the
  chart / code / table / shape thumbs are faithful miniatures of the live slide.
  The slide rail and presenter view (both built on `SlideThumbnail`) inherit the
  fix. Embedded surfaces inside a thumb are also `pointer-events: none` so the
  thumb's own click handler still owns interaction.

## 0.6.0 — 2026-05-29

### Changed
- **Full editor out of the box.** `DeckEditor` and `SlideViewer` now render all
  element types (chart / code / table / embed) by default via a built-in default
  registry — `renderElement` defaults to `defaultElementRegistry`, so consumers
  no longer have to wire it manually. A consumer-passed `renderElement` still
  wins entirely, keeping full customizability.
- **Optional-peer hosts use guarded dynamic imports.** The chart and code hosts
  no longer statically import `@particle-academy/fancy-echarts` /
  `@particle-academy/fancy-code`. They load the peer via a dynamic
  `import()` and read its members off the resolved module at runtime, guarding
  the missing-peer case. A consumer that hasn't installed fancy-echarts/fancy-code
  still builds — the element shows a small dashed placeholder (with the
  `npm i …` hint) instead of breaking the build with a Rollup MISSING_EXPORT.
  The base bundle never statically requires the optional peers; they stay in
  dynamically-loaded chunks.

## 0.5.1 — 2026-05-29

### Fixed
- Inserting a chart / code / table / embed element with no `renderElement`
  wired no longer renders blank (which made the toolbar's Insert buttons look
  broken). The Slide renderer shows a labeled placeholder for those optional
  types when no renderer is provided — every insert is visible. Hosts that want
  the real render still pass `renderElement` from
  `@particle-academy/fancy-slides/registry`.

## 0.5.0 — 2026-05-29

"By paragraph" text builds — a single TEXT element can now reveal its
lines/bullets one per click (PowerPoint/Google Slides "By paragraph"), built on
top of the per-element animation feature from 0.4.0.

- **Schema**: new `byParagraph?: boolean` on `ElementAnimation` (only meaningful
  for text elements). Shape stays aligned with the sibling `dark-slide` PHP
  package.
- **Build model** (`src/utils/builds.ts`): when a text element's animation has
  `byParagraph: true`, `collectBuilds` expands it into ONE build per paragraph
  — the element's `content` split on `"\n"` (a single trailing empty line is
  dropped; 0/1 paragraphs falls back to a normal single build). The first
  paragraph keeps the element's own `trigger` (so it can be with-prev /
  after-prev relative to a prior element); every subsequent paragraph is
  forced to `on-click` (one line per click) and stays contiguous, so all of an
  element's paragraphs fire before the next element's builds. Each expanded
  build carries a `paraIndex` and the owning element. New exports:
  `splitParagraphs`, `isByParagraph`, `paragraphReveals`, and the `ParaReveal`
  type. `totalBuildSteps` / `visibleElementIds` account for the per-paragraph
  sub-steps automatically (an element is visible from its first paragraph's
  step).
- **Renderer**: `<Slide>` resolves a `ParaReveal` per by-paragraph text element
  and hands it to `TextElementRenderer`, which splits `content` on `"\n"`,
  renders each paragraph as its own block (markdown/html through the existing
  ContentRenderer path, so a `- …` bullet line renders as its own item), shows
  only the first K revealed paragraphs, and plays the element's effect on the
  paragraph that just fired. The element box stays mounted from its first
  paragraph onward (no whole-box entrance for by-paragraph elements). In
  `editing` mode the full text always renders (no hiding).
- **SlideViewer / PresenterView**: unchanged code — step math flows through the
  expanded build list, so advancing reveals the next paragraph, and after the
  last paragraph plus all other builds, advancing moves to the next slide.
- **Editor**: the ElementInspector "Build" tab shows an "Animate by paragraph
  (one line per click)" switch for TEXT elements once an effect is chosen
  (hidden for non-text elements), wired to `animation.byParagraph`.

## 0.4.0 — 2026-05-29

Per-element entrance animations (build steps) — elements can now reveal one
click step at a time, the way PowerPoint/Keynote builds work.

- **Schema**: new `ElementAnimation` (`effect`: fade / fly-in / zoom / wipe,
  `trigger`: on-click / with-prev / after-prev, `direction`, `duration`,
  `delay`, `order`) added as `animation?` on `ElementBase`. Shape is shared
  byte-for-byte with the sibling `dark-slide` PHP package. New
  `AnimationEffect` / `AnimationTrigger` types exported.
- **Op + reducer**: new `element_set_animation` `DeckOp` and
  `setAnimation(slideId, elementId, animation?)` on `DeckStateApi`; passing
  `undefined` clears the animation (drops the element from the build sequence).
- **Build model** (`src/utils/builds.ts`): a slide's builds are its animated
  elements stable-sorted by `(order ?? 0)` then array index, grouped into click
  steps — the first build and every `on-click` build opens a new step, while
  `with-prev` plays alongside the step's lead and `after-prev` follows it (delay
  = lead duration). Exports `collectBuilds`, `buildSteps`, `totalBuildSteps`,
  `visibleElementIds`, `buildsForStep`, `stepDelays`.
- **Slide renderer**: new optional `buildStep` prop. Not-yet-built animated
  elements are not rendered; elements revealing on the firing step play a
  pure-CSS entrance keyframe (fade / fly-in translate / zoom scale 0.8→1 /
  wipe clip-path inset) honoring `duration` / `delay` and
  `prefers-reduced-motion: reduce`. `editing` mode always shows every element.
- **SlideViewer**: tracks `buildStep` per slide (reset to 0 on forward slide
  change). → / Space / click advances to the next build step, then to the next
  slide once all builds have fired. ← steps back a whole slide, shown fully
  built (reversing individual builds is out of scope for v1). Home / End / 1-9
  jump fully built. Kiosk auto-advance walks builds then slides.
- **PresenterView**: mirrors the viewer's build step-through on the current
  slide; the "Up next" preview shows the next slide fully built. Prev/Next
  buttons drive retreat/advance.
- **useSlideKeyboard**: new optional `onAdvance` / `onRetreat` callbacks that,
  when provided, own forward/backward nav (so → / Space run builds-then-slide);
  Esc / Home / End / B / F / 1-9 unchanged.
- **Editor**: ElementInspector gains a "Build" tab (Effect / Trigger /
  Direction / Duration / Delay / Order; Effect "none" clears the animation) via
  a new `onSetAnimation` prop. Slide settings (no element selected) gains a
  compact "Build order" list with up/down buttons that reassign sequential
  orders, via `onSetElementAnimation`. Both threaded through `DeckEditor`.

## 0.3.0 — 2026-05-29

Fully UI-driven element editing — no more hand-editing raw JSON for tables and
charts, and images gain upload + crop.

- **Table editor**: `TableStyleControls` is now a real grid. Columns render as
  editable label inputs with per-column remove + an "Add column" button that
  mints a stable unique key (`col2`, `col3`, …); editing a label never touches
  the key. Rows are an editable cell-per-column grid with add/remove. Adding a
  column seeds an empty value on every row; removing one deletes that key from
  every row. A collapsed "Edit as JSON" `<details>` keeps the raw escape hatch.
- **Chart editor**: `ChartStyleControls` replaces the raw ECharts JSON textarea
  with a friendly editor — a chart-type `<Select>` (bar / line / area / pie /
  scatter), a Categories editor + multi-series editor (name, color, one value
  per category) for cartesian charts, and a slice list for pie. Switching type
  preserves data where possible and rebuilds a clean option via new
  `chartModelFromOption` / `chartOptionFromModel` helpers in `chart-presets`.
  Options too custom to parse show a notice and fall back to the JSON editor,
  which is still available under an "Advanced" `<details>`.
- **Image editor**: `ImageStyleControls` adds an "Upload image" button (hidden
  `<input type=file>` → FileReader data-URI → `element.src`), keeping the URL
  field, plus a crop control — four `<Slider>`s for `crop` `{x,y,w,h}` (0..1)
  and a "Clear crop" button.
- **Image crop rendering**: `ImageElementRenderer` now honors `crop`, clipping
  an inner scaled/translated `<img>` so the crop window fills the box in both
  the editor and the viewer.
- **Insert / icon audit**: verified every toolbar Insert handler produces a
  valid, auto-selected element and every react-fancy icon slug (`type`,
  `image`, `square`, `bar-chart`, `code`, `table`, `chevron-down`, `play`,
  `upload`, `plus`, `x`) resolves; `iconTrailing` confirmed as a supported
  `Action` prop. No fixes required.

## 0.2.0 — 2026-05-29

Slide transitions — the `SlideTransition` schema is now rendered, settable,
and editable end to end.

- **Viewer animation**: `SlideViewer` plays the incoming slide's
  `transition` (falling back to `theme.defaultTransition`, else none) on
  every index change. Supports `none` (instant), `fade` (opacity), `slide`
  (translate in from a direction — defaults to the nav direction), and
  `zoom` (scale 0.92→1 + fade). Implemented with pure-CSS keyframes on an
  index-keyed wrapper around `<Slide>` (remount replays the enter
  animation); default 400 ms, ease-out. Respects
  `prefers-reduced-motion: reduce` — animation is fully disabled.
- **`slide_set_transition` op**: new `DeckOp` member plus a
  `setTransition(id, transition?)` helper on `DeckStateApi`, funneled
  through the same pure reducer agents and the editor share.
- **Editor control**: when a slide is selected but no element is, the
  inspector now shows slide settings with a Transition control (kind /
  direction / duration) and a background color picker, wired to
  `ops.setTransition` / `ops.setBackground`.

## v0.1.3 — 2026-05-26

Bug fixes for the slide renderer + editor pipeline.

- **TextElement**: scope-doubled CSS overrides so `ContentRenderer`'s
  `text-sm` + `[&_h1]:text-2xl` Tailwind utilities no longer beat the
  computed inline font size. Slide text now scales proportionally
  whether you render a slide at 1280 px wide on the canvas or at 152 px
  in the rail thumbnail.
- **ShapeElement**: `vectorEffect="non-scaling-stroke"` on every
  primitive so anisotropic SVG box sizing doesn't squash strokes to
  sub-pixel widths. Replaced the SVG `<marker>`-based arrow head with an
  inline polygon (markers shrink with stroke-width and turned into specks
  in narrow boxes).
- **SlideRail**: dropped the `<Sidebar>` wrapper (react-fancy hardcodes
  `w-60` on its root, forcing a horizontal scrollbar when the host's
  rail container was narrower than 240 px). Plain `<aside w-full
  min-w-0>` now inherits whatever width the host provides.

## v0.1.2 — earlier

Initial publish pre-cycle. See git history.
