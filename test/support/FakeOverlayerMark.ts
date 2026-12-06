import type { OverlayerDrawFn } from '@foliate/overlayer.js';

/** The options foliate's overlayer hands a draw function, `{ color }` for a highlight. */
export type FakeOverlayerOptions = Record<string, unknown>;

/** One mark a `FakeOverlayer` shows: what foliate's overlayer keeps under a key. */
export class FakeOverlayerMark {
    constructor(
        readonly key: string,
        readonly range: Range,
        readonly draw: OverlayerDrawFn,
        readonly options: FakeOverlayerOptions,
    ) {}
}
