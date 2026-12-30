import { BOOK_TEXT_DRAWN_FORMULA_SELECTOR } from '../../../../core/book-text/domain/entities/BookTextDrawnFormulaClass';
import { SHARED_SVG_NAMESPACE } from '../../../../core/shared/domain/entities/SharedSvgNamespace';

/** How long each side of the badge is, and how far it stands from the content. */
const BADGE_SIZE_PX = 18;
const BADGE_GAP_PX = 1;

/** Lighter than the text, so a page full of them stays calm. */
const BADGE_OPACITY = 0.6;

/**
 * A square with round corners, 18 by 18, and two arrows pointing away from each
 * other cut out of it. The page shows through them, whatever its colour is.
 */
const BADGE_PATH = 'M5 0h8a5 5 0 0 1 5 5v8a5 5 0 0 1 -5 5h-8a5 5 0 0 1 -5 -5v-8a5 5 0 0 1 5 -5z'
    + 'M13.875 8.458v-4.333h-4.333l1.782 1.782l-5.417 5.417l-1.782 -1.782v4.333h4.333l-1.782 -1.782l5.417 -5.417z';

/**
 * The badge at the top right corner of a table or a formula, which says that a tap opens it.
 * It stands above the content, its right edge on the content's. At the top of a
 * page, where a frame would cut it off, it moves into the margin beside the content as far
 * as that has room.
 */
export class WideContentBadgeDataSource {
    /**
     * The badge of [content], from the layout now, in the colour of the text around it:
     * a table may have a background of its own, and the badge stands outside it.
     */
    draw(content: Element): SVGGElement {
        const group = document.createElementNS(SHARED_SVG_NAMESPACE, 'g');
        const box = this._findBox(content);
        if (box !== null) {
            const badge = document.createElementNS(SHARED_SVG_NAMESPACE, 'path');
            badge.setAttribute('d', BADGE_PATH);
            badge.setAttribute('fill-rule', 'evenodd');
            badge.setAttribute('transform', `translate(${box.left} ${box.top})`);
            group.setAttribute('fill', this._readStyle(content.parentElement!).color);
            group.setAttribute('fill-opacity', `${BADGE_OPACITY}`);
            group.append(badge);
        }
        return group;
    }

    /** Whether the badge of [content] is at ([x], [y]) in its document's viewport. */
    isAt(content: Element, x: number, y: number): boolean {
        const box = this._findBox(content);
        return box !== null
            && x >= box.left && x <= box.right
            && y >= box.top && y <= box.bottom;
    }

    /** Where the badge of [content] is; null while nothing of the content is shown. */
    private _findBox(content: Element): DOMRect | null {
        const rects = Array.from(content.getClientRects());
        if (rects.length === 0) {
            return null;
        }
        // One split over pages has the badge where it starts.
        const [{ top, right }] = rects;
        const doc = content.ownerDocument;
        const isVertical = this._readStyle(doc.body).writingMode.startsWith('vertical');
        // Two columns share the gap between them, and so do two pages: down a
        // vertical book, and to the side in any other, whose pages all start at the top.
        const margin = parseFloat(this._readStyle(doc.documentElement).columnGap) / 2;
        const reach = BADGE_SIZE_PX + BADGE_GAP_PX;
        const rise = Math.min(reach, isVertical ? margin : top);
        const shift = rise === reach || isVertical ? 0 : Math.min(reach, margin);
        return new DOMRect(
            right - this._readSideRoom(content) - BADGE_SIZE_PX + shift,
            top - rise,
            BADGE_SIZE_PX,
            BADGE_SIZE_PX,
        );
    }

    /** The room a drawn formula has beside its ink. */
    private _readSideRoom(content: Element): number {
        return content.matches(BOOK_TEXT_DRAWN_FORMULA_SELECTOR)
            ? parseFloat(this._readStyle(content).paddingRight)
            : 0;
    }

    private _readStyle(element: Element): CSSStyleDeclaration {
        return element.ownerDocument.defaultView!.getComputedStyle(element);
    }
}
