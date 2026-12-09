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
`WebViewController` to put in a `WebViewWidget`, and the core, highlight and
snapshot repositories for that book. The package registers nothing in a
service locator: you wire it.

A fixed-layout (pre-paginated) EPUB, such as a comic or a picture book, opens
the same way and is shown page by page as its author drew it. The core
repository's `isFixedLayout` says so once `init` has completed. On such a book
the font size, line height, colour and justification settings do nothing, so
an app can hide those controls. One page or two side by side follows the
column count the app asks for, as for a reflowed book, and a page is a spread:
the page numbers `setState` reports count spreads within the chapter the table
of contents marks. Highlights, text selection, word lookup, footnote sheets,
search marks and image taps work on the pages that have text or images.
Read-aloud works (`getReadAloudSentences`, the highlight and the follow): a
page is one sentence source, a page with only pictures has no sentences, and
the page `setState` reports is always a spread's first page, whichever side it
was entered from. A page turn lands on a preloaded neighbouring spread when it
has loaded, as in a reflowed book, in the direction the book's own page
direction gives; a direction an app overrides is not read specially. What does
nothing on a fixed-layout book: the font size, line height, colour and
justification settings, and the reading aid (it draws no pinyin, zhuyin or
kana). Preloading was measured in Chromium, not on a device's web view.

The page comes with the package, so the app lists no assets of its own. To
move to a newer renderer, change the tag.

On iOS, a Swift plugin (`NovelGlideRendererPlugin`, Swift Package Manager
only) adds two things WebKit needs: a switch that turns off the web view's own
scrolling (it takes every drag while the keyboard is up), and a snapshot of the
page for page-turn animations. It reaches the `WKWebView` through
`webview_flutter_wkwebview` 3.26 or later.

## Licence

[GNU Affero General Public License v3.0 only](LICENSE) (`AGPL-3.0-only`). A
commercial license is available for use in closed-source products; for
inquiries, see https://novelglide.kai-wu.net.
