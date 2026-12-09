/**
 * Flutter asks for the sentence before [cfi] (the section's end when null) in the section
 * [sectionHref] names; [requestId] ties the reply to it.
 */
export class ReadAloudSentenceBeforeRequestEntity {
    constructor(
        readonly requestId: string,
        readonly sectionHref: string,
        readonly cfi: string | null,
    ) {}
}
