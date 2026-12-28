/**
 * Unit tests for `ReadingAidDocumentRepositoryImpl`: the style and language of a
 * text (`readTextStyle`), and where a character has the middle of its strokes in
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
    return new ReadingAidTextStyleEntity(fontSize, 0, undefined, fontFamily, language);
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
            .toEqual(new ReadingAidTextStyleEntity(0, 0, undefined, '', ''));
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
