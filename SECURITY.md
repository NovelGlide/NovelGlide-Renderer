# Security

## Reporting a vulnerability

Report a vulnerability privately through GitHub's "Report a vulnerability"
button on the Security tab of this repository. Do not open a public issue for
it.

## Untrusted input

An EPUB is untrusted input. Its markup, styles, scripts, file names and
metadata come from whoever made the book, and the renderer treats all of it as
hostile:

- Book text is never written as HTML (`innerHTML`, `<foreignObject>`) and the
  reading aid never sends it over the bridge.
- The page runs under a strict Content-Security-Policy (`src/app/index.html`):
  no inline script, no `eval` or `new Function`, no WASM, and every fetch is
  same-origin.
- A formula is drawn by MathJax in a worker and comes back as an SVG that is only
  ever used as a CSS image, where no script runs and nothing is fetched.
- A book is read one archive entry at a time, never unzipped in the page, and a
  file name that crosses the bridge goes through `FoliateSectionHrefDataSource`.

## Upstream advisories

`foliate-js` (an npm dependency installed from our fork of the upstream
project) is third-party code that parses and lays out untrusted books, so its
upstream advisories are tracked like this repository's own code. A fix lands
here by merging upstream into the fork, or by a commit to the fork, and then
moving the commit pinned in `package.json` to it. Don't rely on
`npm run audit` for it: it is installed from GitHub, and its version is always
0.0.0. The other runtime npm dependencies are checked by `npm run audit`.

## What never reaches a log

Book content is sensitive. None of the following goes to a log or to the
console, not even at debug level: book text, annotations, bookmarks, the
reading position (a CFI), the book title, search terms, selected text, text
sent to read aloud, and text marks. A diagnostic that needs off-device
reporting uses `console.error` with a code or a kind, never with those values
(see "Logging levels" in `CLAUDE.md`).
