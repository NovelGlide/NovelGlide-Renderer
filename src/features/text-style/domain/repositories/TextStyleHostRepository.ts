/** What Flutter asks of the text style. Each value is handed on as Flutter sent it. */
export interface TextStyleHostRepository {
    /** Hands [onFontColor] each CSS colour `setFontColor` sends. */
    listenFontColor(onFontColor: (color: string) => void): void;

    /** Hands [onFontSize] each size in CSS pixels `setFontSize` sends. */
    listenFontSize(onFontSize: (fontSize: number) => void): void;

    /** Hands [onLineHeight] each line height `setLineHeight` sends. */
    listenLineHeight(onLineHeight: (lineHeight: number) => void): void;

    /** Hands [onJustified] each `setJustified` switch. */
    listenJustified(onJustified: (isJustified: boolean) => void): void;
}
