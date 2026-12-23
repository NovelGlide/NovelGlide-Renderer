import type { LookupEnglishWordEntity } from './LookupEnglishWordEntity';
import type { LookupTextPointEntity } from './LookupTextPointEntity';

/**
 * The English [word] highlighted in [doc], kept while its popover is open so
 * the highlight can grow to what the host found: tapped at [point], known to
 * the host by [cfi], its tapped part under [range].
 */
export class LookupMarkedEnglishWordEntity {
    constructor(
        readonly doc: Document,
        readonly point: LookupTextPointEntity,
        readonly word: LookupEnglishWordEntity,
        readonly cfi: string,
        readonly range: Range,
    ) {}
}
