/**
 * The size of one line of text a canvas measured: every field a `TextMetrics`
 * has, the ones a test names as given and the rest 0.
 */
export class FakeTextMetrics implements TextMetrics {
    readonly actualBoundingBoxAscent = 0;
    readonly actualBoundingBoxDescent = 0;
    readonly alphabeticBaseline = 0;
    readonly emHeightAscent = 0;
    readonly emHeightDescent = 0;
    readonly fontBoundingBoxAscent = 0;
    readonly fontBoundingBoxDescent = 0;
    readonly hangingBaseline = 0;
    readonly ideographicBaseline = 0;

    constructor(
        readonly width: number,
        readonly actualBoundingBoxLeft: number = 0,
        readonly actualBoundingBoxRight: number = width,
    ) {}
}
