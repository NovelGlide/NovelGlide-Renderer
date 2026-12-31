/** What Flutter asks of the page numbers. */
export interface PageNumberHostRepository {
    /** Hands [onFontSize] each size in CSS pixels `setPageNumberFontSize` sends. */
    listenFontSize(onFontSize: (fontSize: number) => void): void;
}
