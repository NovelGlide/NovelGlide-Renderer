/**
 * Unit tests for `ReadingAidDocumentRepositoryImpl`: the style and language of a
 * text (`readTextStyle`), the colours of many (`readTextColors`), the box of a character alone in a justified line
 * (`measureGlyphBox`), and where a character has the middle of its strokes in
 * the font its text is laid out in (`measureGlyphMiddle`).
 *
 * jsdom has no canvas, so each canvas is given a context that knows fonts as a
 * browser does: a book's own font only in the book's document, and `serif` or
 * `sans-serif` by the language of a canvas that is in a page.
 */
import { ReadingAidDocumentRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDocumentRepositoryImpl';
import { ReadingAidTextStyleEntity } from '@src/features/reading-aid/domain/entities/ReadingAidTextStyleEntity';
import { FakeTextMetrics } from '../../../../support/FakeTextMetrics';

/** A font's ascent and descent, in ems. */
class FakeFont {
    constructor(readonly ascent: number, readonly descent: number) {}
}

const LATIN_FONT = new FakeFont(0.9, 0.2);
const BOOK_FONT = new FakeFont(1.06, 0.34);
const CHINESE_SERIF_FONT = new FakeFont(1.2, 0.3);
const CHINESE_SANS_FONT = new FakeFont(1.3, 0.4);
const CHINESE_MONOSPACE_FONT = new FakeFont(1.5, 0.5);

/** What each generic font name is in a page marked `zh-Hant`. */
const CHINESE_FONTS: ReadonlyMap<string, FakeFont> = new Map([
    ['serif', CHINESE_SERIF_FONT],
    ['sans-serif', CHINESE_SANS_FONT],
    ['monospace', CHINESE_MONOSPACE_FONT],
]);

/** 國 in [font]: strokes from 0.8 em above the baseline to 0.1 em below, whatever the font. */
class FakeGlyphMetrics extends FakeTextMetrics {
    override readonly fontBoundingBoxAscent: number;
    override readonly fontBoundingBoxDescent: number;
    override readonly actualBoundingBoxAscent: number;
    override readonly actualBoundingBoxDescent: number;

    constructor(fontSize: number, font: FakeFont) {
        super(fontSize);
        this.fontBoundingBoxAscent = fontSize * font.ascent;
        this.fontBoundingBoxDescent = fontSize * font.descent;
        this.actualBoundingBoxAscent = fontSize * 0.8;
        this.actualBoundingBoxDescent = fontSize * 0.1;
    }
}

/** The 2D context of [_canvas]. */
class FakeFontContext {
    font = '';

    constructor(private readonly _canvas: HTMLCanvasElement) {}

    measureText(text: string): TextMetrics {
        expect(text).toBe('國');
        const [size, family] = this.font.split('px ');
        return new FakeGlyphMetrics(Number(size), this._findFont(family));
    }

    private _findFont(family: string): FakeFont {
        if (this._canvas.ownerDocument !== document) {
            return family === 'Book' ? BOOK_FONT : LATIN_FONT;
        }
        if (!this._canvas.isConnected || this._canvas.lang !== 'zh-Hant') {
            return LATIN_FONT;
        }
        return CHINESE_FONTS.get(family) ?? LATIN_FONT;
    }
}

let getContextSpy: jest.SpyInstance;

beforeEach(() => {
    getContextSpy = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
        function (this: HTMLCanvasElement, contextId: string) {
            return contextId === '2d' ? new FakeFontContext(this) : null;
        } as typeof HTMLCanvasElement.prototype.getContext,
    );
});

afterEach(() => {
    jest.restoreAllMocks();
    document.body.replaceChildren();
});

/** The text of the `#text` element of a book's document that holds [body]. */
function buildTextNode(body = '<p id="text">字</p>'): Text {
    const doc = document.implementation.createHTMLDocument();
    doc.body.innerHTML = body;
    return doc.getElementById('text')!.firstChild as Text;
}

function buildStyle(fontFamily: string, language: string, fontSize = 20): ReadingAidTextStyleEntity {
    return new ReadingAidTextStyleEntity(fontSize, 0, undefined, fontFamily, language, false);
}

/** Where the strokes of a 20 px character in [font] have their middle: 0.35 em above the baseline. */
function findMiddle(font: FakeFont): unknown {
    return expect.closeTo(20 * (font.ascent - 0.35), 5);
}

describe('ReadingAidDocumentRepositoryImpl.measureGlyphMiddle', () => {
    it.each([
        ['a font the book brings', 'Book', 'zh-Hant', 28, BOOK_FONT],
        ['serif, in the font of the text\'s language', 'serif', 'zh-Hant', 30, CHINESE_SERIF_FONT],
        ['sans-serif, in the font of the text\'s language', 'sans-serif', 'zh-Hant', 34, CHINESE_SANS_FONT],
        ['monospace, in the font of the text\'s language', 'monospace', 'zh-Hant', 40, CHINESE_MONOSPACE_FONT],
        ['no font set, laid out in the language\'s serif', 'Times', 'zh-Hant', 30, CHINESE_SERIF_FONT],
        ['no font set, laid out in the language\'s sans-serif', 'Times', 'zh-Hant', 34, CHINESE_SANS_FONT],
        ['serif in text with no language', 'serif', '', 22, LATIN_FONT],
        ['a box rounded to whole pixels', 'Book', 'zh-Hant', 29, BOOK_FONT],
        // 28 for the book's font and 30 for the language's serif: 29.2 is nearer the second.
        ['a box between two fonts, in the nearer one', 'Book', 'zh-Hant', 29.2, CHINESE_SERIF_FONT],
    ])('%s: the middle of the strokes', (_name, fontFamily, language, boxHeight, font) => {
        const repository = new ReadingAidDocumentRepositoryImpl();

        const middle = repository.measureGlyphMiddle(buildTextNode(), buildStyle(fontFamily, language), boxHeight);

        expect(middle).toEqual(findMiddle(font));
    });

    it('a box higher than every font, as an enlarged first letter\'s, or lower: the middle of the box', () => {
        const repository = new ReadingAidDocumentRepositoryImpl();
        const node = buildTextNode();

        expect(repository.measureGlyphMiddle(node, buildStyle('Book', 'zh-Hant'), 84)).toBe(42);
        // 1.5 px from the lowest font is too far.
        expect(repository.measureGlyphMiddle(node, buildStyle('serif', ''), 20.5)).toBe(10.25);
    });

    it('no 2D context from the canvas: the middle of the box', () => {
        getContextSpy.mockReturnValue(null);
        const repository = new ReadingAidDocumentRepositoryImpl();

        expect(repository.measureGlyphMiddle(buildTextNode(), buildStyle('Book', 'zh-Hant'), 28)).toBe(14);
    });

    it('one canvas per book document, which is added to no page, and one hidden in the reader\'s page per language', () => {
        const repository = new ReadingAidDocumentRepositoryImpl();
        const first = buildTextNode();
        const second = buildTextNode();

        for (const node of [first, first, second]) {
            repository.measureGlyphMiddle(node, buildStyle('Book', 'zh-Hant'), 28);
            repository.measureGlyphMiddle(node, buildStyle('Book', 'ja'), 28);
        }

        expect(getContextSpy).toHaveBeenCalledTimes(4);
        const canvases = Array.from(document.querySelectorAll('canvas'));
        expect(canvases.map((canvas) => [canvas.lang, canvas.hidden])).toEqual([['zh-Hant', true], ['ja', true]]);
        expect(first.ownerDocument.querySelector('canvas')).toBeNull();
    });
});

describe('ReadingAidDocumentRepositoryImpl.readTextStyle', () => {
    it('text in a document with no window has no size, colour, font or language', () => {
        const node = buildTextNode('<p id="text" lang="zh-Hant">字</p>');

        expect(new ReadingAidDocumentRepositoryImpl().readTextStyle(node))
            .toEqual(new ReadingAidTextStyleEntity(0, 0, undefined, '', '', false));
    });
});

describe('ReadingAidDocumentRepositoryImpl.readTextStyle — emphasis marks where the readings stand', () => {
    it.each([
        ['none', 'none', 'over right', 'vertical-rl', false],
        ['an engine that doesn\'t know them', '', '', 'vertical-rl', false],
        ['right of a column', 'sesame', 'over right', 'vertical-rl', true],
        ['left of a column', 'sesame', 'over left', 'vertical-rl', false],
        ['right of a column, under horizontal text', 'sesame', 'under right', 'vertical-rl', true],
        ['above horizontal text', 'filled dot', 'over', 'horizontal-tb', true],
        ['above horizontal text, left of a column', 'sesame', 'over left', 'horizontal-tb', true],
        ['under horizontal text', 'filled dot', 'under right', 'horizontal-tb', false],
    ])('%s', (_name, marks, position, writingMode, isEmphasized) => {
        document.body.innerHTML = '<p id="text">字</p>';
        const element = document.getElementById('text')!;
        // jsdom knows neither property.
        const { style } = document.createElement('p');
        Object.defineProperty(style, 'writingMode', { value: writingMode });
        jest.spyOn(style, 'getPropertyValue').mockImplementation((name) => (
            new Map([['text-emphasis-style', marks], ['text-emphasis-position', position]]).get(name) ?? ''
        ));
        jest.spyOn(window, 'getComputedStyle').mockReturnValue(style);

        expect(new ReadingAidDocumentRepositoryImpl().readTextStyle(element.firstChild as Text).isEmphasized)
            .toBe(isEmphasized);
    });
});

describe('ReadingAidDocumentRepositoryImpl.readTextStyle — the language of the text', () => {
    it.each([
        ['the nearest one marked', '<div lang="ja"><section lang="zh-Hant"><p id="text">字</p></section></div>', 'zh-Hant'],
        ['the text\'s own', '<div lang="ja"><p id="text" lang="zh-Hant">字</p></div>', 'zh-Hant'],
        ['none marked', '<p id="text">字</p>', ''],
    ])('%s', (_name, body, language) => {
        document.body.innerHTML = body;
        const node = document.getElementById('text')!.firstChild as Text;

        expect(new ReadingAidDocumentRepositoryImpl().readTextStyle(node).language).toBe(language);
    });

    it('xml:lang counts, and wins over lang on the same element', () => {
        document.body.innerHTML = '<p id="text" lang="en">字</p>';
        const element = document.getElementById('text')!;
        element.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:lang', 'zh-Hant');

        const style = new ReadingAidDocumentRepositoryImpl().readTextStyle(element.firstChild as Text);

        expect(style.language).toBe('zh-Hant');
    });
});

describe('measureGlyphBox: the box of a character alone', () => {
    // 20 px characters, each followed by 13 px of letter spacing.
    const STYLE = new ReadingAidTextStyleEntity(20, 13, undefined, '', '', false);
    const repository = new ReadingAidDocumentRepositoryImpl();
    let boxes: ReadonlyMap<string, DOMRect>;

    /** Lays [html] out so that each character listed in [boxByCharacter] has that box, and any other has none. */
    function layCharactersOut(html: string, boxByCharacter: Record<string, DOMRect>): void {
        document.body.innerHTML = html;
        boxes = new Map(Object.entries(boxByCharacter));
    }

    /** The box of the character 國, as [left, top, width, height]. */
    function measure(isVertical = false, style = STYLE): number[] | null {
        const node = repository.listTextNodes(document).find((text) => text.data.includes('國'))!;
        const range = document.createRange();
        range.setStart(node, node.data.indexOf('國'));
        range.setEnd(node, node.data.indexOf('國') + 1);
        const box = repository.measureGlyphBox(range, style, isVertical);
        return box && [box.left, box.top, box.width, box.height];
    }

    const BEFORE = new DOMRect(0, 40, 100, 30);
    const AFTER = new DOMRect(150, 40, 33, 30);
    const ON_NEXT_LINE = new DOMRect(0, 90, 33, 30);
    const ON_LINE_ABOVE = new DOMRect(300, 0, 33, 30);
    // 33 px of its own and 10 px of the line's spare space.
    const BOX = new DOMRect(100, 40, 43, 30);

    beforeEach(() => {
        document.head.innerHTML = '<style>body * { font-size: 20px }</style>';
        Object.defineProperty(Range.prototype, 'getClientRects', {
            configurable: true,
            value: function getClientRects(this: Range): DOMRect[] {
                const box = boxes.get(this.toString());
                return box ? [box] : [];
            },
        });
    });

    afterEach(() => {
        Reflect.deleteProperty(Range.prototype, 'getClientRects');
        document.head.innerHTML = '';
        document.body.innerHTML = '';
    });

    it('no box: null', () => {
        layCharactersOut('<p>國</p>', {});

        expect(measure()).toBeNull();
    });

    it.each([
        ['the first character of the document', '<p>國人</p>'],
        ['after a Chinese character', '<p>甲國人</p>'],
        ['after a rare Chinese character past U+FFFF', '<p>\u{20000}國人</p>'],
        ['after Chinese punctuation', '<p>。國人</p>'],
        ['after a full-width letter', '<p>Ａ國人</p>'],
        ['after a space', '<p>a 國人</p>'],
        ['after a circled number', '<p>①國人</p>'],
        ['after a reference mark', '<p>※國人</p>'],
        ['after a degree sign', '<p>℃國人</p>'],
        ['after a full-width colon', '<p>：國人</p>'],
        ['after a full-width question mark', '<p>？國人</p>'],
        ['after a character with no width', '<p>\u200B國人</p>'],
    ])('%s: the spare space is after it', (_name, html) => {
        layCharactersOut(html, { 甲: BEFORE, '\uDC00': BEFORE, '。': BEFORE, Ａ: BEFORE, ' ': BEFORE, '①': BEFORE, '※': BEFORE, '℃': BEFORE, '：': BEFORE, '？': BEFORE, '\u200B': BEFORE, 國: BOX, 人: AFTER });

        expect(measure()).toEqual([100, 40, 20, 30]);
    });

    it.each([
        ['a letter', '<p>Tom國人</p>'],
        ['an ellipsis', '<p>…國人</p>'],
        ['a curly quote', '<p>“國人</p>'],
        // Chromium lays these full-width ones out as Latin punctuation.
        ['a full-width semicolon', '<p>；國人</p>'],
        ['a full-width hyphen', '<p>－國人</p>'],
        ['a letter in another element', '<p><i>Tom</i>國人</p>'],
        ['a footnote link, with an empty text node between', '<p><a>[1]</a><b></b>國人</p>'],
    ])('after %s: half of the spare space is before it', (_name, html) => {
        layCharactersOut(html, { m: BEFORE, '…': BEFORE, '“': BEFORE, '；': BEFORE, '－': BEFORE, ']': BEFORE, 國: BOX, 人: AFTER });
        document.querySelector('b')?.append(document.createTextNode(''));

        expect(measure()).toEqual([105, 40, 20, 30]);
    });

    it.each([
        ['the next character is on the next line', '<p>Tom國人</p>', { 人: ON_NEXT_LINE }],
        ['the next character is in another element on the next line', '<p>Tom國<i>人</i></p>', { 人: ON_NEXT_LINE }],
        ['the next character has no box', '<p>Tom國人</p>', {}],
        ['nothing follows', '<p>Tom國</p>', {}],
        ['white space ends the line', '<p>Tom國 人</p>', { ' ': AFTER, 人: ON_NEXT_LINE }],
        ['white space of its own element ends the line', '<p>Tom國<i> </i>人</p>', { ' ': AFTER, 人: ON_NEXT_LINE }],
    ])('after a letter at the end of a line (%s): all of the spare space is before it', (_name, html, next) => {
        layCharactersOut(html, { m: BEFORE, 國: BOX, ...next });

        expect(measure()).toEqual([110, 40, 20, 30]);
    });

    it('after a letter, the next character in another element on the same line: half is before it', () => {
        layCharactersOut('<p>Tom國<i>人</i></p>', { m: BEFORE, 國: BOX, 人: AFTER });

        expect(measure()).toEqual([105, 40, 20, 30]);
    });

    it.each([
        ['on the line above', { m: ON_LINE_ABOVE }],
        ['that has no box', {}],
    ])('after a letter %s: the spare space is after it', (_name, previous) => {
        layCharactersOut('<p>Tom國人</p>', { ...previous, 國: BOX, 人: AFTER });

        expect(measure()).toEqual([100, 40, 20, 30]);
    });

    it('a font that sets the character closer than its em: from the left of its box', () => {
        layCharactersOut('<p>Tom國人</p>', { m: BEFORE, 國: new DOMRect(100, 40, 28, 30), 人: AFTER });

        expect(measure()).toEqual([100, 40, 20, 30]);
    });

    it.each([
        ['after a letter', '<p>Tom國人</p>', { 人: new DOMRect(200, 150, 29, 20) }, 105],
        ['after a letter at the end of a line', '<p>Tom國人</p>', { 人: new DOMRect(150, 0, 29, 20) }, 110],
        ['after a letter in the column before', '<p>Tom國人</p>', { m: new DOMRect(250, 300, 29, 20), 人: new DOMRect(200, 150, 29, 20) }, 100],
    ])('vertical text, %s: the space is down the line', (_name, html, others, top) => {
        const style = new ReadingAidTextStyleEntity(20, 2, undefined, '', '', false);
        layCharactersOut(html, { m: new DOMRect(200, 60, 29, 40), 國: new DOMRect(200, 100, 29, 32), ...others });

        expect(measure(true, style)).toEqual([200, top, 29, 20]);
    });

    it.each([
        ['horizontal text, at the top', false, new DOMRect(100, 40, 43, 30), new DOMRect(150, 25, 33, 30), [110, 40, 20, 30]],
        ['horizontal text, at the bottom', false, new DOMRect(100, 40, 43, 30), new DOMRect(150, 55, 33, 30), [110, 40, 20, 30]],
        ['vertical text, at the left', true, new DOMRect(200, 100, 30, 43), new DOMRect(185, 150, 30, 33), [200, 110, 30, 20]],
        ['vertical text, at the right', true, new DOMRect(200, 100, 30, 43), new DOMRect(215, 150, 30, 33), [200, 110, 30, 20]],
    ])('a next character whose middle is just on the edge of the box is on another line (%s)', (_name, isVertical, box, next, expected) => {
        const before = isVertical ? new DOMRect(200, 60, 30, 40) : BEFORE;
        layCharactersOut('<p>Tom國人</p>', { m: before, 國: box, 人: next });

        expect(measure(isVertical)).toEqual(expected);
    });

    describe('after an image or the book\'s own ruby', () => {
        function placeElement(selector: string, ...elementBoxes: DOMRect[]): void {
            jest.spyOn(document.querySelector(selector)!, 'getClientRects').mockReturnValue(elementBoxes as never);
        }

        const IMAGE_HTML = '<p>甲<img alt="">國人</p>';
        const RUBY_HTML = '<p>甲<ruby>乙<rt>ㄧˇ</rt></ruby>國人</p>';

        it.each([
            ['an image', IMAGE_HTML, 'img'],
            ['an image drawn in SVG', '<p>甲<svg></svg>國人</p>', 'svg'],
            ['a ruby', RUBY_HTML, 'ruby'],
        ])('%s on the same line: half of the spare space is before it', (_name, html, selector) => {
            layCharactersOut(html, { 甲: BEFORE, 乙: BEFORE, 'ˇ': ON_LINE_ABOVE, 國: BOX, 人: AFTER });
            placeElement(selector, BEFORE);

            expect(measure()).toEqual([105, 40, 20, 30]);
        });

        it('an image so tall that its middle is above the character: half', () => {
            layCharactersOut(IMAGE_HTML, { 甲: BEFORE, 國: BOX, 人: AFTER });
            placeElement('img', new DOMRect(0, -40, 100, 100));

            expect(measure()).toEqual([105, 40, 20, 30]);
        });

        it('vertical text, an image so wide that its middle is beside the character: half', () => {
            layCharactersOut(IMAGE_HTML, { 國: new DOMRect(200, 100, 29, 43), 人: new DOMRect(200, 150, 29, 33) });
            placeElement('img', new DOMRect(205, 0, 100, 100));

            expect(measure(true)).toEqual([200, 105, 29, 20]);
        });

        it('a line above so close that the boxes overlap: the spare space is after it', () => {
            layCharactersOut(IMAGE_HTML, { 國: BOX, 人: AFTER });
            placeElement('img', new DOMRect(300, 20, 33, 30));

            expect(measure()).toEqual([100, 40, 20, 30]);
        });

        it('a ruby broken across lines: half, as its end is on this line', () => {
            layCharactersOut(RUBY_HTML, { 國: BOX, 人: AFTER });
            placeElement('ruby', ON_LINE_ABOVE, BEFORE);

            expect(measure()).toEqual([105, 40, 20, 30]);
        });

        it('a ruby on the line above: the spare space is after it', () => {
            layCharactersOut(RUBY_HTML, { 國: BOX, 人: AFTER });
            placeElement('ruby', ON_LINE_ABOVE);

            expect(measure()).toEqual([100, 40, 20, 30]);
        });

        it('another element, such as a line break: what comes before that counts', () => {
            layCharactersOut('<p>甲<b></b>國人</p>', { 甲: BEFORE, 國: BOX, 人: AFTER });
            placeElement('b', BEFORE);

            expect(measure()).toEqual([100, 40, 20, 30]);
        });

        it.each([
            ['an image: half is before it', IMAGE_HTML, 'img', 105],
            ['a ruby: the space is after it', RUBY_HTML, 'ruby', 100],
        ])('vertical text, %s', (_name, html, selector, top) => {
            layCharactersOut(html, { 國: new DOMRect(200, 100, 29, 43), 人: new DOMRect(200, 150, 29, 33) });
            placeElement(selector, new DOMRect(200, 60, 29, 40));

            expect(measure(true)).toEqual([200, top, 29, 20]);
        });
    });

    describe('an enlarged first letter', () => {
        // 1.5 times as high as the next character, so 30 px and not 20.
        const ENLARGED = new DOMRect(100, 40, 60, 45);

        it.each([
            ['first in its text', '<p>國人</p>'],
            ['after an opening quote', '<p>「國人</p>'],
            ['alone in its element', '<p><b>國</b>人</p>'],
        ])('%s: as many times its font size as its box is higher', (_name, html) => {
            layCharactersOut(html, { 國: ENLARGED, 人: AFTER });

            expect(measure()).toEqual([100, 40, 30, 45]);
        });

        it.each([
            ['1.2 times as high as the next character', '<p>國人</p>', { 國: new DOMRect(100, 40, 60, 36), 人: AFTER }, 36],
            ['the next character has no box', '<p>國人</p>', { 國: ENLARGED }, 45],
            ['the last character', '<p>國</p>', { 國: ENLARGED }, 45],
            ['after another character', '<p>甲國人</p>', { 國: ENLARGED, 人: AFTER }, 45],
            ['the next character is in another font', '<p>國<b style="font-family: Song">人</b></p>', { 國: ENLARGED, 人: AFTER }, 45],
            ['the next character is in another language', '<p>國<b lang="ja">人</b></p>', { 國: ENLARGED, 人: AFTER }, 45],
            ['in a heading, higher because its font size is', '<h1>國</h1><p style="font-size: 10px">人</p>', { 國: ENLARGED, 人: AFTER }, 45],
        ])('%s: one em', (_name, html, characterBoxes, height) => {
            layCharactersOut(html, characterBoxes);

            expect(measure()).toEqual([100, 40, 20, height]);
        });

        it('vertical text: its box is wider than the next character\'s', () => {
            layCharactersOut('<p>國人</p>', { 國: new DOMRect(100, 40, 45, 60), 人: new DOMRect(100, 100, 30, 33) });

            expect(measure(true)).toEqual([100, 40, 45, 30]);
        });
    });
});

describe('findRoomBeside', () => {
    // The text node asked about is the one holding 志; the room is after and before that character.
    it.each([
        ['alone', '<p>志</p>', Infinity, Infinity],
        ['kana to the ends of the paragraph', '<p>のは志はの</p>', Infinity, Infinity],
        ['kanji in the elements beside it', '<p><b>山川</b>志<b>花鳥</b></p>', 0, 0],
        ['kana before the kanji in the elements beside it', '<p><b>山は</b>志<b>いや花</b></p>', 0.5, 1],
        ['kana of its own and of the elements beside it', '<p><b>山は</b>の志の<b>いや花</b></p>', 1, 1.5],
        ['kanji around the element it is in', '<p>山<i><b>の志</b></i>川</p>', 0.5, 0],
        ['kanji past an empty anchor', '<p>山<a id="x"></a>志<a id="y"></a>川</p>', 0, 0],
        ['text the book reads itself', '<p><ruby>杜<rt>と</rt></ruby>の志<ruby>す<rt>x</rt></ruby></p>', 1, 0],
        ['such text in an element', '<p><i><ruby>杜<rt>と</rt></ruby></i>志</p>', 0, Infinity],
        ['a ruby without a reading', '<p>志<ruby>の杜</ruby></p>', Infinity, 0.5],
        ['a line break', '<p>山<br/>志<br/>川</p>', Infinity, Infinity],
        ['other paragraphs', '<p>山</p><p>志</p><p>川</p>', Infinity, Infinity],
        ['white space and Latin letters, which count for nothing', '<p><b>山 a</b> 志 b<b> の川</b></p>', 0, 0.5],
        ['a kanji past U+FFFF', '<p><b>𠮟</b>志<b>𠮟</b></p>', 0, 0],
    ])('%s', (_, html, before, after) => {
        document.body.innerHTML = html;
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode() as Text;
        while (!node.data.includes('志')) {
            node = walker.nextNode() as Text;
        }
        const offset = node.data.indexOf('志');
        const repository = new ReadingAidDocumentRepositoryImpl();

        expect(repository.findRoomBeside(node, offset, false)).toBe(before);
        expect(repository.findRoomBeside(node, offset + 1, true)).toBe(after);
        document.body.innerHTML = '';
    });

    it('no block around the text, not even the root: the whole document is its line', () => {
        document.body.innerHTML = '<b>山は</b><i>志</i>';
        document.documentElement.style.display = 'inline';
        document.body.style.display = 'inline';
        const node = document.querySelector('i')!.firstChild as Text;

        expect(new ReadingAidDocumentRepositoryImpl().findRoomBeside(node, 0, false)).toBe(0.5);
        document.documentElement.style.display = '';
        document.body.style.display = '';
        document.body.innerHTML = '';
    });
});

describe('ReadingAidDocumentRepositoryImpl.readTextColors', () => {
    afterEach(() => {
        document.body.innerHTML = '';
        jest.restoreAllMocks();
    });

    it('gives each text its own colour, in order, reading the style of one element once', () => {
        document.body.innerHTML = '<p style="color: rgb(1, 2, 3)">山<br>川</p><p style="color: rgb(4, 5, 6)">海</p>';
        const [first, second] = document.querySelectorAll('p');
        const nodes = [first.firstChild, second.firstChild, first.lastChild] as Text[];
        const getComputedStyle = jest.spyOn(window, 'getComputedStyle');

        expect(new ReadingAidDocumentRepositoryImpl().readTextColors(nodes))
            .toEqual(['rgb(1, 2, 3)', 'rgb(4, 5, 6)', 'rgb(1, 2, 3)']);
        expect(getComputedStyle).toHaveBeenCalledTimes(2);
    });

    it('gives none for a text that is in no element', () => {
        expect(new ReadingAidDocumentRepositoryImpl().readTextColors([document.createTextNode('山')]))
            .toEqual([undefined]);
    });

    it('gives none for a text in a document with no window', () => {
        const doc = document.implementation.createHTMLDocument();
        doc.body.textContent = '山';

        expect(new ReadingAidDocumentRepositoryImpl().readTextColors([doc.body.firstChild as Text]))
            .toEqual([undefined]);
    });
});
