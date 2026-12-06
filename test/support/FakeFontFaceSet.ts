/** The `document.fonts` of a page whose fonts are loaded once [ready] settles. */
export class FakeFontFaceSet {
    constructor(readonly ready: Promise<void>) {}
}
