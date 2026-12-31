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
- `docs/gotchas.md`: the numbered gotchas indexed at the end of this file.
- `docs/text-marks.md`: how marks over the text are drawn.
- `docs/formulas.md`: how a formula becomes a picture.
- `SECURITY.md`: untrusted input, upstream advisories, what never reaches a log.
- `NOTICE.md`: third-party components and their licences.

## Build system

- Setup: `npm ci`. After a change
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
  `dart/`, `flutter pub get`, `dart run build_runner build`, `dart format`,
  `dart run dart_lints` (the shared `dart_lints` rules, flags in
  `dart_lints.yaml`; the five ESLint rules do not reach it) and `flutter test`.
  Generated `*.freezed.dart` / `*.g.dart` files are never committed (gitignored);
  CI generates them, and the release puts them in the `dart-v` tag, because pub
  does not run `build_runner` for a git dependency. Every
  directory under `dist/` is listed in `dart/pubspec.yaml`'s assets (Flutter
  does not descend into one); the release refuses to publish when they differ.
- The reading data is not in the build. NovelGlide-CDN makes one file per
  notation (its README, "Reading files"), the host downloads it and serves it as
  `dict/taiwan-zhuyin.json` / `dict/hanyu-pinyin.json`, or for Japanese the
  `dict/*.dat.gz` files kuromoji asks for, out of the one archive; and
  `setReadingData` tells the page it is there. Until then that notation draws
  nothing, a tap finds one character, and no error is sent. A change to a file's
  shape is a new format number in that repo; `ReadingAidZhReadingFileDto` reads
  the Chinese one.
- The words a tap on Chinese text is cut into come from a second download, one
  word list per script (that repo again): kuromoji's twelve files in one archive,
  served as `dict/hant/*.dat.gz` / `dict/hans/*.dat.gz`, and `setWordList` tells
  the page it is there. A tap finds one character until both the script's reading
  file and its word list are there; drawing the readings needs only the reading
  file and never cuts words with the list. A wrongly cut word is fixed in the
  data there, never by a rule here. kuromoji loses the characters after two
  consecutive surrogate pairs, so `cutChineseWords` takes those out first.
- A wrong Chinese reading is fixed in NovelGlide-CDN, never here: a reading that
  depends on the text around the word (換行 is ㄏㄤˊ) is a line of its
  `taiwan_context_rules.txt`, and no code names a character. The exceptions
  that are code are the variants that are words of their own too (于, 鈔), in
  `ReadingAidZhVariantMapper`.
- `test/fixtures/reading_map/` is a copy of that data for the tests only. Copy the
  files over from a CDN build when a test needs the newer readings
  (`test/fixtures/reading_context/sentences.txt` checks the context rules). Each
  keeps its own licence (see `NOTICE.md`).

## Hard constraints

- `foliate-js` is an npm dependency installed from our public fork
  `NovelGlide/foliate-js`, pinned by full commit in `package.json`; the fork
  merges upstream from time to time. A fix to
  foliate itself goes in the fork, in foliate's own style (no semicolons, no
  lint of ours), as few lines as it takes, so an upstream merge rarely
  conflicts; then the pin moves to the fork's commit (README, "Changing
  foliate-js"). Never edit it in `node_modules/`. Its tests are in
  `test/foliate-js/`. What works around the browser rather than foliate stays
  in our bundle (`FoliateBlobDataSource.ts`, the Babel plugins in `scripts/`).
  Three foliate behaviours are changed from our side too, because a wrap of
  public members is enough and the fork stays closer to upstream: the page
  count (`FoliateTrailingBlankPageDataSource.ts`, #51), a section whose load
  rejects (`FoliateBookEntryDataSource.ts`, #33) and how long a picture may be
  (`FoliatePictureLimitDataSource.ts`, #53).
- Never change the section content DOM (no injected nodes, no `<ruby>`): it
  shifts foliate's CFIs and breaks highlights, search and TTS. Mark text
  through `TextMarkService` (§Marks over the text, `docs/text-marks.md`) instead.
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
  register the routes, then the eleven foliate listeners, then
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
  `<Prefix>HostRepositoryImpl`: the routes it registers (`listen…`) and the
  messages it sends (`send…`), with the DTOs in `data/data_transfer_objects/`
  mapping each payload to an entity. A route with a payload is registered with
  `FlutterChannelDataSource.registerParsed`, which warns of a malformed one and
  drops it. For `goto` and `searchInWholeBook` it also tells the host that the
  move or the search failed (`onMalformed`); no other route answers a malformed
  payload. `main` and `setReadingAid` fall back to defaults instead. A Service
  never names a route.
- `FoliateReaderRepository` (`core/foliate/`) is foliate's side: the view and
  its preload slots, opening a book, page turns and jumps, position,
  geometry, the time a re-layout takes to settle and the patches foliate
  needs, behind `FoliateReaderRepositoryImpl` and its data sources. `core/`
  imports no feature (`module-boundary`), so it knows no Flutter message and
  no Service. A book may mix fixed-layout and reflowed files, and a view lays
  out only one kind, so a move across them opens a view afresh (#43): a
  Service asks `isFixedLayoutDocument(doc)` what a document is;
  `isFixedLayout` says only what the view in viewport shows.
- The repository tells one listener per moment, eleven setters
  (`setSectionTextListener`, `setDocumentLoadedListener`, `setSectionLaidOutListener`,
  `setActiveSectionLoadedListener`,
  `setWritingModeListener`, `setPageLandedListener`, `setPositionListener`,
  `setPageChangedListener`,
  `setNavigationLandedListener`, `setLinkJumpListener`,
  `setLayoutSettledListener`); each moment has
  exactly one listener, which does the work in the order the moments give
  (`features/reader/`'s four Services, and `ReadingPositionService` for
  writing mode, position and landing, `PageNavigationService` for a link's
  jump, `FormulaService` for a section's text before foliate loads it,
  `WideContentShrinkService` for a section's first layout, and
  `PageNumberService` for a landing of any view, in viewport or not). A moment never
  gains a second listener.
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

The Flutter end is `dart/`. `dart/lib/src/features/` has one folder per
feature, named as in `src/features/` (`book-open` is part of `reader/`).
`dart/lib/src/core/` holds what they share: `bridge/`, the values `epub_cfi/`
and `ruby/`, and the platform's side (`web_server/`, `web_view_snapshot/`,
`ios_web_view_settings/`, `android_web_view_settings/`). `bridge/` only carries
messages (`BridgeWebViewDataSourceImpl`) and knows no feature; each feature's
`<Feature>RepositoryImpl` reads its own routes off it (`watchSignal`,
`watchPayload`) and gives them their shape with its own DTOs and converters,
ending in `skipMalformed()` so a payload it cannot read reaches no listener.
`reader/` opens the book, serves the page and the book's entries
(`ReaderServerRepositoryImpl`) and puts the features together in
`ReaderBridgeBundle`. A feature may import `core/`, `core/` never
imports a feature, and no feature but `reader/` imports another
(`restrict_import_targets` in `dart_lints.yaml`). An app reaches the page only through
what `dart/lib/novel_glide_renderer.dart` exports and never names a route, so
a route or a code changes in `src/` and `dart/lib/` in the same commit. The
enum codes both sides send are listed in
`test/fixtures/reader_bridge_codes/codes.json`, which the jest suites and the
Dart suite (`RendererCorpora`, reading `../test/fixtures`) both check.

## Formulas

`features/formula/` shows a book's MathML as MathJax draws it, as a picture
over the `math` element, which keeps its content. A formula takes no selection,
highlight or lookup. MathJax runs in a worker (`dist/formula/worker.js`, entry
`src/app/formula-worker.js`) started by the first section with a formula, so a book
without one never loads it. Read `docs/formulas.md` before you change any of it.

## Marks over the text

New drawing over the book's text goes through `TextMarkService` (`textMarkService`
in the cradle): a feature gives a layer (`TextMarkLayerEnum`), ranges and a style
(`TextMarkStyleEnum`), and never touches `CSS.highlights`, the overlayer or a class
of its own. Every rule for the book's own documents lives in
`src/sass/book-content.sass`, or in `book-link.sass` for a pressed link (#49); no
code builds a rule (`TextStyleBookCssDataSource` only repeats the book's line heights as a
variable). How the mark is drawn, backed, ordered with the reading aid and
repainted is in `docs/text-marks.md`: read it before you change any of them.

## Vertical writing mode

`FoliateReaderRepositoryImpl._isVerticalRl` drives every axis swap: page visibility, visible
start offset, page-break offsets and scroll lock use top/bottom and
`scrollHeight` / `scrollTop` in vertical-rl. New geometry code must swap too.

## Gotchas

The full entries are in `docs/gotchas.md`. Code comments cite them by number
("CLAUDE.md gotcha #23"): keep a number when you edit its entry, give a new one
the next number here and there, and delete both for code that's gone.

1. Shadow DOM is forced open
2. WebKit auto-scrolls the paginator during text selection
4. One section per view
7. A hot restart does not reload WebView assets
8. Column count
10. A page turn across sections fires `relocate` twice
12. `object-fit` does nothing on an inline `<svg>`
13. A CFI whose range has no client rects makes foliate's `scrollToAnchor` a silent no-op
14. The host's local server stays up for the whole reading session
15. Strict CSP in `src/app/index.html`
16. `Paginator.render()` meets a null `doc.body`
17. iOS WKWebView loads a `blob:` iframe as an empty document
18. Tap-to-open-image
23. / 24. A preload slot columnized before the width settled keeps a stale column width
25. `Paginator.setStyles()` schedules a rAF repaint and a `fonts.ready` re-expand that deref `#view` after a slot may be destroyed
26. / 27. / 28. Startup is renderer-driven
29. The page can't tell when it is drawn
30. `Paginator.goTo` is not serialized
31. foliate keys files by `decodeURI`
32. The book is read one entry at a time
33. A section whose load rejects strands the reader
34. `section.createDocument()` bypasses the loader's `data` hook
35. `chapterLoadFailed` goes once per section per page load
36. On iOS a tap the host's tap catcher wins still reaches the WebView
37. A whole-book search always ends in a message
38. iOS text autosizing inflates the font
39. The read text depends on the layout, as a screen reader's does
40. `view.close()` throws on a view with no inner view
41. Voice slots are whole sections kept for read-aloud
42. A tap's caret lands in text the reader can't see
43. A fixed-layout (pre-paginated) file is shown by foliate's `FixedLayout`, which is no paginator
44. The floor is iOS 15.0, and parts of it are only checked, not run
45. A touch on the margins never reaches a section's document
46. foliate turns the page under a selection
47. foliate's hit test answers the drawing on top, whoever drew it
48. A page is photographed only while it is on screen
49. iOS draws its tap highlight over the WebView, not in the page
50. On WebKit a prefixed MathML element (`m:math`) is an unknown element
51. foliate counts a blank page after a box taller than the page
52. foliate leaves inline boxes out of WebKit's line boxes
53. A picture in a box longer than the page is cut at the page's edge
54. A page turn can come before the layout of a new container size
55. A table or a formula wider than the page is shrunk by its styles, right after the first layout
56. What stands off-screen to the right can be scrolled into view
57. The browser scrolls the paginator to what a screen reader moves to
58. The page numbers stand in the feet foliate makes anew at each layout
59. Chromium scrolls to the wrong page for a piece of a split paragraph
