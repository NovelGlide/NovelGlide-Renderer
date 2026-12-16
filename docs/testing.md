# Testing

## Commands

- `npm test` runs every jest suite under `test/`.
- `npm run test:lint-rules` runs the tests of the project's own lint rules in
  `eslint-rules/test/`; `npm run lint` runs them first.
- `npm run mutation` runs mutation testing (below).
- `shellcheck scripts/*.sh` lints the shell scripts; CI runs it. The tests of
  the two release scripts (`test/scripts/publish-dart-tag.test.ts`) run them
  against temporary git repositories with a local bare `origin`; they need
  neither Flutter nor a network.
- The Dart package's suite runs with `flutter test` in `dart/`, after
  `npm run build:dart`: its server tests serve the real page from
  `dart/renderer/`, and its bridge-code tests read `../test/fixtures/`. It
  runs in CI's `dart` job with the format, lint and generated-file checks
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

Mutation testing is a monthly spot check, not a bar a pull request has to
pass: on pull requests it cost far more CI time than the bugs it found. CI
runs it over all of `src/**/*.ts` on the first of each month and on a manual
dispatch of `.github/workflows/ci.yml`, as a report that never blocks; each
shard's scores are in the run's summary. Look at the survivors in code where a
bug would hurt a reader and add a test there when it's worth it; nobody has to
kill every mutant. `npm run mutation` runs it locally (changed lines since
`origin/main` by default, `--min 80`). `src/app/index.js` is out of scope. See
the header of `scripts/mutation.mjs` for the flags.

CI splits the run into shards that run in parallel. `--plan` prints how many
(one per about 300 lines to mutate, at most 16 and never more than the number
of files, none when nothing changed), and
`--shard <i>/<n>` runs one of them. The file is the unit: files go heaviest
first, by the lines to mutate, into the shard with the fewest lines so far, so
a file is never split and every shard's score is the one an unsharded run
gives. The `mutation` job of `.github/workflows/ci.yml` waits for all shards;
a pull request plans none, so the job passes at once.
