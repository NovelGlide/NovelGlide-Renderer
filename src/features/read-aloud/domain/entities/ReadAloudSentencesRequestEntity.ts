/**
 * Flutter asks for up to [count] sentences of the section [sectionHref] names, from [cfi] (the
 * section's start when null); [requestId] ties the reply to it.
 */
export class ReadAloudSentencesRequestEntity {
    constructor(
        readonly requestId: string,
        readonly sectionHref: string,
        readonly cfi: string | null,
        readonly count: number,
    ) {}
}
