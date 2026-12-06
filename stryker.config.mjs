// @ts-check
/**
 * Shared StrykerJS settings. `scripts/mutation.mjs` picks the line ranges for
 * each run and passes them as `--mutate`, which overrides `mutate` below.
 *
 * @type {import('@stryker-mutator/api/core').PartialStrykerOptions}
 */
export default {
    // The files a mutation run may touch. `src/app/index.js` is out: Stryker's
    // bundled Babel 8 can't load our Babel 7 preset. CI's mutation step
    // filters the PR's changed files through this list.
    mutate: ['src/**/*.ts'],
    testRunner: 'jest',
    jest: { projectType: 'custom', configFile: 'jest.config.js' },
    // Each mutant runs only the tests that executed it in the dry run, the
    // way a coverage-selected run does. With `off` every mutant ran
    // each suite that imports the mutated file, hundreds of tests, and a
    // mutant that hangs waited out a timeout sized to that whole run. It needs
    // jest.config.js to pick the environment (no `@jest-environment`
    // docblock): Stryker wraps that one to collect per-test coverage.
    coverageAnalysis: 'perTest',
    // The default is one worker per CPU core minus one, each a jest + jsdom
    // process of up to about 2 GB. STRYKER_WORKERS overrides the 3 (CI sets it
    // while the runner is being measured).
    concurrency: Number(process.env.STRYKER_WORKERS ?? 3),
    // V8 keeps the heap it has grown, so without a cap each worker reaches
    // about 2 GB although one test file's live heap is much smaller. The cap
    // trades some time for a much lower peak; the figures for the cloud runner
    // will be measured there.
    testRunnerNodeArgs: ['--max-old-space-size=512'],
    // A worker is restarted after this many runs (the default is unlimited), so
    // the jsdom garbage a long-lived jest process piles up is freed. Measured on
    // 31 files / 1051 mutants, 3 workers, 8 minutes after the dry run: unlimited
    // peaked at 7.9 GB total (3.9 GB for one worker) and tested 861 mutants;
    // 10 peaked at 6.0 GB (2.7 GB) and tested 972; 25 peaked at 6.5 GB (3.1 GB)
    // and tested 981. No worker crashed.
    maxTestRunnerReuse: 10,
    // babel-jest strips types without checking them, so mutants need no
    // `// @ts-nocheck`. Left on, the preprocessor loads babel.config.js
    // through Stryker's bundled Babel 8, which our Babel 7 presets reject.
    disableTypeChecks: false,
    // `progress-append-only` prints one line every 10 seconds with the number of
    // mutants tested out of the mutants to be tested (those Stryker excludes are
    // not counted), so a CI log never goes silent for long.
    reporters: ['clear-text', 'progress-append-only', 'json', 'html'],
    jsonReporter: { fileName: 'reports/mutation/mutation.json' },
    htmlReporter: { fileName: 'reports/mutation/mutation.html' },
};
