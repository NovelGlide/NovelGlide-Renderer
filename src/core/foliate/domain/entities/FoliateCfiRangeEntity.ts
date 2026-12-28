import type { FoliateCfiTarget } from '../../types/FoliateCfiTarget';

/**
 * Where the two CFIs of a stretch of text lead: its [start] and its [end],
 * each null when it can't be resolved.
 */
export class FoliateCfiRangeEntity {
    constructor(
        readonly start: FoliateCfiTarget | null,
        readonly end: FoliateCfiTarget | null,
    ) {}
}
