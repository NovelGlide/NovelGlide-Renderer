/** What Flutter asks of the text style. */
export interface TextStyleHostRepository {
    /** Hands [onFontColor] each CSS colour `setFontColor` sends. */
    listenFontColor(onFontColor: (color: string) => void): void;

    /** Hands [onFontSize] each size in CSS pixels `setFontSize` sends. */
    listenFontSize(onFontSize: (fontSize: number) => void): void;

    /**
     * Hands [onLineHeightScale] each multiple of the book's line height
     * `setLineHeightScale` sends.
     */
    listenLineHeightScale(onLineHeightScale: (lineHeightScale: number) => void): void;

    /** Hands [onJustified] each `setJustified` switch. */
    listenJustified(onJustified: (isJustified: boolean) => void): void;

    /** Tells Flutter the least [minLineHeightScale] that changes the section in view. */
    sendMinLineHeightScale(minLineHeightScale: number): void;
}
