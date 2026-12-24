import type { Overlayer } from '@foliate/overlayer.js';

import type { TextMarkLayerEnum } from '../entities/TextMarkLayerEnum';
import type { TextMarkReadingAidAreasEntity } from '../entities/TextMarkReadingAidAreasEntity';
import type { TextMarkRangeEntity } from '../entities/TextMarkRangeEntity';
import type { TextMarkStyleEnum } from '../entities/TextMarkStyleEnum';

/**
 * How a layer of marks is drawn over one section document's text, and taken
 * off, without adding a node to the document. Painting again replaces what
 * was painted; erasing takes the ranges the layer was painted from.
 */
export interface TextMarkDrawingRepository {
    /**
     * Writes [color], the page colour Flutter paints behind the WebView, on
     * the outer page's root, where the frame of a marked document reads it.
     */
    writePageColorOnPage(color: string): void;

    /**
     * Writes [color] on [doc]'s root, which the colour behind the marked text
     * is chosen from.
     */
    writePageColorOnDocument(doc: Document, color: string): void;

    /**
     * Writes [color] on the outer page's root, where every outline drawn or
     * to be drawn takes its colour from.
     */
    writeOutlineColorOnPage(color: string): void;

    /**
     * Paints [layer], [ranges] in [style], in [doc] through its [overlayer];
     * the negative reaches over or around what [readingAidAreas] gives.
     */
    paintLayerInDocument(
        layer: TextMarkLayerEnum,
        style: TextMarkStyleEnum,
        ranges: readonly TextMarkRangeEntity[],
        doc: Document,
        overlayer: Overlayer,
        readingAidAreas: TextMarkReadingAidAreasEntity,
    ): void;

    /**
     * Takes [layer], painted from [ranges] in [style], off [doc] and its [overlayer]
     * (undefined when foliate has given it none).
     */
    eraseLayerFromDocument(
        layer: TextMarkLayerEnum,
        style: TextMarkStyleEnum,
        ranges: readonly TextMarkRangeEntity[],
        doc: Document,
        overlayer: Overlayer | undefined,
    ): void;
}
