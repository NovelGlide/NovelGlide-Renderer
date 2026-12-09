# Renderer

TypeScript + Webpack 5 page that shows EPUBs with foliate-js inside a host
application's WebView and talks to the host over a JSON bridge. It builds to
`dist/`. `dart/` is the host's end of that bridge: the Flutter plugin
`novel_glide_renderer`, which ships the built page and owns every route,
message and the local server, so an app only calls its Dart interfaces. The
code is the reference for routes, services and flows; this file holds what the
code cannot tell you. Other docs:

- `README.md`: what the repo is, install, build, test (both halves), releases
  (a `package.json` version bump merged into `main` releases itself once CI
  passes; what it publishes and how an app pins the Dart package), licence.
- `dart/README.md`: how an app uses the Dart package.
- `docs/architecture.md`: folders, names, import direction and the four lint
  rules that hold them.
- `docs/testing.md`: how the tests, the lint-rule tests and mutation testing run.
- `SECURITY.md`: untrusted input, upstream advisories, what never reaches a log.
- `NOTICE.md`: third-party components and their licences.

## Build system

- Setup: `git submodule update --init foliate-js && npm ci`. After a change
  run `npm run lint && npm run build`; a host loads the built bundle, not the
  source.
- Lint: `eslint.config.js` spreads `kaiTw.configs.browser` from
  `@kai-tw/eslint-config` (0.2.0, pinned by tag in `package.json`); its rules
  (no top-level function, `prefer-enum`, complexity 8, floating promises,
  question getters, naming) are the shared ones, and changing one means
  changing that package and bumping the tag. No `eslint-disable` (the config
  ignores inline comments), option or override waives them. The project's own
  `naming-convention` takes the shared options from that config and appends the
  underscore rule for private members: ESLint replaces a rule's options whole,
  so it is never written without them. `tsconfig.json` has `strictNullChecks`
  on for the rules that read types; `tsc` blocks nothing and still reports errors.
- Tests: `npm test` (jest); the architecture lint rules are tested by
  `npm run test:lint-rules` (`node --test`, not jest; `npm run lint` runs it
  first); mutation: `npm run mutation` (see `docs/testing.md`).
- A host that caches the bundle needs a full restart to pick up a new one;
  reloading the page is not enough where the host serves the old assets.
- Runtime `dependencies` hold only what ships in the bundle (`npm run audit`
  checks them); build-time tools such as `pinyin-pro` go in `devDependencies`.
- Dart package (`dart/`): `npm run build:dart` builds the page and copies
  `dist/` to `dart/renderer/` (gitignored), which its tests serve; then, in
  `dart/`, `flutter pub get`, `dart format`, `dart run dart_lints` (the shared
  `dart_lints` rules, flags in `dart_lints.yaml`; the four ESLint rules do not
  reach it), `dart run build_runner build` and `flutter test`. Generated
  `*.freezed.dart` / `*.g.dart` files are committed (pub does not run
  `build_runner` for a git dependency) and CI fails when they are stale. Every
  directory under `dist/` is listed in `dart/pubspec.yaml`'s assets (Flutter
  does not descend into one); the release refuses to publish when they differ.
- The two Chinese reading maps under `data/reading-map/` are committed inputs.
  They are generated outside this repo and never by `npm run build`. Webpack
  copies them, their notices and the kuromoji dictionary to `dist/dict/`,
  fetched lazily only for CJK books. Each keeps its own licence (see
  `NOTICE.md`).

## Hard constraints

- `foliate-js` is a git submodule: an edit there never ships. Patch foliate
  from our bundle: prototype wraps in `FoliatePatchInstaller.ts`,
  `FoliateBlobRegistry.ts` or `FoliateStaleColumnizePatcher.ts`.
- Never change the section content DOM (no injected nodes, no `<ruby>`): it
  shifts foliate's CFIs and breaks highlights, search and TTS. Mark text
  through `TextMarkService` (§Marks over the text) instead.
- Untrusted EPUB text is never written as HTML (`innerHTML`,
  `<foreignObject>`) and never sent over the bridge by the reading aid.
- Every file name crossing the bridge, either way, goes through
  `SharedSectionHrefResolver` (#31).
- Narration audio plays natively in the host; the renderer only paints the
  highlight. Never add `<audio>` playback to the WebView.
- No `as unknown as T` double casts; fix the type at its source.
- A named function is a `function` declaration, never `const f = () => …`
  (lint: `func-style`); inline callbacks and class methods are exempt.

## Logging levels

`console.log` / `console.warn` stay on the device: the host treats them as
debug output and may drop them in a release build. Only `console.error` is
meant to be reported off the device, so a diagnostic needed off-device uses
it, and never carries book text or a file name (see `SECURITY.md`). Log
through `console.*`; only `FlutterLogForwarder.ts` calls the log routes
directly. Before the channel is set, `FlutterChannel.send` drops the message
and never logs it: `FlutterLogForwarder` routes `console.*` into `send`, so
logging there would recurse. Until then a `console.error` reaches only the
device's native console.

## Services

The folders, names and import directions are in `docs/architecture.md`; the
four lint rules hold them. This section holds how the container wires the page.

- `index.js` runs `new AppContainer().start()` and nothing else. `start()`
  creates one Awilix container (`awilix/browser`, `InjectionMode.PROXY`,
  `strict: true`) and registers every part as a singleton under its class name
  in lowerCamelCase. The names are string literals, never `Class.name`: the
  production bundle shortens class names. Order: the foliate patches and
  `FoliateBlobRegistry` first (before any view is built), then the parts that
  register `FlutterChannel` routes, then the bridge's seven listeners, then
  `FlutterLogForwarder.install()`, then `flutterChannel.connect()`.
- A class takes one `*Dependencies` object (`{ flutterChannel, foliateBridge }`)
  and the container fills it from the cradle; a part names what it needs and
  never resolves anything itself. A runner a Service builds with `new` takes
  its dependencies as listed parameters instead, no object.
- `FoliateBridge` talks to foliate only: the view and its preload slots,
  opening a book, page turns and jumps, position, geometry, the time a
  re-layout takes to settle and the patches foliate needs. It knows no Flutter
  message and imports no feature Service, `FlutterChannel`, `ImageTapService`,
  `BookTextReadableFinder` or `ReadingAidLanguageResolver`
  (`test/foliate/FoliateBridge.imports.test.ts`).
- The bridge tells one listener per moment, seven setters (`setDocumentLoadedListener`,
  `setActiveSectionLoadedListener`, `setWritingModeListener`,
  `setPositionListener`, `setPageChangedListener`, `setPaintConfirmedListener`,
  `setLayoutSettledListener`); each moment has exactly one listener, which
  does the work in the order the moments give (`reader/runners/`, and
  `ReadingPositionService` for writing mode, position and paint). A moment
  never gains a second listener.
- Shared base folders and `reader/` hold no state of a feature: a value named
  after a feature, and the route that sets it, belong to that feature's
  Service. A Service reaches a document through the bridge's feature-free
  members (`applyRootClass`, `startLayoutSettleTimer`, `getAllLoadedContents`):
  the reading aid keeps each document's reserve (`reader-reading-aid`,
  `reader-reading-aid-zhuyin`) and sets the classes itself.
- `window.communicationService` is the host's convention (the host calls `receive`
  on it); who may read and write the `window` members is in
  `docs/architecture.md`. There is no `window.readerApi`.

## JS-Flutter bridge

Messages are `{route, data}` through `FlutterChannel`; the routes are the
`register('…')` and `send('…')` calls. Startup order: Flutter injects
`window.appApi` → `AppContainer` registers every route → `connect()` →
`channelReady` → Flutter sends `setSpreadMode`, then `main` (#26–#28). The
`loadDone` that ends it carries `{isFixedLayout}` (#43).

The Flutter end is `dart/`: `ReaderWebViewDataSourceImpl` sends and receives
every message, the DTOs and converters under `dart/lib/src/reader/data/` give
each route its shape, and the local server (`ReaderServerRepositoryImpl`)
serves the page and the book's entries. An app reaches the page only through
what `dart/lib/novel_glide_renderer.dart` exports and never names a route, so
a route or a code changes in `src/` and `dart/lib/` in the same commit. The
enum codes both sides send are listed in
`test/fixtures/reader_bridge_codes/codes.json`, which the jest suites and the
Dart suite (`RendererCorpora`, reading `../test/fixtures`) both check.

## Marks over the text

- New drawing over the book's text goes through `TextMarkService`
  (`textMarkService` in the cradle): one layer (`TextMarkLayerEnum`)
  per feature, each holding `TextMarkRangeEntity`s in one style
  (`TextMarkStyleEnum`). A feature gives a layer, ranges and a style, never
  touches `CSS.highlights`, the overlayer or a class of its own.
  User highlights, search results, the reading aid and lookup still draw on
  foliate's overlayer themselves.
- `TextMarkStyleEnum` has one member, `Negative`; the style
  slot stays so a feature moved in later brings its own. It is drawn one way
  on every engine, so Android and iOS show the same: `TextMarkPainter`
  registers each range on foliate's overlayer under `<layer>:<index>`, and
  `TextMarkNegativeDrawer` draws a `g` filled white with
  `mix-blend-mode: difference`, the negative of the page under it, over the
  glyph boxes it reads from the layout on each draw (foliate's `redraw` after
  a relayout included). Not the CSS Custom Highlight API: WebKit paints no
  text of an anonymous box or a ruby base through `::highlight`.
- The blend sits on the `g`, not on each box: a sentence's boxes overlap
  (adjacent lines, adjacent nodes), and the group composites
  them into one white shape first, so an overlap is inverted once, not
  twice back to the page.
- A range is registered collapsed at its start: foliate hit-tests the boxes
  of the range it holds, so a mark over the text would take the tap meant
  for a reader highlight under it.
- The drawing leaves out what is no text on the page: nodes under ruby's
  `rt` / `rp` / `rtc` (`BookTextBlockReader.isUnderRubyReading`, narrower than
  `isSkipped`, which also drops `aria-hidden` text, footnote markers, `svg`
  and `math`), nodes `isShown` rejects, and the parts an ancestor cuts away
  (`findUncutArea`, then `isTooSlimToSee`); inverting a place with no glyph
  leaves a block of the inverted page colour. Transparent text is drawn: it
  is read. A box is a text node's client rect on one line, letter spacing
  inside it, so a sentence is one band with no gap between characters, and
  the zhuyin the reading aid draws is inverted with it: across,
  its column sits in the spacing the aid opens after each character; in
  vertical text it sits right of the characters, so while
  `ReadingAidService.isDrawingZhuyinInDocument` holds, each box reaches over the
  column `ReadingAidZhuyinDrawer.findZhuyinColumnBox` gives, the same one
  `ReadingAidZhuyinDrawer.drawReading` draws in. The drawing asks on every draw: the answer changes with the aid's
  switch and mode. The pinyin and kana the aid draws above the text (right
  of it in vertical text) sit in the line gap, but their descenders reach
  into the characters' box and the box reaches out past it (below), so
  each box has every one of them it meets cut out, however much it meets
  the characters (they are never under the text, unlike a picture), its own
  line's and the next line's alike. The aid answers their boxes for the
  whole page (`ReadingAidService.findAboveReadingBoxes`, from the drawings
  `ReadingAidAboveDrawer.drawReading` made, read by
  `ReadingAidAboveDrawer.findAboveReadingBoxesOf`, one
  `ReadingAidAboveDrawer.findAboveReadingBox` per drawing: the same
  placing, not a second calculation), asked once per draw; a box is compared with
  each only once it meets their bounds. The zhuyin is not cut out.
- Inverted text alone can fall short of contrast on a picture or a mid-tone
  background the book paints under it, so the marked text is stroked:
  `TextMarkPainter` puts the attribute `data-<layer>-text`
  (`data-ng-read-aloud-text`) on the parent element of each text node the mark inverts, and
  `book-content.sass` draws that element's text in the theme's colour
  (`--reader-theme-font-color`) with a 6 px stroke of the page colour
  (`--reader-page-color`) under the fill (`paint-order: stroke fill`), so
  once inverted it is the theme's inverted text on the inverted page,
  whatever is under it. The rest of the element's text, sentences not read
  yet included, is stroked too until the layer is erased; on a plain page
  the stroke is page colour on page colour. An attribute no book writes, not
  an inline style or a class: the rule stays fixed and reads variables,
  painting sets the attribute and erasing removes it, reading nothing back,
  so the element's own `style` and `class` stay as the book wrote them (a
  class would leave erasing to guess from `classList` whether the book wrote
  a `class` attribute at all); an attribute moves no CFI. The elements are
  worked out from the range on painting and on erasing alike. Readings
  (`rt` / `rp` / `rtc`) give no element the attribute, and an element whose
  computed colour is fully transparent gets none, as the theme's colour
  would show what the book hid; "fully transparent" is
  alpha 0 whatever the red, green and blue, judged by `SharedColorTransparencyDetector`, which `TextMarkPainter` and
  `TextStyleService` (for a section's own background) both ask. A stroke and its paint order are
  inherited, so `[data-ng-read-aloud-text] *` sets the stroke width to 0,
  written before the attribute's rule of the same weight, which then wins
  only on an element carrying the attribute itself. Each box of the negative reaches 3 px
  past its text on every side, half the stroke, so the stroke is inverted
  with the glyph; a box too slim to hold a character is dropped before it
  reaches out, or it would invert a band of empty page. Reaching out must not
  invert a ruby reading or a picture beside the text (`BookTextBlockReader.isPicture`;
  an `svg`'s own text is a part of its picture, `isUnderSvg`, and is neither
  drawn nor stroked), so their boxes are cut out of each box
  (`BookTextViewportRectEntity.splitAroundInRows`, or `splitAroundInColumns` in a
  `vertical-rl` document, chosen once per draw for these and the aid's
  readings alike: the whole-length bands run along the line, so the
  sub-pixel gap between two readings side by side drops no slice of the
  characters), unless one meets the characters' own
  box by more than a sliver: then it is under the text (text laid over a
  picture) and the box stays whole. They are looked for near each text node,
  never across the chapter: walking from the node each way up to the first
  character past it, inside the range or not (with that character's ruby
  readings), plus the floated pictures of the block the node is laid out in
  (computed `display`, once per block per draw). A float reaching down from
  the block before and the lines above and below are not looked at.
- The mark shares foliate's SVG with reader highlights, search, lookup and
  the reading aid, which stacks drawings in the order added. The reading
  aid's readings are always under the mark, so its zhuyin is inverted with
  the sentence: the aid adds a page's readings after a page turn or a
  relayout, later than the mark, so once it has added them it tells its
  listeners (`ReadingAidService.addReadingsAddedListener`, which `TextMarkService`
  listens to from its constructor) and the service adds that document's
  layers again (`redrawLayersInDocument`; a document unloaded meanwhile is
  not among the loaded ones, and nothing is drawn). The reading aid never
  imports `TextMarkService`. The rest keep the order added: a highlight
  added before the mark is inverted with the text; one added after sits
  over it, not inverted. A mark set again is added again, so it is usually
  last.
- The service records which documents each layer is painted in, and a page
  change (`relocate`) paints only the loaded documents not recorded yet. In a
  chapter of ten thousand paragraphs finding a range is slow: on an Android
  test device a page turn with a sentence marked measures 142–177 ms with the
  record against 332–356 ms when every page change repaints the layer, and
  long-task time while dragging the font size from 16 to 24 about 7.3 s
  against 10.3 s. A document with no overlayer yet
  is not recorded, so it is painted once foliate gives it one; new
  ranges, or a cleared layer, start from an empty record. Painting again
  replaces what was there (one overlayer drawing per key), so a repaint is
  safe.
- Every rule for the book's own documents lives in `src/sass/book-content.sass`;
  no code builds a rule. `main.sass` styles only the outer page and cannot
  reach the section iframes, so webpack hands this file over as CSS text
  (`asset/source`, kept out of `main.css`). Its text never changes:
  `FoliateBridge` hands it to foliate once, through
  `FoliatePreloadCoordinator.broadcastStyles`, whose cache gives it to views opened
  later. What changes is a variable on each document's root, as an inline
  style, with no fallback in the rules: `TextStyleService` writes
  `--reader-font-size` (e.g. `21px`), `--reader-line-height` (e.g. `1.9`),
  `--reader-font-color` and `--reader-theme-font-color` on every loaded
  document when one changes and on a document when it loads, before its
  first layout; `TextMarkService` writes `--reader-page-color` (below). The
  font colour is `inherit` while the section in view paints a solid
  background of its own and no image, judged again on each change and each
  load in view; the theme's font colour is always the theme's, for the
  read-aloud stroke.
- What counts as a footnote body is written in two places: the hand-written
  selectors in `book-content.sass` (after its `@namespace`, which CSS takes
  only before every rule) that hide it, and `BookTextEpubMarkerReader`'s table that answers
  `isFootnoteBody`. `test/book-text/runners/BookTextEpubMarkerReader.test.ts` holds the two together.
- The page colour belongs to `TextMarkService`, the only thing that needs it
  inside the WebView: the WebView is transparent, Flutter paints the page
  behind it, and a blend never reaches past the WebView, so without it a book
  with no background of its own is inverted to white. The service handles
  Flutter's `setPageColor` and writes `--reader-page-color` on the outer
  page's root once per new value, and on the root of each loaded section
  document then, at every page change, and on each document a mark is drawn
  in (a preloaded or voice document loaded since the last page change). No
  record of which roots hold it: the root itself does, and writing the same
  value again costs WebKit no style work. The frame reads
  the outer root's; the stroke reads its own document's, as a frame's
  document inherits no variable of the outer page. `TextMarkPainter` sets the inline
  `background-color: var(--reader-page-color)` on the iframe element of a
  document it draws a mark in, and takes it off when it erases the layer
  there; every other frame stays transparent, so a theme change shows no seam
  where no mark is. Not on the outer page: preloaded and voice views sit under
  a transform, which a blend does not reach past. Not through
  `foliate-view::part(filter)`: that also selects foliate's `#background` and
  beats its inline style, so a book's own colour around the page would turn
  into the theme's. A theme change only changes the variable: the blend is
  worked out when the page is composited, so nothing is drawn again; while a
  mark is shown the frame turns a few frames after Flutter's page (accepted).
- Erasing takes the ranges the layer was painted from: overlayer keys are
  `<layer>:<index>`, and foliate cannot list the keys it holds.

## Vertical writing mode

`FoliateBridge._isVerticalRl` drives every axis swap: page visibility, visible
start offset, page-break offsets and scroll lock use top/bottom and
`scrollHeight` / `scrollTop` in vertical-rl. New geometry code must swap too.

## Gotchas

Numbered because code comments cite them: keep a number when you edit its
entry, give a new one the next number, and delete entries for code that's gone.

1. **Shadow DOM is forced open** (`FoliatePatchInstaller.installShadowDomOpenMode`),
   which scroll lock and #8 depend on. Don't add another patch or revert it.
2. **WebKit auto-scrolls the paginator during text selection**; `FoliateBridge`'s
   scroll lock resets it while a `Range` selection is active.
4. **One section per view.** `getContents()` returns one entry; other
   sections' annotations are re-added on `create-overlay`.
7. **A hot restart does not reload WebView assets**: restart the host fully.
8. **Column count:** foliate's `divisor = min(--_max-column-count-spread,
   ceil(containerWidth / --_max-inline-size))`, readable from the paginator's
   shadow `#top` via `getComputedStyle`. Below 720 px it is one column.
10. **A page turn across sections fires `relocate` twice** (the old chapter's
    trailing page, then the new one). Run once-per-navigation side effects
    after the navigation `await`, never inside the `relocate` handler.
12. **`object-fit` does nothing on an inline `<svg>`.** EPUB covers often use
    `preserveAspectRatio="none"` and stretch; `_normalizeSvgAspectRatio`
    rewrites it to `xMidYMid meet` at load.
13. **A CFI whose range has no client rects makes foliate's `scrollToAnchor` a
    silent no-op**, and the WebView's width settles after first layout, so a
    restored first page sits off-centre. Re-anchor a start-of-section restore
    to fraction `0` (`_realignStartPageAfterRestoreAsync`).
14. **The host's local server stays up for the whole reading session**: the reading
    aid can be turned on after `loadDone` and fetches `dict/` from it.
15. **Strict CSP in `src/app/index.html`**, inherited by the section iframes:
    no inline `<script>`, no `eval` / `new Function` / WASM (webpack stays
    `devtool: false`); every fetch same-origin (`connect-src 'self'` — no
    cross-origin fetch, XHR, WebSocket or beacon); `style-src` keeps
    `'unsafe-inline'`; `blob:` / `data:` allowed for img, font, media, frame.
16. **`Paginator.render()` meets a null `doc.body`** while a preload slot is
    loading. `installPaginatorGuard` skips that re-layout (the initial layout
    runs separately) and hands it to `FoliateStaleColumnizePatcher` to replay.
17. **iOS WKWebView loads a `blob:` iframe as an empty document** (no `load`,
    no CSP event), so the reader hangs. `FoliateBlobRegistry`'s WebKit-only polyfill
    swaps `src` for `srcdoc` read from the registered `Blob`. Never
    `fetch(blob:)`: CSP blocks it. On-device debugging goes through
    `ios-webkit-debug-proxy`, whose commands must be wrapped in
    `Target.sendMessageToTarget`.
18. **Tap-to-open-image:** select both `img` and SVG `image`; iOS sends no
    `click` on non-interactive elements, so listen to `pointerup` with a
    movement guard; read bytes from `FoliateBlobRegistry`, never `fetch(blob:)`;
    check iframe elements with `localName`, not `instanceof`.
23. / 24. **A preload slot columnized before the width settled keeps a stale
    column width** after it becomes active (a swap is a CSS transform, and a
    narration `goTo` navigates in place — neither fires the `ResizeObserver`).
    `FoliateStaleColumnizePatcher` re-renders when the section's stride differs from
    `renderer.size` on a section change. It is removable: grep `[gotcha-23]`
    for its seams.
25. **`Paginator.setStyles()` schedules a rAF repaint and a `fonts.ready`
    re-expand that deref `#view` after a slot may be destroyed.**
    `installPaginatorGuard` runs both only while the view is still live.
26. / 27. / 28. **Startup is renderer-driven.** `onPageFinished` is not "JS
    ready" (iOS fires it for `about:blank`), and Chrome 150+ injects
    `window.appApi` a tick after `index.js` runs, so `connect()` polls for it
    (2 s, then `console.error`) and sends `channelReady`. Flutter sends
    `setSpreadMode` before `main`, and `BookOpenService` applies the cached settings
    between `open()` and `goTo`, so the first section lays out in the right
    column count.
29. **rAF is suspended while the page is hidden**; `FoliateBridge.waitForPaintCommitAsync`
    returns at once when `document.hidden`, or `paintConfirmed` stalls.
30. **`Paginator.goTo` is not serialized.** Overlapping calls land out of
    order. Every move of the view in viewport through `FoliateBridge` — page
    turns, voice follows and jumps (`gotoAsync`, in-text links) — runs in
    its page-move lock, released once the view lands. Every move a voice
    makes to follow what it reads goes through `FoliateBridge.followVoiceAsync`:
    one at a time, a later one taking over, and turned again only when the
    reader's own turn lands after it. `isPageMoving` counts turns and
    follows, not jumps.
31. **foliate keys files by `decodeURI`**, which keeps `%23 %26 %3F …` as the
    book wrote them, while the host uses the fully decoded name. Compare through
    `SharedSectionHrefResolver`, never decode a host name again; the shared corpus is
    `test/fixtures/section_href/corpus.json`.
32. **The book is read one entry at a time.** Never hand `view.open` a File,
    Blob or URL (foliate would unzip it all in the page); build it with
    `FoliateBookEntryLoader.openBookAsync()`, one `EPUB` per view. Loader rules
    foliate relies on: `getSize` is synchronous; a missing entry loads as
    `null`, not a throw; an entry the listing lacks is still requested;
    `loadBlob` with no type gives an empty-typed `Blob`, as zip.js did.
33. **A section whose load rejects strands the reader** (foliate bounces back
    to the previous page). A refused section document is answered with a
    blank XHTML page, and `BookOpenService` sends `chapterLoadFailed` on the
    active-view `load`, after `loadDone`.
34. **`section.createDocument()` bypasses the loader's `data` hook** (search,
    `getTOCItemOf`), so `openBookAsync` wraps it to parse a refused section
    as the same blank page.
35. **`chapterLoadFailed` goes once per section per page load**, keyed by
    section name, since each preload slot has its own `EPUB`.
36. **On iOS a tap the host's tap catcher wins still reaches the WebView.**
    `LookupService` samples "popover open" at `pointerdown` and sends
    `onLookupDismissRequested` instead of looking up.
37. **A whole-book search always ends in a message**: `setSearchResultList`
    or `searchFailed`. `FoliateBookEntryLoader` aborts requests after 30 s with an
    `AbortController` (`AbortSignal.timeout` needs iOS 16).
38. **iOS text autosizing inflates the font**; `book-content.sass` sets
    `-webkit-text-size-adjust: 100% !important` on `html`.
39. **The read text depends on the layout, as a screen reader's does.**
    The read-aloud sentences, element ranges and highlight take it from one
    decision, the one `BookTextReadableFinder` (`bookTextReadableFinder` in the cradle,
    one per page), on the section's laid-out document. A text node is read unless markup skips it
    (`BookTextBlockReader.isSkipped`: ruby, script-like tags, `hidden`,
    `aria-hidden`, `inert`, inline `display:none`, a closed `<details>` past
    its first `<summary>`, footnote markers, footnote and endnote bodies, endnotes
    and footnotes containers, page-break markers, pull quotes), it sits in a link
    that leads to a note though not marked `noteref`, or the layout hides it
    (`BookTextBlockReader.isShown`: no box, `visibility` not `visible`, or under
    `content-visibility: hidden`); transparent, off-page and clipped text is
    read. A voice following such text keeps the page where it is when the
    text has no place on any page (`BookTextBlockReader.isPlacedOffEveryPage`:
    moved out of the layout, clipped to nothing): foliate turns to the page a
    box's left edge falls on, and one left of the section lands on the blank
    page before it. A document is judged and cut once per settled layout: every
    `layoutSettled` drops all judgements first (`forgetJudgements`), so the
    next read judges again in the new layout, while a read already started
    answers from the judgement it started with; a style change does not
    re-judge until the layout settles. Blocks are cut by tag, so a chapter
    that hides nothing keeps its text and CFIs. The document comes from
    `readLaidOutSectionAsync`: the view in viewport, a preload slot, a voice
    slot (#41), or a temporary off-screen view laid out for the read and let
    go after it;
    one foliate replaced while it was
    read (its frame left the page) is read once more in a temporary view,
    which foliate never replaces. Measuring waits for
    `doc.fonts.ready` (a loaded font re-expands the layout) and runs in 5 ms
    slices, but measures the rest at once while `document.hidden`, whose
    timers are throttled. Every marker is read through
    `BookTextEpubMarkerReader` (`epub:type` with or without the namespace, and `role`). A
    link leads to a note when the element its href names, in this section or
    another, is marked footnote / endnote, sits inside one, or sits inside an
    endnotes / footnotes container (the container itself is not a note).
    Only the target's markup tells, so a judgement first resolves the
    document's links through `BookTextNoteLinkFinder`, which finds each target
    with `BookTextHrefTargetFinder`, the same lookup `FootnoteService` makes. The
    answer depends only on the book's files, so `BookTextReadableFinder`
    keeps one finder for the page (one book open) and each href is looked up
    once, across judgements and `layoutSettled`; a link inside a note is not
    looked up. Only a
    footnote marker (`noteref` / `doc-noteref`, or a link that leads to a
    note) drops the blank in front of it from the read text unless a word
    follows, also when the marker sits inside another skipped element.
40. **`view.close()` throws on a view with no inner view**: foliate's
    `Paginator.destroy()` calls `#view.destroy()` unguarded, and `#display`
    creates `#view` as soon as the first section's file is read; before that,
    or when that read fails, it is unset. A preload slot is closed only once
    it has laid a section out, later than needed but enough: a slot discarded
    mid-load waits off-screen for that load to end, and once the file is read
    nothing left in a first load fails, so one whose first load failed has no
    `#view` and is only removed. All of it lives in
    `FoliatePreloadCoordinator._disposeSlotView`.
41. **Voice slots are whole sections kept for read-aloud.** While a voice
    reads (`followVoiceSection`, from every highlight), the coordinator keeps
    its section and the one after it laid out off-screen
    (`data-slot="voice"`), each only while active / prev / next do not hold
    it: a READY prev / next leaving its role is kept rather than disposed
    (`_releaseSlot`), and a read of either section no slot holds lays one
    out. They go when the voice moves past them, when one of the three slots
    comes to hold the same section, and all at once on
    `readAloudClearHighlight` (`releaseVoiceSections`); pausing keeps them.
    `swapToSectionAsync` brings one into viewport as it stands. A fixed-layout
    book keeps none (`followVoiceSection` records nothing there, #43). They are in
    `_listAllSlots()`, so every style, column-count and inline-size broadcast,
    root-class toggle and `getAllLoadedContents` pass includes them: up to
    two more documents in memory, re-laid out on each layout change, and two
    more for every per-document overlay pass.
42. **A tap's caret lands in text the reader can't see.**
    `caretRangeFromPoint` gives the caret nearest the finger on its line,
    in transparent, `visibility: hidden`, clipped, off-page or `inert` text
    too. `LookupService` looks up only a text node that
    `BookTextBlockReader.isVisibleOnPage` passes and no `inert` ancestor
    holds; any other tap is a tap on empty space.
43. **A fixed-layout (pre-paginated) book is shown by `FixedLayout`, which is no
    paginator.** foliate's `View.open` picks `foliate-fxl` when
    `book.rendition.layout` is `pre-paginated`, so the bundle must hold
    `fixed-layout.js` (`app/index.js` imports it once; the webpack
    `IgnorePlugin` no longer drops it) and `FoliateBridge` must not import it
    (it registers its element when evaluated, and `jest.resetModules()` would
    define it twice): `FoliateFixedLayoutPlaceFinder` tells it by `getSpreadOf`.
    `FixedLayout` has no pages, columns, `#container`, writing mode, `atStart`
    or `setStyles`, its `getContents()` holds `{doc}` and no `index` or
    `overlayer`, and its spread is a pair of iframes, one of them an SVG with no
    `body` when a spine item is a picture. What the bridge does about it, with
    `FoliateBridge.isFixedLayout` (`view.isFixedLayout`) set:
    - **Shape.** The reader chooses one page or a pair, never the book
      (`FoliateFixedLayoutShaper`): a pair when `setMaxColumnCount` asked for two
      and the container passes the paginator's own width test, whatever the
      book's `rendition.spread` says; `canSpread` is that test. `FixedLayout.open`
      builds its spreads once from `rendition.spread`, so a change of the request
      or of the width closes the view and opens the book again in the new shape
      on the same section (`_reshapeFixedLayoutAsync`, a jump under the page-move
      lock).
    - **`setState` keeps its fields.** The page is the spread, a pair counting as
      one; the chapter is the run of sections the table of contents marks
      (`FoliateFixedLayoutChapterFinder`), counted in spreads; `bookFraction` is
      1 on the last spread (foliate reports where the section starts);
      `actualColumnCount` is the frames on screen.
    - **The overlayer is ours.** `FixedLayout` never asks `View` for one, so
      `FoliateFixedLayoutOverlayMounter` (installed by `FoliatePatchInstaller` as
      a wrap of the element's `dispatchEvent` and `getContents`) dispatches
      `create-overlayer` before any `load` listener hears the event, puts the SVG
      in the frame's wrapper and fits its `viewBox` to the frame's scaled size on
      each change of the frame's `style`. The SVG has no transform of its own,
      so `TextMarkService`'s blend still inverts the text under it (checked in
      Chromium with the frame at scale 0.75).
    - **Scale.** The iframe is scaled by a CSS `transform`; pointer coordinates
      and range rects are in the frame's own px, so a distance in screen px is
      the scale times it (`SharedFrameScaleReader`). Image tap and lookup judge
      their slop in screen px and lookup's popover rect is scaled.
    - **Per-document features run as on a reflowed page**, except what writes a
      text style: swipe blocker, image tap (#18: on a fixed-layout book a tap needs a primary pointer, a
      hold under 500 ms and a move within 10 screen px, so a swipe, a long press
      and a second finger open nothing; a reflowable book keeps #18's rule, a
      movement guard only, with the same slop read in screen px, scale 1), selection, lookup (#42), highlights
      (restored on every loaded page), search marks, and the footnote sheet
      (its temporary view opens the book through
      `FoliateFixedLayoutShaper.showAlone`, a one-page shape, so only the note's
      page loads) are attached. Font size, line height, colour, justification,
      `applyStyleOnLoad` and the reading aid's spacing write nothing; a
      document with no `body` (an SVG page) reports no book script.
    - **Read-aloud works.** Sentences, the highlight and the follow run as on
      a reflowed page (no fixed-layout branch in `src/read-aloud/`); a page is
      one section, so a sentence never crosses a page and `readAloudPageTurns`
      answers no turns. A page with only pictures has no sentences and an
      empty turn, not a failure. The page reported is always the spread's
      first page, whichever side it was entered from:
      `FoliatePatchInstaller.installFixedLayoutArrivalSide` wraps
      `FixedLayout.prototype.goToSpread` and swaps in the start side (right in
      a `rtl` book, else left), because `#spreads` is private and
      `FixedLayout.index`, `relocate`'s CFI, `setState.startCfi` and the chapter
      fields all hang on the side the spread was entered from. Jumping by CFI
      to a spread's second page therefore reports its first. It leans on
      foliate's `goToSpread(index, side, reason)` and on `open()` filling the
      start side first: recheck it when the submodule moves.
    - **The neighbours are preloaded.** The previous and next spreads each have
      a slot (`FoliatePreloadCoordinator`), refilled after every page turn,
      keyed by the spread's smallest section index (`FoliateFixedLayoutSpreadFinder`;
      every `sectionIndex` the coordinator stores is such a key, and a section
      index from outside goes through `_slotKeyOf` first; only reading a
      document and `renderer.goTo` take the plain index). Each document of a
      slot loads and replays as in the active view. A turn swaps the slot in
      (`_tryCrossSectionSwapAsync`, no `renderer.render()` on `FixedLayout`:
      the swap replays the view's last location as `relocate`), in the
      direction the book's `dir` gives (`_findSwapDirection`: a `rtl` book
      turns left to the next page), not `_isVerticalRl`. A change of shape
      (one page or two) drops both slots. A section that falls in no spread
      (consecutive `page-spread-center` sections in paired view, a foliate
      defect) is stepped over by the finder, and the code never throws on it.
      The speed was measured in Chromium, not on a real WebView. A direction
      the consumer overrides is not handled specially: a turn follows the
      book's own `dir`, as for a reflowed book.
    - **No voice slot** (#41): `followVoiceSection` records nothing, so what
      the voice reads past the neighbours is read in a temporary view
      (`FoliateFixedLayoutShaper.showAlone`).
    - **Still standing down:** the reading aid draws nothing (by decision, a
      fixed-layout page draws no readings) and its zhuyin reserve is off
      (`isDrawingZhuyinInDocument` is false, so a mark reaches over no column);
      no cached setting or stylesheet reaches the renderer;
      the setters `setMaxColumnCount` / `setMaxInlineSize` start no layout
      settle themselves (a regroup they cause does, once it has finished); the
      start page is not realigned (#13) or re-columnized (#23).
      `FoliateChapterResizeWatcher` skips a document with no `body`.
    A spine item that is a bare JPEG or PNG is a document the browser writes,
    with its own `<meta name="viewport" content="width=device-width…">`;
    foliate's `getViewport` reads that before the image's size, gets NaN, and
    draws a small cropped strip, so `FoliateImageDocumentViewportRepairer` takes
    the meta out in the `load` event, which foliate dispatches before it reads
    the size (found with IDPF's `haruko-jpeg`; an inline `<img>` page with its
    own viewport meta never had it). `loadDone {isFixedLayout}` tells Dart, whose
    `ReaderCoreRepository.isFixedLayout` an app reads to hide those controls.
    Not covered: a book mixing layouts (foliate's `rendition.layout` is the
    book's, not the section's: such a book opens in the paginator and
    `loadDone` says `isFixedLayout: false`, as IDPF's `cole-voyage-of-life`
    does), a zoom route, and iOS opening a spine item that is a bare JPEG or
    SVG through the `srcdoc` swap (#17), which is unchecked on a device.
