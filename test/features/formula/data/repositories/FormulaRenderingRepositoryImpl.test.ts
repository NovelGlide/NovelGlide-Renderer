import { FormulaRenderingRepositoryImpl } from '@src/features/formula/data/repositories/FormulaRenderingRepositoryImpl';
import { FormulaDrawingEntity } from '@src/features/formula/domain/entities/FormulaDrawingEntity';

import { FakeWorker } from '../../../../support/FakeWorker';

const DRAWING = new FormulaDrawingEntity('<svg/>', 1, 2, 0.5, null);

describe('FormulaRenderingRepositoryImpl', () => {
    let repository: FormulaRenderingRepositoryImpl;

    /** What a listener of the worker threw: jsdom hands it to the window. */
    const onUncaught = jest.fn((event: ErrorEvent) => event.preventDefault());

    beforeEach(() => {
        FakeWorker.install();
        onUncaught.mockClear();
        window.addEventListener('error', onUncaught);
        repository = new FormulaRenderingRepositoryImpl();
    });

    afterEach(() => {
        window.removeEventListener('error', onUncaught);
        expect(onUncaught).not.toHaveBeenCalled();
        FakeWorker.uninstall();
        jest.restoreAllMocks();
    });

    it('starts the worker with the first formula, and keeps it for the next', () => {
        expect(FakeWorker.started).toHaveLength(0);

        void repository.drawAsync(['<math>1</math>']);
        void repository.drawAsync(['<math>2</math>', '<math>3</math>']);

        expect(FakeWorker.started.map((worker) => worker.path)).toEqual(['formula/worker.js']);
        expect(FakeWorker.started[0].postMessage.mock.calls).toEqual([
            [{ id: 1, sources: ['<math>1</math>'] }],
            [{ id: 2, sources: ['<math>2</math>', '<math>3</math>'] }],
        ]);
    });

    it('gives each draw the replies to its requests, whichever comes first', async () => {
        const first = repository.drawAsync(['a']);
        const second = repository.drawAsync(['b', 'c']);
        const [worker] = FakeWorker.started;

        worker.reply({ id: 2, sources: ['b', 'c'], drawings: [null, DRAWING] });
        worker.reply({ id: 9, sources: ['x'], drawings: [null] });
        worker.reply({ id: 1, sources: ['a'], drawings: [DRAWING] });

        expect([...await first]).toEqual([['a', DRAWING]]);
        expect([...await second]).toEqual([['b', null], ['c', DRAWING]]);
    });

    it('asks for 25 at a time, and gives them back together', async () => {
        const sources = Array.from({ length: 51 }, (_, index) => `${index}`);
        const draw = repository.drawAsync(sources);
        const [worker] = FakeWorker.started;
        const requests = worker.postMessage.mock.calls.map(([request]) => request);

        expect(requests.map((request) => request.sources))
            .toEqual([sources.slice(0, 25), sources.slice(25, 50), sources.slice(50)]);
        const onDrawn = jest.fn();
        draw.then(onDrawn, onDrawn);
        const reply = (request: { sources: string[] }) => worker.reply({
            ...request, drawings: request.sources.map(() => DRAWING),
        });

        reply(requests[0]);
        reply(requests[1]);
        await Promise.resolve();
        expect(onDrawn).not.toHaveBeenCalled();
        reply(requests[2]);
        expect([...(await draw).keys()]).toEqual(sources);
    });

    it('asks no more than it needs to', () => {
        void repository.drawAsync(Array.from({ length: 25 }, (_, index) => `${index}`));

        expect(FakeWorker.started[0].postMessage).toHaveBeenCalledTimes(1);
    });

    it('a worker that has failed is heard no more', async () => {
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
        const draw = repository.drawAsync(['a']);
        const [failed] = FakeWorker.started;
        failed.fail('first');
        failed.fail('second');
        const drawings = await draw;
        failed.reply({ id: 1, sources: ['a'], drawings: [DRAWING] });

        expect([...drawings]).toEqual([]);
    });

    it('a worker that fails ends every draw with what it has, and the next one starts a new worker', async () => {
        const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        const sources = Array.from({ length: 26 }, (_, index) => `${index}`);
        const first = repository.drawAsync(sources);
        const second = repository.drawAsync(['b']);
        const [failed] = FakeWorker.started;

        failed.reply({ id: 2, sources: ['25'], drawings: [DRAWING] });
        failed.fail('no such file');

        expect([...await first]).toEqual([['25', DRAWING]]);
        expect([...await second]).toEqual([]);
        expect(failed.terminate).toHaveBeenCalledTimes(1);
        expect(error.mock.calls).toEqual([['[Formula] the worker stopped: no such file']]);

        const third = repository.drawAsync(['c']);
        expect(FakeWorker.started).toHaveLength(2);
        FakeWorker.started[1].reply({ id: 4, sources: ['c'], drawings: [DRAWING] });
        expect([...await third]).toEqual([['c', DRAWING]]);
    });

    describe('the time a chapter waits', () => {
        beforeEach(() => jest.useFakeTimers());
        afterEach(() => jest.useRealTimers());

        it('is 10 seconds: then it has what is drawn, and the worker is stopped', async () => {
            const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            const draw = repository.drawAsync(['a']);
            const onDrawn = jest.fn();
            draw.then(onDrawn, onDrawn);

            await jest.advanceTimersByTimeAsync(9999);
            expect(onDrawn).not.toHaveBeenCalled();
            await jest.advanceTimersByTimeAsync(1);

            expect(onDrawn).toHaveBeenCalledWith(new Map());
            expect(FakeWorker.started[0].terminate).toHaveBeenCalledTimes(1);
            expect(error.mock.calls).toEqual([['[Formula] the worker stopped: it took too long']]);
        });

        it('ends with the last reply: the worker goes on', async () => {
            const draw = repository.drawAsync(['a']);
            FakeWorker.started[0].reply({ id: 1, sources: ['a'], drawings: [null] });
            await draw;
            await jest.advanceTimersByTimeAsync(20000);

            expect(FakeWorker.started[0].terminate).not.toHaveBeenCalled();
        });
    });

    it('a worker that can\'t be started rejects', async () => {
        Object.assign(globalThis, { Worker: class { constructor() { throw new Error('blocked'); } } });

        await expect(repository.drawAsync(['a'])).rejects.toThrow('blocked');
    });
});
