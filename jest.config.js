module.exports = {
    // Every suite runs in this jsdom environment, set here and never by a
    // `@jest-environment` docblock: Stryker's `perTest` coverage wraps the
    // environment named in this config, and a suite that picks its own through
    // a docblock reports no coverage, which aborts the mutation dry run. The
    // path is absolute because Stryker resolves this string with Node's
    // `require`, which does not expand `<rootDir>`.
    testEnvironment: require.resolve('./test/support/StrykerJsdomEnvironment.js'),
    testMatch: ['<rootDir>/test/**/*.test.ts'],
    transform: {
        '^.+\\.m?[jt]s$': 'babel-jest',
        // A stylesheet imported for its text gets the compiled CSS, as webpack hands it over.
        '^.+\\.sass$': '<rootDir>/test/support/SassCssTextTransformer.js',
    },
    // awilix's browser build and MathJax are ES modules, which jest must transform to run.
    transformIgnorePatterns: ['/node_modules/(?!(?:@mathjax|awilix|foliate-js)/)'],
    // A promise that rejects after its test has ended, with nobody awaiting it,
    // can be reported to Node only after jest-circus has removed its
    // `unhandledRejection` handler, and then the whole worker process crashes.
    // With this set, jest waits one more event-loop turn after each test and hook
    // before it settles, so such a rejection is recorded on the test that owns it.
    waitForUnhandledRejections: true,
    moduleFileExtensions: ['ts', 'js'],
    moduleNameMapper: {
        '^@src/(.*)$': '<rootDir>/src/$1',
        '^@foliate/(.*)$': '<rootDir>/node_modules/foliate-js/$1',
    },
};
