import type { ReadAloudMarkedPagesEntity } from '../../domain/entities/ReadAloudMarkedPagesEntity';

/**
 * `pageMarksRepainted {sectionCfi, pages}`: only the marks on [pages] of the
 * section at [sectionCfi] changed. Without a payload, those of any page may have.
 */
export class ReadAloudPageMarksRepaintedDto {
    constructor(
        readonly sectionCfi: string,
        readonly pages: readonly number[],
    ) {}

    static fromEntity(markedPages: ReadAloudMarkedPagesEntity): ReadAloudPageMarksRepaintedDto {
        return new ReadAloudPageMarksRepaintedDto(markedPages.sectionCfi, markedPages.pages);
    }
}
