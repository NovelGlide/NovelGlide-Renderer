# NovelGlide EPUB renderer

The EPUB rendering engine for a WebView. It is a TypeScript + Webpack page
built on [foliate-js](https://github.com/johnfactotum/foliate-js): a host
application loads the built page in a WebView, and the page opens a book,
lays it out in columns, turns pages, draws highlights and search results,
looks words up, and adds reading aids (furigana, pinyin, zhuyin) for CJK
books.

## The bridge

The page talks to its host over a JSON bridge. Every message is
`{ route, data }`:

- The host provides a message channel as `window.appApi` and calls
  `window.communicationService.receive` to deliver a message to the page.
- The page registers a handler per route and sends its own messages the same
  way. Once every route is registered it announces `channelReady`; the host
  then sends its settings and asks the page to open a book.
- The host serves the book one archive entry at a time and serves the
  reading-aid dictionaries from `dict/`; the page never unzips a book itself.

The routes are the `register('…')` and `send('…')` calls under `src/`; the
code is the reference. `CLAUDE.md` holds the quirks the code cannot show.

## Install, build and test

Requires Node.js 22.3 or newer.

```bash
git clone --recurse-submodules <this repository>
# or, in an existing clone: git submodule update --init foliate-js
npm ci
npm run lint     # project lint rules, then ESLint
npm run build    # production bundle in dist/
npm test         # jest suites
```

`npm run build:debug` builds without minification, and `npm run dev` serves the
page with hot reload. Details on the tests and mutation testing are in
`docs/testing.md`; the source layout and its lint rules are in
`docs/architecture.md`.

The build output is `dist/index.html`, `dist/index.js`, `dist/main.css` and
`dist/dict/` (the kuromoji dictionary, the two Chinese reading maps and their
notices, fetched lazily for CJK books).

## Releases

Pushing a tag `v<semver>` (it must equal `version` in `package.json`) runs the
Release workflow. It builds and tests the page, then publishes:

- the tag `assets-v<semver>`, and
- a GitHub Release with `renderer-dist.tar.gz` (the contents of `dist/`) and
  `renderer-corpora.tar.gz` (the contents of `test/fixtures/`).

The assets tag points at a commit with no parent that holds only
`pubspec.yaml` (the package `novel_glide_renderer_assets`), `renderer/` (the
contents of `dist/`) and `corpora/` (the contents of `test/fixtures/`). No
branch contains it. A Dart or Flutter consumer pins it as a git dependency and
changes the `ref` to take a new version:

```yaml
dependencies:
  novel_glide_renderer_assets:
    git:
      url: https://github.com/NovelGlide/novel_glide_renderer.git
      ref: assets-v1.0.0
```

The package declares every directory under `renderer/` as an asset, so a file
is read with the key `packages/novel_glide_renderer_assets/renderer/<path>`,
for example `packages/novel_glide_renderer_assets/renderer/index.html`.
`corpora/` is not declared and never goes into an app bundle; read it as plain
files through the dependency's root directory.

A tag is never moved or overwritten: pub caches a git dependency by commit, so
a moved tag would break every lock file that holds it. If a tag exists with
other content, the workflow fails; release a new version instead. A rerun of a
failed job finishes the work when the tag already holds the same content.

To try a build locally, stage the same layout and point a `path:` dependency at
it:

```bash
npm run build
scripts/stage-assets-package.sh ../renderer_assets dist test/fixtures
```

```yaml
dependency_overrides:
  novel_glide_renderer_assets:
    path: ../renderer_assets
```

The out directory must be empty or new; the optional fourth argument is the
version to write (default `0.0.0`). `scripts/publish-assets-tag.sh <semver>`
is the script the workflow runs; its header says how it takes the commit
identity and what it refuses.

## Licence

This repository is licensed under the
[GNU Affero General Public License v3.0 only](LICENSE) (`AGPL-3.0-only`).

A commercial license is available for use in closed-source products. For
inquiries, see https://novelglide.kai-wu.net.

Contributions need a signed CLA; see [CONTRIBUTING.md](CONTRIBUTING.md). To
report a vulnerability, see [SECURITY.md](SECURITY.md).

## Third-party notices

foliate-js (MIT), kuromoji with mecab-ipadic (Apache-2.0 and the NAIST
licence), and the two Chinese reading maps (CC BY-SA 4.0 and CC BY-ND 3.0 TW)
keep their own licences and are not under the AGPL. See [NOTICE.md](NOTICE.md);
a build copies the notices of the data files to `dist/dict/`.
