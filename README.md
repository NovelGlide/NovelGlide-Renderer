# NovelGlide EPUB renderer

The EPUB rendering engine for a WebView. It is a TypeScript + Webpack page
built on [foliate-js](https://github.com/johnfactotum/foliate-js) (through our fork,
[NovelGlide/foliate-js](https://github.com/NovelGlide/foliate-js)): a host
application loads the built page in a WebView, and the page opens a book,
lays it out in columns, turns pages, draws highlights and search results,
looks words up, and adds reading aids (furigana, pinyin, zhuyin) for CJK
books.

The repository also holds the other end: `dart/` is the Flutter plugin
`novel_glide_renderer`, which hosts the page in a WebView and gives an app a
typed Dart interface to it. A Flutter app depends on that package and calls
its interfaces; it never sends a route or reads a message itself.

## The bridge

The page talks to its host over a JSON bridge. Every message is
`{ route, data }`:

- The host provides a message channel as `window.appApi` and calls
  `window.communicationService.receive` to deliver a message to the page.
- The page registers a handler per route and sends its own messages the same
  way. Once every route is registered it announces `channelReady`; the host
  then sends its settings and asks the page to open a book.
- The host serves the book one archive entry at a time and serves the
  reading-aid dictionaries, which are its own, from `dict/`. The page never unzips a book itself.

The routes are the `register('…')` and `send('…')` calls under `src/` on the
page's side and those in `core/bridge/` and each feature's repository under
`dart/lib/src/` on the Dart side; the code is the reference, and a route
changes on both sides in one commit. The codes both sides send are listed in
`test/fixtures/reader_bridge_codes/`, which the tests of each side read.
`CLAUDE.md` holds the quirks the code cannot show.

## Install, build and test

Requires Node.js 22.3 or newer.

```bash
git clone <this repository>
npm ci
npm run lint     # project lint rules, then ESLint
npm run build    # production bundle in dist/
npm test         # jest suites
```

`npm run build:debug` builds without minification, and `npm run dev` serves the
page with hot reload. Details on the tests and mutation testing are in
`docs/testing.md`; the source layout and its lint rules are in
`docs/architecture.md`.

The build output is `dist/index.html`, `dist/index.js`, `dist/main.css`,
`dist/formula/` and `dist/licenses/`. The reading files and word lists are not part of the build:
[NovelGlide-CDN](https://github.com/NovelGlide/NovelGlide-CDN) makes them, and
the host downloads them and serves them as `dict/taiwan-zhuyin.json`,
`dict/hanyu-pinyin.json` and, for Japanese, the kuromoji dictionary's
`dict/*.dat.gz`. The word lists a tap on Chinese text is cut with come the same
way, as `dict/hant/*.dat.gz` and `dict/hans/*.dat.gz`.

The Dart package needs Flutter 3.44 or newer (CI runs 3.50.3). Its tests serve
the real page, so build it into the package first:

```bash
npm run build:dart   # npm run build, then dist/ copied to dart/renderer/
cd dart
flutter pub get
dart run build_runner build --delete-conflicting-outputs
dart format --output=none --set-exit-if-changed .
dart run dart_lints
flutter test
```

The generated `*.freezed.dart` and `*.g.dart` files are not committed: run
`build_runner` after you clone and after you change a DTO. The release generates
them and puts them in the Dart tag, because pub does not run `build_runner` for
a git dependency.
`dart/README.md` says how an app uses the package.

### Changing foliate-js

foliate-js is installed from our fork at the commit `package.json` pins. To try
a change before it is in the fork, copy a local checkout of the fork over the
installed one, and run this again after each edit:

```bash
rm -rf node_modules/foliate-js
npm install --no-save --install-links ../foliate-js
```

Without the `rm`, npm sees the same version and copies nothing. Restart
`npm run dev` afterwards, because webpack doesn't notice a change inside
`node_modules/`.

Don't use `npm link`: Babel then skips foliate's files, and the bundle keeps
syntax iOS 15.0 can't parse. `npm ci` puts the pinned version back. Once the
change is in the fork, move the pin to its full commit hash:

```bash
npm install --save-exact "foliate-js@github:NovelGlide/foliate-js#<commit>"
```

## Browser support

The page targets the WebView of iOS 15.0 and later, and the last two Chrome
versions. Babel transforms newer syntax and adds the polyfills the code needs,
and `npm run check:floor` fails CI when the built page holds syntax iOS 15.0
cannot parse. A polyfill gives a fixed-layout book the constructable
stylesheets it needs below iOS 16.4, and a build step rewrites the nested rules
of foliate's stylesheet, which Safari before 16.5 drops. On iOS 15 the portrait
column cap of that stylesheet is still lost, as container queries start at
iOS 16.0. The syntax and the stylesheet are checked in CI; the page has not been
run on an iOS 15 device yet. CLAUDE.md gotcha #44 has the detail.

## Releases

A release is a change of `version` in `package.json` merged into `main`; nobody
pushes a tag. Once CI passes on a push to `main`, the Release workflow reads
that version, and when it has no GitHub Release yet the workflow builds and
tests the page, then publishes:

- the tag `dart-v<semver>`, the Dart package an app depends on, and
- the tag `v<semver>` on the same commit, with a GitHub Release holding
  `renderer-dist.tar.gz` (the contents of `dist/`) and
  `renderer-corpora.tar.gz` (the contents of `test/fixtures/`).

A version with a suffix, such as `2.3.0-dev.1`, is released the same way and
marked as a prerelease on GitHub. Use one when an app needs merged changes
before the next full version is ready: count up (`-dev.2`, `-dev.3`), then
release `2.3.0` once everything is in.

A push that leaves the version as it is releases nothing. To finish a release
whose run failed half way, run the Release workflow by hand on `main`.

The page and the Dart package share the one version: the release writes it
into the package's `pubspec.yaml`, whose committed `version` stays `0.0.0`.

The Dart tag points at a commit with no parent that holds only the package
`novel_glide_renderer`: `dart/`'s `pubspec.yaml`, `README.md`, `lib/`,
`android/` and `ios/` with the generated Dart files, the repository's `LICENSE`, `renderer/`
(the contents of `dist/`) and `corpora/` (the contents of `test/fixtures/`). No branch contains it. A Flutter
app pins it as a git dependency and changes the `ref` to take a new version:

```yaml
dependencies:
  novel_glide_renderer:
    git:
      url: https://github.com/NovelGlide/NovelGlide-Renderer.git
      ref: dart-v1.0.0
```

The package declares every directory under `renderer/` as an asset, and the
release fails when `dart/pubspec.yaml` and the directories of `dist/` differ.
`corpora/` is not declared and never goes into an app bundle; read it as plain
files through the dependency's root directory.

A tag is never moved or overwritten: pub caches a git dependency by commit, so
a moved tag would break every lock file that holds it. If a tag exists with
other content, the workflow fails; release a new version instead. A rerun
finishes the work when the tag already holds the same content.

To try a change in an app before a release, run `npm run build:dart`, then
`flutter pub get` and `dart run build_runner build` in `dart/`, and point a
`path:` override at the package. A branch or a commit does not work as a git
`ref`: it holds neither the page nor the generated files.

```yaml
dependency_overrides:
  novel_glide_renderer:
    path: ../NovelGlide-Renderer/dart
```

`scripts/publish-dart-tag.sh <semver>` is the script the workflow runs for
the Dart tag, and
`scripts/stage-dart-package.sh` lays the package out for it; their headers say
how the commit takes its identity and what they refuse.

## Licence

This repository is licensed under the
[GNU Affero General Public License v3.0 only](LICENSE) (`AGPL-3.0-only`).

A commercial license is available for use in closed-source products. For
inquiries, see https://novelglide.kai-wu.net.

Contributions need a signed CLA; see [CONTRIBUTING.md](CONTRIBUTING.md). To
report a vulnerability, see [SECURITY.md](SECURITY.md).

## Third-party notices

foliate-js (MIT), kuromoji with mecab-ipadic (Apache-2.0 and the NAIST
licence), the Chinese reading maps the tests use (CC BY-SA 4.0,
CC BY-ND 3.0 TW, the Unicode License, Taiwan's Open Government Data License and
Apache-2.0) and the zhuyin font (SIL OFL 1.1) keep their own licences and are not
under the AGPL. See [NOTICE.md](NOTICE.md); a build copies the notices and
licences to `dist/licenses/`.
