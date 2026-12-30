import { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import { SHARED_VERTICAL_LINE_ROOM } from '../../../../core/shared/domain/entities/SharedVerticalLineRoom';
import { TextStyleBackgroundEntity } from '../../domain/entities/TextStyleBackgroundEntity';
import type { TextStyleVariablesEntity } from '../../domain/entities/TextStyleVariablesEntity';
import type { TextStyleDocumentRepository } from '../../domain/repositories/TextStyleDocumentRepository';

/** The most a font's box puts a reading too far out, in em: 0.34 in Noto CJK's 1.45em box. */
const MAX_EXCESS = 0.5;

/** The class a document's root takes while its text keeps the colours the book gives it. */
const BOOK_COLOR_ROOT_CLASS = 'reader-book-color';

/**
 * A line height that leaves an accented capital uncut on a page's first line:
 * on iOS one stands 0.11em out of a line of 1.0, and 1.2 still cuts it (gotcha #52).
 */
const MIN_UNCUT_LINE_HEIGHT = 1.3;

/**
 * What an element on the page takes to keep the colours the book gives its text. No
 * class: a book's own selector may match the whole `class` attribute, or none.
 */
const BOOK_COLOR_BLOCK_ATTRIBUTE = 'data-reader-book-color';

/**
 * Writes the text style as inline variables on each document's root, marks the
 * elements that keep the book's text colour and reads the background a document
 * paints behind its text.
 */
export class TextStyleDocumentRepositoryImpl implements TextStyleDocumentRepository {
    writeVariables(doc: Document, variables: TextStyleVariablesEntity): void {
        const { style } = doc.documentElement;
        style.setProperty('--reader-font-size', `${variables.fontSize}px`);
        style.setProperty('--reader-line-height', `${variables.lineHeight}`);
        doc.documentElement.classList.toggle(
            'reader-close-lines', variables.lineHeight < MIN_UNCUT_LINE_HEIGHT,
        );
        style.setProperty('--reader-font-color', variables.fontColor);
        doc.documentElement.classList.toggle(BOOK_COLOR_ROOT_CLASS, variables.fontColor === 'inherit');
    }

    keepBookColorOnPaintedBlocks(doc: Document): void {
        const view = doc.defaultView;
        if (view === null) {
            return;
        }
        // With the reader's colour off, so the text reads as the book colours it. A link
        // still reads as the text around it: the sheet lets a colour of its own win.
        doc.documentElement.classList.add(BOOK_COLOR_ROOT_CLASS);
        const bookColor = view.getComputedStyle(doc.body).color;
        const blocks = [...doc.body.querySelectorAll('*')].filter((element) => {
            const { backgroundColor, color } = view.getComputedStyle(element);
            return new SharedCssColorEntity(backgroundColor).isOpaque && color === bookColor;
        });
        doc.documentElement.style.setProperty('--reader-book-font-color', bookColor);
        // Once all are read: a mark added between two reads computes the styles again.
        for (const block of blocks) {
            block.toggleAttribute(BOOK_COLOR_BLOCK_ATTRIBUTE, true);
        }
    }

    writeRubyOffset(doc: Document): void {
        const writingMode = doc.defaultView?.getComputedStyle(doc.body).writingMode;
        const isVertical = writingMode?.startsWith('vertical') ?? false;
        const offset = isVertical ? SHARED_VERTICAL_LINE_ROOM : 0;
        doc.documentElement.style.setProperty('--reader-ruby-offset', `${offset}px`);
        doc.documentElement.style.setProperty('--reader-ruby-shift', `${offset}px`);
        doc.documentElement.classList.toggle('reader-ruby-offset', isVertical);
    }

    alignRubyReadings(doc: Document): void {
        const readings = doc.querySelectorAll('ruby > rt');
        const view = doc.defaultView;
        if (readings.length === 0 || view === null) {
            return;
        }
        const rootStyle = doc.documentElement.style;
        // Measured where the offset alone puts them, not where the last call did.
        rootStyle.setProperty('--reader-ruby-shift', rootStyle.getPropertyValue('--reader-ruby-offset'));
        // Read computed: the sheet sets it to 0 in Chinese.
        const offset = parseFloat(view.getComputedStyle(doc.documentElement)
            .getPropertyValue('--reader-ruby-offset'));
        if (offset === 0) {
            return;
        }
        for (const reading of readings) {
            const excess = this._measureRubyExcess(view, reading, offset);
            if (excess !== null) {
                rootStyle.setProperty('--reader-ruby-shift', `${offset - excess}px`);
                return;
            }
        }
    }

    async waitForFontsAsync(doc: Document): Promise<void> {
        // A frame already gone has none.
        await doc.fonts?.ready;
    }

    /**
     * How much farther than [offset] past its character [reading] stands, both
     * taken as one em wide; null when either isn't laid out as one box, or when it
     * is farther than a font's box explains (a reading the book puts elsewhere).
     */
    private _measureRubyExcess(view: Window, reading: Element, offset: number): number | null {
        const baseCenter = this._measureCenterX(this._findRubyBase(reading));
        const readingCenter = this._measureCenterX(reading);
        const baseSize = parseFloat(view.getComputedStyle(reading.parentElement!).fontSize);
        const readingSize = parseFloat(view.getComputedStyle(reading).fontSize);
        const excess = readingCenter - baseCenter - (baseSize + readingSize) / 2 - offset;
        // False for NaN too, where either has no one box.
        return Math.abs(excess) <= baseSize * MAX_EXCESS ? excess : null;
    }

    /** What [reading] is written over: the text or element before it, past an `rp`'s bracket. */
    private _findRubyBase(reading: Element): Node | null {
        let base = reading.previousSibling;
        while (base !== null && (base.nodeName.toLowerCase() === 'rp' || !base.textContent!.trim())) {
            base = base.previousSibling;
        }
        return base;
    }

    /** The middle of [node]'s text across a vertical line; NaN unless it is one box. */
    private _measureCenterX(node: Node | null): number {
        if (node === null) {
            return NaN;
        }
        const range = node.ownerDocument!.createRange();
        range.selectNodeContents(node);
        const rects = range.getClientRects();
        if (rects.length !== 1 || rects[0].width === 0) {
            return NaN;
        }
        return (rects[0].left + rects[0].right) / 2;
    }

    readBackground(doc: Document): TextStyleBackgroundEntity | null {
        const view = doc.defaultView;
        if (view === null) {
            return null;
        }
        const background = this._readElementBackground(view, doc.body);
        // The one foliate paints the page with: the root's shows where the body has none.
        return background.color.isFullyTransparent && !background.hasImage
            ? this._readElementBackground(view, doc.documentElement)
            : background;
    }

    private _readElementBackground(view: Window, element: Element): TextStyleBackgroundEntity {
        const { backgroundColor, backgroundImage } = view.getComputedStyle(element);
        return new TextStyleBackgroundEntity(
            new SharedCssColorEntity(backgroundColor),
            backgroundImage !== 'none',
        );
    }
}
