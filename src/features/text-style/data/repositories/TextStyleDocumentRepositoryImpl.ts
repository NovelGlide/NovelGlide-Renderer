import { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import { SHARED_VERTICAL_LINE_ROOM } from '../../../../core/shared/domain/entities/SharedVerticalLineRoom';
import { TextStyleBackgroundEntity } from '../../domain/entities/TextStyleBackgroundEntity';
import type { TextStyleVariablesEntity } from '../../domain/entities/TextStyleVariablesEntity';
import type { TextStyleBookCssDataSource } from '../data_sources/TextStyleBookCssDataSource';
import type { TextStyleDocumentRepository } from '../../domain/repositories/TextStyleDocumentRepository';

/** The most a font's box puts a reading too far out, in em: 0.34 in Noto CJK's 1.45em box. */
const MAX_EXCESS = 0.5;

/** The class of a root whose text is vertical, where the readings stand aside. */
const VERTICAL_ROOT_CLASS = 'reader-ruby-offset';

/**
 * The readings stand the whole offset aside until they are measured. The sheet
 * makes it 0 in Chinese.
 */
const UNMEASURED_SHIFT = 'var(--reader-ruby-offset)';

/** The line height of a book that sets none, as `book-content.sass` has it. */
const DEFAULT_BOOK_LINE_HEIGHT = 1.5;

/** The font size a browser starts from, which a book's lengths in px were chosen for. */
const BROWSER_FONT_SIZE = 16;

/** The classes of a root whose lines have a least height, for the readings there. */
const READING_ROOM_SELECTOR = '.reader-ruby, .reader-reading-aid, .reader-reading-aid-zhuyin';

/** The readings a book writes. */
const RUBY_READING_SELECTOR = 'ruby > rt';

/**
 * A line height that leaves an accented capital uncut on a page's first line:
 * on iOS one stands 0.11em out of a line of 1.0, and 1.2 still cuts it (gotcha #52).
 */
const MIN_UNCUT_LINE_HEIGHT = 1.3;

/** The class a document's root takes while its text keeps the colours the book gives it. */
const BOOK_COLOR_ROOT_CLASS = 'reader-book-color';

/**
 * Writes the text style as inline variables on each document's root and
 * reads the background it paints behind its text.
 */
export class TextStyleDocumentRepositoryImpl implements TextStyleDocumentRepository {
    /** The line height the book gives each body, read once: a drag reads no style. */
    private readonly _bookLineHeights: WeakMap<Document, number> = new WeakMap();

    constructor(private readonly _textStyleBookCssDataSource: TextStyleBookCssDataSource) {}

    exposeBookLineHeights(doc: Document): void {
        this._textStyleBookCssDataSource.exposeLineHeights(doc);
        this._bookLineHeights.set(doc, this._textStyleBookCssDataSource.readBodyLineHeight(doc));
    }

    needsReadingRoom(doc: Document): boolean {
        return doc.documentElement.matches(READING_ROOM_SELECTOR);
    }

    writeVariables(doc: Document, variables: TextStyleVariablesEntity): void {
        const { style } = doc.documentElement;
        style.setProperty('--reader-font-size', `${variables.fontSize}px`);
        style.setProperty('--reader-font-scale', `${variables.fontSize / BROWSER_FONT_SIZE}`);
        style.setProperty('--reader-line-scale', `${variables.lineHeightScale}`);
        style.setProperty('--reader-font-color', variables.fontColor);
        doc.documentElement.classList.toggle(BOOK_COLOR_ROOT_CLASS, variables.fontColor === 'inherit');
        const bookLineHeight = this._bookLineHeights.get(doc) ?? DEFAULT_BOOK_LINE_HEIGHT;
        doc.documentElement.classList.toggle(
            'reader-close-lines',
            bookLineHeight * variables.lineHeightScale < MIN_UNCUT_LINE_HEIGHT,
        );
    }

    hasRubyReadings(doc: Document): boolean {
        return Array.from(doc.querySelectorAll(RUBY_READING_SELECTOR))
            .some((reading) => reading.textContent!.trim() !== '');
    }

    writeRubyOffset(doc: Document): void {
        const writingMode = doc.defaultView?.getComputedStyle(doc.body).writingMode;
        const isVertical = writingMode?.startsWith('vertical') ?? false;
        const offset = isVertical ? SHARED_VERTICAL_LINE_ROOM : 0;
        doc.documentElement.style.setProperty('--reader-ruby-offset', `${offset}px`);
        doc.documentElement.style.setProperty('--reader-ruby-shift', UNMEASURED_SHIFT);
        doc.documentElement.classList.toggle(VERTICAL_ROOT_CLASS, isVertical);
    }

    alignRubyReadings(doc: Document): void {
        const readings = doc.querySelectorAll(RUBY_READING_SELECTOR);
        const view = doc.defaultView;
        if (readings.length === 0 || view === null) {
            return;
        }
        const rootStyle = doc.documentElement.style;
        // Measured where the offset alone puts them, not where the last call did.
        rootStyle.setProperty('--reader-ruby-shift', UNMEASURED_SHIFT);
        // Read computed: the sheet sets it to 0 in Chinese.
        const offset = parseFloat(view.getComputedStyle(doc.documentElement)
            .getPropertyValue('--reader-ruby-offset'));
        const isVertical = doc.documentElement.classList.contains(VERTICAL_ROOT_CLASS);
        for (const reading of readings) {
            const excess = this._measureRubyExcess(view, reading, offset, isVertical);
            if (excess !== null) {
                // In em, which each `rt` reads by its own size: a font's box grows with it.
                const readingSize = parseFloat(view.getComputedStyle(reading).fontSize);
                rootStyle.setProperty(
                    '--reader-ruby-shift', `calc(${offset}px - ${excess / readingSize}em)`,
                );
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
    private _measureRubyExcess(
        view: Window, reading: Element, offset: number, isVertical: boolean,
    ): number | null {
        const baseCenter = this._measureLineSide(this._findRubyBase(reading), isVertical);
        const readingCenter = this._measureLineSide(reading, isVertical);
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

    /**
     * How far the middle of [node]'s text is towards the side of its line the
     * readings are on: right in vertical text, up in horizontal text. NaN unless
     * it is one box.
     */
    private _measureLineSide(node: Node | null, isVertical: boolean): number {
        if (node === null) {
            return NaN;
        }
        const range = node.ownerDocument!.createRange();
        range.selectNodeContents(node);
        const rects = range.getClientRects();
        if (rects.length !== 1 || rects[0].width === 0) {
            return NaN;
        }
        return isVertical
            ? (rects[0].left + rects[0].right) / 2
            : -(rects[0].top + rects[0].bottom) / 2;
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
