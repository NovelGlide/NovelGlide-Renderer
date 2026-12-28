import type { View } from '@foliate/view.js';

import { FakeCfiReaderRepository } from '../../../../support/FakeCfiReaderRepository';

/**
 * `FoliateReaderRepositoryImpl.resolveCfiRange`: where the two ends of a
 * stretch of text lead. Each end stands alone, and one that can't be resolved
 * is null with nothing logged.
 */
describe('FoliateReaderRepositoryImpl.resolveCfiRange', () => {
    const TARGETS: Record<string, unknown> = {
        start: { index: 1, anchor: () => document.createRange() },
        end: { index: 2, anchor: () => document.createRange() },
        nowhere: undefined,
    };

    /** A view that resolves [TARGETS] and throws for any other CFI, as foliate's does. */
    const view = {
        resolveCFI: (cfi: string): unknown => {
            if (!(cfi in TARGETS)) {
                throw new Error('unreadable');
            }
            return TARGETS[cfi];
        },
    } as never as View;

    const repository = new FakeCfiReaderRepository();

    it('gives both ends', () => {
        const { start, end } = repository.resolveCfiRange(view, 'start', 'end');

        expect(start).toBe(TARGETS.start);
        expect(end).toBe(TARGETS.end);
    });

    it.each(['unreadable', 'nowhere'])('an end that is %s is null, the other end is still given, and nothing is logged', (cfi) => {
        const logs = [
            jest.spyOn(console, 'log'), jest.spyOn(console, 'warn'), jest.spyOn(console, 'error'),
        ];

        expect(repository.resolveCfiRange(view, cfi, 'end')).toEqual({ start: null, end: TARGETS.end });
        expect(repository.resolveCfiRange(view, 'start', cfi)).toEqual({ start: TARGETS.start, end: null });

        logs.forEach((log) => {
            expect(log).not.toHaveBeenCalled();
            log.mockRestore();
        });
    });
});
