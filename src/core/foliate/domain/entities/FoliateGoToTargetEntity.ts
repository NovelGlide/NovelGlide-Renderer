/**
 * Where {@link FoliateReaderRepositoryImpl.goToSectionAsync} turns to: the section at
 * [index], at [anchor] when there is one, `null` for none. The anchor is
 * resolved in the document the turn lands in, since a section reload detaches
 * any node found before it.
 */
export class FoliateGoToTargetEntity {
    constructor(
        readonly index: number,
        readonly anchor: ((doc: Document) => Element | Range | undefined) | null,
    ) {}
}
