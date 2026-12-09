/**
 * Flutter asks how far into the read text from [startCfi] to [endCfi] the point [cfi] is, in the
 * section [sectionHref] names; [requestId] ties the reply to it.
 */
export class ReadAloudOffsetInRangeRequestEntity {
    constructor(
        readonly requestId: string,
        readonly sectionHref: string,
        readonly startCfi: string,
        readonly endCfi: string,
        readonly cfi: string,
    ) {}
}
