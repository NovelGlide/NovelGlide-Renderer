/** What a piece of a page is to a screen reader; Flutter knows each by its value. */
export enum ScreenReaderPieceKindEnum {
    Text = 'text',
    Heading = 'heading',
    Link = 'link',
    Image = 'image',
    Formula = 'formula',
    /** The badge that opens a shrunk table or formula. */
    Badge = 'badge',
    PageNumber = 'pageNumber',
}
