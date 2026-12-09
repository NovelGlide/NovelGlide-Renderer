/**
 * Flutter asks where the elements [elementIds] name sit in the read text of the section
 * [sectionHref] names; [requestId] ties the reply to it.
 */
export class ReadAloudElementRangesRequestEntity {
    constructor(
        readonly requestId: string,
        readonly sectionHref: string,
        readonly elementIds: readonly string[],
    ) {}
}
