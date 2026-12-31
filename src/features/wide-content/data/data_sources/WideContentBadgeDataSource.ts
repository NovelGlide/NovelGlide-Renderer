import { BOOK_TEXT_DRAWN_FORMULA_SELECTOR } from '../../../../core/book-text/domain/entities/BookTextDrawnFormulaClass';
import { SHARED_SVG_NAMESPACE } from '../../../../core/shared/domain/entities/SharedSvgNamespace';

/** How long each side of the badge is, and how far it stands from the content. */
const BADGE_SIZE_PX = 18;
const BADGE_GAP_PX = 1;

/** How long each side of the area is that takes a tap for the badge: what Android asks for. */
const TAP_AREA_SIZE_PX = 48;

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
 * It stands above the content, its right edge on the content's, in the room that
 * `book-content.sass` keeps there. Where there is none at the top of a page, it moves into
 * the margin beside the content as far as that has room.
 */
export class WideContentBadgeDataSource {
    /**
     * The badge of [content], from the layout now, in the colour of the text around it:
     * a table may have a background of its own, and the badge stands outside it.
     * With a [label], a screen reader finds a button of that name.
     */
    draw(content: Element, label: string | null): SVGGElement {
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
            if (label !== null) {
                group.setAttribute('role', 'button');
                group.setAttribute('aria-label', label);
            }
        }
        return group;
    }

    /** Whether the badge of [content] is at ([x], [y]) in its document's viewport. */
    isAt(content: Element, x: number, y: number): boolean {
        const box = this._findBox(content);
        return box !== null && this._isInside(box, x, y);
    }

    /**
     * Which of [contents] a finger at ([x], [y]) is near the badge of, null when none; of
     * several, the one whose badge is nearest.
     */
    findNear(contents: readonly Element[], x: number, y: number): Element | null {
        let nearest: Element | null = null;
        let shortest = Infinity;
        for (const content of contents) {
            const box = this._findBox(content);
            if (box !== null && this._isInside(this._findTapArea(content, box), x, y)) {
                const distance = Math.hypot(
                    x - (box.left + box.right) / 2,
                    y - (box.top + box.bottom) / 2,
                );
                if (distance < shortest) {
                    nearest = content;
                    shortest = distance;
                }
            }
        }
        return nearest;
    }

    /**
     * The area around [box], the badge of [content], that takes a tap for it. It ends where
     * the page does: the badge stands at the edge, and beyond it is the page after,
     * or in a vertical book the one before.
     */
    private _findTapArea(content: Element, box: DOMRect): DOMRect {
        const [right] = this._findCorner(content, content.getClientRects()[0]);
        const margin = this._readPageMargin(content);
        const reach = (TAP_AREA_SIZE_PX - BADGE_SIZE_PX) / 2;
        const areaTop = this._isVertical(content)
            ? box.top - Math.min(reach, margin)
            : box.top - reach;
        const areaRight = this._isVertical(content)
            ? box.right + reach
            : Math.min(box.right + reach, right + margin);
        return new DOMRect(
            box.left - reach,
            areaTop,
            areaRight - (box.left - reach),
            box.bottom + reach - areaTop,
        );
    }

    private _isInside({
        left, top, right, bottom,
    }: DOMRect, x: number, y: number): boolean {
        return x >= left && x <= right && y >= top && y <= bottom;
    }

    /** Where the badge of [content] is; null while nothing of the content is shown. */
    private _findBox(content: Element): DOMRect | null {
        const rects = Array.from(content.getClientRects());
        if (rects.length === 0) {
            return null;
        }
        // One split over pages has the badge where it starts.
        const [right, top] = this._findCorner(content, rects[0]);
        const reach = BADGE_SIZE_PX + BADGE_GAP_PX;
        // Only what a page has no more room for stands closer to the top than that.
        const rise = this._isVertical(content) ? reach : Math.min(reach, top);
        const shift = rise === reach ? 0 : Math.min(reach, this._readPageMargin(content));
        return new DOMRect(
            right - BADGE_SIZE_PX + shift,
            top - rise,
            BADGE_SIZE_PX,
            BADGE_SIZE_PX,
        );
    }

    /**
     * The right and the top of what [content] shows, below the room kept for the badge;
     * [start] is the box it starts with.
     */
    private _findCorner(content: Element, start: DOMRect): [number, number] {
        const style = this._readStyle(content);
        if (content.matches(BOOK_TEXT_DRAWN_FORMULA_SELECTOR)) {
            return [
                // A drawn formula has room beside its ink.
                start.right - parseFloat(style.paddingRight),
                start.top + parseFloat(style.borderTopWidth),
            ];
        }
        // The room above a table written down the page is a margin, outside its box.
        if (style.writingMode.startsWith('vertical')) {
            return [start.right, start.top];
        }
        const [row = start] = Array.from((content as HTMLTableElement).rows)
            .flatMap((candidate) => Array.from(candidate.getClientRects()));
        // WebKit may break the page between the room, an empty caption, and the rows.
        return Math.abs(row.left - start.left) > start.width
            ? [row.right, row.top]
            : [start.right, start.top + BADGE_SIZE_PX + BADGE_GAP_PX];
    }

    private _isVertical(content: Element): boolean {
        return this._readStyle(content.ownerDocument.body).writingMode.startsWith('vertical');
    }

    /**
     * How much of the gap between two pages is this one's: they share it. It runs down a
     * vertical book, and to the side in any other, whose pages all start at the top.
     */
    private _readPageMargin(content: Element): number {
        return parseFloat(this._readStyle(content.ownerDocument.documentElement).columnGap) / 2;
    }

    private _readStyle(element: Element): CSSStyleDeclaration {
        return element.ownerDocument.defaultView!.getComputedStyle(element);
    }
}
