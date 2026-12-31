# Gotchas

Numbered because code comments cite them: keep a number when you edit its
entry, give a new one the next number, and delete entries for code that's gone.

1. **Shadow DOM is open**: our foliate fork attaches every shadow root of its
   own in `open` mode (upstream uses `closed`), which scroll lock and #8
   depend on. Keep it when you merge upstream.
2. **WebKit auto-scrolls the paginator during text selection**; `FoliateReaderRepositoryImpl`'s
   scroll lock resets it while a `Range` selection is active.
4. **One section per view.** `getContents()` returns one entry; other
   sections' annotations are re-added on `create-overlay`.
7. **A hot restart does not reload WebView assets**: restart the host fully.
8. **Column count:** foliate's `divisor = min(--_max-column-count-spread,
   ceil(containerWidth / --_max-inline-size))`, readable from the paginator's
   shadow `#top` via `getComputedStyle`. Below 720 px it is one column.
   In vertical text the height takes the place of the width, and the columns
   stand one above the other. The count is two until the page sets it, so
   `ColumnLayoutService` applies the first mode the host sends, `single` too.
   `max-inline-size` is a CSS length and goes with its unit
   (`FoliateReaderRepositoryImpl.setMaxInlineSize` sends `720px`): the paginator
   uses it inside `calc()`, where a bare `720` minus a percentage is invalid, and
   WebKit then drops `#top`'s grid template (no margins, a background 98 px wide,
   a column of the wrong height). Chromium does the same.
   In vertical text foliate would stack two columns one above the other on a
   tall screen. Vertical text always takes one: `FoliatePreloadDataSource` puts
   a rule on `#top.vertical` in each paginator's shadow root, so a book that
   mixes both keeps the asked count in its horizontal files. A fixed-layout file
   has no paginator, and its spreads are not affected.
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
    A place missing from its file is found out before the view moves
    (`_isPlaceInFileAsync`), but a jump into another section can still end the
    same way: an element the book hides never scrolls, and neither does a place
    missing from a file that parsing can't tell about. The new section stays
    where the previous `#anchor` put it (no page at all for a range of the old
    document, the last page after a turn back into a section).
    `_goToResolvedPlaceAsync` goes to the section's start first.
14. **The host's local server stays up for the whole reading session**: the reading
    aid can be turned on after `loadDone`, and a reading file or word list can
    arrive then; the page fetches it from `dict/` on it.
    iOS may take the listening socket of a suspended app away without telling it
    (Apple TN2277), so `WebServerRepositoryImpl` binds the server again, on the
    same port with the same routes, whenever the app comes back to the
    foreground.
15. **Strict CSP in `src/app/index.html`**, inherited by the section iframes:
    no inline `<script>`, no `eval` / `new Function` / WASM (webpack stays
    `devtool: false`); a worker only from the page's own files (`worker-src
    'self'`, for the formula worker); every fetch same-origin (`connect-src 'self'` — no
    cross-origin fetch, XHR, WebSocket or beacon); `style-src` keeps
    `'unsafe-inline'`; `blob:` / `data:` allowed for img, font, media, frame.
16. **`Paginator.render()` meets a null `doc.body`** while a preload slot is
    loading. Our foliate fork's `render()` skips that re-layout and does it
    once the section has loaded (`#renderPending`), at the width the container
    has then.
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
    re-expand that deref `#view` after a slot may be destroyed.** Our foliate
    fork runs both only while the view is still live. The `fonts.ready`
    re-expand that `View.load` schedules has the same hole and is not guarded
    yet.
26. / 27. / 28. **Startup is renderer-driven.** `onPageFinished` is not "JS
    ready" (iOS fires it for `about:blank`), and Chrome 150+ injects
    `window.appApi` a tick after `index.js` runs, so `connect()` polls for it
    (2 s, then `console.error`) and sends `channelReady`. Flutter sends
    `setSpreadMode` before `main`, and `BookOpenService` applies the cached settings
    between `open()` and `goTo`, so the first section lays out in the right
    column count.
29. **The page can't tell when it is drawn.** A `requestAnimationFrame`
    callback runs before the drawing, never while the page is hidden, and the
    WebView hands its frames on by a clock of its own. So the page only says that
    a navigation is over (`navigationLanded`), a re-layout settled or the marks
    changed, which the Dart package passes on at once. What needs the page drawn
    is a picture of it, and `takeSnapshot` waits for that by itself: the native
    side asks the WebView (`dart/lib/src/core/web_view_snapshot/`). Never count
    frames for it, here or in Flutter: a picture taken on a count can show the
    page before.
30. **`Paginator.goTo` is not serialized.** Overlapping calls land out of
    order. Every move of the view in viewport through `FoliateReaderRepositoryImpl` — page
    turns, jumps, voice follows and opening (`gotoAsync`), and the follow of a
    browser's scroll (#57) — runs in
    its page-move lock, released once the view lands. Every move a voice
    makes to follow what it reads goes through `FoliateReaderRepositoryImpl.followVoiceAsync`:
    one at a time, a later one taking over, and turned again only when the
    reader's own turn lands after it. `isPageMoving` counts turns and
    follows, not jumps.
31. **foliate keys files by `decodeURI`**, which keeps `%23 %26 %3F …` as the
    book wrote them, while the host uses the fully decoded name. Compare through
    `FoliateSectionHrefDataSource`, never decode a host name again; the shared corpus is
    `test/fixtures/section_href/corpus.json`. A place the host asks to go to is a URL as
    the book writes it instead (`OEBPS/ch%201.xhtml#p2`, from the container's root):
    foliate decodes its file part, but looks an anchor up as it arrives, so `decodeAnchor`
    decodes that first. A bare file name still opens its file, for the oldest bookmarks.
32. **The book is read one entry at a time.** Never hand `view.open` a File,
    Blob or URL (foliate would unzip it all in the page); build it with
    `FoliateBookEntryDataSource.openBookAsync()`, one `EPUB` per view. Loader rules
    foliate relies on: `getSize` is synchronous; a missing entry loads as
    `null`, not a throw; an entry the listing lacks is still requested;
    `loadBlob` with no type gives an empty-typed `Blob`, as zip.js did.
33. **A section whose load rejects strands the reader**: foliate's paginator
    loses its place in the book and turns no page past the section it was
    showing, also once the server answers again. So `openBookAsync` wraps
    `section.load` and no load rejects: a refused section document, and a
    section any of whose entries cannot be reached, show as a blank XHTML
    page, and `BookOpenService` sends `chapterLoadFailed` on the active-view
    `load`, after `loadDone`. An entry request whose connection fails is sent
    once more first. A preload slot whose section could not be reached is
    dropped, so the page turn loads it afresh rather than show the blank page;
    a view opened for a move the reader asked for keeps it.
34. **`section.createDocument()` bypasses the loader's `data` hook** (search,
    `getTOCItemOf`, the check before a jump), so `openBookAsync` wraps it to
    parse a refused section as the same blank page. It also skips the loader's
    second try as HTML: a file that isn't valid XHTML ends at the error, in a
    `parsererror` document, until the view has loaded it once.
35. **`chapterLoadFailed` goes once per section per page load**, keyed by
    section name, since each preload slot has its own `EPUB`.
36. **On iOS a tap the host's tap catcher wins still reaches the WebView.**
    `LookupService` samples "popover open" at `pointerdown` and sends
    `onLookupDismissRequested` instead of looking up.
37. **A whole-book search always ends in a message**: `setSearchResultList`
    or `searchFailed`, unless a newer search or `clearSearch` ended it first.
    `FoliateBookEntryDataSource` aborts requests after 30 s with an `AbortController` (`AbortSignal.timeout` needs iOS 16).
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
    file is never kept as one, in a mixed book too: the voice reads it in a
    temporary view (#43). They are in
    `_listAllSlots()`, so every style, column-count and inline-size broadcast,
    root-class toggle and `getAllLoadedContents` pass includes them: up to
    two more documents in memory, re-laid out on each layout change, and two
    more for every per-document overlay pass.
42. **A tap's caret lands in text the reader can't see.**
    `caretRangeFromPoint` gives the caret nearest the finger on its line,
    in transparent, `visibility: hidden`, clipped, off-page or `inert` text
    too. `LookupService` looks up only a text node that
    `BookTextBlockDataSource.isVisibleOnPage` passes and no `inert` ancestor
    holds; any other tap is a tap on empty space. So is a tap on a reading: the
    caret falls in the book's own `rt`, or in the text beside a reading the
    aid drew, which `ReadingAidService.hasReadingAt` tells.
43. **A fixed-layout (pre-paginated) file is shown by foliate's `FixedLayout`,
    which is no paginator.** foliate's `View.open` picks `foliate-fxl` when
    `book.rendition.layout` is `pre-paginated`, so the bundle holds
    `fixed-layout.js` (`app/index.js` imports it once; `core/` must not, as it
    registers its element when evaluated and `jest.resetModules()` would
    define it twice). `FixedLayout` has no pages, columns, `#container`,
    writing mode, `atStart`, `setStyles` or overlayer; its `getContents()` holds
    `{doc}` only; a spread is a pair of frames scaled by a CSS `transform`, one
    of them an SVG with no `body` when a spine item is a picture.
    `FoliateReaderRepository.isFixedLayout` (`view.isFixedLayout`) tells it
    for the view in viewport, `isFixedLayoutDocument` for a document.
    - **A book may mix the two.** Our foliate fork gives each section its
      itemref's `layout` and `spread`. foliate shows one layout per view, so
      every view opens a fresh `EPUB` whose `rendition.layout` is that of
      the file it opens at (`FoliateFixedLayoutDataSource.prepareBook`), and
      a move across the two layouts opens the target file afresh in the next
      slot and swaps it in (`_reopenViewAsync`, `reopenAtAsync`). A book of one
      layout still moves in place as foliate moves it. The page direction of
      a mixed book is decided once, at open: the book's
      `page-progression-direction`, else the writing mode of its first
      reflowed file (`_decideMixedBookDirectionAsync`); it becomes every
      slot's `book.dir` and goes to the host as `setState.isRtl`. A book of
      one layout keeps its own rule. Our fork's paginator caps a file marked
      `page-spread-center` or `rendition:spread-none` at one column
      (`--_max-column-count-spread` on `#top`; `uncappedSize` keeps the room
      `canRenderSpread` reads) and puts a blank column before a file whose
      `page-spread-*` mark asks for the other side.
    - **`core/foliate/` makes it look like a paginator.** The reader chooses one
      page or a pair, never the book (`FoliateFixedLayoutDataSource.decideShape`): a
      pair when `setMaxColumnCount` asked for two and the width passes the
      paginator's own test. The spreads are the fork's `getSpreads` over the
      whole book, kept as a table keyed by section index
      (`buildSpreadTable`): a reflowed file ends a spread and is in none, and
      two centered pages in a row are a spread each. `FixedLayout` builds its
      spreads only when it opens a book, so a change of shape rebuilds the
      table and opens the page in view afresh in a new view, on the same
      section (`_reshapeFixedLayoutAsync`, under the page-move lock).
      `setState` keeps its fields: the page is the spread, the chapter the
      chapter's own fixed-layout spreads, as the table of contents marks it
      (`FoliateFixedLayoutDataSource.findChapterStartsAsync`), `bookFraction` 1
      on the last spread of a book of pages only and foliate's own in a mixed
      book (`FoliateFixedLayoutDataSource.findPlace`), `isFixedLayout` true, and
      `pageCfis` lists the CFI of each page the spread shows, as `startCfi`
      names its first page only, so a host can tell a bookmark on the second
      page of a pair is in view.
      Our foliate fork's `FixedLayout` gives each frame an overlayer before
      any `load` listener hears of it, lists it in `getContents()` with its
      `index`, and fits its `viewBox` to the frame's size on every layout; the
      SVG has no transform, so `TextMarkService`'s blend still inverts the
      text. A spread always reports its first page (the fork's `goToSpread`
      enters it on the start side: right in a `rtl` book), as `index`, the CFI
      and the chapter hang on the side it was entered from; recheck it when
      you merge upstream. The previous and next spreads are preloaded,
      keyed by the spread's smallest section index (every `sectionIndex`
      `FoliatePreloadDataSource` stores is such a key; a reflowed file is its
      own), the neighbours of the whole book's reading order
      (`findNeighbourKey`): `nextPage` swaps in the next slot and `prevPage` the
      previous one, whatever the book's `dir`; a change of shape drops both. No voice slot (#41): the voice reads past the neighbours in a
      temporary view (`showAlone`). No start-page realign (#13) or
      re-columnize (#23); the column setters start no layout settle of their
      own.
    - **Each feature keeps its own rule, per document.** Pointer coordinates and range rects
      are in the frame's px, so a distance in screen px is the scale times it
      (`FoliateFixedLayoutDataSource.readFrameScale`). Image tap (#18) needs a primary pointer, a
      hold under 500 ms and a move within 10 screen px on a fixed-layout page
      (`ImageTapService`); text style writes no variable
      (`TextStyleService`); the reading aid draws nothing and opens no
      reserve (`ReadingAidService`, so a mark reaches over no zhuyin column);
      the footnote's temporary view shows the note's page alone and takes every
      note as shown, as no stylesheet of ours reaches the page in it (a page
      in the reader's own view gets the links' alone, #49). Selection, lookup,
      highlights, search and read-aloud run as on a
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
    - **Packages under `node_modules`, except foliate-js, are not run through Babel.** `npm run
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
45. **A touch on the margins never reaches a section's document.** The paginator
    listens for touches on its own element as well as in each section's document,
    and events do not cross the iframe between them: a swipe that starts in the
    header, footer or gap around the text goes only to the element. Catching
    `touchmove` in the documents alone let the paginator scroll along with the
    finger under the host's own animation and snap once more on the lift, so one
    swipe turned two pages. The swipe is turned off in foliate itself: the
    `no-swipe` attribute of our fork, set on every paginator by
    `FoliatePreloadDataSource.broadcastSwipeEnabled`.
46. **foliate turns the page under a selection.** About 0.7 s after a selection
    dragged with a pointer passes the end or the start of the page, the paginator
    turned to the page it reached. iOS left the selection handles where they
    were on the screen, so the selection looked as if it began on the new page.
    It is turned off in foliate itself: the `no-selection-turn` attribute of our
    fork, set on every paginator as it opens by `FoliatePreloadDataSource`. The
    selection can still take in text past the page.
47. **foliate's hit test answers the drawing on top, whoever drew it.** Its
    `show-annotation` comes from `Overlayer.hitTest`, newest drawing first, and
    the reading aid and lookup register their drawings on the same overlayer
    with the range of the text they belong to. With readings shown, a tap on a
    user highlight answered a reading's key and the highlight could not be
    opened. `HighlightService` finds the tapped highlight itself, among the
    highlights only (`HighlightDocumentRepository.isOnRange`); do not go back
    to the event.
48. **A page is photographed only while it is on screen.** The WebView's picture
    is of what the WebView shows, so a page near the one in view has to be
    raised over it (`PagePreloadService`). The reader's own page never moves for
    that: moving it would send foliate's events and lose its place. Another page
    of the same section comes from a second layout of it, off-screen, and one
    past the section's edge from the preloaded neighbour. The reader's own view
    is made transparent meanwhile, because the page has no background to hide it
    with, and still takes the taps. Every page move waits until the raised page
    is put away, so a host must always send `hidePreloadedPage` after
    `showPreloadedPage`; the Dart package's `preloadPage` does. The host
    covers the page in view meanwhile, so there is no picture while text is
    selected, and the wait for the second layout ends once text is selected or
    the page in view is laid out again. A fixed-layout book has no second
    layout, so only the pages one spread away can be shown. When the window
    changes size the renderer puts the raised page away itself, before the
    next paint: the host's cover has the old size, so the host drops it at
    once, and the raised page would show.
49. **iOS draws its tap highlight over the WebView, not in the page.** The grey
    on a tapped link is a native view at a fixed place, which fades out after
    the tap. A link jump is faster, so the grey stayed over the page jumped to,
    and `takeSnapshot` put it in the pictures of that page and the one after
    it. Nothing tells a host when it's gone. Chromium ties its highlight to
    the link, so there it leaves with the page. `book-link.sass` turns a
    link's highlight off and shades a pressed link with `:active`, which
    belongs to the link's own document. The paginator gets that stylesheet after
    `book-content.sass`; a fixed-layout page, which has no `setStyles`, gets it
    from `FoliateFixedLayoutDataSource.addStylesheet`. Keep a link's
    `-webkit-tap-highlight-color` at `transparent`. iOS WebKit shows `:active`
    only where the document listens for touches: foliate's paginator adds a
    `touchstart` listener to each section, while a fixed-layout page has only
    pointer listeners. Checked on an iPhone: no grey is left after a jump.
50. **On WebKit a prefixed MathML element (`m:math`) is an unknown element.** A
    WebKit section loads through `srcdoc` (#17), which is always read as HTML,
    and HTML knows no namespace prefixes: the formula would show as plain text.
    `FormulaDocumentRepositoryImpl` renames the elements before foliate loads
    the section. Every node keeps its place, so no CFI changes.
51. **foliate counts a blank page after a box taller than the page.** Its page
    count is the number of columns the section's boxes reach into, so a
    picture in a box of `height: 100vh` was followed by an empty page.
    `FoliateTrailingBlankPageDataSource` wraps `Paginator.pages` at startup and
    leaves out the pages at a section's end on which nothing starts and nothing
    is drawn; an empty paragraph with a height keeps its page after a page
    break. It wraps `scrollToAnchor` too, so an anchor on such a page lands on
    the last page left. A right-to-left section keeps foliate's count, because foliate places
    its pages from the section's end by that same count, in private code.
52. **foliate leaves inline boxes out of WebKit's line boxes.** Its `columnize`
    sets `-webkit-line-box-contain: block glyphs replaced` on a section's root
    against clipped glyphs. WebKit then counts the line height of the block
    and the ink of the glyphs, never the line height of an inline element: a
    title sized on a `span` in its paragraph stood against the subtitle, with
    0.08 of its own size between them instead of 0.40 (iOS 27.3). Chromium
    doesn't know the property. `book-content.sass` gives `body` the initial
    value, `block inline replaced`, and every element inherits it. Adding
    `inline` next to `glyphs` doesn't bring a title's line height back. Lines
    that hold a superscript or larger inline text are therefore about as wide
    on iOS as on Android. WebKit also takes the half-leading of a `ruby`'s own
    line height off the room of its reading, so on WebKit a `ruby` has a line
    height of 1, in a `@supports` rule that Chromium skips.
    foliate's value guards the first line of a page: without it iOS cuts the
    accents off capitals there at line heights up to 1.2. Below 1.3 the root
    has the class `reader-close-lines`, which brings foliate's value back
    unless the document has readings, whose own minimum is larger. A title sized on an
    inline element stands close to the next line again there. The class goes by
    the body's line height, the book's times the reader's. A line in it that the
    book sets to 1.2 or less can still lose the tops of its accents at the top of a horizontal page
    (0.11em at 1.0, a trace at 1.2).
53. **A picture in a box longer than the page is cut at the page's edge.** On
    the side pages follow one another (the height in vertical text, else the
    width), foliate caps a picture to `100%` of the box around it, or to the
    maximum the book gives it. Either may be longer than the page: a box of
    `height: 100vh` or `width: 1500px`, a `max-width: 1100px`. The other side
    has a cap in px. `FoliatePictureLimitDataSource` measures the section once
    it is laid out, and gives a maximum in px only to a picture that the edge of
    a page runs through, and to the boxes around it that are too long; every
    other picture stays as the book has it. It measures instead of reading the
    styles beforehand because a frame that is still hidden answers wrong:
    WebKit gives `0px` for `auto` and for a percentage, and `vh` is 0. It runs
    after a section's first layout (`create-overlay`, before foliate goes to
    the place asked for), after each `Paginator.render`, and when the text
    changes size. The limits come off before foliate lays out again, or foliate
    would keep them as the book's own maximum. foliate counts the pages and
    goes to the reader's place within `render`, and again when the body changes
    size. Limits put back as they were change no size, so a section with limits
    is laid out a second time with them in place, and the `relocate` of the
    first layout is dropped. Left alone: what the book moves over the edge with
    a negative margin, and a second picture pushed past the edge by the one
    beside it.
54. **A page turn can come before the layout of a new container size.** The
    container has its new size before foliate's `ResizeObserver` lays the
    section out again, so a turn in between measures the old layout with the
    new page size and lands on another page. With no room for a page (a side
    of `#container` at 0), no text is in view: foliate then anchors to the
    `body`, and every later layout goes to the section's first page. So
    `_turnPageAsync` waits until the container has a size and has the section
    laid out for it (`recolumnizeIfResized`) before it turns. That takes two
    `render()` calls in a row: `expand()` measures the text before it writes
    the page's new length on the root, so the first call counts the pages of
    the old size, and near the section's end a turn would skip pages (foliate
    makes up for it a frame later, when its `ResizeObserver` sees the root). A
    picture alone on its page has no rects to return to (#13), so the turn
    anchors to its element; a rotation with no turn still loses such a page. A
    page inside an empty box taller than the page is lost either way: the
    `body` is all foliate finds there.
55. **A table or a formula wider than the page is shrunk by its styles, right after
    the first layout.** A page is a CSS column, so what is wider is painted over the
    next page. `WideContentShrinkService` first lifts the widths the book set and
    holds the table to the page, at the size of its own text. Only when that is not
    enough does it write a smaller `font-size` and smaller white space for
    everything in the table, all in `style` attributes. `zoom` and `transform` are
    no way out: the rects read inside such an element don't match the page, and
    every mark over the text is drawn from those. The white space is read while the
    table is `display: none`, as a laid-out page answers `auto` and percentages in
    used pixels. It runs on foliate's `create-overlay`, which comes after a
    section's first layout and before foliate works out the page to go to, so a jump
    lands on the right page. After that a `ResizeObserver` on `body` and a
    `MutationObserver` on the root's style tell of a new layout. A re-layout writes
    the root's style too, so a table that measures as it did last time is left
    alone, or the two would go round forever. Starting over from the book's sizes
    lays the section out several times, which froze a font size drag for many
    seconds in a chapter full of formulas (WebKit runs every queued step before it
    draws). So a new style is dealt with once a frame, and until the layout settles
    a table only gets the size its last measures ask for; `handleLayoutSettled` then
    does the full work. A formula that fills a whole line, and is longer at its own
    size, doesn't start over even then: all of it shrinks by one ratio, so
    `rebaseRatios` counts that from the new text size and nothing is laid out. Any
    other does, as at its own size it may go to the next line. WebKit prepares a
    font again for every new size, and for the `math` font a browser gives a formula
    that takes about 50 ms: a drag stood still for more than a second when many
    formulas got too wide at once. A drawn formula shows no letter, so
    `book-content.sass` gives it `sans-serif`. A table that is only held to the page
    keeps the book's own sizes, so it follows a dragged font size by itself; a
    shrunk one has its sizes in px and doesn't. What the settle left a little too
    long must not be adjusted again: the settle would undo that, which is a new
    layout, and so on forever. Code that writes a `style` attribute for a while must
    put back only the properties it wrote (as `TextMarkBackingDataSource` does), not
    the whole attribute: the table may have changed size in between. WebKit splits a
    table written across a vertical page between two pages, and only its first part
    has the first rect; hence the sum of a row's rects and `break-inside: avoid`. An
    Android WebView draws no text under 8 px unless told to, so the Dart package
    lifts that limit (`removeMinimumFontSize`); in a plain Chromium window the limit
    doesn't exist. A drawn formula (`docs/formulas.md`) is all in `em`, so it needs
    only the `font-size`, and only what is inside its side padding has to fit, but
    for a vertical book, where the whole box must stay on one page. An engine with
    no `style` object on MathML (an Android WebView before 109) leaves a wide
    formula as it is. What is shrunk opens on a tap, and a badge at its top right
    corner says so (`WideContentBadgeDataSource`). The badge is on foliate's
    overlayer, so foliate draws it again after every layout; it takes the colour of
    the text around, and the page shows through its arrows, as a book may paint a
    light page in a dark theme. `book-content.sass` keeps 19 px of room for it above
    what is drawn smaller, and as much below, so that a formula of one line is tall
    enough to tap. It can't be a margin, which a page break drops, nor padding,
    which a table with collapsed borders ignores: a formula has a transparent border
    and a table empty captions from `::before` and `::after`. WebKit may leave that
    caption behind at the end of a page, and a formula nearly as tall as the page
    gets less room; then the badge moves into the margin beside the content. The
    overlay takes no pointers, so the section document listens for taps on a badge.
    The badge is 18 px, too small for a finger, so the blank within 48 px around it
    takes the tap too; a word, a picture or other content there keeps its own tap,
    and the area ends where the page does. The host names the badges for screen
    readers (`setWideContentOpenLabels`, sent before `main`). A screen reader
    presses one with a `click`. VoiceOver first sends a touch at the badge's middle,
    which opens the content as a finger's does, so a click right after a tap on the
    same content is dropped. The badges come after the section's text for a screen
    reader, as they stand outside its document.
56. **What stands off-screen to the right can be scrolled into view.**
    `overflow: hidden` keeps the reader from scrolling `#app`, not the browser: it
    scrolls to what a screen reader or the Tab key moves to. A view at
    `translateX(100%)` is room to scroll to, and all of them stood in the same
    place, so the page showed two sections over each other until the book was opened
    again. Nothing can be scrolled to on the left of a left-to-right page, so every
    view out of viewport stands at `translateX(-100%)`. `overflow: clip` would do
    too, but WebKit has it only from iOS 16. Every view but the one in viewport is
    also `inert`, so its text is no stop for a screen reader or the Tab key. WebKit
    has that from iOS 15.5; before it only the place helps.
57. **The browser scrolls the paginator to what a screen reader moves to.** The
    pages of a section stand side by side in `#container`, and moving to text on
    another one scrolls it there. Chromium centers the text it moved to, so the
    page could stop between two. foliate ignores a scroll on paginated text, so
    the host still told the old page number, and the next turn went on from a
    page it had never heard of. `FoliateReaderRepositoryImpl` listens to the
    paginator's `scroll` event: an offset other than the one foliate last
    reported is the browser's, and the page most in view is landed on as any other
    move (gotcha #30). The blank page 0 is the exception and is never followed:
    the offset drops there when the container loses its size for a frame (#54) or
    a section goes before the next one is laid out, and following it took the
    reader to the chapter's first page, or told the host of a second landing.
    Nor is anything followed while the container has no size. A selection drag
    scrolls it too (#2); that one is undone, not followed. Checked in Chromium
    with a scroll like the screen reader's; WebKit is not checked.
58. **The page numbers stand in the feet foliate makes anew at each layout.**
    `Paginator.feet` holds an element under each column, in the 48 px margin and
    over the book's background. Every layout replaces them with empty ones,
    and none may be painted empty, so `PageNumberService` writes the numbers on
    the `relocate` of every view and whenever its feet are replaced. The second
    is for a layout with no `relocate`: one that keeps a page with only a
    picture on it (#13). A view
    out of viewport needs them too: a page is photographed for a page turn
    before it is in view. A wide page of vertical text gets two feet, though it is
    one page. `page` and `pages` count spreads, so a side's number comes from
    the column count, less a blank column at either end of the section. A WebView
    may draw all text larger by the system's font size, as Android's does, and the
    size the host sends has that in it already, so `PageNumberMarginRepositoryImpl`
    measures the zoom against a canvas, which has none. A long press in a margin
    selected the whole frame of the book on iOS, so nothing in the page itself
    is selectable (`main.sass`); a section's own document still is.
59. **Chromium scrolls to the wrong page for a piece of a split paragraph.** A
    screen reader takes a block whole, unless it has a link, a ruby, a `br`, an
    `abbr` or the like in it: then it takes the text between them piece by piece.
    Where such a block goes on over a page break, Chromium takes the place of a
    line in its own part of the block for the same place in the first part
    (`LayoutText::QuadsInAncestorInternal`; `getClientRects()` is right). So
    moving to a piece on a later page scrolled to the block's first page, and
    moving on to the next link scrolled forward again. In a chapter cut by `br`
    alone, as Aozora Bunko writes them, that is the chapter's first page. The page
    can't ask what the screen reader is on, but the scroll centers the wrong place
    to within a pixel or two, so `FoliateMisplacedTextDataSource` works out that
    place for each text of the page last landed on and of the two beside it, and
    the reader lands on the page the matching text starts on. Full lines all have
    the same middle, so several texts may match; the nearest to the one found last
    wins, in the direction the last two give. That can take the reader one page
    too far or leave it one page behind, for a few pieces: after a tap on another
    text of the page, before two texts have been found, or if the screen reader
    asks for the same text twice, which counts as a move to the next one. What
    this doesn't cover: where the wrong place is already in view, nothing scrolls.
    The page then follows at the next link or ruby, and in a chapter cut by `br`
    alone with neither, it never leaves the first page. A jump of more than a page
    (from the host's page number into the end of the chapter) still lands on the
    block's first page. Text that runs right to left is not looked at. The focus
    box of the screen reader is drawn by Chromium and stays in the wrong place, so
    it is mostly out of view. The CDP command `DOM.scrollIntoViewIfNeeded` on a
    text node scrolls the same way.
