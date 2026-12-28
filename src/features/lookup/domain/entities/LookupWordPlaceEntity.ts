import type { LookupRectEntity } from './LookupRectEntity';

/**
 * Where the part of a looked-up word in the tapped text node is: a [range]
 * over its characters, read-only (the content DOM is never changed), for the
 * CFI, and its box in the WebView's own viewport ([rect]), where the popover
 * points.
 */
export class LookupWordPlaceEntity {
    constructor(
        readonly range: Range,
        readonly rect: LookupRectEntity,
    ) {}
}
