import type { FoliateViewFake } from './FoliateViewFake';

/** A view whose first section load stays on its way, and what lands it: with [failure] the load fails. */
export class HeldViewLoad {
    constructor(
        readonly view: FoliateViewFake,
        readonly release: (failure?: Error) => void,
    ) {}
}
