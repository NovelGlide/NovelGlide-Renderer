import type { OverlayerDrawFn } from '@foliate/overlayer.js';

import { FakeOverlayerMark, type FakeOverlayerOptions } from './FakeOverlayerMark';

/**
 * foliate's overlayer (`foliate-js/overlayer.js`) as far as a mark on the page
 * goes: one mark per key, a second `add` under a key replacing the first, and
 * `remove` of a key it does not hold doing nothing. jsdom draws no SVG, so
 * what the page shows is read from {@link marks}.
 */
export class FakeOverlayer {
    private readonly _markMap = new Map<string, FakeOverlayerMark>();

    // jest.fn, so a test can also see the calls that reached the overlayer.
    readonly add = jest.fn((key: string, range: Range, draw: OverlayerDrawFn, options: FakeOverlayerOptions) => {
        // foliate removes the old element and appends the new one, last.
        this._markMap.delete(key);
        this._markMap.set(key, new FakeOverlayerMark(key, range, draw, options));
    });

    readonly remove = jest.fn((key: string) => {
        this._markMap.delete(key);
    });

    /** Every mark shown, in the order foliate stacks them. */
    get marks(): FakeOverlayerMark[] {
        return [...this._markMap.values()];
    }
}
