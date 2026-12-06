/**
 * `paintConfirmed {cfi}`: a navigation painted; [cfi] is the page that is now
 * committed on the WebView side.
 */
export class ReadingPositionPaintConfirmedDto {
    constructor(readonly cfi: string) {}
}
