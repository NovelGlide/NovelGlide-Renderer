import { FormulaRenderingRepositoryImpl } from '@src/features/formula/data/repositories/FormulaRenderingRepositoryImpl';
import { FormulaDrawingEntity } from '@src/features/formula/domain/entities/FormulaDrawingEntity';

import { FakeWorker } from '../../../../support/FakeWorker';

const DRAWING = new FormulaDrawingEntity('<svg/>', 1, 2, 0.5, null);

describe('FormulaRenderingRepositoryImpl', () => {
    let repository: FormulaRenderingRepositoryImpl;

    beforeEach(() => {
        FakeWorker.install();
        repository = new FormulaRenderingRepositoryImpl();
    });

    afterEach(() => FakeWorker.uninstall());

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

    it('gives each request the reply with its id, whichever comes first', async () => {
        const first = repository.drawAsync(['a']);
        const second = repository.drawAsync(['b', 'c']);
        const [worker] = FakeWorker.started;

        worker.reply({ id: 2, drawings: [null, DRAWING] });
        worker.reply({ id: 9, drawings: [] });
        worker.reply({ id: 1, drawings: [DRAWING] });

        expect(await first).toEqual([DRAWING]);
        expect(await second).toEqual([null, DRAWING]);
    });

    it('a worker that fails rejects all it was asked, and the next request starts a new one', async () => {
        const first = repository.drawAsync(['a']);
        const second = repository.drawAsync(['b']);
        const [failed] = FakeWorker.started;

        failed.fail('no such file');

        await expect(first).rejects.toThrow('The formula worker failed: no such file');
        await expect(second).rejects.toThrow('The formula worker failed: no such file');
        expect(failed.terminate).toHaveBeenCalledTimes(1);

        const third = repository.drawAsync(['c']);
        expect(FakeWorker.started).toHaveLength(2);
        FakeWorker.started[1].reply({ id: 3, drawings: [DRAWING] });
        expect(await third).toEqual([DRAWING]);
    });

    it('a worker that can\'t be started rejects', async () => {
        Object.assign(globalThis, { Worker: class { constructor() { throw new Error('blocked'); } } });

        await expect(repository.drawAsync(['a'])).rejects.toThrow('blocked');
    });
});
