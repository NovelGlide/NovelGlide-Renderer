# Marks over the text

How the renderer draws over the book's text (the read-aloud highlight and the
frame of a picked user highlight). `CLAUDE.md` holds the short rule; this is the detail.

- New drawing over the book's text goes through `TextMarkService`
  (`textMarkService` in the cradle): one layer (`TextMarkLayerEnum`)
  per feature, each holding `TextMarkRangeEntity`s in one style
  (`TextMarkStyleEnum`). A feature gives a layer, ranges and a style, never
  touches `CSS.highlights`, the overlayer or a class of its own.
  User highlights, search results, the reading aid and lookup still draw on
  foliate's overlayer themselves; all but the aid take their colours from
  `TextMarkColorRepository` ("Colours" below). So does the badge of a shrunk table or formula
  (gotcha #55): it stands beside an element and marks no text.
- `TextMarkStyleEnum` has two members: `Negative` (read-aloud) and `Outline`
  (the user highlight picked for editing, layer `PickedHighlight`), described
  at the end of this list. The negative is drawn one way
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
  each only once it meets their bounds. In vertical text every reading the book
  writes (`rt`) near the text is cut out the same way, as it stands aside for a highlight's
  line, near the next column (below). The zhuyin is not cut out.
- Inverted text alone can fall short of contrast on a picture or a mid-tone
  background the book paints under it, so `TextMarkBackingDataSource` paints a
  solid colour behind the marked text, and the negative inverts that. The
  rest of the paragraph keeps the book's look. The colour has to be under the
  glyphs and no node may be added, so it is extra background layers, one per
  box of the negative, on the block the text is laid out in (computed
  `display`, `findLaidOutBlock`), over the block's own background.
  - The layers are `!important` inline styles, not a rule of
    `book-content.sass`: that sheet does not reach a fixed-layout page (gotcha
    #43). What the block's own `style` attribute says of the background is kept
    and put back when the last mark in the block goes; the rest of the
    attribute is not touched, as other code may change it meanwhile.
  - The colour is the nearest opaque background colour above the text, else
    the page colour, as long as the inverted text has a contrast of 7 with
    it, so on a plain page the mark is just the negative. Otherwise it is
    black or white, whichever gives more. It is chosen on each draw, so
    `TextMarkService.redrawLayers` runs when the page colour or the text
    colour changes.
  - Columns split a block into parts but place its background as if it were
    in one piece: down the page in horizontal text, from right to left in
    `vertical-rl`. The parts before a box are added to its place. A block
    under a `transform` is measured scaled and painted unscaled.
  - A background ends at its block's edge, and a browser moves it to whole
    device pixels. On a picture either would leave a line along the mark's
    edges, so the background is placed 1 px inside the box and `paint` answers
    the margins left over (`TextMarkMarginEntity`), which
    `TextMarkNegativeDrawDataSource.draw` fills over the negative in the
    inverted colour. None where the text already sits on that colour.
  - None is painted for text straight under the `body` (its background goes
    over the whole page, and foliate copies it round the page), for fully
    transparent text (it would hide a scan), or for a text colour not written
    as `rgb()` / `rgba()`.
- Each box of the negative reaches 3 px past its text on every side, a margin
  round the glyphs; a box too slim to hold a character is dropped before it
  reaches out, or it would invert a band of empty page. Reaching out must not
  invert a ruby reading (each cut out one em thick, as its font's box reaches over its
  characters) or a picture beside the text (`BookTextBlockDataSource.isPicture`;
  an `svg`'s own text is a part of its picture, `isUnderSvg`, and is not
  drawn), so their boxes are cut out of each box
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
- A host may keep pictures of the pages, so it is told when the marks on them
  change (`pageMarksRepainted`). Read-aloud says which pages changed, because
  its mark moves at every sentence; no payload means any page may have.
- Every rule for the book's own documents lives in `src/sass/book-content.sass`,
  but for a pressed link's, which are in `book-link.sass` (gotcha #49);
  no code builds a rule. `TextStyleBookCssDataSource` adds one variable to the book's
  own rules ("Line height" below). `main.sass` styles only the outer page and cannot
  reach the section iframes, so webpack hands both files over as CSS text
  (`asset/source`, kept out of `main.css`). Their text never changes:
  `FoliateReaderRepositoryImpl` hands it to foliate once, through
  `FoliatePreloadDataSource.broadcastStyles`, whose cache gives it to views opened
  later. What changes is a variable on each document's root, as an inline
  style, with no fallback in the rules: `TextStyleService` writes (through
  `TextStyleDocumentRepository`)
  `--reader-font-size` (e.g. `21px`), `--reader-font-scale` (that size
  over the one the book gives its body), `--reader-line-scale` (e.g. `1.2`),
  and `--reader-font-color`, with the class `reader-close-lines` where that makes the
  body's line height less than 1.3 (gotcha #52), on every loaded
  document when one changes and on a document when it loads, before its
  first layout, `--reader-ruby-offset` once, when the document loads, and
  `--reader-ruby-shift` once it is laid out, when its fonts are in and when a new
  layout settles;
  `TextMarkService` writes `--reader-page-color` (below,
  through `TextMarkDrawingRepository`).
- Colours: a text, a fill and a line are each judged by what is behind them, not by the
  theme or the section in view.
  - What is behind an element is every background from it up to the root, one over
    another, over the reader's page (`BookTextBackdropDataSource`). A picture counts as
    its average colour once it is read, and a gradient as the average of its stops. One
    that neither repeats nor covers half its box is an ornament beside the text, and
    doesn't count. A mark also goes by an `img` or an `image` the text is placed over, as
    on most fixed-layout pages (`findBackdropAt`); the text itself, judged before the
    layout, doesn't. foliate tells of a load before it shows the frame, so an image that may be
    an ornament counts only after the layout. Then, and when the pictures of a document
    are read (`finishBackdropsAsync`), its texts are judged again
    and every mark on it is drawn again (`TextMarkService.redrawMarksInDocument`).
  - Text (`TextStyleTextColorEntity`): a book that sets both a solid background and a
    text colour is left as it is. Other text has the book's colour, else the reader's,
    and only one with a contrast under 4.5 is changed: a grey one to the reader's, or to
    black or white where that can't be read either, and one with a hue darker or lighter.
    `TextStyleDocumentRepositoryImpl.groupTextColors` reads the texts once, when the
    document loads, with the reader's colour off (class `reader-book-color`), and groups
    them by colour and background. Each element takes its group's variable
    (`--reader-text-color-<n>`) as an inline `color`, but for those that show the body's
    colour anyway. So does one with a background, or with nothing but a formula or a
    drawing in it: a `::before`, a border and a formula show the colour around them. A new reader's colour or page colour writes the variables alone: a
    theme change fades, so one comes on every frame, and reading recalculates a
    chapter's styles. What is in an `svg` or a `math` keeps the book's colours. A solid
    box is marked `data-reader-book-color`: a link in it keeps the colour the book gives it.
  - Fills (`TextMarkBackdropEntity.chooseFill`): blended with the page (`multiply` or
    `color-dodge` under dark text, `screen` or `color-burn` under light), so the text is
    never painted over. The mark's colour is taken at three tenths, and at another
    strength or shade only where the marked text would fall under 4.5 or the mark couldn't
    be told from the page.
  - Lines and frames (`chooseLineColor`): the mark's own colour, darker or lighter only
    where its contrast is under 3. The colour that was saved doesn't change.
  - A mark across several backgrounds is drawn in a stretch for each. Its shapes carry
    `data-reader-mark`, and `TextMarkService` has them coloured again, where they
    stand, before the next paint after a new page, text or outline colour.
- Line height: the reader sets a multiple of the book's own line height (1 is the
  book's), so a rule has to read what the book set. When a document loads,
  `TextStyleBookCssDataSource.exposeLineHeights` repeats each `line-height` of the book's
  stylesheets and `style` attributes in the same rule as `--reader-book-line-height`,
  in em, so it reaches the elements the book's rule does. Each element inside takes that
  em by its own size, as it does a bare number, also where the book wrote `em` or `%`,
  which CSS would hand down as a length. One in px goes by the font size of its rule; where
  the rule has none, it grows with the reader's font size over the one the book gives its
  body, which `readBookSizes` reads once with the reader's stylesheet out of force. A book
  that sets none has 1.5, and so does an element whose line height is a variable of the
  book's own. `book-content.sass` multiplies it on `body`, every element in it and their
  `::before` and `::after`. A book's own rule for a `::first-letter` or `::first-line` gets
  the multiple in itself, or a drop cap would inherit its paragraph's length: a rule of ours
  for every `::first-letter` would split the text of every paragraph. In a document
  with readings the book's counts as at least the room they need, and a multiple below
  1 as 1, so there the slider starts at 1: `TextStyleService` sends the host the least
  one that does anything (`setMinLineHeightScale`, 0.7 or 1) when it changes with the
  section in view or with the reading aid. A `sup` or `sub` there has no line height of its
  own (`--reader-reading-room`), or it would make its line higher than the others.
- In vertical text a highlight's underline and squiggly line run on the right
  edge of the characters, where the readings are, so the readings stand
  `SHARED_VERTICAL_LINE_ROOM` further out: the kana the reading aid draws
  (`ReadingAidAboveDrawDataSource.drawReading`) and the book's own `rt`
  (`--reader-ruby-offset`, 0 in horizontal text and in Chinese), whose
  root class is `reader-ruby-offset`. Neither takes room of its own: in a document with
  readings, drawn (`reader-reading-aid`) or the book's (`reader-ruby`), every line is at
  least twice its characters high (more where the book or the reader sets more), and one offset more in vertical text, so all lines
  stand the same distance apart. In vertical text the readings of a page's first line
  would then reach past the page's edge, so the text moves back by half the offset;
  while the reading aid is on, `ReadingAidService` insets the page instead. Where the book sets emphasis marks (`text-emphasis`, 傍点) on that side, the
  aid's kana stands outside them, 0.5em off the characters, as it does over
  horizontal text. The aid's kana is
  0.5em in vertical text, as the book's `rt` is, and 0.55em in horizontal text. In a column each kana is held to 1em of its own
  (`textLength`): iOS advances small vertical SVG text by up to 1 px more, and long
  readings ran into each other. An engine sets an `rt` beside the box of its
  characters, and the boxes are thicker than the characters by an amount that depends
  on the font and its size (on iOS 1.6 px at 16 px, 0.7 px at 28 px), so
  `TextStyleDocumentRepositoryImpl.alignRubyReadings` measures one laid-out `rt` and
  moves them all by the offset less that (`--reader-ruby-shift`). What the boxes add is
  written in em of the `rt`, so a heading's readings move by more than the text's. iOS's
  Japanese font isn't quite proportional, and there a heading's can be off by 1 to 2 px. The `rt` is moved by its
  padding: both engines move its text by it. WebKit
  keeps every `rt` at `position: static`, and Chromium leaves a transform on one out,
  so neither of those moves it in both. On WebKit the `ruby` itself has a line height
  of 1, and its `rt` a negative margin that keeps it from widening the line: WebKit takes the space a larger one leaves beside the characters off the
  `rt`'s room, and the reading ran into the line before. Measure both engines, and iOS itself, by the
  ink on a screenshot. In Chinese the line runs on the
  left edge, so pinyin and the book's `rt` keep to the characters, as they do in
  horizontal text. The `rt` is moved there too, with an offset of 0 (in horizontal text
  only on WebKit: Chromium sets it close by itself, and any padding or margin moves it out): in iOS's Chinese
  font the boxes add 5 px at 18 px, and the readings of a page's first line were cut off. Both count from the
  characters' edge, half a font size from the middle of their box, never from
  the box's own edge: a box is about 1em thick in some fonts and 1.45em in
  others. The line leaves out the book's own readings
  (`HighlightDocumentRepositoryImpl`), which foliate's boxes hold.
- What counts as a footnote body is written in two places: the hand-written
  selectors in `book-content.sass` (after its `@namespace`, which CSS takes
  only before every rule) that hide it, and `BookTextEpubMarkerDataSource`'s table that answers
  `isFootnoteBody`. `test/core/book-text/data/data_sources/BookTextEpubMarkerDataSource.test.ts` holds the two together.
- The page colour belongs to `TextMarkService`, the only thing that needs it
  inside the WebView: the WebView is transparent, Flutter paints the page
  behind it, and a blend never reaches past the WebView, so without it a book
  with no background of its own is inverted to white. The service handles
  Flutter's `setPageColor` and writes `--reader-page-color` on the outer
  page's root once per new value, on the root of each loaded section
  document at every page change, and on a document each time a mark is drawn
  in it. A new value alone is not written on a document without marks: every
  frame of a theme change brings one, and each write there recalculates the
  chapter's styles. No
  record of which roots hold it: the root itself does, and writing the same
  value again costs WebKit no style work. The frame reads
  the outer root's; the colour behind the marked text is chosen from its own
  document's, as a frame's document inherits no variable of the outer page. `TextMarkDrawingRepositoryImpl` sets the inline
  `background-color: var(--reader-page-color)` on the iframe element of a
  document it draws a mark in, and takes it off when it erases the layer
  there; every other frame stays transparent, so a theme change shows no seam
  where no mark is. Not on the outer page: preloaded and voice views sit under
  a transform, which a blend does not reach past. Not through
  `foliate-view::part(filter)`: that also selects foliate's `#background` and
  beats its inline style, so a book's own colour around the page would turn
  into the theme's. A theme change draws the marks again, as the colour
  behind the text is chosen from the new one; while a
  mark is shown the frame turns a few frames after Flutter's page (accepted).
- Erasing takes the ranges the layer was painted from: overlayer keys are
  `<layer>:<index>`, and foliate cannot list the keys it holds.
- `Outline` is one frame per line round a range's text, whatever inline
  elements the line is made of (`TextMarkOutlineDrawDataSource`). It takes the
  same shown text as the negative (`TextMarkTextBoxDataSource`), the zhuyin
  column included, and joins the boxes of one line; the same line of the next
  column is a frame of its own. Its colour is `--reader-mark-outline-color` on
  the outer page's root, which the host sets with `setMarkOutlineColor`, darker or
  lighter where it can't be made out ("Colours" above). It blends with nothing, so it needs no page colour on the iframe
  element and no backing.
