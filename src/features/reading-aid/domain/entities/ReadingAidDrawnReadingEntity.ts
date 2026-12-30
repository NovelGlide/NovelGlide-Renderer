/**
 * A reading on foliate's overlayer: the text [node] it annotates, the
 * [options] foliate hands the draw on every redraw, and the latest
 * {@link drawing}, null until the first draw.
 */
export class ReadingAidDrawnReadingEntity {
    drawing: SVGElement | null = null;

    constructor(
        readonly node: Text,
        readonly options: Record<string, unknown>,
    ) {}
}
