import * as vm from 'vm';

import StrykerJsdomEnvironment from '../support/StrykerJsdomEnvironment.js';

// `teardown` runs on a stand-in `this` rather than a real environment: a jsdom
// environment built inside a jsdom test realm fails on construction, because
// `whatwg-url` creates a `TextEncoder` the jsdom window does not have.

interface CoverageCounts {
    [mutantId: string]: number;
}

interface PerTestCoverageCounts {
    [testId: string]: CoverageCounts;
}

interface MutantCoverageShape {
    static: CoverageCounts;
    perTest: PerTestCoverageCounts;
}

class StrykerContext {
    constructor(public mutantCoverage: MutantCoverageShape) {}
}

/** A `__stryker__` that has no `mutantCoverage` key at all, not even one holding `undefined`. */
class EmptyStrykerContext {}

class EnvironmentGlobal {
    __stryker__?: StrykerContext | EmptyStrykerContext;
    readonly close = jest.fn();

    constructor(stryker?: StrykerContext | EmptyStrykerContext) {
        this.__stryker__ = stryker;
    }
}

/** The fields the parent `teardown` reads, all empty. */
class TeardownStandIn {
    fakeTimers: null = null;
    fakeTimersModern: null = null;
    errorEventListener: null = null;
    dom: null = null;

    constructor(public global: EnvironmentGlobal) {}
}

function runTeardown(environmentGlobal: EnvironmentGlobal): Promise<void> {
    const standIn = new TeardownStandIn(environmentGlobal);
    return Reflect.apply(StrykerJsdomEnvironment.prototype.teardown, standIn, []);
}

function makeInnerRealmObject<T>(literal: string): T {
    return vm.runInNewContext(`(${literal})`) as T;
}

function isOwnRealmObject(value: object): boolean {
    return Object.getPrototypeOf(value) === Object.prototype;
}

describe('StrykerJsdomEnvironment', () => {
    it('after teardown every coverage object is a copy in the environment realm with the same content', async () => {
        const mutantCoverage = makeInnerRealmObject<MutantCoverageShape>(
            '({ static: { 1: 2, 3: 0 }, perTest: { "a test": { 1: 1 }, "b test": { 3: 4, 5: 6 } } })',
        );
        const stryker = new StrykerContext(mutantCoverage);
        expect(isOwnRealmObject(mutantCoverage.static)).toBe(false);

        await runTeardown(new EnvironmentGlobal(stryker));

        const copied = stryker.mutantCoverage;
        expect(isOwnRealmObject(copied)).toBe(true);
        expect(isOwnRealmObject(copied.static)).toBe(true);
        expect(isOwnRealmObject(copied.perTest)).toBe(true);
        expect(Object.values(copied.perTest).every(isOwnRealmObject)).toBe(true);
        expect(copied).toEqual({
            static: { 1: 2, 3: 0 },
            perTest: { 'a test': { 1: 1 }, 'b test': { 3: 4, 5: 6 } },
        });
    });

    it('an entry already in the environment realm stays as it was', async () => {
        const ownEntry: CoverageCounts = { 7: 8 };
        const stryker = new StrykerContext({
            static: {},
            perTest: {
                'own test': ownEntry,
                'inner test': makeInnerRealmObject<CoverageCounts>('({ 9: 1 })'),
            },
        });

        await runTeardown(new EnvironmentGlobal(stryker));

        const { perTest } = stryker.mutantCoverage;
        expect(perTest['own test']).toBe(ownEntry);
        expect(isOwnRealmObject(perTest['inner test'])).toBe(true);
        expect(perTest['inner test']).toEqual({ 9: 1 });
    });

    it('a __stryker__ without mutantCoverage finishes and gains none', async () => {
        const stryker = new EmptyStrykerContext();

        await expect(runTeardown(new EnvironmentGlobal(stryker))).resolves.toBeUndefined();

        expect('mutantCoverage' in stryker).toBe(false);
    });

    it('with no __stryker__ on the global teardown finishes', async () => {
        await expect(runTeardown(new EnvironmentGlobal())).resolves.toBeUndefined();
    });

    it.each([
        ['with coverage', new StrykerContext({ static: {}, perTest: {} })],
        ['without coverage', new EmptyStrykerContext()],
        ['without __stryker__', undefined],
    ])('the parent teardown runs once %s', async (_label, stryker) => {
        const environmentGlobal = new EnvironmentGlobal(stryker);

        await runTeardown(environmentGlobal);

        expect(environmentGlobal.close).toHaveBeenCalledTimes(1);
    });
});

// `handleTestEvent` keeps the failed mutant's id at module level, shared by every test in
// this file, so each scenario below uses its own mutant id and the outcome does not depend
// on the order the tests run in.

const ACTIVE_MUTANT_KEY = '__STRYKER_ACTIVE_MUTANT__';

class TestRecord {
    mode: string | undefined = undefined;

    constructor(public errors: unknown[]) {}
}

class TestEvent {
    constructor(
        public name: string,
        public test: TestRecord,
    ) {}
}

/** An environment instance: jest builds a new one for every test file. */
class HandleEventStandIn {}

function sendEvent(environment: HandleEventStandIn, name: string, errors: unknown[]): TestRecord {
    const event = new TestEvent(name, new TestRecord(errors));
    Reflect.apply(StrykerJsdomEnvironment.prototype.handleTestEvent, environment, [
        event,
        {},
    ]);
    return event.test;
}

function finishTest(environment: HandleEventStandIn, errors: unknown[]): TestRecord {
    return sendEvent(environment, 'test_done', errors);
}

function startTest(environment: HandleEventStandIn): TestRecord {
    return sendEvent(environment, 'test_start', []);
}

describe('StrykerJsdomEnvironment handleTestEvent', () => {
    let originalMutant: string | undefined;

    beforeEach(() => {
        originalMutant = process.env[ACTIVE_MUTANT_KEY];
    });

    afterEach(() => {
        if (originalMutant === undefined) {
            delete process.env[ACTIVE_MUTANT_KEY];
        } else {
            process.env[ACTIVE_MUTANT_KEY] = originalMutant;
        }
    });

    it('after a test failed under a mutant the next test of that mutant is skipped', () => {
        process.env[ACTIVE_MUTANT_KEY] = '9101';
        const environment = new HandleEventStandIn();
        finishTest(environment, [new Error('assertion failed')]);

        expect(startTest(environment).mode).toBe('skip');
        expect(startTest(environment).mode).toBe('skip');
    });

    it('a new environment instance for the next test file still skips that mutant', () => {
        process.env[ACTIVE_MUTANT_KEY] = '9102';
        finishTest(new HandleEventStandIn(), [new Error('assertion failed')]);

        expect(startTest(new HandleEventStandIn()).mode).toBe('skip');
    });

    it('a different mutant id is not skipped', () => {
        process.env[ACTIVE_MUTANT_KEY] = '9103';
        const environment = new HandleEventStandIn();
        finishTest(environment, [new Error('assertion failed')]);

        process.env[ACTIVE_MUTANT_KEY] = '9104';

        expect(startTest(environment).mode).toBeUndefined();
    });

    it('with no test failure nothing is skipped', () => {
        process.env[ACTIVE_MUTANT_KEY] = '9105';
        const environment = new HandleEventStandIn();
        finishTest(environment, []);

        expect(startTest(environment).mode).toBeUndefined();
    });

    it('without an active mutant a failure skips nothing', () => {
        delete process.env[ACTIVE_MUTANT_KEY];
        const environment = new HandleEventStandIn();
        finishTest(environment, [new Error('assertion failed')]);

        expect(startTest(environment).mode).toBeUndefined();

        process.env[ACTIVE_MUTANT_KEY] = '9106';
        expect(startTest(environment).mode).toBeUndefined();
    });
});
