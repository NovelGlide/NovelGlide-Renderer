import type { LookupRectEntity } from './LookupRectEntity';

/**
 * Where a looked-up word is: a [range] over its characters, read-only (the
 * content DOM is never changed), for its CFI and its highlight, and its
 * box in the WebView's own viewport ([rect]), where the popover points.
 */
export class LookupWordPlaceEntity {
    constructor(
        readonly range: Range,
        readonly rect: LookupRectEntity,
    ) {}
}
