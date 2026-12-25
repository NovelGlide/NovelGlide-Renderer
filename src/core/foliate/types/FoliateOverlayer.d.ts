declare module '@foliate/overlayer.js' {
    export class Overlayer {
        element: SVGSVGElement;

        add(
            key: string,
            range: Range | ((root: Document) => Range),
            draw: OverlayerDrawFn,
            options?: Record<string, unknown>,
        ): void;

        remove(key: string): void;

        redraw(): void;

        hitTest(point: import('./FoliatePoint').FoliatePoint): [string, Range] | [];

        static highlight: OverlayerDrawFn;

        static outline: OverlayerDrawFn;

        static underline: OverlayerDrawFn;

        static strikethrough: OverlayerDrawFn;

        static squiggly: OverlayerDrawFn;
    }

    type OverlayerDrawFn = (
        rects: Iterable<DOMRect>,
        options?: Record<string, unknown>,
    ) => SVGElement;
}
