import type { Overlayer } from '@foliate/overlayer.js';

import type { TextMarkReadingAidAreasEntity } from '../../domain/entities/TextMarkReadingAidAreasEntity';
import { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import type { TextMarkLayerEnum } from '../../domain/entities/TextMarkLayerEnum';
import type { TextMarkRangeEntity } from '../../domain/entities/TextMarkRangeEntity';
import type { TextMarkStyleEnum } from '../../domain/entities/TextMarkStyleEnum';
import type { TextMarkDrawingRepository } from '../../domain/repositories/TextMarkDrawingRepository';
import { TextMarkNegativeDrawDataSource } from '../data_sources/TextMarkNegativeDrawDataSource';

/**
 * The variable that holds the page colour Flutter paints behind the WebView,
 * on the outer page's root and on each section document's root.
 */
const TEXT_MARK_PAGE_COLOR_VARIABLE = '--reader-page-color';

/**
 * Paints a layer of marks over the text of one section document, or erases
 * it, without adding a node to the document (a node inserted there would
 * shift foliate's CFIs after it). Painting again replaces what was painted.
 *
 * One way on every engine (Android and iPhone the same): each
 * range not collapsed in the document is registered on foliate's overlayer
 * under its own key, with a draw function that draws its negative
 * ({@link TextMarkNegativeDrawDataSource}) from the layout each time foliate draws
 * it, a relayout's redraw included. WebKit's CSS Custom Highlight API
 * paints no text of an anonymous box or a ruby base, so it is not used. The
 * range is registered collapsed at its start: foliate hit-tests the boxes of
 * the range it holds, and a mark over the text would take a tap meant for
 * the reader's highlight under it.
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
 * The element holding each text node a mark inverts also carries the
 * layer's text attribute (`data-ng-read-aloud-text`), which draws its text in the
 * theme's colour with a stroke of the page colour, so the inverted text
 * stands out on a picture or a mid-tone background a book paints under it; the
 * rest of that element's text, sentences not read yet included, shows the
 * same until the layer is erased. An attribute no book writes, not an inline
 * style or a class, so erasing only removes it and leaves the element's own
 * `style` and `class` as the book wrote them; an attribute moves none of
 * foliate's CFIs. The elements are worked out from the range, the same way on
 * painting and on erasing. An element
 * whose text the book made fully transparent gets none: the theme's colour
 * would show what the book hid.
 */
export class TextMarkDrawingRepositoryImpl implements TextMarkDrawingRepository {
    /** Whether a document can be painted: foliate has given it [overlayer]. */
    canPaintInDocument(overlayer: Overlayer | null): overlayer is Overlayer {
        return overlayer !== null;
    }

    /** Paints [layer], [ranges] in [style], in [doc] through its [overlayer]. */
    paintLayerInDocument(
        layer: TextMarkLayerEnum,
        style: TextMarkStyleEnum,
        ranges: readonly TextMarkRangeEntity[],
        doc: Document,
        overlayer: Overlayer,
        readingAidAreas: TextMarkReadingAidAreasEntity,
    ): void {
        const textAttributeName = this._buildTextAttributeName(layer);
        // A section document is shown in a frame, so it has a window.
        const view = doc.defaultView!;
        let hasMark = false;
        ranges.forEach((markRange, index) => {
            const range = this._buildRange(markRange, doc);
            // A collapsed range has no text to mark.
            if (range.collapsed) {
                return;
            }
            const drawing = new TextMarkNegativeDrawDataSource(range, readingAidAreas);
            const start = range.cloneRange();
            start.collapse(true);
            overlayer.add(this._buildOverlayerKey(layer, index), start, () => drawing.draw());
            drawing.findElementsHoldingText()
                // Text a book hides with a transparent colour would show in
                // the theme's.
                .filter((element) => !new SharedCssColorEntity(
                    view.getComputedStyle(element).color,
                ).isFullyTransparent)
                .forEach((element) => element.toggleAttribute(textAttributeName, true));
            hasMark = true;
        });
        if (hasMark) {
            this._findFrameElement(doc).style.setProperty('background-color', `var(${TEXT_MARK_PAGE_COLOR_VARIABLE})`);
        }
    }

    /** Erases [layer], painted from [ranges], from [doc]. */
    eraseLayerFromDocument(
        layer: TextMarkLayerEnum,
        ranges: readonly TextMarkRangeEntity[],
        doc: Document,
        overlayer: Overlayer | null,
        readingAidAreas: TextMarkReadingAidAreasEntity,
    ): void {
        const textAttributeName = this._buildTextAttributeName(layer);
        ranges.forEach((markRange, index) => {
            overlayer?.remove(this._buildOverlayerKey(layer, index));
            const range = this._buildRange(markRange, doc);
            if (!range.collapsed) {
                new TextMarkNegativeDrawDataSource(range, readingAidAreas)
                    .findElementsHoldingText()
                    .forEach((element) => element.removeAttribute(textAttributeName));
            }
        });
        this._findFrameElement(doc).style.removeProperty('background-color');
    }

    writePageColorOnPage(color: string): void {
        document.documentElement.style.setProperty(TEXT_MARK_PAGE_COLOR_VARIABLE, color);
    }

    writePageColorOnDocument(doc: Document, color: string): void {
        doc.documentElement.style.setProperty(TEXT_MARK_PAGE_COLOR_VARIABLE, color);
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
     * The attribute on the elements holding the text [layer] marks, e.g.
     * `data-ng-read-aloud-text`; `book-content.sass` writes its rules.
     */
    private _buildTextAttributeName(layer: TextMarkLayerEnum): string {
        return `data-${layer}-text`;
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
