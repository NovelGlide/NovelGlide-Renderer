# novel_glide_renderer

A Flutter plugin that hosts the
[NovelGlide renderer](https://github.com/NovelGlide/NovelGlide-Renderer) in a
WebView and gives Dart a typed interface to it. The package owns everything
between Dart and the page:

- the bridge: the JSON messages (`{ route, data }`) to the page and back, the
  route names and the codes on them;
- a local server that serves the page and hands the book to it one archive
  entry at a time;
- the built page itself, as the package's assets.

An app calls the Dart interfaces and never sees a route, a message or the
server.

## Using it

Depend on a `dart-v<semver>` tag of the renderer repository:

```yaml
dependencies:
  novel_glide_renderer:
    git:
      url: https://github.com/NovelGlide/NovelGlide-Renderer.git
      ref: dart-v1.0.0
```

It needs Flutter 3.44 or later. Build one `ReaderBridgeFactory` for the life
of the app, handing it your `ReaderBookEntryDataSource` (the one thing only the
app can do: read one entry of the open book's archive), and call
`createBundle()` each time a book opens. The bundle holds the
`WebViewController` to put in a `WebViewWidget`, the core repository that opens
the book, and one repository per feature (page navigation, search, highlights,
read-aloud and so on) for that book. The package registers nothing in a
service locator: you wire it.

The readings of Chinese and Japanese text are data the app downloads: hand each file to
`setReadingFile` on the core repository, before the book opens or when the
download lands. Without the file of a notation the page draws no reading of it,
and a tap finds one character instead of a word. Chinese needs one more file for
a tap, the word list of the book's script: hand it to `setWordListFile` the same
way. `lookUpAgain` on the lookup repository repeats the last tap once the files
are there. When your dictionary lacks a tapped Chinese word, look up the first
of its `innerWords` that it has, and pass that word's index to
`setLookupHighlightExtent` so the highlight covers it.

A fixed-layout (pre-paginated) EPUB, such as a comic or a picture book, opens
the same way and is shown page by page as its author drew it. One page or two
side by side follows the column count the app asks for, as for a reflowed
book, and a page is a spread: the page numbers `setState` reports count
spreads within the chapter the table of contents marks, and always name a
spread's first page. Highlights, text selection, word lookup, footnote
sheets, search marks, image taps and read-aloud work on the pages that have
text or images (a page with only pictures has no sentences). The font size,
line height, colour and justification settings and the reading aid do
nothing on such a book; the package does not report the layout.

`getReadAloudSentences` gives the sentences of a section for a voice. For a voice
that can be told how to read a word, pass `withReadings: true`: each sentence then
has `readings`, the parts a voice may get wrong. In a Traditional Chinese book they
are the characters read otherwise than they are by themselves, in numbered pinyin,
and those the book's own ruby reads otherwise than the reading data does; in a
Japanese one, the book's own ruby where it reads a word otherwise than the
reading data does, in kana. `isFromBook` tells the book's own from the data's:
keep audio apart by them, as two sentences with the same text may be read two
ways. They need the reading file of the book's language
(`setReadingFile`), and are empty without it and in any other book.

Formulas (MathML) are drawn by MathJax and behave like pictures: they can't be
selected, highlighted or looked up. `initialize` takes the text shown in place
of a formula that can't be drawn (`formulaErrorText`), in your app's language.

A tap on the text looks the word up, also inside a highlight; a tap on a reading,
the book's or one the reading aid drew, looks nothing up. To let the
reader change highlights, call `setHighlightEditing(isEditing: true)` on the
highlight repository: lookup is then off, and a tap says which highlight it is
on (`onHighlightTapped`) or that it is on none (`onTappedOutsideHighlights`).
`pickHighlight` frames one in the colour of `markOutlineColor`, which is on the
text mark repository. Every mark is drawn by what is behind the text: a line or
a frame gets darker or lighter where its own colour can't be made out there.

A table or a formula wider than the page is shrunk to the page's width. A tap on
one that was shrunk hands it to the app as HTML that stands on its own
(`onWideContentClick` on the wide content repository), so the app can show it
at a size that reads well. A formula comes as its drawing (`WideContentEntity`
says how). One that couldn't be drawn is not handed over, and neither is a
table that holds one: a tap there does nothing. An icon at the corner of each says
that it opens; `initialize` takes what a screen reader calls it
(`openFormulaLabel`, `openTableLabel`), in your app's language.

A screen reader that reads the web view goes through a whole chapter without a
page being turned. Leave the web view out of your semantics tree and offer what
the screen reader repository tells instead: `setScreenReaderOn` starts it, and
`onPagesChanged` then gives the page in view and the one on each side of it, cut
into pieces (`ScreenReaderPieceEntity`) with their text, language and place. Turn
the page when the focus moves on to a piece of a page beside, and call `press`
when one is double-tapped. An empty text of a picture or a formula, and a page
with no pieces, are for your app to name in its language.

The page comes with the package, so the app lists no assets of its own. To
move to a newer renderer, change the tag.

On both platforms a native plugin (`NovelGlideRendererPlugin`) has the web view
take a picture of the page for page-turn animations. The picture waits by
itself until the page is drawn, and until the app is back when it is out of
sight; the events of the page (`onNavigationLanded` and the end of a load) don't
wait for either. On Android it is written in Kotlin, reaches the
`WebView` through `webview_flutter_android` 4.13 or later and needs API 24.

`preloadPage` takes a picture of a page up to a few pages away before the
reader turns to it. That page shows in the web view for a moment, so cover the
web view with a picture of the page in view until the call answers.

On iOS the plugin (Swift, Swift Package Manager only) adds two things WebKit
needs: a switch that turns off the web view's own
scrolling (it takes every drag while the keyboard is up), and a text selection menu without WebKit's "Copy
Link with Highlight" (the link it copies from a book opens nothing). It reaches the `WKWebView` through
`webview_flutter_wkwebview` 3.26 or later.

## Licence

[GNU Affero General Public License v3.0 only](LICENSE) (`AGPL-3.0-only`). A
commercial license is available for use in closed-source products; for
inquiries, see https://novelglide.kai-wu.net.
