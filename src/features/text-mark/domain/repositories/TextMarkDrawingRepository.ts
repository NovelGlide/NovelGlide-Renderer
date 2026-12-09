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

    /** Writes [color] on [doc]'s root, where the stroke round the marked text reads it. */
    writePageColorOnDocument(doc: Document, color: string): void;

    /** Whether a document can be painted: foliate has given it [overlayer]. */
    canPaintInDocument(overlayer: Overlayer | null): overlayer is Overlayer;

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
     * Takes [layer], painted from [ranges], off [doc] and its [overlayer]
     * (null when it has none).
     */
    eraseLayerFromDocument(
        layer: TextMarkLayerEnum,
        ranges: readonly TextMarkRangeEntity[],
        doc: Document,
        overlayer: Overlayer | null,
        readingAidAreas: TextMarkReadingAidAreasEntity,
    ): void;
}
