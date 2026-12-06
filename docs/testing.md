# Testing

## Commands

- `npm test` runs every jest suite under `test/`.
- `npm run test:lint-rules` runs the tests of the project's own lint rules in
  `eslint-rules/test/`; `npm run lint` runs them first.
- `npm run mutation` runs the mutation gate (below).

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

## Mutation gate

The mutation bar is no Survived or NoCoverage mutant on changed lines in
`src/**/*.ts`. `npm run mutation` defaults to `--min 80`, looser than the bar;
pass `--min 100` to hold it. `src/app/index.js` is out of scope. See the header
of `scripts/mutation.mjs` for the flags.
