import type { FoliateViewFake } from './FoliateViewFake';

/** The view the coordinator holds in each of its three roles. */
export class RoleViews {
    constructor(
        readonly active: FoliateViewFake,
        readonly prev: FoliateViewFake,
        readonly next: FoliateViewFake,
    ) {}
}
