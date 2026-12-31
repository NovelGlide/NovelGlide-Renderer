import { BookTextBackdropDataSource } from '@src/core/book-text/data/data_sources/BookTextBackdropDataSource';

/**
 * Unit tests for `TextStyleDocumentRepositoryImpl`: `writeVariables` marks a document
 * whose lines stand close, and `alignRubyReadings` aligns the readings: those
 * a book writes stand 5 px off their characters in vertical text, or right beside
 * them where the offset is 0, whatever box the font gives either. jsdom lays nothing
 * out, so a text's box is told by its content.
 */
import { TextStyleVariablesEntity } from '@src/features/text-style/domain/entities/TextStyleVariablesEntity';
import { TextStyleBookCssDataSource } from '@src/features/text-style/data/data_sources/TextStyleBookCssDataSource';
import { TextStyleDocumentRepositoryImpl } from '@src/features/text-style/data/repositories/TextStyleDocumentRepositoryImpl';

/** Where a text is across its line: its box's edges, one for each line it is on. */
type Boxes = ReadonlyMap<string, readonly DOMRect[]>;

/** The character's box as iOS makes it: 17 px thick for 16 px, its middle at 108.5. */
const BASE_BOX = new DOMRect(100, 0, 17, 16);

/** The reading's box: 10 px thick for 8 px, right beside the character's, moved by the offset of 5. */
const READING_BOX = new DOMRect(122, 0, 10, 16);

// From middle to middle it is 18.5 px, where characters of 16 and 8 px, 5 apart, make 17.
// That 1.5 px is written in em of the reading's 8 px, so a heading's takes more.
const ALIGNED_SHIFT = 'calc(5px - 0.1875em)';

/** The shift before anything is measured: the whole offset, whatever the sheet makes of it. */
const UNMEASURED_SHIFT = 'var(--reader-ruby-offset)';

describe('writeVariables', () => {
    /** A document whose book sets [css]. */
    function createBookDocument(css: string): Document {
        const frame = document.createElement('iframe');
        document.body.append(frame);
        const doc = frame.contentDocument!;
        doc.head.innerHTML = `<style>${css}</style>`;
        return doc;
    }

    it.each([
        ['', 1, false],
        ['', 0.8, true],
        ['body { line-height: 19.2px }', 1, true],
        ['body { line-height: 19.2px }', 1.1, false],
        ['body { line-height: 20.8px }', 1, false],
        ['body { line-height: 32px }', 0.8, false],
        ['body { line-height: 19px }', 1, true],
        ['body { font-size: 12px; line-height: 19px }', 1, false],
    ])('a book with "%s" at %d times its line height: marks the lines as close: %s', (css, scale, isClose) => {
        const doc = createBookDocument(css);
        doc.documentElement.classList.toggle('reader-close-lines', !isClose);
        const repository = new TextStyleDocumentRepositoryImpl(new TextStyleBookCssDataSource(), new BookTextBackdropDataSource());

        repository.exposeBookLineHeights(doc);
        repository.writeVariables(doc, new TextStyleVariablesEntity(16, scale, '#000'));

        expect(doc.documentElement.classList.contains('reader-close-lines')).toBe(isClose);
    });

    it.each([
        ['', '1.5'],
        ['body { font-size: 12px }', '2'],
    ])('a book with "%s": writes that the font size is %s times the body\'s', (css, expected) => {
        const doc = createBookDocument(css);

        new TextStyleDocumentRepositoryImpl(new TextStyleBookCssDataSource(), new BookTextBackdropDataSource())
            .writeVariables(doc, new TextStyleVariablesEntity(24, 1, '#000'));

        expect(doc.documentElement.style.getPropertyValue('--reader-font-scale')).toBe(expected);
    });

    it('a rem in the line heights of a book goes by the size of its root', () => {
        const doc = createBookDocument('html { font-size: 10px } p { line-height: 2.4rem }');

        new TextStyleDocumentRepositoryImpl(new TextStyleBookCssDataSource(), new BookTextBackdropDataSource()).exposeBookLineHeights(doc);

        expect((doc.styleSheets[0].cssRules[1] as CSSStyleRule).style.getPropertyValue('--reader-book-line-height'))
            .toBe('calc(24px * var(--reader-font-scale))');
    });

    it('the sizes of the book are read once, not again as the reader drags', () => {
        const doc = createBookDocument('');
        const dataSource = new TextStyleBookCssDataSource();
        const readBookSizes = jest.spyOn(dataSource, 'readBookSizes');
        const repository = new TextStyleDocumentRepositoryImpl(dataSource, new BookTextBackdropDataSource());

        repository.exposeBookLineHeights(doc);
        repository.writeVariables(doc, new TextStyleVariablesEntity(24, 1, '#000'));
        repository.writeVariables(doc, new TextStyleVariablesEntity(25, 1, '#000'));

        expect(readBookSizes).toHaveBeenCalledTimes(1);
    });
});

describe('alignRubyReadings', () => {
    const repository = new TextStyleDocumentRepositoryImpl(new TextStyleBookCssDataSource(), new BookTextBackdropDataSource());
    let frame: HTMLIFrameElement;
    let shiftsWhenMeasured: string[];

    beforeEach(() => {
        shiftsWhenMeasured = [];
    });

    afterEach(() => {
        jest.restoreAllMocks();
        frame?.remove();
    });

    /** A vertical document holding [html], each text in its [boxes], right after it loaded. */
    function loadVertical(html: string, boxes: Boxes): Document {
        return loadDocument(html, boxes, 'vertical-rl');
    }

    /** A document in [writingMode] holding [html], each text in its [boxes], right after it loaded. */
    function loadDocument(html: string, boxes: Boxes, writingMode: string): Document {
        frame = document.createElement('iframe');
        document.body.append(frame);
        const doc = frame.contentDocument!;
        doc.head.innerHTML = '<style>ruby { font-size: 16px } rt { font-size: 8px }</style>';
        doc.body.innerHTML = html;
        const view = doc.defaultView!;
        const readStyle = view.getComputedStyle.bind(view);
        // jsdom doesn't know writing-mode.
        const writingSpy = jest.spyOn(view, 'getComputedStyle')
            .mockImplementation((element) => Object.assign(readStyle(element), { writingMode }));
        repository.writeRubyOffset(doc);
        writingSpy.mockRestore();
        const createRange = doc.createRange.bind(doc);
        jest.spyOn(doc, 'createRange').mockImplementation(() => {
            const range = createRange();
            return Object.assign(range, {
                getClientRects: () => {
                    shiftsWhenMeasured.push(readShift(doc));
                    return boxes.get(range.toString()) ?? [];
                },
            });
        });
        return doc;
    }

    function readShift(doc: Document): string {
        return doc.documentElement.style.getPropertyValue('--reader-ruby-shift');
    }

    it.each([
        ['right after its text', '<ruby>空<rt>そら</rt></ruby>'],
        ['after its text in an element', '<ruby><rb>空</rb><rt>そら</rt></ruby>'],
        ['after a bracket for browsers without ruby', '<ruby>空<rp>(</rp> <rt>そら</rt><rp>)</rp></ruby>'],
    ])('a reading %s: moved by less than the offset, by what the boxes add', (_, html) => {
        const doc = loadVertical(html, new Map([['空', [BASE_BOX]], ['そら', [READING_BOX]]]));

        repository.alignRubyReadings(doc);

        expect(readShift(doc)).toBe(ALIGNED_SHIFT);
    });

    it('a reading half a character too far out, the most a font explains: moved back by that', () => {
        const farBox = new DOMRect(128.5, 0, 10, 16);
        const doc = loadVertical('<ruby>空<rt>そら</rt></ruby>', new Map([['空', [BASE_BOX]], ['そら', [farBox]]]));

        repository.alignRubyReadings(doc);

        expect(readShift(doc)).toBe('calc(5px - 1em)');
    });

    it('measures from the offset again, not from the last shift', () => {
        const doc = loadVertical(
            '<ruby>空<rt>そら</rt></ruby>',
            new Map([['空', [BASE_BOX]], ['そら', [READING_BOX]]]),
        );
        doc.documentElement.style.setProperty('--reader-ruby-shift', '1px');

        repository.alignRubyReadings(doc);

        expect(shiftsWhenMeasured).toEqual([UNMEASURED_SHIFT, UNMEASURED_SHIFT]);
    });

    it.each([
        ['not laid out', []],
        ['broken over two lines', [READING_BOX, READING_BOX]],
        ['the book puts under its characters', [new DOMRect(98, 0, 10, 16)]],
        ['the book puts far out', [new DOMRect(140, 0, 10, 16)]],
        ['with an empty box', [new DOMRect(122, 0, 0, 16)]],
    ])('a first reading %s: the next one is measured', (_, boxes) => {
        const doc = loadVertical(
            '<ruby>眇<rt>すがめ</rt></ruby><ruby>空<rt>そら</rt></ruby>',
            new Map([['眇', [BASE_BOX]], ['すがめ', boxes], ['空', [BASE_BOX]], ['そら', [READING_BOX]]]),
        );

        repository.alignRubyReadings(doc);

        expect(readShift(doc)).toBe(ALIGNED_SHIFT);
    });

    it.each([
        ['no reading is laid out', '<ruby>空<rt>そら</rt></ruby>'],
        ['a reading stands over nothing', '<ruby><rt>そら</rt></ruby>'],
        ['the book writes no reading', '<p>空</p>'],
    ])('%s: the readings keep the offset', (_, html) => {
        const doc = loadVertical(html, new Map());

        repository.alignRubyReadings(doc);

        expect(readShift(doc)).toBe(UNMEASURED_SHIFT);
    });

    it('a document whose frame is gone: left alone, its fonts not waited for', async () => {
        const doc = document.implementation.createHTMLDocument();
        doc.body.innerHTML = '<ruby>空<rt>そら</rt></ruby>';
        repository.writeRubyOffset(doc);

        await repository.waitForFontsAsync(doc);
        repository.alignRubyReadings(doc);

        expect(readShift(doc)).toBe(UNMEASURED_SHIFT);
    });

    it('a heading twice the size first: the same shift as from the text, for the boxes are twice as thick', () => {
        const headingBase = new DOMRect(200, 0, 34, 32);
        // 5 px off as well: the offset doesn't grow with the size.
        const headingReading = new DOMRect(239, 0, 20, 32);
        const doc = loadVertical(
            '<h1><ruby style="font-size: 32px">山<rt style="font-size: 16px">やま</rt></ruby></h1>'
                + '<ruby>空<rt>そら</rt></ruby>',
            new Map([['山', [headingBase]], ['やま', [headingReading]], ['空', [BASE_BOX]], ['そら', [READING_BOX]]]),
        );

        repository.alignRubyReadings(doc);

        expect(readShift(doc)).toBe(ALIGNED_SHIFT);
    });

    it('horizontal text: a reading is brought down to its characters, by all the boxes add', () => {
        // 17 px thick for 16 px, its middle at 208.5; the reading's box right on top of it.
        const boxes = new Map([['空', [new DOMRect(0, 200, 16, 17)]], ['そら', [new DOMRect(0, 190, 16, 10)]]]);
        const doc = loadDocument('<ruby>空<rt>そら</rt></ruby>', boxes, 'horizontal-tb');

        repository.alignRubyReadings(doc);

        // From middle to middle it is 13.5 px, where characters of 16 and 8 px, touching, make 12.
        expect(readShift(doc)).toBe('calc(0px - 0.1875em)');
    });

    it('a sheet that sets the offset to 0, as in Chinese: the readings are brought to their characters', () => {
        const touchingBox = new DOMRect(117, 0, 10, 16);
        const doc = loadVertical('<ruby>空<rt>そら</rt></ruby>', new Map([['空', [BASE_BOX]], ['そら', [touchingBox]]]));
        const view = doc.defaultView!;
        const readStyle = view.getComputedStyle.bind(view);
        // jsdom has the inline variable win over an `!important` one.
        jest.spyOn(view, 'getComputedStyle').mockImplementation((element) => {
            const style = readStyle(element);
            const readProperty = style.getPropertyValue.bind(style);
            return Object.assign(style, {
                getPropertyValue: (name: string) => name === '--reader-ruby-offset' ? '0em' : readProperty(name),
            });
        });

        repository.alignRubyReadings(doc);

        expect(readShift(doc)).toBe('calc(0px - 0.1875em)');
    });
});
