import type { LookupFoundWordEntity } from './LookupFoundWordEntity';
import type { LookupTextPointEntity } from './LookupTextPointEntity';

/**
 * The [word] highlighted in [doc], kept while its popover is open so the
 * highlight can grow to what the host found: tapped at [point], known to the
 * host by [cfi].
 */
export class LookupMarkedWordEntity {
    constructor(
        readonly doc: Document,
        readonly point: LookupTextPointEntity,
        readonly word: LookupFoundWordEntity,
        readonly cfi: string,
    ) {}
}
