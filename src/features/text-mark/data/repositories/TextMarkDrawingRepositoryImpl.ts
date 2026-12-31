import type { Overlayer } from '@foliate/overlayer.js';

import type { TextMarkReadingAidAreasEntity } from '../../domain/entities/TextMarkReadingAidAreasEntity';
import type { TextMarkLayerEnum } from '../../domain/entities/TextMarkLayerEnum';
import type { TextMarkRangeEntity } from '../../domain/entities/TextMarkRangeEntity';
import { TextMarkStyleEnum } from '../../domain/entities/TextMarkStyleEnum';
import type { TextMarkDrawingRepository } from '../../domain/repositories/TextMarkDrawingRepository';
import type { TextMarkBackingDataSource } from '../data_sources/TextMarkBackingDataSource';
import type { TextMarkColorDataSource } from '../data_sources/TextMarkColorDataSource';
import type { TextMarkNegativeDrawDataSource } from '../data_sources/TextMarkNegativeDrawDataSource';
import type { TextMarkOutlineDrawDataSource } from '../data_sources/TextMarkOutlineDrawDataSource';

/**
 * The variable that holds the page colour Flutter paints behind the WebView,
 * on the outer page's root and on each section document's root.
 */
const TEXT_MARK_PAGE_COLOR_VARIABLE = '--reader-page-color';

/** The variable on the outer page's root that holds the colour of an outline. */
const TEXT_MARK_OUTLINE_COLOR_VARIABLE = '--reader-mark-outline-color';

/**
 * Paints a layer of marks over the text of one section document, or erases
 * it, without adding a node to the document (a node inserted there would
 * shift foliate's CFIs after it). Painting again replaces what was painted.
 *
 * One way on every engine (Android and iPhone the same): each
 * range not collapsed in the document is registered on foliate's overlayer
 * under its own key, with a draw function that draws its negative
 * ({@link TextMarkNegativeDrawDataSource}) or its outline
 * ({@link TextMarkOutlineDrawDataSource}) from the layout each time foliate draws
 * it, a relayout's redraw included. WebKit's CSS Custom Highlight API
 * paints no text of an anonymous box or a ruby base, so it is not used. The
 * range is registered collapsed at its start: foliate hit-tests the boxes of
 * the range it holds, and a mark over the text would take a tap meant for
 * the reader's highlight under it.
 *
 * The outline is all an {@link TextMarkStyleEnum.Outline} layer draws; what
 * follows is the negative's.
 *
 * While a document shows the layer, the frame it is shown in paints the page
 * colour ({@link TEXT_MARK_PAGE_COLOR_VARIABLE}) as its background: the
 * WebView is transparent and Flutter paints the page behind it, which a blend
 * inside the WebView never reaches, so a page with no colour of its own would
 * be inverted to white. Every other frame stays transparent, so a theme
 * change shows no seam where no mark is drawn. The frame, not the outer
 * page, is painted, as preloaded and voice views sit under a transform a
 * blend does not reach past; foliate's own `#background` beside the frame,
 * which holds the book's colour, is left alone.
 *
 * Under the negative, each block the marked text sits in gets a solid colour
 * behind that text ({@link TextMarkBackingDataSource}), so the inverted text
 * stands out on a picture or a mid-tone background the book paints under it.
 * It's drawn with the negative, from the same boxes, so a relayout moves both.
 * The rest of the paragraph keeps the book's look.
 */
export class TextMarkDrawingRepositoryImpl implements TextMarkDrawingRepository {
    constructor(
        private readonly _textMarkNegativeDrawDataSource: TextMarkNegativeDrawDataSource,
        private readonly _textMarkBackingDataSource: TextMarkBackingDataSource,
        private readonly _textMarkOutlineDrawDataSource: TextMarkOutlineDrawDataSource,
        private readonly _textMarkColorDataSource: TextMarkColorDataSource,
    ) {}

    /** Paints [layer], [ranges] in [style], in [doc] through its [overlayer]. */
    paintLayerInDocument(
        layer: TextMarkLayerEnum,
        style: TextMarkStyleEnum,
        ranges: readonly TextMarkRangeEntity[],
        doc: Document,
        overlayer: Overlayer,
        readingAidAreas: TextMarkReadingAidAreasEntity,
    ): void {
        let hasMark = false;
        ranges.forEach((markRange, index) => {
            const range = this._buildRange(markRange, doc);
            // A collapsed range has no text to mark.
            if (range.collapsed) {
                return;
            }
            const start = range.cloneRange();
            start.collapse(true);
            const key = this._buildOverlayerKey(layer, index);
            overlayer.add(key, start, () => (style === TextMarkStyleEnum.Outline
                ? this._drawOutline(range, readingAidAreas)
                : this._drawNegative(range, key, doc, readingAidAreas)));
            hasMark = true;
        });
        if (hasMark && style === TextMarkStyleEnum.Negative) {
            this._findFrameElement(doc).style.setProperty('background-color', `var(${TEXT_MARK_PAGE_COLOR_VARIABLE})`);
        }
    }

    /** Erases [layer], painted from [ranges] in [style], from [doc]. */
    eraseLayerFromDocument(
        layer: TextMarkLayerEnum,
        style: TextMarkStyleEnum,
        ranges: readonly TextMarkRangeEntity[],
        doc: Document,
        overlayer: Overlayer | undefined,
    ): void {
        ranges.forEach((_, index) => {
            const key = this._buildOverlayerKey(layer, index);
            overlayer?.remove(key);
            this._textMarkBackingDataSource.erase(doc, key);
        });
        if (style === TextMarkStyleEnum.Negative) {
            this._findFrameElement(doc).style.removeProperty('background-color');
        }
    }

    writeOutlineColorOnPage(color: string): void {
        document.documentElement.style.setProperty(TEXT_MARK_OUTLINE_COLOR_VARIABLE, color);
    }

    writePageColorOnPage(color: string): void {
        document.documentElement.style.setProperty(TEXT_MARK_PAGE_COLOR_VARIABLE, color);
    }

    writePageColorOnDocument(doc: Document, color: string): void {
        doc.documentElement.style.setProperty(TEXT_MARK_PAGE_COLOR_VARIABLE, color);
    }

    /** The frames of [range]'s text, in the outline's colour. */
    private _drawOutline(
        range: Range,
        readingAidAreas: TextMarkReadingAidAreasEntity,
    ): SVGElement {
        const { style } = document.documentElement;
        return this._textMarkColorDataSource.drawLines(
            range,
            () => style.getPropertyValue(TEXT_MARK_OUTLINE_COLOR_VARIABLE),
            (stretch) => this._textMarkOutlineDrawDataSource.draw(stretch, readingAidAreas),
        );
    }

    /** The negative of [range]'s text in [doc], over the solid colour painted behind it. */
    private _drawNegative(
        range: Range,
        key: string,
        doc: Document,
        readingAidAreas: TextMarkReadingAidAreasEntity,
    ): SVGGElement {
        const boxes = this._textMarkNegativeDrawDataSource.findShownBoxes(range, readingAidAreas);
        const margins = this._textMarkBackingDataSource.paint(doc, key, boxes);
        return this._textMarkNegativeDrawDataSource.draw(boxes, margins);
    }

    /**
     * [markRange]'s stretch in [doc]; collapsed when its end is not after its
     * start, as `Range.setEnd` makes it.
     */
    private _buildRange(markRange: TextMarkRangeEntity, doc: Document): Range {
        const range = markRange.resolveStartInDocument(doc);
        const end = markRange.resolveEndInDocument(doc);
        range.setEnd(end.startContainer, end.startOffset);
        return range;
    }

    /**
     * The overlayer key of the range at [index] of [layer]: foliate keeps one
     * drawing per key and cannot list them, so erasing counts the keys again
     * from the ranges.
     */
    private _buildOverlayerKey(layer: TextMarkLayerEnum, index: number): string {
        return `${layer}:${index}`;
    }

    /** The frame element a loaded section document is shown in. */
    private _findFrameElement(doc: Document): HTMLIFrameElement {
        // foliate shows every section document in an iframe of the outer page.
        return doc.defaultView!.frameElement as HTMLIFrameElement;
    }
}
