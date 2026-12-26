/**
 * `navigationLanded {cfi}`: the page at [cfi] is in view now. It may not be
 * drawn yet: the host asks the WebView.
 */
export class ReadingPositionNavigationLandedDto {
    constructor(readonly cfi: string) {}
}
