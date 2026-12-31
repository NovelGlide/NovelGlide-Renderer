import type { Paginator } from '@foliate/paginator.js';

import type { FoliateTrailingBlankPageDataSource } from '../../../../core/foliate/data/data_sources/FoliateTrailingBlankPageDataSource';
import type { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import { PageNumberPlaceEntity } from '../../domain/entities/PageNumberPlaceEntity';
import type { PageNumberMarginRepository } from '../../domain/repositories/PageNumberMarginRepository';

const COLOR_VARIABLE = '--reader-page-number-color';
const FONT_SIZE_VARIABLE = '--reader-page-number-font-size';

/** The tallest number the 48 px margin holds with room above and under it. */
const MAX_FONT_SIZE = 32;

/** What the text zoom is measured with: a digit this many pixels tall. */
const PROBE_FONT_SIZE = 100;

/**
 * The look of the numbers. foliate makes its own marginals pale with an
 * opacity, which would take a colour chosen to be readable below that. The
 * footer fills the margin, which is taller than foliate's 48 px where the text
 * stops short of the page's height, so a number is in the middle of it. The
 * taps go to the margin around them.
 */
const NUMBER_RULE = `
#footer { align-self: stretch; height: auto; pointer-events: none; }
#footer [part="foot"] {
    color: var(${COLOR_VARIABLE});
    font-size: var(${FONT_SIZE_VARIABLE}, 12px);
    font-variant-numeric: tabular-nums;
    line-height: 1.25;
    opacity: 1;
    -webkit-user-select: none;
    user-select: none;
}`;

/**
 * Writes the numbers into the feet foliate's paginator keeps for the host, one
 * for each column, in the margin over the page's background. foliate makes new
 * ones at every layout, and each layout is told of as a landing.
 */
export class PageNumberMarginRepositoryImpl implements PageNumberMarginRepository {
    /** The paginators that have {@link NUMBER_RULE}. */
    private readonly _styledPaginators = new WeakSet<Paginator>();

    constructor(
        private readonly _foliateTrailingBlankPageDataSource: FoliateTrailingBlankPageDataSource,
    ) {}

    readPlace(doc: Document): PageNumberPlaceEntity | null {
        const paginator = this._findPaginator(doc);
        if (!paginator?.feet) {
            return null;
        }
        const pageCount = this._foliateTrailingBlankPageDataSource.countSectionPages(paginator);
        const { page } = paginator;
        // A page of vertical text is one column, whatever the width.
        const sideCount = this._isVertical(paginator) ? 1 : paginator.columnCount ?? 1;
        const isSpread = sideCount > 1;
        return new PageNumberPlaceEntity(
            page,
            pageCount,
            sideCount,
            isSpread && this._hasBlankFirstColumn(paginator),
            isSpread && page === pageCount
                && this._foliateTrailingBlankPageDataSource.isLastColumnBlank(paginator),
        );
    }

    writeNumbers(doc: Document, numbers: readonly (number | null)[]): void {
        const paginator = this._findPaginator(doc);
        if (!paginator?.feet) {
            return;
        }
        this._addNumberRule(paginator);
        const footer = paginator.feet[0].parentElement!.parentElement!;
        // foliate gives a wide page of vertical text two feet, though it is one page.
        footer.style.gridTemplateColumns = `repeat(${numbers.length}, 1fr)`;
        // The numbers follow the text's direction, which a section may have against its book's.
        footer.style.direction = paginator.getAttribute('dir') ?? '';
        paginator.feet.forEach((foot, i) => {
            foot.parentElement!.style.display = i >= numbers.length ? 'none' : '';
            foot.textContent = numbers[i]?.toString() ?? '';
        });
    }

    writeColor(doc: Document, color: SharedCssColorEntity): void {
        this._findPaginator(doc)?.style.setProperty(COLOR_VARIABLE, color.value);
    }

    writeFontSize(fontSize: number): void {
        const size = Math.min(fontSize, MAX_FONT_SIZE) / this._measureTextZoom();
        // A shadow tree takes the variables of the page it is in.
        document.documentElement.style.setProperty(FONT_SIZE_VARIABLE, `${size}px`);
    }

    /**
     * How many times larger than its styles say the WebView draws text. Android's
     * makes all text larger by the system's font size, which [writeFontSize]'s
     * size has in it already. A canvas isn't drawn larger, so the two are compared.
     */
    private _measureTextZoom(): number {
        const font = `${PROBE_FONT_SIZE}px sans-serif`;
        const probe = document.createElement('span');
        probe.textContent = '0';
        Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', font });
        document.body.append(probe);
        const { width } = probe.getBoundingClientRect();
        probe.remove();
        const context = document.createElement('canvas').getContext('2d');
        if (context === null) {
            return 1;
        }
        context.font = font;
        return width / context.measureText('0').width || 1;
    }

    private _addNumberRule(paginator: Paginator): void {
        if (this._styledPaginators.has(paginator)) {
            return;
        }
        this._styledPaginators.add(paginator);
        const style = document.createElement('style');
        style.textContent = NUMBER_RULE;
        paginator.shadowRoot!.append(style);
    }

    /** The paginator that shows [doc]; null when its frame is gone. */
    private _findPaginator(doc: Document): Paginator | null {
        const root = doc.defaultView?.frameElement?.getRootNode();
        return (root as ShadowRoot | undefined)?.host as Paginator | undefined ?? null;
    }

    private _isVertical(paginator: Paginator): boolean {
        return paginator.sideProp === 'height';
    }

    /** Whether the section opens on a spread's far side (`#beforeRender` in `paginator.js`). */
    private _hasBlankFirstColumn(paginator: Paginator): boolean {
        const farSide = paginator.bookDir === 'rtl' ? 'left' : 'right';
        const index = paginator.getContents()[0]?.index;
        return paginator.sections[index]?.pageSpread === farSide;
    }
}
