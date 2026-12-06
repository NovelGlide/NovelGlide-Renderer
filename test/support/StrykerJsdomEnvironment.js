const JSDOMEnvironment = require('jest-environment-jsdom').default;

const ACTIVE_MUTANT_KEY = '__STRYKER_ACTIVE_MUTANT__';

/**
 * The id of the mutant a test failed under, or `null` while none has. It lives
 * at module level on purpose: jest builds a new environment instance for every
 * test file and offers no hook for the environment that is shared by the whole
 * run, while Stryker's jest runner always runs in band, so all the test files
 * of one worker load this module once and share it.
 */
let failedMutantId = null;

/**
 * Whether a coverage object was created by this file's realm. Stryker's
 * instrumented code builds its coverage objects inside the realm of the test
 * file that ran it, so those carry that realm's `Object.prototype`.
 */
function isOwnRealmObject(value) {
    return Object.getPrototypeOf(value) === Object.prototype;
}

/** One coverage object as a copy made in this file's realm. */
function copyCounts(counts) {
    return isOwnRealmObject(counts) ? counts : { ...counts };
}

/**
 * The jsdom environment for every suite, which does two things for Stryker.
 *
 * Copy coverage at teardown: Stryker's jest runner hangs
 * `__stryker__.mutantCoverage` on each test file's global, and the runner keeps
 * that object at process level, so it lives as long as the worker process does
 * and Stryker reads it when the dry run ends. The instrumented code creates the
 * coverage objects inside the test file's realm, so a surviving object keeps
 * that whole realm in memory, and one realm per test file adds up past the
 * process's memory limit. Before the environment tears the realm down,
 * `mutantCoverage` is replaced with copies made here, in the environment's own
 * realm, which holds on to nothing else.
 *
 * Skip after the first failure: while Stryker tests a mutant, one failing test
 * already kills it, but the jest runner never bails, so the mutant's remaining
 * tests would all run. Once a test fails under a mutant, `handleTestEvent`
 * marks every later test of that same mutant as skipped; that works because
 * jest-circus reads `test.mode` only after the `test_start` handlers have
 * run. A mutant no test fails runs all its tests, so the score is unchanged.
 * Without `__STRYKER_ACTIVE_MUTANT__` (plain jest and the dry run) nothing is skipped.
 */
class StrykerJsdomEnvironment extends JSDOMEnvironment {
    handleTestEvent(event) {
        const activeMutantId = process.env[ACTIVE_MUTANT_KEY];
        if (!activeMutantId) {
            return;
        }
        if (event.name === 'test_done' && event.test.errors.length > 0) {
            failedMutantId = activeMutantId;
        } else if (event.name === 'test_start' && failedMutantId === activeMutantId) {
            event.test.mode = 'skip';
        }
    }

    async teardown() {
        const stryker = this.global.__stryker__;
        if (stryker && stryker.mutantCoverage) {
            const { static: staticCounts, perTest } = stryker.mutantCoverage;
            const perTestCopy = {};
            for (const [testId, counts] of Object.entries(perTest)) {
                perTestCopy[testId] = copyCounts(counts);
            }
            stryker.mutantCoverage = {
                static: copyCounts(staticCounts),
                perTest: perTestCopy,
            };
        }
        await super.teardown();
    }
}

module.exports = StrykerJsdomEnvironment;
