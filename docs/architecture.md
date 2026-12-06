# Architecture

This file covers the page, `src/`. The Dart package in `dart/` keeps its own
layout (`lib/src/<area>/data/` and `domain/`, one export file
`lib/novel_glide_renderer.dart`) and is held by the shared `dart_lints` rules,
not by the rules below. In this file `flutter/` is always `src/flutter/`, the
page's end of the channel.

`src/` is split into folders by what they own. Four project lint rules in
`eslint-rules/` (tests in `eslint-rules/test/`, run by `npm run test:lint-rules`,
which `npm run lint` runs first) hold the split; no `eslint-disable` or config
exception waives them. The folders are written down here and nowhere else.

## Folders

| Group | Folders | Holds |
|---|---|---|
| Shared base | `flutter/`, `foliate/`, `book-text/`, `shared/` | No feature and no Service; anyone may use them, and they use one another. They never touch a feature folder, `reader/` or `app/`. `foliate/FoliateBridge` is not a Service |
| `app/` | `app/` | `AppContainer`, `index.js`, the global types. Wires every folder; nobody imports it |
| `reader/` | `reader/runners/` | The four runners that order the foliate moments. Not a feature folder: it has no Service |
| Feature | `book-open/`, `page-navigation/`, `reading-position/`, `text-style/`, `column-layout/`, `read-aloud/`, `text-mark/`, `reading-aid/`, `lookup/`, `footnote/`, `highlight/`, `search/`, `image-tap/` | One root `<Prefix>Service` (and its `<Prefix>ServiceDependencies`), plus `entities/`, `dto/`, `runners/` |

Below a folder only four subfolders exist, one level deep: `entities/`,
`dto/`, `runners/`, `types/`. Any other folder is outside the list (today only
`sass/`) and is neither checked nor an import target. The list is fixed in
`eslint-rules/src-layout.js`: a new feature folder is checked only after it is
added to `FEATURE_FOLDERS` there; until then no rule looks at it and nothing
reports that.

## Names

A name is `<Prefix><Concept><Kind>`; Prefix is the folder's PascalCase
(`read-aloud/` is `ReadAloud…`), with no qualifier to tell look-alikes apart.
Every exported class, interface, enum and type follows it, not only the file name.

| Place | Kind |
|---|---|
| Feature root | `<Prefix>Service` and `<Prefix>ServiceDependencies`, nothing else |
| `entities/` | A class or enum ends in `Entity`, `Enum` or `Error` |
| `dto/` | Ends in `Dto` (what crosses the host bridge) |
| `runners/` | Does a thing, named by the verb's doer (`Finder`, `Painter`, …); never ends in `Service`, `Entity`, `Enum`, `Error` or `Dto` |
| `types/` | `.d.ts` files only: shapes that are not ours (foliate-js, the host's `window.appApi`) |

## Dependency direction

- Inside a feature: Service, then runners, then entities and dto. A runner never
  imports its own folder's Service; `entities/` and `dto/` never import their
  own folder's `runners/`.
- Across folders a feature folder and `reader/` use only the other folder's root
  Service and its `entities/`. `entities/` and `dto/` import no Service at all.
- `flutter/FlutterChannel` is imported by a feature folder's root Service, by
  `app/` and by `flutter/` itself, so among the feature folders only a Service
  registers routes and sends messages; `flutter/`'s own `FlutterChannel` and
  `FlutterLogForwarder` send too.
- `window.communicationService` and `window.foliateBridge` are read and written
  only in `app/`.

## The four rules

| Rule | Blocks | Does not block |
|---|---|---|
| `novel-glide/name-matches-folder` | An exported class, interface, enum or type under `src/<folder>/` not starting with the folder's Prefix; at a feature root any export other than `<Prefix>Service` and `<Prefix>ServiceDependencies`; the endings above for `entities/`, `dto/`, `runners/`; a `types/` file that is not `.d.ts`; an export form other than the two allowed below | Names inside `declare module` and `declare global` |
| `novel-glide/cross-folder-import` | A feature folder or `reader/` importing another folder's file other than a root Service or `entities/`; a shared base folder importing a feature folder, `reader/` or `app/`; `entities/` or `dto/` importing any Service (`import type` too) | A shared base folder as the target; `app/` as the source |
| `novel-glide/feature-dependency-direction` | `runners/` importing their own folder's Service; `entities/` or `dto/` importing their own folder's `runners/` | — |
| `novel-glide/flutter-channel-in-service` | A file other than a feature root Service importing `flutter/FlutterChannel`; a file outside `app/` reading or writing `window.communicationService` or `window.foliateBridge` | Import: `app/` and `flutter/` itself. Window: `app/` |

### How a file is judged


- The path counts from the last `src/` segment (at the start of the path or
  after a `/`). A file straight under `src/`, a subfolder of a listed folder
  other than the four, or a folder nested under one of the four
  (`lookup/helpers/X.ts`, `lookup/runners/sub/X.ts`) is blocked by
  `name-matches-folder`.
- The folder classification is a fixed list (the table above). A folder outside
  it is not checked.
- Every import form that spells a specifier counts: `import`, `import type`,
  an inline `import { type X }`, a bare `import 'x'`, `export … from`,
  `export * from`, dynamic `import()` and a type-position `import('x').Y`. Only
  specifiers that resolve under `src/` are checked: a relative path or the
  `@src/` alias. `@foliate/`, npm packages and `.sass` are not.
- A Service is a file at a feature folder's root whose name ends in `Service`.
- `name-matches-folder` checks exported names only, never file names, except
  that `types/` looks at the extension. A Prefix matches when a capital letter
  follows it or the name is the Prefix (`text-mark/` blocks `TextMarkerFoo`).
  The prefix check covers class, interface, enum and type, not `const` or
  `function`; the feature root limit covers every kind. The name is the outside
  name: `export { X as Y }` is judged by `Y`, with the kind of `X`'s
  declaration. Only two export forms are allowed; every other export node in a
  listed folder is blocked, and it reports that one error without looking at
  its names:
  - `export` straight before a class, interface, enum, type, function or
    `const`/`let` declaration (`declare` included). `export var`, `export namespace`
    and `export declare namespace` are not allowed, and `export import X = …`
    is not a declaration; all are blocked. A destructured `export const { a, b } = …`
    has every name checked.
  - `export { X }` or `export { X as Y }` without `from` (`export type { X }`
    and `export { type X }` too), where `X` is declared in the same file with a
    form of the first kind. A name
    that has any declaration of another kind (`var`, `namespace`) is blocked,
    even when a class also declares it. Each name in the list is its own node:
    `export { a, b }` with two blocked names reports two errors.
    `export {}` has no name and is not checked.

  Blocked: `export default` (named or not), `export { X as default }`,
  `export { x } from`, `export * from`, `export * as ns from`, `export { x }` of
  an imported name, `export =`, `export as namespace X` and
  `export import X = …`. Exports inside `declare module` and `declare global`
  are not looked at. A missing
  Service in a feature folder is not a lint matter (one file at a time); the
  container test catches it.
- `cross-folder-import`: a shared base folder importing `app/` is blocked too.
- `feature-dependency-direction` looks at the 13 feature folders only: a shared
  base folder's `entities/` importing its own `runners/` is fine.
- The window half of `flutter-channel-in-service` blocks `.x`, `['x']` and
  destructuring (`const { foliateBridge } = window`) on `window` and
  `globalThis`. Other members (`window.appApi`, `addEventListener`,
  `setTimeout`) and a variable key (`window[name]`) are free, and a local
  identifier with the same name (a destructured `*Dependencies`) is not
  `window`. `flutter/` is not exempt from this half.
