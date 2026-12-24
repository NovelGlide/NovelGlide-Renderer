# Testing

## Commands

- `npm test` runs every jest suite under `test/`.
- `test/foliate-js/` runs what our foliate fork changes on the real
  `Paginator` and `FixedLayout` elements. jsdom loads no frame in a shadow
  root, so `test/support/ShadowFrameLoader.ts` gives each of foliate's frames a
  blank page; run these after you merge upstream into the fork.
- `npm run test:lint-rules` runs the tests of the project's own lint rules in
  `eslint-rules/test/`; `npm run lint` runs them first.
- `npm run mutation` runs mutation testing (below).
- `shellcheck scripts/*.sh` lints the shell scripts; CI runs it. The tests of
  the two release scripts (`test/scripts/publish-dart-tag.test.ts`) run them
  against temporary git repositories with a local bare `origin`; they need
  neither Flutter nor a network.
- The Dart package's suite runs with `flutter test` in `dart/`, after
  `npm run build:dart` and `dart run build_runner build`: its server tests serve the real page from
  `dart/renderer/`, and its bridge-code tests read `../test/fixtures/`. It
  runs in CI's `dart` job with the format and lint checks
  (README, Install, build and test). The mutation run below covers `src/`
  only.

## Rules

- Every suite runs in jsdom from `jest.config.js`; never add a
  `@jest-environment` docblock. Stryker's `perTest` coverage wraps the configured
  environment only, so a docblock aborts the mutation dry run
  (`test/scripts/jest-environment.test.ts` fails on one).
- The lint rule tests in `eslint-rules/test/` run with `node --test`
  (`npm run test:lint-rules`), not in jsdom and not under `jest.config.js`.
- A test reaches a file outside `test/` through `resolveRepoPath`
  (`test/support/RepoPath.ts`), never `../` hops: Stryker runs from a nested
  copy. A missing file fails the test, never skips it.
- No skipped test and no lint disable.

## Mutation testing

The mutation bar is no Survived or NoCoverage mutant on changed lines in
`src/**/*.ts`. `npm run mutation` defaults to `--min 80`, looser than the bar;
pass `--min 100` to hold it. `src/app/index.js` is out of scope. See the header
of `scripts/mutation.mjs` for the flags.

CI splits the run into shards that run in parallel. `--plan` prints how many
(one per about 300 lines to mutate, at most 16 and never more than the number
of files, none when nothing changed), and
`--shard <i>/<n>` runs one of them. The file is the unit: files go heaviest
first, by the lines to mutate, into the shard with the fewest lines so far, so
a file is never split and every shard's score is the one an unsharded run
gives. The `mutation` job of `.github/workflows/ci.yml` waits for all shards;
that is the check to require.
