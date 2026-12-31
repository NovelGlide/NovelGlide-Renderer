import { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import { SHARED_VERTICAL_LINE_ROOM } from '../../../../core/shared/domain/entities/SharedVerticalLineRoom';
import type { BookTextBackdropDataSource } from '../../../../core/book-text/data/data_sources/BookTextBackdropDataSource';
import type { TextStyleBookSizesEntity } from '../../domain/entities/TextStyleBookSizesEntity';
import { TextStyleBookTextEntity } from '../../domain/entities/TextStyleBookTextEntity';
import { TextStyleTextColorEntity } from '../../domain/entities/TextStyleTextColorEntity';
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

/** The readings a book writes. */
const RUBY_READING_SELECTOR = 'ruby > rt';

/**
 * A line height that leaves an accented capital uncut on a page's first line:
 * on iOS one stands 0.11em out of a line of 1.0, and 1.2 still cuts it (gotcha #52).
 */
const MIN_UNCUT_LINE_HEIGHT = 1.3;

/** The class a document's root has while the colours the book gives its text are read. */
const BOOK_COLOR_ROOT_CLASS = 'reader-book-color';

/**
 * What `book-content.sass` gives the root with that class, below any colour of the
 * book's, from the variable: text that reads so has none.
 */
const UNSET_BOOK_COLOR = 'rgb(1, 2, 3)';
const UNSET_BOOK_COLOR_VARIABLE = '--reader-unset-color';

/**
 * What an element with a solid background of its own takes, so that the links in it keep
 * the colours the book gives them. No class: a book's own selector may match the
 * whole `class` attribute, or none.
 */
const BOOK_COLOR_BLOCK_ATTRIBUTE = 'data-reader-book-color';

/** How a computed style writes no background colour. */
const TRANSPARENT = 'rgba(0, 0, 0, 0)';

/** The variables on a document's root that hold the colour of each group of its texts, by index. */
const TEXT_COLOR_VARIABLE = '--reader-text-color';

/** What keeps the colours the book gives it. */
const OWN_COLORS_SELECTOR = 'svg, math';

/**
 * Writes the text style as inline variables on each document's root, and reads the
 * colours the book gives its texts and paints behind them.
 */
export class TextStyleDocumentRepositoryImpl implements TextStyleDocumentRepository {
    /** The sizes the book gives each document, read once: a drag reads no style. */
    private readonly _bookSizesByDoc: WeakMap<Document, TextStyleBookSizesEntity> = new WeakMap();

    /** The texts of each document, read once: with the reader's colours on, they read as those. */
    private readonly _bookTextsByDoc = new WeakMap<Document, TextStyleBookTextEntity[]>();

    constructor(
        private readonly _textStyleBookCssDataSource: TextStyleBookCssDataSource,
        private readonly _bookTextBackdropDataSource: BookTextBackdropDataSource,
    ) {}

    exposeBookLineHeights(doc: Document): void {
        const { rootFontSize } = this._findBookSizes(doc);
        this._textStyleBookCssDataSource.exposeLineHeights(doc, rootFontSize);
    }

    writeVariables(doc: Document, variables: TextStyleVariablesEntity): void {
        const { style } = doc.documentElement;
        const bookSizes = this._findBookSizes(doc);
        style.setProperty('--reader-font-size', `${variables.fontSize}px`);
        style.setProperty('--reader-font-scale', `${variables.fontSize / bookSizes.bodyFontSize}`);
        style.setProperty('--reader-line-scale', `${variables.lineHeightScale}`);
        style.setProperty('--reader-font-color', variables.fontColor);
        doc.documentElement.classList.toggle(
            'reader-close-lines',
            bookSizes.bodyLineHeight * variables.lineHeightScale < MIN_UNCUT_LINE_HEIGHT,
        );
    }

    hasRubyReadings(doc: Document): boolean {
        return Array.from(doc.querySelectorAll(RUBY_READING_SELECTOR))
            .some((reading) => reading.textContent!.trim() !== '');
    }

    groupTextColors(doc: Document): TextStyleTextColorEntity[] {
        const view = doc.defaultView;
        if (view === null) {
            return [];
        }
        const texts = this._bookTextsByDoc.get(doc) ?? this._readBookTexts(doc, view);
        this._bookTextsByDoc.set(doc, texts);
        // Every read comes before the first write, which would make the browser work the
        // styles out again.
        const backdropColors = texts
            .map(({ element }) => this._bookTextBackdropDataSource.findBackdrop(element));
        const groups: TextStyleTextColorEntity[] = [];
        const indexesByKey = new Map<string, number>();
        texts.forEach(({ element, bookColor }, i) => {
            const backdropColor = backdropColors[i];
            const key = `${bookColor?.value} ${backdropColor.value}`;
            const index = indexesByKey.get(key) ?? groups.length;
            if (index === groups.length) {
                indexesByKey.set(key, index);
                groups.push(new TextStyleTextColorEntity(bookColor, backdropColor));
            }
            if (!this._isColoredAsBody(element, bookColor, index)) {
                element.style.setProperty('color', `var(${TEXT_COLOR_VARIABLE}-${index})`, 'important');
            }
        });
        return groups;
    }

    writeTextColors(doc: Document, colors: readonly (SharedCssColorEntity | null)[]): void {
        const { style } = doc.documentElement;
        colors.forEach((color, index) => {
            const name = `${TEXT_COLOR_VARIABLE}-${index}`;
            const value = color?.value ?? 'var(--reader-font-color)';
            // A theme change fades, and most groups keep their colour all through it.
            if (style.getPropertyValue(name) !== value) {
                style.setProperty(name, value);
            }
        });
    }

    finishBackdropsAsync(doc: Document): Promise<boolean> {
        for (const element of doc.querySelectorAll('*')) {
            this._bookTextBackdropDataSource.findBackdrop(element);
        }
        return this._bookTextBackdropDataSource.finishBackdropsAsync();
    }

    /**
     * Whether [element] shows the colour of the body, the first group ([index] 0), with
     * nothing written on it: the book gives it no colour, and it is in no element that
     * takes another group's.
     */
    private _isColoredAsBody(
        element: HTMLElement,
        bookColor: SharedCssColorEntity | null,
        index: number,
    ): boolean {
        return index === 0
            && bookColor === null
            && element !== element.ownerDocument.body
            && element.closest(`body [style*="${TEXT_COLOR_VARIABLE}"]`) === null;
    }

    /**
     * The elements of [doc] that need a colour of their own, the body first, in document
     * order: those with text ({@link _hasOwnText}), and those with a background, for what in
     * them takes its colour from around it (`::before`, a border). Not those of a picture or
     * a formula, which keep the colours the book gives them, nor those with transparent text.
     */
    private _readBookTexts(doc: Document, view: Window): TextStyleBookTextEntity[] {
        const { body, documentElement } = doc;
        // With the reader's colour off, so the text reads as the book colours it. A link
        // still reads as the text around it: the sheet lets a colour of its own win.
        documentElement.style.setProperty(UNSET_BOOK_COLOR_VARIABLE, UNSET_BOOK_COLOR);
        documentElement.classList.add(BOOK_COLOR_ROOT_CLASS);
        const elements = Array.from(body.querySelectorAll<HTMLElement>('*'))
            .filter((element) => this._canTakeColor(element));
        const paintedElements = new Set([documentElement, body, ...elements].filter((element) => {
            const { backgroundColor, backgroundImage } = view.getComputedStyle(element);
            return backgroundColor !== TRANSPARENT || backgroundImage !== 'none';
        }));
        const solidElements = [...paintedElements].filter((element) => (
            new SharedCssColorEntity(view.getComputedStyle(element).backgroundColor).isOpaque
        ));
        // Once all are read: a mark added between two reads computes the styles again.
        for (const element of solidElements) {
            element.toggleAttribute(BOOK_COLOR_BLOCK_ATTRIBUTE, true);
        }
        const texts = [body, ...elements.filter((element) => (
            paintedElements.has(element) || this._hasOwnText(element)
        ))]
            .map((element) => {
                const color = new SharedCssColorEntity(view.getComputedStyle(element).color);
                return new TextStyleBookTextEntity(
                    element,
                    color.value === UNSET_BOOK_COLOR ? null : color,
                );
            })
            .filter(({ element, bookColor }) => (
                element === body || !(bookColor?.isFullyTransparent ?? false)
            ));
        documentElement.classList.remove(BOOK_COLOR_ROOT_CLASS);
        documentElement.style.removeProperty(UNSET_BOOK_COLOR_VARIABLE);
        return texts;
    }

    /**
     * Whether a colour is written on [element]: not on what is in a picture or a formula, nor
     * on an element of a namespace the browser doesn't know, which has no `style`.
     */
    private _canTakeColor(element: Element): element is HTMLElement {
        return 'style' in element && element.closest(OWN_COLORS_SELECTOR) === null;
    }

    /**
     * Whether [element] has text right in it, or a list marker, or something in it that
     * shows the colour of [element]: a formula, a drawing, an element that takes none.
     */
    private _hasOwnText(element: HTMLElement): boolean {
        return element.localName === 'li' || Array.from(element.childNodes).some((node) => (
            node.nodeType === Node.ELEMENT_NODE
                ? !this._canTakeColor(node as Element)
                : node.nodeType === Node.TEXT_NODE && node.textContent!.trim() !== ''
        ));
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

    private _findBookSizes(doc: Document): TextStyleBookSizesEntity {
        const bookSizes = this._bookSizesByDoc.get(doc)
            ?? this._textStyleBookCssDataSource.readBookSizes(doc);
        this._bookSizesByDoc.set(doc, bookSizes);
        return bookSizes;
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
}
