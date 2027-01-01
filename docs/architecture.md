# Architecture

This file covers the page, `src/`. The Dart package in `dart/` keeps its own
layout (`lib/src/{core,features}/<area>/data/` and `domain/`, one export file
`lib/novel_glide_renderer.dart`) and is held by the shared `dart_lints` rules,
not by the rules below.

`src/` follows the layering of the NovelGlide Flutter app: every module has
its own `domain/` and `data/`, and the dependency runs
`presentation → domain ← data` (the page has no presentation layer of its
own: the host draws the controls). Five project lint rules in `eslint-rules/`
(tests in `eslint-rules/test/`, run by `npm run test:lint-rules`, which
`npm run lint` runs first) hold it; no `eslint-disable` or config exception
waives them. The folders are written down here and nowhere else.

## Folders

| Area | Modules | Holds |
|---|---|---|
| `app/` | — | `AppContainer`, `index.js`, `index.html`, the global types (`types/`). Wires every module; nobody imports it |
| `core/` | `flutter/`, `foliate/`, `book-text/`, `shared/` | What every feature shares: the channel to the host, foliate and its view, the book's readable text, helpers. Never imports a feature |
| `features/` | `book-open/`, `column-layout/`, `footnote/`, `formula/`, `highlight/`, `image-tap/`, `lookup/`, `page-navigation/`, `page-number/`, `page-preload/`, `read-aloud/`, `reader/`, `reading-aid/`, `reading-position/`, `screen-reader/`, `search/`, `text-mark/`, `text-style/`, `wide-content/` | One feature each. `reader/` holds the Services that take foliate's moments and run them in order (one listener per moment) |

`sass/` holds the stylesheets and is not checked. Inside a module:

| Folder | Holds |
|---|---|
| `domain/entities/` | Plain values the domain passes around; a class ends in `Entity`, an enum in `Enum`; no interface: a value with fields is a class |
| `domain/exceptions/` | The module's errors; a class ends in `Error` (the shared config's `require-error-suffix` asks it of every error class, so not `Exception` as in Dart) |
| `domain/repositories/` | Interfaces only: what the domain needs of the world (the host, foliate, the dictionaries), ending in `Repository`, and the `Listener` interfaces a repository calls |
| `domain/services/` | The module's Services only: each class ends in `Service`; nothing else is declared there |
| `domain/services/<module>/` | Pure logic a Service is handed (language rules, the reading finders), in a folder named after its own module; a class is named by role (`Finder`, `Splitter`, …), never `Service` or an ending another folder owns. It reaches the world only through a repository interface it is handed, as a Service does |
| `data/data_sources/` | The low-level I/O on one outside thing (foliate's view or book, a document's DOM and layout, the host channel, the reader server); a class ends in `DataSource`; no interface |
| `data/data_transfer_objects/` | The wire shapes of the host bridge, each parsing its payload and mapping to an entity; ends in `Dto` |
| `data/repositories/` | The implementations, `<Name>RepositoryImpl`; no interface |
| `types/` | `.d.ts` files only: shapes that are not ours (foliate-js, kuromoji, the host's `window.appApi`) |

A module holds only the folders it needs; a file sits in one of them, never
at a module's or a layer's root, never nested deeper (the one nested folder
is `domain/services/<module>/`).

What touches the DOM, measures the layout, draws, listens for an event or
reads foliate's book and view is data: a repository interface in
`domain/repositories/`, its `RepositoryImpl` in `data/repositories/`, and the
pieces it builds in `data/data_sources/` (`BookTextDocumentRepository`,
`ReadAloudHighlightRepository`, `ReadAloudTextRepository`,
`ReadingAidDocumentRepository`, `ReadingAidDrawingRepository`,
`TextMarkDrawingRepository`, `TextMarkColorRepository`,
`TextStyleDocumentRepository`,
`LookupDocumentRepository`, `HighlightDocumentRepository`,
`ImageTapImageRepository`, `FootnoteNoteRepository`,
`FormulaDocumentRepository`, `FormulaRenderingRepository`,
`WideContentDocumentRepository`, `PageNumberMarginRepository`,
`ScreenReaderDocumentRepository`). A Service
keeps the rules and the state; the repository keeps none of either. An event reaches a Service through a
`Listener` interface in `domain/repositories/` that the Service implements
(`LookupTapListener`, `ImageTapPointerListener`, `FootnoteNoteListener`,
`WideContentLayoutListener`, `WideContentTapListener`,
`HighlightAnnotationListener`), handed entities read from the event, never
the event's DOM. The host's messages may reach a Service the same way
(`PageNavigationHostListener`). A value or a constant is an entity; an entity may carry a
DOM object it was handed (a `Range`, a `Text`) for a repository to use, and
functions a Service builds (`TextMarkReadingAidAreasEntity` hands the
reading aid's answers to the text-mark drawing without the drawing holding
`ReadingAidService`).

## Names

A name is `<Prefix><Concept><Kind>`; Prefix is the module's PascalCase
(`read-aloud/` is `ReadAloud…`, `app/` is `App…`). Every exported class,
interface, enum and type follows it, not only the file name. A method or
function name starts with a verb (`find…`, `read…`, `build…`, `is…`); a
getter is a noun. A field holding a part is named after the part's class
(`_bookTextBlockDataSource`), never a role alias.

## Building the parts

Every part with behaviour (data source, repository, Service, a part in
`domain/services/<module>/`) is built only in `src/app/AppContainer.ts`, one
singleton each (`AppFormulaWorker` builds the one part that runs in the formula
worker), and takes its collaborators as constructor parameters: no
`…Dependencies` interface, no `new` of a part inside a class, no static
factory, no part built per call with data in its constructor. A helper of
one or two methods is not a data source: it is a private method of the class
that uses it, or a method of the data source that works on the same thing.
A type is named: no indexed access type (`View['book']` is `FoliateBook`),
no tuple, no object literal type standing for a value.

## Dependency direction

- `domain/` imports no `data/`, of any module, not even as a type. A Service
  reaches the host, foliate or a dictionary through a repository interface in
  `domain/repositories/`, and the container hands it the implementation.
- `domain/` never touches the DOM, the layout or the browser: no value use
  of a browser global (`document`, `window`, `getComputedStyle`, `Node`,
  `DOMRect`, …) and no member only the DOM has (`createRange`,
  `addEventListener`, `getBoundingClientRect`, `parentElement`, …). DOM types
  are free: a domain file names them and passes on what it was handed.
- `data/` imports no Service, of any module, not even as a type: a
  repository depending on a Service means a rule sits in the wrong place.
  What a repository needs from a Service comes in as an argument (an entity,
  or a listener the Service implements).
- `domain/entities/` and `domain/exceptions/` import no service or repository;
  a repository interface imports no service. `data/data_transfer_objects/`
  imports no data source or repository.
- `domain/` imports foliate-js (`@foliate/…`) only as types. The one value it
  may import is `@foliate/overlayer.js`: its static draw functions build SVG
  and reach nothing else.
- Another module is reached through its `domain/` and `types/`; a `data/`
  file may also reach `core/`'s `data/` (the Flutter channel and its DTOs).
  `core/` never imports a feature; nothing but `app/` imports `app/`.
- `FlutterChannelDataSource` is imported only by `data/` files and `app/`: each
  feature has a `<Prefix>HostRepository` (interface) and
  `<Prefix>HostRepositoryImpl` that register its routes, parse the payloads
  through its DTOs and send its messages. `window.communicationService` (the
  host calls `receive` on it) is read and written only in `app/`.

## The five rules

| Rule | Blocks |
|---|---|
| `novel-glide/name-matches-folder` | A file outside the folders above; an exported class, interface, enum or type not starting with the module's Prefix; the endings of the table above; an exported interface in `domain/services/`, `domain/entities/`, `data/data_sources/` or `data/repositories/`; a `types/` file that is not `.d.ts`; an export form other than the two allowed below |
| `novel-glide/module-boundary` | `core/` importing a feature; a module importing `app/`; a module importing another module's file outside its `domain/` and `types/`, except a `data/` file importing `core/`'s `data/` |
| `novel-glide/layer-direction` | `domain/` importing `data/`; `data/` importing a Service; entities or exceptions importing a service or repository, a repository importing a service; a DTO importing a data source or repository; `domain/` importing a foliate value other than `@foliate/overlayer.js` |
| `novel-glide/no-dom-in-domain` | In `core/` and `features/` `domain/`: a value reference to a browser global (`typeof x` in a type is free), or a member in its list of members only the DOM has, reached as `.x` or `['x']` |
| `novel-glide/flutter-channel-in-data` | `FlutterChannelDataSource` imported outside `data/` and `app/`; `window.communicationService` read or written outside `app/` |

### How a file is judged

- The path counts from the last `src/` segment (at the start of the path or
  after a `/`). The classification is in `eslint-rules/src-layout.js`; a
  folder under `core/` or `features/` is a module as soon as it exists, so a
  new module needs no list edited.
- Every import form that spells a specifier counts: `import`, `import type`,
  an inline `import { type X }`, a bare `import 'x'`, `export … from`,
  `export * from`, dynamic `import()` and a type-position `import('x').Y`.
  Paths resolve under `src/` from a relative path or the `@src/` alias;
  `@foliate/` is judged only by `layer-direction`; npm packages and `.sass`
  are not judged. An import is type-only when it is `import type`,
  `export type`, a type-position `import('x')`, or every specifier is marked
  `type`.
- `name-matches-folder` checks exported names only, never file names, except
  that `types/` looks at the extension. A Prefix matches when a capital letter
  follows it or the name is the Prefix (`text-mark/` blocks `TextMarkerFoo`).
  The prefix and ending checks cover class, interface, enum and type, not
  `const` or `function`. An ending is asked of a class (and of an enum in
  `domain/entities/`, an interface in `domain/repositories/` and
  `data/data_transfer_objects/`); `domain/repositories/` holds no class. The
  name is the outside name: `export { X as Y }` is judged by `Y`, with the kind
  of `X`'s declaration. Only two export forms are allowed; every other export
  node is blocked, and it reports that one error without looking at its names:
  - `export` straight before a class, interface, enum, type, function or
    `const`/`let` declaration (`declare` included). `export var`, `export namespace`
    and `export declare namespace` are not allowed, and `export import X = …`
    is not a declaration; all are blocked. A destructured `export const { a, b } = …`
    has every name checked.
  - `export { X }` or `export { X as Y }` without `from` (`export type { X }`
    and `export { type X }` too), where `X` is declared in the same file with a
    form of the first kind. A name that has any declaration of another kind
    (`var`, `namespace`) is blocked, even when a class also declares it. Each
    name in the list is its own node. `export {}` has no name and is not checked.

  Blocked: `export default` (named or not), `export { X as default }`,
  `export { x } from`, `export * from`, `export * as ns from`, `export { x }` of
  an imported name, `export =`, `export as namespace X` and
  `export import X = …`. Exports inside `declare module` and `declare global`
  are not looked at.
- `layer-direction` looks at `domain/` and `data/` files only; its kind checks
  apply whichever module the target is in.
- `no-dom-in-domain` leaves out members that ordinary values share (`style`,
  `remove`, `contains`, `data`, `add`), so it cannot catch every DOM use: it
  catches the ones no value of ours has. The two lists are in
  `eslint-rules/no-dom-in-domain.js`; a local named like a global
  (`const document = …`) is not the global.
- The window half of `flutter-channel-in-data` blocks `.x`, `['x']` and
  destructuring (`const { communicationService } = window`) on `window` and
  `globalThis`. Other members (`window.appApi`, `addEventListener`) and a
  variable key (`window[name]`) are free, and a local identifier with the same
  name is not `window`. `data/` is not exempt from this half.
