import { Overlayer } from '@foliate/overlayer.js';
import type { OverlayerDrawFn } from '@foliate/overlayer.js';

import type { TextMarkColorDataSource } from '../data_sources/TextMarkColorDataSource';
import type { TextMarkColorRepository } from '../../domain/repositories/TextMarkColorRepository';

export class TextMarkColorRepositoryImpl implements TextMarkColorRepository {
    constructor(private readonly _textMarkColorDataSource: TextMarkColorDataSource) {}

    buildFillDrawFn(
        range: Range,
        color: string,
        findBoxes: (stretch: Range) => Iterable<DOMRect> = this._findAllBoxes,
    ): OverlayerDrawFn {
        return (_, options) => this._textMarkColorDataSource.drawFills(
            range,
            () => color,
            (stretch) => Overlayer.highlight(findBoxes(stretch), options),
        );
    }

    buildLineDrawFn(
        range: Range,
        color: string,
        drawShape: OverlayerDrawFn,
        findBoxes: (stretch: Range) => Iterable<DOMRect> = this._findAllBoxes,
    ): OverlayerDrawFn {
        return (_, options) => this._textMarkColorDataSource.drawLines(
            range,
            () => color,
            (stretch) => drawShape(findBoxes(stretch), options),
        );
    }

    buildLineDrawFnAtBoxes(
        findDocument: () => Document,
        color: string,
        drawShape: OverlayerDrawFn,
    ): OverlayerDrawFn {
        return (boxes, options) => this._textMarkColorDataSource.colorLineAt(
            drawShape(boxes, options),
            findDocument(),
            [...boxes],
            () => color,
        );
    }

    recolorBeforeNextPaint(recolor: () => void): void {
        requestAnimationFrame(() => recolor());
    }

    recolorMarks(overlayers: readonly Overlayer[]): void {
        this._textMarkColorDataSource.recolorShapes(overlayers.map(({ element }) => element));
    }

    private _findAllBoxes(stretch: Range): Iterable<DOMRect> {
        return stretch.getClientRects();
    }
}
