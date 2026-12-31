import { WideContentSizeEntity } from '../../domain/entities/WideContentSizeEntity';

/** Measures a table or a formula, and the page it's on. */
export class WideContentLayoutDataSource {
    /**
     * The row of [table] that is furthest over the page, or fills the most of
     * it. By rows, as a table split over pages has a box that spans them all,
     * and a table that scrolls has a box narrower than what is in it.
     */
    measureTable(table: HTMLTableElement): WideContentSizeEntity {
        const doc = table.ownerDocument;
        const style = doc.defaultView!.getComputedStyle(table);
        const isVertical = this.isVertical(table);
        const isAcrossPage = this.isAcrossPage(table);
        let widest = new WideContentSizeEntity(0, 1);
        for (const row of Array.from(table.rows)) {
            const rects = Array.from(row.getClientRects());
            if (rects.length > 0) {
                const size = isAcrossPage
                    ? this._measureAcross(doc, rects, isVertical)
                    : this._measureAlong(doc, rects[0], isVertical, style.direction === 'rtl');
                if (size.length * widest.available > widest.length * size.available) {
                    widest = size;
                }
            }
        }
        return widest;
    }

    /**
     * The drawing in [formula], a picture that always runs across the screen. Its
     * box also has room at the sides for ink that leans over them. That room may
     * reach into a page's margin, but not over the edge of the page itself, where
     * WebKit would cut the picture in two.
     */
    measureFormula(formula: Element): WideContentSizeEntity {
        const doc = formula.ownerDocument;
        const view = doc.defaultView!;
        const rects = Array.from(formula.getClientRects());
        if (rects.length === 0) {
            return new WideContentSizeEntity(0, 1);
        }
        if (this.isVertical(doc.body)) {
            return this._measureAcross(doc, rects, false);
        }
        const style = view.getComputedStyle(formula);
        const paddingLeft = parseFloat(style.paddingLeft);
        const [box] = rects;
        const drawing = new DOMRect(
            box.left + paddingLeft,
            box.top,
            box.width - paddingLeft - parseFloat(style.paddingRight),
            box.height,
        );
        const { direction } = view.getComputedStyle(formula.parentElement!);
        return this._measureAlong(doc, drawing, false, direction === 'rtl');
    }

    /** Whether one of [content] and the page's text is written across and the other down. */
    isAcrossPage(content: Element): boolean {
        return this.isVertical(content) !== this.isVertical(content.ownerDocument.body);
    }

    /** Whether the text of [element] is written down the page. */
    isVertical(element: Element): boolean {
        return element.ownerDocument.defaultView!
            .getComputedStyle(element).writingMode.startsWith('vertical');
    }

    /**
     * A row as long as [rect], its first part (one split over pages is as long
     * in each), against the rest of the column it's in from where it starts: a
     * page is one column, or two side by side.
     */
    private _measureAlong(
        doc: Document,
        rect: DOMRect,
        isVertical: boolean,
        isRightToLeft: boolean,
    ): WideContentSizeEntity {
        const root = doc.documentElement;
        const style = doc.defaultView!.getComputedStyle(root);
        const rootRect = root.getBoundingClientRect();
        const paddingStart = parseFloat(isVertical ? style.paddingTop : style.paddingLeft);
        const paddingEnd = parseFloat(isVertical ? style.paddingBottom : style.paddingRight);
        const pageLength = (isVertical ? rootRect.height : rootRect.width)
            - paddingStart - paddingEnd;
        const gap = parseFloat(style.columnGap);
        // A column is at least `column-width` wide and takes what is left over.
        const columnCount = Math.max(
            1,
            Math.floor((pageLength + gap) / (parseFloat(style.columnWidth) + gap)),
        );
        const columnLength = (pageLength + gap) / columnCount - gap;

        const isMirrored = !isVertical && isRightToLeft;
        const pageStart = isVertical ? rootRect.top : rootRect.left;
        const distance = isMirrored
            ? pageStart + paddingStart + columnLength - rect.right
            : (isVertical ? rect.top : rect.left) - pageStart - paddingStart;
        const pitch = columnLength + gap;
        const offset = ((distance % pitch) + pitch) % pitch;
        // One that starts between two columns hangs out over the start of the next.
        return new WideContentSizeEntity(
            isVertical ? rect.height : rect.width,
            offset < columnLength ? columnLength - offset : columnLength,
        );
    }

    /**
     * A row that runs across the page's lines, against the whole page: pages
     * follow one another the other way. WebKit cuts such a row at the page's
     * edge into [rects], one for each page.
     */
    private _measureAcross(
        doc: Document,
        rects: readonly DOMRect[],
        isVertical: boolean,
    ): WideContentSizeEntity {
        const rootRect = doc.documentElement.getBoundingClientRect();
        const style = doc.defaultView!.getComputedStyle(doc.body);
        return isVertical
            ? new WideContentSizeEntity(
                rects.reduce((sum, { height }) => sum + height, 0),
                rootRect.height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
            )
            : new WideContentSizeEntity(
                rects.reduce((sum, { width }) => sum + width, 0),
                rootRect.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
            );
    }
}
