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
- `docs/architecture.md`: folders, names, import direction and the five lint
  rules that hold them.
- `docs/testing.md`: how the tests, the lint-rule tests and mutation testing run.
- `SECURITY.md`: untrusted input, upstream advisories, what never reaches a log.
- `NOTICE.md`: third-party components and their licences.

## Build system

- Setup: `git submodule update --init foliate-js && npm ci`. After a change
  run `npm run lint && npm run build`; a host loads the built bundle, not the
  source.
- Lint: `eslint.config.js` spreads `kaiTw.configs.browser` from
  `@kai-tw/eslint-config` (0.7.0, pinned by tag in `package.json`); its rules
  (no top-level function, `prefer-enum`, complexity (a warning past 15, an
  error past 25), floating promises,
  question getters, the `Async` suffix on async functions, naming, no
  global variable, no empty catch, no double assertion, no returned non-null assertion, one document per JSDoc) are the
  shared ones, and changing one means changing that package and bumping the
  tag. The naming and shape rules are warnings, and `npm run lint` passes
  `--max-warnings 0`, so a warning fails it as an error does. On the Dart side
  `dart run dart_lints` fails only on errors, so CI also fails its lint step
  when the run reports a warning. No `eslint-disable` (the config ignores inline comments), option or
  override waives them. The project's own `naming-convention` takes the shared
  options from that config and appends the underscore rule for private
  members, and a second one for private async members: the shared option for
  async members is the more specific, so without it a private async member
  would need no underscore. ESLint replaces a rule's options whole, so it is
  never written without them. `tsconfig.json` has `strictNullChecks`
  on for the rules that read types; `tsc` blocks nothing and still reports errors.
- Browser floor: iOS 15.0 (the app's), set in `babel.config.js`; #44 says what
  it covers. `npm run check:floor` (CI runs it after the build) fails when the
  built page holds syntax an iOS 15.0 WebKit cannot parse.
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
  `dart_lints` rules, flags in `dart_lints.yaml`; the five ESLint rules do not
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
  from our bundle: prototype wraps in `FoliatePatchDataSource.ts`,
  `FoliateBlobDataSource.ts` or `FoliateStaleColumnizeDataSource.ts`.
- Never change the section content DOM (no injected nodes, no `<ruby>`): it
  shifts foliate's CFIs and breaks highlights, search and TTS. Mark text
  through `TextMarkService` (§Marks over the text) instead.
- Untrusted EPUB text is never written as HTML (`innerHTML`,
  `<foreignObject>`) and never sent over the bridge by the reading aid.
- Every file name crossing the bridge, either way, goes through
  `FoliateSectionHrefDataSource` (#31).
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
through `console.*`; only `FlutterLogDataSource.ts` calls the log routes
directly. Before the channel is set, `FlutterChannelDataSource.send` drops the message
and never logs it: `FlutterLogDataSource` routes `console.*` into `send`, so
logging there would recurse. Until then a `console.error` reaches only the
device's native console.

## Services

The folders, names and import directions are in `docs/architecture.md`; the
five lint rules hold them. Every module has its own `domain/` and `data/`, as
in the Flutter app: a Service reaches the host, foliate or a dictionary only
through an interface in `domain/repositories/`. This section holds how the
container wires the page.

- `index.js` runs `new AppContainer().start()` and nothing else. `start()`
  creates one Awilix container (`awilix/browser`, `InjectionMode.PROXY`,
  `strict: true`) and registers every part as a singleton under its class name
  in lowerCamelCase; an implementation is registered under its interface's
  name (`foliateReaderRepository` is a `FoliateReaderRepositoryImpl`). Each
  registration is a factory, `asFunction((c: AppCradle) => new X(c.a, c.b))`,
  that hands the class its collaborators from the cradle, as the Flutter app's
  `sl<T>()` does; not `asClass`, whose classic mode reads parameter names the
  bundle shortens. The names are string literals, never `Class.name`: the
  production bundle shortens class names. Order: the foliate patches and `FoliateBlobDataSource` first
  (before any view is built), then the Services, whose host repositories
  register the routes, then the seven foliate listeners, then
  `FlutterLogDataSource.install()`, then `flutterChannelDataSource.connect()`.
- A class takes its collaborators as constructor parameters, listed, each kept
  in a `private readonly _<name>` field named after its class; there is no
  `*Dependencies` interface (`name-matches-folder` leaves it no folder). Every
  part with behaviour (a data source, a repository, a Service, a part in
  `domain/services/<module>/`) is built only in `AppContainer`: no class
  builds one with `new`, in a field or a static factory, and no part takes
  per-call data in its constructor (a data source is a singleton whose
  methods take the range, the book or the point). Only entities, DTOs,
  errors, built-ins and per-call third-party objects (a foliate `View` per
  slot, an `EPUB` per open) are built inside a class; a third-party object
  that lives as long as its owner (foliate's `FootnoteHandler`) is
  registered too. Tests build parts by hand, positionally:
  `test/support/ReaderGraph.ts` builds the page, `test/support/CoreParts.ts`
  the core parts a feature's test needs. Do not add a part for a step of a
  Service: it goes in the Service. `domain/services/` holds only Services; pure
  logic a Service is handed (the reading aid's language rules and finders),
  registered in the container like every part, is a role-named class in
  `domain/services/<module>/`, and anything that touches
  the DOM, the layout, drawing, an event or foliate's book goes behind a
  repository (the list is in `docs/architecture.md`), its pieces in
  `data/data_sources/`. A data source is the low-level I/O on one outside
  thing (foliate's view or book, a document's DOM and layout, the host
  channel, the reader server); a helper of one or two methods is not one,
  but a private method of the class that uses it, or part of the data source
  that works on the same thing. No `domain/` file touches the DOM
  (`no-dom-in-domain`). A repository holds no Service (`layer-direction`):
  an event comes back through a `Listener` interface the Service implements,
  and what a drawing needs of another feature comes in as an entity the
  Service builds (`TextMarkReadingAidAreasEntity`).
- Each feature that talks to the host has a `<Prefix>HostRepository` and its
  `<Prefix>HostRepositoryImpl`: the routes it registers (`listen…`, a
  malformed payload warned of and dropped) and the messages it sends
  (`send…`), with the DTOs in `data/data_transfer_objects/` mapping each
  payload to an entity. A Service never names a route.
- `FoliateReaderRepository` (`core/foliate/`) is foliate's side: the view and
  its preload slots, opening a book, page turns and jumps, position,
  geometry, the time a re-layout takes to settle and the patches foliate
  needs, behind `FoliateReaderRepositoryImpl` and its data sources. `core/`
  imports no feature (`module-boundary`), so it knows no Flutter message and
  no Service.
- The repository tells one listener per moment, seven setters
  (`setDocumentLoadedListener`, `setActiveSectionLoadedListener`,
  `setWritingModeListener`, `setPositionListener`, `setPageChangedListener`,
  `setPaintConfirmedListener`, `setLayoutSettledListener`); each moment has
  exactly one listener, which does the work in the order the moments give
  (`features/reader/`'s four Services, and `ReadingPositionService` for
  writing mode, position and paint). A moment never gains a second listener.
- `core/` and `features/reader/` hold no state of a feature: a value named
  after a feature, the route that sets it, and a rule of a feature (what a
  fixed-layout page does without, #43) belong to that feature's Service. A
  Service reaches a document through the repository's feature-free members
  (`applyRootClass`, `startLayoutSettleTimer`, `getAllLoadedContents`): the
  reading aid keeps each document's reserve (`reader-reading-aid`,
  `reader-reading-aid-zhuyin`) and sets the classes itself.
- `window.communicationService` is the host's convention (the host calls `receive`
  on it); who may read and write the `window` members is in
  `docs/architecture.md`. There is no `window.readerApi`.

## JS-Flutter bridge

Messages are `{route, data}` through `FlutterChannelDataSource`; the routes
are the `register('…')` and `send('…')` calls in the `*HostRepositoryImpl`
files. Startup order: Flutter injects `window.appApi` → `AppContainer`
registers every route → `connect()` → `channelReady` → Flutter sends
`setSpreadMode`, then `main` (#26–#28), ended by `loadDone`.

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
  on every engine, so Android and iOS show the same: `TextMarkDrawingRepositoryImpl`
  registers each range on foliate's overlayer under `<layer>:<index>`, and
  `TextMarkNegativeDrawDataSource` draws a `g` filled white with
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
  `rt` / `rp` / `rtc` (`BookTextBlockDataSource.isUnderRubyReading`, narrower than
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
  column `ReadingAidZhuyinDrawDataSource.findZhuyinColumnBox` gives, the same one
  `ReadingAidZhuyinDrawDataSource.drawReading` draws in. The drawing asks on every draw: the answer changes with the aid's
  switch and mode. It asks through the `TextMarkReadingAidAreasEntity`
  `TextMarkService` builds over `ReadingAidService` and hands to every
  paint; the drawing holds no Service. The pinyin and kana the aid draws above the text (right
  of it in vertical text) sit in the line gap, but their descenders reach
  into the characters' box and the box reaches out past it (below), so
  each box has every one of them it meets cut out, however much it meets
  the characters (they are never under the text, unlike a picture), its own
  line's and the next line's alike. The aid answers their boxes for the
  whole page (`ReadingAidService.findAboveReadingBoxes`, from the drawings
  `ReadingAidAboveDrawDataSource.drawReading` made, read by
  `ReadingAidAboveDrawDataSource.findAboveReadingBoxesOf`, one
  `ReadingAidAboveDrawDataSource.findAboveReadingBox` per drawing: the same
  placing, not a second calculation), asked once per draw; a box is compared with
  each only once it meets their bounds. The zhuyin is not cut out.
- Inverted text alone can fall short of contrast on a picture or a mid-tone
  background the book paints under it, so the marked text is stroked:
  `TextMarkDrawingRepositoryImpl` puts the attribute `data-<layer>-text`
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
  alpha 0 whatever the red, green and blue, judged by `SharedCssColorEntity`, which `TextMarkDrawingRepositoryImpl` and
  `TextStyleService` (for a section's own background) both ask. A stroke and its paint order are
  inherited, so `[data-ng-read-aloud-text] *` sets the stroke width to 0,
  written before the attribute's rule of the same weight, which then wins
  only on an element carrying the attribute itself. Each box of the negative reaches 3 px
  past its text on every side, half the stroke, so the stroke is inverted
  with the glyph; a box too slim to hold a character is dropped before it
  reaches out, or it would invert a band of empty page. Reaching out must not
  invert a ruby reading or a picture beside the text (`BookTextBlockDataSource.isPicture`;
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
  `FoliateReaderRepositoryImpl` hands it to foliate once, through
  `FoliatePreloadDataSource.broadcastStyles`, whose cache gives it to views opened
  later. What changes is a variable on each document's root, as an inline
  style, with no fallback in the rules: `TextStyleService` writes (through
  `TextStyleDocumentRepository`)
  `--reader-font-size` (e.g. `21px`), `--reader-line-height` (e.g. `1.9`),
  `--reader-font-color` and `--reader-theme-font-color` on every loaded
  document when one changes and on a document when it loads, before its
  first layout; `TextMarkService` writes `--reader-page-color` (below,
  through `TextMarkDrawingRepository`). The
  font colour is `inherit` while the section in view paints a solid
  background of its own and no image, judged again on each change and each
  load in view; the theme's font colour is always the theme's, for the
  read-aloud stroke.
- What counts as a footnote body is written in two places: the hand-written
  selectors in `book-content.sass` (after its `@namespace`, which CSS takes
  only before every rule) that hide it, and `BookTextEpubMarkerDataSource`'s table that answers
  `isFootnoteBody`. `test/core/book-text/data/data_sources/BookTextEpubMarkerDataSource.test.ts` holds the two together.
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
  document inherits no variable of the outer page. `TextMarkDrawingRepositoryImpl` sets the inline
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

`FoliateReaderRepositoryImpl._isVerticalRl` drives every axis swap: page visibility, visible
start offset, page-break offsets and scroll lock use top/bottom and
`scrollHeight` / `scrollTop` in vertical-rl. New geometry code must swap too.

## Gotchas

Numbered because code comments cite them: keep a number when you edit its
entry, give a new one the next number, and delete entries for code that's gone.

1. **Shadow DOM is forced open** (`FoliatePatchDataSource.installShadowDomOpenMode`),
   which scroll lock and #8 depend on. Don't add another patch or revert it.
2. **WebKit auto-scrolls the paginator during text selection**; `FoliateReaderRepositoryImpl`'s
   scroll lock resets it while a `Range` selection is active.
4. **One section per view.** `getContents()` returns one entry; other
   sections' annotations are re-added on `create-overlay`.
7. **A hot restart does not reload WebView assets**: restart the host fully.
8. **Column count:** foliate's `divisor = min(--_max-column-count-spread,
   ceil(containerWidth / --_max-inline-size))`, readable from the paginator's
   shadow `#top` via `getComputedStyle`. Below 720 px it is one column.
   `max-inline-size` is a CSS length and goes with its unit
   (`FoliateReaderRepositoryImpl.setMaxInlineSize` sends `720px`): the paginator
   uses it inside `calc()`, where a bare `720` minus a percentage is invalid, and
   WebKit then drops `#top`'s grid template (no margins, a background 98 px wide,
   a column of the wrong height). Chromium does the same.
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
    runs separately) and hands it to `FoliateStaleColumnizeDataSource` to replay.
17. **iOS WKWebView loads a `blob:` iframe as an empty document** (no `load`,
    no CSP event), so the reader hangs. `FoliateBlobDataSource`'s WebKit-only polyfill
    swaps `src` for `srcdoc` read from the registered `Blob`. Never
    `fetch(blob:)`: CSP blocks it. On-device debugging goes through
    `ios-webkit-debug-proxy`, whose commands must be wrapped in
    `Target.sendMessageToTarget`.
18. **Tap-to-open-image:** select both `img` and SVG `image`; iOS sends no
    `click` on non-interactive elements, so listen to `pointerup` with a
    movement guard; read bytes from `FoliateBlobDataSource`, never `fetch(blob:)`;
    check iframe elements with `localName`, not `instanceof`.
23. / 24. **A preload slot columnized before the width settled keeps a stale
    column width** after it becomes active (a swap is a CSS transform, and a
    narration `goTo` navigates in place — neither fires the `ResizeObserver`).
    `FoliateStaleColumnizeDataSource` re-renders when the section's stride differs from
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
29. **rAF is suspended while the page is hidden**; `FoliateReaderRepositoryImpl.waitForPaintCommitAsync`
    returns at once when `document.hidden`, or `paintConfirmed` stalls.
30. **`Paginator.goTo` is not serialized.** Overlapping calls land out of
    order. Every move of the view in viewport through `FoliateReaderRepositoryImpl` — page
    turns, voice follows and jumps (`gotoAsync`, in-text links) — runs in
    its page-move lock, released once the view lands. Every move a voice
    makes to follow what it reads goes through `FoliateReaderRepositoryImpl.followVoiceAsync`:
    one at a time, a later one taking over, and turned again only when the
    reader's own turn lands after it. `isPageMoving` counts turns and
    follows, not jumps.
31. **foliate keys files by `decodeURI`**, which keeps `%23 %26 %3F …` as the
    book wrote them, while the host uses the fully decoded name. Compare through
    `FoliateSectionHrefDataSource`, never decode a host name again; the shared corpus is
    `test/fixtures/section_href/corpus.json`.
32. **The book is read one entry at a time.** Never hand `view.open` a File,
    Blob or URL (foliate would unzip it all in the page); build it with
    `FoliateBookEntryDataSource.openBookAsync()`, one `EPUB` per view. Loader rules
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
    or `searchFailed`. `FoliateBookEntryDataSource` aborts requests after 30 s with an
    `AbortController` (`AbortSignal.timeout` needs iOS 16).
38. **iOS text autosizing inflates the font**; `book-content.sass` sets
    `-webkit-text-size-adjust: 100% !important` on `html`.
39. **The read text depends on the layout, as a screen reader's does.**
    The read-aloud sentences, element ranges and highlight take it from one
    decision, the one `BookTextDocumentRepositoryImpl` (`bookTextDocumentRepository` in the cradle,
    one per page), on the section's laid-out document. A text node is read unless markup skips it
    (`BookTextBlockDataSource.isSkipped`: ruby, script-like tags, `hidden`,
    `aria-hidden`, `inert`, inline `display:none`, a closed `<details>` past
    its first `<summary>`, footnote markers, footnote and endnote bodies, endnotes
    and footnotes containers, page-break markers, pull quotes), it sits in a link
    that leads to a note though not marked `noteref`, or the layout hides it
    (`BookTextBlockDataSource.isShown`: no box, `visibility` not `visible`, or under
    `content-visibility: hidden`); transparent, off-page and clipped text is
    read. A voice following such text keeps the page where it is when the
    text has no place on any page (`BookTextBlockDataSource.isPlacedOffEveryPage`:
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
    `BookTextEpubMarkerDataSource` (`epub:type` with or without the namespace, and `role`). A
    link leads to a note when the element its href names, in this section or
    another, is marked footnote / endnote, sits inside one, or sits inside an
    endnotes / footnotes container (the container itself is not a note).
    Only the target's markup tells, so a judgement first resolves the
    document's links (`BookTextEpubMarkerDataSource.listUnmarkedLinks`), and
    `BookTextDocumentRepositoryImpl` finds each target through
    `FoliateSectionHrefDataSource`, the same lookup `FootnoteService` makes,
    and asks `BookTextEpubMarkerDataSource.isPartOfNote` of it. The answer
    depends only on the book's files, so the repository keeps the answers for
    the page (one book open) and each href is looked up once, across
    judgements and `layoutSettled`; a link inside a note is not looked up. Only a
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
    `FoliatePreloadDataSource._disposeSlotView`.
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
    `BookTextBlockDataSource.isVisibleOnPage` passes and no `inert` ancestor
    holds; any other tap is a tap on empty space.
43. **A fixed-layout (pre-paginated) book is shown by foliate's `FixedLayout`,
    which is no paginator.** foliate's `View.open` picks `foliate-fxl` when
    `book.rendition.layout` is `pre-paginated`, so the bundle holds
    `fixed-layout.js` (`app/index.js` imports it once; `core/` must not, as it
    registers its element when evaluated and `jest.resetModules()` would
    define it twice). `FixedLayout` has no pages, columns, `#container`,
    writing mode, `atStart`, `setStyles` or overlayer; its `getContents()` holds
    `{doc}` only; a spread is a pair of frames scaled by a CSS `transform`, one
    of them an SVG with no `body` when a spine item is a picture.
    `FoliateReaderRepository.isFixedLayout` (`view.isFixedLayout`) tells it.
    - **`core/foliate/` makes it look like a paginator.** The reader chooses one
      page or a pair, never the book (`FoliateFixedLayoutDataSource.decideShape`): a
      pair when `setMaxColumnCount` asked for two and the width passes the
      paginator's own test; a change closes the view and opens the book again
      in the new shape on the same section (`_reshapeFixedLayoutAsync`, under
      the page-move lock). `setState` keeps its fields: the page is the spread,
      the chapter the run of sections the table of contents marks
      (`FoliateFixedLayoutDataSource.findChapterStartsAsync`), `bookFraction` 1
      on the last spread (`FoliateFixedLayoutDataSource.findPlace`).
      `FoliateFixedLayoutOverlayDataSource` (installed by
      `FoliatePatchDataSource` as a wrap of `dispatchEvent` and `getContents`)
      gives each frame an overlayer before any `load` listener hears of it and
      fits its `viewBox` to the frame's scaled size; the SVG has no transform,
      so `TextMarkService`'s blend still inverts the text. A spread always
      reports its first page (`installFixedLayoutArrivalSide` wraps
      `goToSpread` with the start side: right in a `rtl` book), as `index`,
      the CFI and the chapter hang on the side it was entered from; recheck it
      when the submodule moves. The previous and next spreads are preloaded,
      keyed by the spread's smallest section index (every `sectionIndex`
      `FoliatePreloadDataSource` stores is such a key), and a turn swaps the
      slot in the direction the book's `dir` gives; a change of shape drops
      both. No voice slot (#41): the voice reads past the neighbours in a
      temporary view (`showAlone`). No start-page realign (#13) or
      re-columnize (#23); the column setters start no layout settle of their
      own.
    - **Each feature keeps its own rule.** Pointer coordinates and range rects
      are in the frame's px, so a distance in screen px is the scale times it
      (`FoliateFixedLayoutDataSource.readFrameScale`). Image tap (#18) needs a primary pointer, a
      hold under 500 ms and a move within 10 screen px on a fixed-layout page
      (`ImageTapService`); text style writes no variable
      (`TextStyleService`); the reading aid draws nothing and opens no
      reserve (`ReadingAidService`, so a mark reaches over no zhuyin column);
      the footnote's temporary view shows the note's page alone and takes every
      note as shown, as no stylesheet reaches the page. Selection, lookup,
      highlights, search, the swipe blocker and read-aloud run as on a
      reflowed page: a page is one section, so a sentence never crosses one
      and `readAloudPageTurns` answers no turns.
    - **A page that is one `svg`** (a `vertical-rl` page with
      `<svg width="100%" height="100%" viewBox=…>` directly in its `body`, the
      usual shape of a Japanese fixed-layout book) is drawn with its width taken
      from the wrong side of the `viewBox` on WebKit 16.0: 2250 x 1500 for a
      1000 x 1500 `viewBox`, so a vertical document overflows to the left and
      shows only the right of the page. iOS 26.5 draws it right.
      `FoliateFixedLayoutDataSource.watchFullPageSvg` (called in `_onLoad`) puts
      the width right, as an `!important` inline size, once foliate has sized the
      page's frame. Measured on a simulator; the cause inside WebKit is not known.
      A laid-out page answers `getComputedStyle` in used pixels (`2250px`, never
      `100%` or `auto`), so it reads what the `svg` asks for from its own inline
      style or `width` / `height` attributes (a size a stylesheet gives it is not
      seen), and takes a `100%` that resolved against the page as one that is not
      wider than the page. jsdom answers `getComputedStyle` with the declared value,
      so a unit test of such a check passes on a page a real engine fails: check
      it in a real browser.
    - **A bare JPEG or PNG spine item** is a document the browser writes, with
      its own `<meta name="viewport" content="width=device-width…">`; foliate
      reads that before the image's size, gets NaN and draws a cropped strip,
      so `FoliateFixedLayoutDataSource.removeImageViewport` takes the meta out in the `load`
      event (found with IDPF's `haruko-jpeg`).
    - **Not covered:** a book mixing layouts (foliate's `rendition.layout` is
      the book's, so it opens in the paginator, as IDPF's `cole-voyage-of-life`
      does), a zoom route, and iOS opening a bare JPEG or SVG spine item
      through the `srcdoc` swap (#17), unchecked on a device. The host is told
      nothing of the layout: `loadDone` carries no payload.
44. **The floor is iOS 15.0, and parts of it are only checked, not run.**
    `babel.config.js` targets `ios_saf 15.0` and the last two Chromes, with
    core-js polyfills (`useBuiltIns: 'usage'`) for the built-ins our code and
    foliate's use that iOS 15.0 lacks (`Object.groupBy` / `Map.groupBy`, which
    foliate's `epub.js` calls to open any book, are iOS 17.4; `Array.at`,
    `findLastIndex` iOS 15.4). A polyfill installs only where the engine lacks
    the built-in. A new built-in in our code or foliate's gets its polyfill by
    itself; a new one on a receiver Babel cannot see through may not.
    - **A regex lookbehind is a syntax error before iOS 16.4**, which stops the
      whole bundle. foliate's `paginator.js` has one, in the call that strips
      `-epub-`; `scripts/babel-plugin-foliate-lookbehind.cjs` rewrites that one
      call at build time into an equal one without it, and fails the build for
      any other lookbehind in code Babel handles. It is removable when foliate
      drops it: grep `foliate-lookbehind`.
    - **Packages under `node_modules` are not run through Babel.** `npm run
      check:floor` (`scripts/check-bundle-floor.cjs`) reads the built bundle as
      ES2022 and refuses a lookbehind, a class static block or `#x in object`,
      and a style rule nested in another (inside a `<style>` block or a CSS
      string in the bundle), so an update that brings one fails CI. It checks
      syntax only.
    - **Constructable stylesheets are iOS 16.4.** foliate's `FixedLayout` builds
      `new CSSStyleSheet()` and sets `adoptedStyleSheets` in its constructor, so
      a fixed-layout book (#43) could not be opened before that.
      `construct-style-sheets-polyfill` (the first import of `app/index.js`,
      `test/app/AppEntryPolyfills.test.ts` holds the order) does nothing where the
      engine has them, and elsewhere puts each adopted sheet in a `<style>` it
      puts back when foliate's `replaceChildren()` clears the root, a
      microtask later: the host's `:host` rule is in place before the first
      layout, not in the same call.
    - **Nested CSS is iOS 16.5.** foliate's paginator stylesheet nests rules
      (`&.vertical`, a nested `@container`), which Safari before 16.5 drops, and
      with them the vertical-writing size caps and the portrait column cap of
      `#top`. `scripts/babel-plugin-foliate-nested-css.cjs` runs
      `postcss-nesting` over each `<style>` block of a template literal at build
      time, so the bundle holds the flat rules (CSS with no nesting comes out
      byte for byte; nested CSS it cannot rewrite safely fails the build).
      It is removable when foliate drops the nesting: grep `foliate-nested-css`.
      On a phone in portrait the caps change nothing, so the effect shows on a
      wide or landscape page.
    - **Known gap below the floor, not fixed:** container queries are iOS 16.0,
      so on iOS 15 the portrait column cap of `#top` stays lost.
    - **Never run on an iOS 15 / 16 WebKit.** What is checked is the syntax
      (`check:floor`), that the polyfills install when the built-ins are
      removed (Chromium with them deleted; with constructable stylesheets
      removed too, a `foliate-fxl` element gets its `:host` style, also after
      `replaceChildren()`), and the unit tests. Run a
      reflowed book, a vertical-rl book and a search on a real device or an
      old simulator before saying a version supports it.
