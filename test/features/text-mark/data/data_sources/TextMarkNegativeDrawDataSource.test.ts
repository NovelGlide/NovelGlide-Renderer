import { TextMarkMarginEntity } from '@src/features/text-mark/domain/entities/TextMarkMarginEntity';
import { SharedCssColorEntity } from '@src/core/shared/domain/entities/SharedCssColorEntity';
import type { TextMarkReadingAidAreasEntity } from '@src/features/text-mark/domain/entities/TextMarkReadingAidAreasEntity';
import { Overlayer } from '@foliate/overlayer.js';

import { createPlainReadingAidService } from '../../../../support/PlainReadingAidService';
import { FakeReadingAidService } from '../../../../support/FakeReadingAidService';
import { buildTextMarkNegativeDrawDataSource } from '../../../../support/TextMarkParts';
import { BookTextViewportRectEntity } from '@src/core/book-text/domain/entities/BookTextViewportRectEntity';
import { FLOWED_PAGE_WIDTH, layOut, tearDownLayout, buildTextNode, type FakeLaidOutSection, type FakeSheet, FakeStyle, FakeLayoutOptions, FakeBox, FakePageBox } from '../../../../support/FakeLayout';
import {
    isFilledWhite,
    NEGATIVE_MARK_OUTSET_PX as OUTSET,
    readBlendMode,
    readNegativeShapes,
    readTextsUnderDrawing,
    type SvgPathShape,
} from '../../../../support/NegativeDrawing';

/** Where a zhuyin column sits beside [box], as the reading aid answers it. */
function findZhuyinColumnBox(box: DOMRect, fontSize: number, letterSpacing: number): DOMRect {
    return createPlainReadingAidService().findZhuyinColumnBox(box, fontSize, letterSpacing);
}

/**
 * `TextMarkNegativeDrawDataSource` (`src/features/text-mark/domain/services/TextMarkNegativeDrawDataSource.ts`)
 * drawing the negative of one range: an SVG group, filled white
 * and blended by `difference` so the page under it is inverted, holding one
 * path with a closed box per piece of the range's text, read from the layout
 * each time it is drawn.
 *
 * Every drawing is registered on a real foliate `Overlayer` the way
 * `TextMarkDrawingRepositoryImpl` registers it (the range collapsed at its start, the draw
 * function the drawing's `draw`), so foliate's `redraw` runs it again on a
 * relayout. The sections are laid out with the fake layout's flowing text: the
 * [n]th text node of the body is line [n] (top 10 n, 10 px high), and each
 * character is 10 px wide plus its element's letter spacing, in a 10 px font;
 * a zero width space, a soft hyphen, a newline and the indent after it take no
 * room.
 *
 * Each box reaches 3 px past its text on every side (a margin round the glyphs), and is then cut to what the frame's viewport and
 * the text's ancestors leave it: a box at the frame's left or top edge stays
 * there. A box too slim to hold a character before it reaches out (a line's
 * end, a node of zero-width characters) is no box at all.
 *
 * Reaching out must not invert what the book writes beside the text that is
 * no text on the page (the readings a book writes are not
 * marked, and the mark is on the text only): a ruby reading (rt, rp, rtc) or
 * a picture (img, svg, video, audio, canvas, object, embed, iframe) next to a
 * box, inside the range or just outside it, is cut out of the box. One the
 * text sits on (its box meets the text's own box by more than a sliver) is
 * not: the text over a picture is marked whole. Where the flowing lines
 * cannot say where a reading or a picture sits, a test places it by hand.
 *
 * The pinyin and kana the reading aid draws above the text (right of it in
 * vertical text) are no text of the page either, and their descenders reach
 * into the characters' own box: every box the aid answers for the document
 * (`ReadingAidService.findAboveReadingBoxes`, asked once per draw) is cut out
 * of each box it meets, however much it meets the characters, its own line's
 * and the next line's alike. The aid's zhuyin is not: it is inverted with the
 * text. A box is cut into rows across a horizontal page and into columns down
 * a vertical one (the document's body `vertical-rl`), so the sub-pixel gap
 * between two readings side by side drops no slice of the characters.
 */

/** The data source under test, built as the container builds it. */
const textMarkNegativeDrawDataSource = buildTextMarkNegativeDrawDataSource();

/** The negative of [range] beside [readingAidAreas], drawn as `TextMarkDrawingRepositoryImpl` draws it. */
function drawNegative(range: Range, readingAidAreas: TextMarkReadingAidAreasEntity): SVGGElement {
    return textMarkNegativeDrawDataSource.draw(
        textMarkNegativeDrawDataSource.findShownBoxes(range, readingAidAreas),
        [],
    );
}

/** The read-aloud layer's first overlayer key, as `TextMarkDrawingRepositoryImpl` writes it. */
const FIRST_KEY = 'ng-read-aloud:0';

/** The letter spacing the zhuyin mode lays text out with in these tests: 0.65 em of a 10 px font. */
const ZHUYIN_LETTER_SPACING_PX = 6.5;

/** A box drawn over the page, as [left, top, right, bottom], rounded to a hundredth of a pixel. */
type BoxEdges = [number, number, number, number];

function roundEdge(value: number): number {
    return Math.round(value * 100) / 100;
}

function readEdges(shape: SvgPathShape): BoxEdges {
    return [roundEdge(shape.left), roundEdge(shape.top), roundEdge(shape.right), roundEdge(shape.bottom)];
}

/** Lays [bodyHtml] out with text flowing, styled by [sheet]. */
function layOutFlowing(bodyHtml: string, sheet: FakeSheet = {}): FakeLaidOutSection {
    return layOut(bodyHtml, sheet, FakeLayoutOptions.buildFlowingText());
}

/** The class that sets a vertical book's `writing-mode`. */
const VERTICAL_BOOK_CLASS = 'vertical-book';

/**
 * Lays [bodyHtml] out as a vertical book: its body is `vertical-rl`, as the
 * reader tells a vertical document by. The fake layout still flows text in
 * lines across, so a test places a vertical column by hand.
 */
function layOutVerticalBook(bodyHtml: string): FakeLaidOutSection {
    const section = layOutFlowing(bodyHtml, { [VERTICAL_BOOK_CLASS]: new FakeStyle({ writingMode: 'vertical-rl' }) });
    section.doc.body.classList.add(VERTICAL_BOOK_CLASS);
    return section;
}

/** A box over the frame at [edges], as the reading aid answers one for a reading it draws. */
function createPageBox(edges: BoxEdges): DOMRect {
    const [left, top, right, bottom] = edges;
    return new DOMRect(left, top, right - left, bottom - top);
}

/** A reading's box that counts how many times its edges and size are read. */
class ReadCountingRect implements DOMRect {
    /** How many times `left`, `top`, `right`, `bottom`, `x`, `y`, `width` or `height` was read. */
    readCount = 0;

    constructor(private readonly _box: DOMRect) {}

    get left(): number {
        this.readCount++;
        return this._box.left;
    }

    get top(): number {
        this.readCount++;
        return this._box.top;
    }

    get right(): number {
        this.readCount++;
        return this._box.right;
    }

    get bottom(): number {
        this.readCount++;
        return this._box.bottom;
    }

    get x(): number {
        this.readCount++;
        return this._box.x;
    }

    get y(): number {
        this.readCount++;
        return this._box.y;
    }

    get width(): number {
        this.readCount++;
        return this._box.width;
    }

    get height(): number {
        this.readCount++;
        return this._box.height;
    }

    toJSON(): unknown {
        return this._box.toJSON();
    }
}

/** The boxes [group] closes, as edges, top to bottom and then left to right, whatever order its path holds them in. */
function readSortedBoxEdges(group: Element): BoxEdges[] {
    return readBoxEdges(group).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** A range of [doc] from character [startOffset] of [startNode] to character [endOffset] of [endNode]. */
function createTextRange(startNode: Node, startOffset: number, endNode: Node, endOffset: number): Range {
    const range = (startNode.ownerDocument as Document).createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    return range;
}

/** A range from the place before the element [id] of [doc] to the place after it. */
function createElementRange(doc: Document, id: string): Range {
    const range = doc.createRange();
    range.selectNode(doc.getElementById(id)!);
    return range;
}

/**
 * A section document's overlayer, with the drawings registered on it, and the
 * reading aid they ask: a test sets what it answers.
 */
class DrawnPage extends FakeReadingAidService {
    readonly overlayer = new Overlayer();

    /**
     * Registers [range] under [key] as `TextMarkDrawingRepositoryImpl` does, and returns
     * what it drew: foliate appends a key's drawing last on each add.
     */
    register(range: Range, key: string = FIRST_KEY): Element {
        const start = range.cloneRange();
        start.collapse(true);
        this.overlayer.add(key, start, () => drawNegative(range, this as never));
        return this.overlayer.element.lastElementChild!;
    }
}

/** Draws [range] once, registered on a fresh overlayer, and returns the group it drew. */
function drawRegistered(range: Range): Element {
    return new DrawnPage().register(range);
}

/** The boxes [group] closes, as edges. */
function readBoxEdges(group: Element): BoxEdges[] {
    return readNegativeShapes(group).map(readEdges);
}

/** The characters of [section] under each box [range] is drawn with. */
function readTextsUnder(section: FakeLaidOutSection, range: Range): string[] {
    return readTextsUnderDrawing(
        section.doc,
        () => drawNegative(range, new FakeReadingAidService() as never),
    );
}

/**
 * The characters of [section] under each box [range] is drawn with that
 * holds one: cutting a reading or a picture out of a box leaves pieces of
 * its 3 px outset with no character under them.
 */
function readInvertedTexts(section: FakeLaidOutSection, range: Range): string[] {
    return readTextsUnder(section, range).filter((text) => text !== '');
}

/** The shapes [range] is drawn with, registered on a fresh overlayer. */
function drawShapes(range: Range): SvgPathShape[] {
    return readNegativeShapes(drawRegistered(range));
}

/** Places [node] of [section] at [edges] by hand, and returns the box it now has. */
function placeBox(section: FakeLaidOutSection, node: Node, edges: BoxEdges): DOMRect {
    const [left, top, right, bottom] = edges;
    const box = new DOMRect(left, top, right - left, bottom - top);
    section.placedBoxes.set(node, [box]);
    return box;
}

/** The box the layout gives the characters of the text node [node]. */
function findGlyphBox(node: Node): DOMRect {
    const range = (node.ownerDocument as Document).createRange();
    range.selectNodeContents(node);
    return range.getBoundingClientRect();
}

/** How much of [box] the [shapes] cover, in px², an overlap of two shapes counted twice. */
function measureOverlapArea(shapes: readonly SvgPathShape[], box: FakePageBox): number {
    return shapes.reduce((area, shape) => {
        const width = Math.min(shape.right, box.right) - Math.max(shape.left, box.left);
        const height = Math.min(shape.bottom, box.bottom) - Math.max(shape.top, box.top);
        return area + (width > 0 && height > 0 ? width * height : 0);
    }, 0);
}

/**
 * Whether every part of [box] lies in one of [shapes]: the inverted band
 * left whole over the text, however the boxes were cut. Read every quarter
 * pixel, finer than any edge these layouts place.
 */
function isCoveredByShapes(shapes: readonly SvgPathShape[], box: FakePageBox): boolean {
    for (let x = box.left + 0.125; x < box.right; x += 0.25) {
        for (let y = box.top + 0.125; y < box.bottom; y += 0.25) {
            const isInShape = shapes.some((shape) => shape.left <= x && x <= shape.right
                && shape.top <= y && y <= shape.bottom);
            if (!isInShape) {
                return false;
            }
        }
    }
    return true;
}

/** Whether the glyph box of each text node of [section] named in [texts] lies in [shapes]. */
function findCoveredTexts(
    section: FakeLaidOutSection,
    shapes: readonly SvgPathShape[],
    texts: readonly string[],
): boolean[] {
    return texts.map((data) => isCoveredByShapes(shapes, findGlyphBox(buildTextNode(section.doc, data))));
}

afterEach(() => {
    jest.restoreAllMocks();
    tearDownLayout();
});

describe('TextMarkNegativeDrawDataSource', () => {
    describe('the group it draws', () => {
        it('inverts the page under the sentence: one group filled white, blended by difference', () => {
            const section = layOutFlowing('<div><h3>標題</h3>內文<br/>內文</div>');
            const range = createTextRange(buildTextNode(section.doc, '標題'), 0, buildTextNode(section.doc, '內文'), 2);

            const group = drawRegistered(range);

            expect(group.localName).toBe('g');
            expect(isFilledWhite(group)).toBe(true);
            expect(readBlendMode(group)).toBe('difference');
            expect(readTextsUnder(section, range)).toEqual(['標題', '內文']);
        });

        it('puts every box of the sentence in one path of one group, wound the same way, '
            + 'so boxes that overlap are inverted once', () => {
            const section = layOutFlowing('<p>甲乙<b>丙丁</b>戊己</p>');
            const range = createTextRange(buildTextNode(section.doc, '甲乙'), 0, buildTextNode(section.doc, '戊己'), 2);

            const group = drawRegistered(range);

            const paths = Array.from(group.querySelectorAll('path'));
            expect(paths).toHaveLength(1);
            const shapes = readNegativeShapes(group);
            expect(shapes).toHaveLength(3);
            const windings = shapes.map((shape) => Math.sign(shape.signedArea));
            expect(windings.every((winding) => winding !== 0 && winding === windings[0])).toBe(true);
            // The blend is the group's: set on a path it would invert each
            // overlap twice, back to the page as it was.
            expect(readBlendMode(paths[0])).toBe('');
            expect([group.getAttribute('fill-rule'), paths[0].getAttribute('fill-rule')]).not.toContain('evenodd');
        });
    });

    describe('which characters of the range', () => {
        it('a range from the middle of a text node to the middle of the same one: only its characters',
            () => {
                const section = layOutFlowing('<p>甲乙丙丁戊</p>');
                const node = buildTextNode(section.doc, '甲乙丙丁戊');
                const range = createTextRange(node, 1, node, 3);

                expect(readBoxEdges(drawRegistered(range))).toEqual([[10 - OUTSET, 0, 30 + OUTSET, 10 + OUTSET]]);
                expect(readTextsUnder(section, range)).toEqual(['乙丙']);
            });

        it('a range over three text nodes: the end of the first, the whole second, the start of the third, '
            + 'each on its own line, and nothing after the end', () => {
            const section = layOutFlowing('<p>甲乙<b>丙丁</b>戊己</p><p>庚辛</p>');
            const range = createTextRange(buildTextNode(section.doc, '甲乙'), 1, buildTextNode(section.doc, '戊己'), 1);

            expect(readBoxEdges(drawRegistered(range))).toEqual([
                [10 - OUTSET, 0, 20 + OUTSET, 10 + OUTSET],
                [0, 10 - OUTSET, 20 + OUTSET, 20 + OUTSET],
                [0, 20 - OUTSET, 10 + OUTSET, 30 + OUTSET],
            ]);
            expect(readTextsUnder(section, range)).toEqual(['乙', '丙丁', '戊']);
        });

        it('a range starting in an element at offset 1: from that child on, and no node before it', () => {
            const section = layOutFlowing('<p id="p">甲乙<b>丙丁</b>戊己</p>');
            const range = section.doc.createRange();
            range.setStart(section.doc.getElementById('p')!, 1);
            range.setEnd(buildTextNode(section.doc, '戊己'), 1);

            expect(readTextsUnder(section, range)).toEqual(['丙丁', '戊']);
            expect(readBoxEdges(drawRegistered(range))).toEqual([
                [0, 10 - OUTSET, 20 + OUTSET, 20 + OUTSET],
                [0, 20 - OUTSET, 10 + OUTSET, 30 + OUTSET],
            ]);
        });

        it('a range ending in an element: up to that child, and no node after it', () => {
            const section = layOutFlowing('<p id="p">甲乙<b>丙丁</b>戊己</p>');
            const range = section.doc.createRange();
            range.setStart(buildTextNode(section.doc, '甲乙'), 1);
            range.setEnd(section.doc.getElementById('p')!, 2);

            expect(readTextsUnder(section, range)).toEqual(['乙', '丙丁']);
        });

        it('the sentence of `<div><h3>標題</h3>內文<br/>內文</div>`: the heading and both lines', () => {
            const section = layOutFlowing('<div id="d"><h3>標題</h3>內文<br/>內文</div>');

            expect(readTextsUnder(section, createElementRange(section.doc, 'd'))).toEqual(['標題', '內文', '內文']);
        });
    });

    describe('ruby readings (the readings a book writes are not inverted)', () => {
        // Each text node is a line of its own, so ( sits right under 漢 and )
        // right over 字, each box reaching 3 px into it.
        it('a ruby sentence: the base characters, and no rt or rp; no box reaches into '
            + 'a reading', () => {
            const section = layOutFlowing('<p id="p"><ruby>漢<rp>(</rp><rt>かん</rt><rp>)</rp></ruby>字</p>');
            const range = createElementRange(section.doc, 'p');

            const shapes = drawShapes(range);

            expect(readInvertedTexts(section, range)).toEqual(['漢', '字']);
            expect(['(', 'かん', ')'].map((data) => measureOverlapArea(shapes, findGlyphBox(buildTextNode(section.doc, data)))))
                .toEqual([0, 0, 0]);
        });

        it('rb is drawn and an rtc is not', () => {
            const section = layOutFlowing('<p id="p"><ruby><rb>漢</rb><rtc>かん</rtc></ruby>字</p>');

            expect(readTextsUnder(section, createElementRange(section.doc, 'p'))).toEqual(['漢', '字']);
        });

        it('a span inside an rt is not drawn; the base is', () => {
            const section = layOutFlowing('<p id="p"><ruby>漢<rt><span>かん</span></rt></ruby>字</p>');

            expect(readTextsUnder(section, createElementRange(section.doc, 'p'))).toEqual(['漢', '字']);
        });

        it('a sentence of only a ruby base: the base is drawn', () => {
            const section = layOutFlowing('<p><ruby>漢<rt>かん</rt></ruby></p>');
            const base = buildTextNode(section.doc, '漢');

            expect(readTextsUnder(section, createTextRange(base, 0, base, 1))).toEqual(['漢']);
        });
    });

    describe('an element the recorded voice reads', () => {
        it('the text of the element, the base of its ruby and not its rt, nothing for its '
            + 'image; the boxes of the text before and after the image reach into neither the image nor the rt, '
            + 'and no class on any element', () => {
            const section = layOutFlowing(
                '<div id="e">甲<ruby>乙<rt>おつ</rt></ruby><br/>丙<img id="pic" src="cover.png" alt=""/>戊</div>'
                + '<p>丁</p>',
            );
            // 丙 is line 3 and 戊 line 4: the image sits right of 丙, its bottom on 戊's top.
            const picture = placeBox(section, section.doc.getElementById('pic')!, [10, 30, 40, 40]);
            const range = createElementRange(section.doc, 'e');

            const shapes = drawShapes(range);

            expect(readInvertedTexts(section, range)).toEqual(['甲', '乙', '丙', '戊']);
            expect(measureOverlapArea(shapes, picture)).toBe(0);
            expect(measureOverlapArea(shapes, findGlyphBox(buildTextNode(section.doc, 'おつ')))).toBe(0);
            expect(findCoveredTexts(section, shapes, ['甲', '乙', '丙', '戊'])).toEqual([true, true, true, true]);
            expect(Array.from(section.doc.querySelectorAll('[class]'))).toEqual([]);
        });
    });

    // the readings a book writes are not marked, and the mark is
    // on the text only. The 3 px a box reaches out would otherwise invert a
    // ruby reading laid out beside the text, or the edge of a picture.
    describe('readings and pictures beside the text, cut out of its boxes', () => {
        /** `rtc` holding `ji`, laid out inline after the base 字 and before ` and`. */
        const INLINE_RTC_HTML = '<p id="p">漢<ruby><rb>字</rb><rtc><rt>ji</rt></rtc></ruby> and</p>';

        // Each text node is a line of its own: 字 on line 1, ji on line 2,
        // " and" on line 3, so ji sits between the two boxes, each reaching
        // 3 px into it, as the inline rtc sits between them on one line.
        it('an rtc inside the sentence, between the boxes of 字 and " and": no box reaches '
            + 'into ji, and 漢, 字 and " and" stay in the band', () => {
            const section = layOutFlowing(INLINE_RTC_HTML);
            const range = createTextRange(buildTextNode(section.doc, '漢'), 0, buildTextNode(section.doc, ' and'), 4);

            const shapes = drawShapes(range);

            expect(measureOverlapArea(shapes, findGlyphBox(buildTextNode(section.doc, 'ji')))).toBe(0);
            expect(findCoveredTexts(section, shapes, ['漢', '字', ' and'])).toEqual([true, true, true]);
        });

        // WebKit lays the reading's edge a fraction of a pixel into the
        // character's own box: placed 0.5 px into the right of 字 (0 to 10 on
        // line 1). A reading meeting the characters by a sliver is beside them.
        it('an rtc whose box meets 字\'s box by a 0.5 px sliver: no box reaches into ji, '
            + 'and the rest of 字 stays in the band', () => {
            const section = layOutFlowing(INLINE_RTC_HTML);
            const reading = placeBox(section, buildTextNode(section.doc, 'ji'), [9.5, 10, 29.5, 20]);
            const range = createTextRange(buildTextNode(section.doc, '漢'), 0, buildTextNode(section.doc, ' and'), 4);

            const shapes = drawShapes(range);

            expect(measureOverlapArea(shapes, reading)).toBe(0);
            expect(isCoveredByShapes(shapes, new FakePageBox(0, 10, 9.5, 20))).toBe(true);
        });

        it('a sentence ending on the rb 字, the inline rtc after it outside the range: '
            + 'no box reaches into ji', () => {
            const section = layOutFlowing(INLINE_RTC_HTML);
            const range = createTextRange(buildTextNode(section.doc, '漢'), 0, buildTextNode(section.doc, '字'), 1);

            const shapes = drawShapes(range);

            expect(measureOverlapArea(shapes, findGlyphBox(buildTextNode(section.doc, 'ji')))).toBe(0);
            expect(findCoveredTexts(section, shapes, ['漢', '字'])).toEqual([true, true]);
        });

        it('a sentence starting on " and", the inline rtc before it outside the range: '
            + 'no box reaches into ji', () => {
            const section = layOutFlowing(INLINE_RTC_HTML);
            const node = buildTextNode(section.doc, ' and');
            const range = createTextRange(node, 0, node, 4);

            const shapes = drawShapes(range);

            expect(measureOverlapArea(shapes, findGlyphBox(buildTextNode(section.doc, 'ji')))).toBe(0);
            expect(findCoveredTexts(section, shapes, [' and'])).toEqual([true]);
        });

        // A reading wider than its base hangs out before it, over the end of
        // the line the sentence ends on: placed 1 px right of 前面的字, inside
        // the 3 px its box reaches out. The walk out of the sentence stops at
        // 本, the next character, and takes the readings of 本's ruby along.
        it('a sentence ending on 前面的字, the next ruby\'s reading hanging out over it: '
            + 'no box reaches into the reading', () => {
            const section = layOutFlowing('<p>前面的字<ruby>本<rt>ほんほんほん</rt></ruby>後</p>');
            const reading = placeBox(section, buildTextNode(section.doc, 'ほんほんほん'), [41, 2, 71, 8]);
            const node = buildTextNode(section.doc, '前面的字');

            const shapes = drawShapes(createTextRange(node, 0, node, 4));

            expect(measureOverlapArea(shapes, reading)).toBe(0);
            expect(findCoveredTexts(section, shapes, ['前面的字'])).toEqual([true]);
        });

        // 今日 is line 1 (10 to 20); its reading is placed above it, 0.5 px
        // over the top of 今, inside the 3 px 今's box reaches up. The rest of
        // the node, 日, holds a character, so the walk stops in the node itself.
        it('a sentence ending on 今, in the middle of the ruby base 今日: no box reaches into '
            + 'the ruby\'s reading, and 今 stays in the band', () => {
            const section = layOutFlowing('<p>前<ruby>今日<rt>きょう</rt></ruby>後</p>');
            const reading = placeBox(section, buildTextNode(section.doc, 'きょう'), [0, 6, 20, 9.5]);
            const range = createTextRange(buildTextNode(section.doc, '今日'), 0, buildTextNode(section.doc, '今日'), 1);

            const shapes = drawShapes(range);

            expect(measureOverlapArea(shapes, reading)).toBe(0);
            expect(isCoveredByShapes(shapes, range.getBoundingClientRect())).toBe(true);
        });

        // A reading right beside its characters, 10 px as they are, in a font
        // whose boxes are thicker: 漢's box (y 100 to 114) holds its characters
        // from 102 to 112, and かん's (y 90 to 104) its own from 92 to 102.
        it('a reading whose box reaches over its characters\' box: cut out by its characters alone', () => {
            const section = layOutFlowing('<p><ruby>漢<rt>かん</rt></ruby></p>');
            const node = buildTextNode(section.doc, '漢');
            placeBox(section, node, [50, 100, 70, 114]);
            const reading = buildTextNode(section.doc, 'かん');
            placeBox(section, reading, [50, 90, 70, 104]);
            placeBox(section, reading.parentElement!, [50, 90, 70, 104]);

            const shapes = drawShapes(createTextRange(node, 0, node, 1));

            expect(measureOverlapArea(shapes, createPageBox([50, 92, 70, 102]))).toBe(0);
            expect(isCoveredByShapes(shapes, new FakePageBox(50, 102, 70, 114))).toBe(true);
        });

        it('the same in a vertical book, the reading on the right: cut out by its characters alone', () => {
            const section = layOutVerticalBook('<p><ruby>漢<rt>かん</rt></ruby></p>');
            const node = buildTextNode(section.doc, '漢');
            placeBox(section, node, [100, 50, 114, 70]);
            const reading = buildTextNode(section.doc, 'かん');
            placeBox(section, reading, [110, 50, 124, 70]);
            placeBox(section, reading.parentElement!, [110, 50, 124, 70]);

            const shapes = drawShapes(createTextRange(node, 0, node, 1));

            expect(measureOverlapArea(shapes, createPageBox([112, 50, 122, 70]))).toBe(0);
            expect(isCoveredByShapes(shapes, new FakePageBox(100, 50, 112, 70))).toBe(true);
        });

        // The base of a ruby is text, not a reading: the characters of 乙
        // beside 甲 in the one ruby are not cut out of the box, so the 3 px
        // the margin reaches into 乙 are inverted with 甲.
        it('a sentence ending on 甲 in a ruby of two bases, 乙 after it outside the range: '
            + 'the box reaches 3 px into 乙, the base, and no reading', () => {
            const section = layOutFlowing('<p><ruby><rb>甲甲</rb><rb>乙</rb><rt>ji</rt></ruby></p>');
            const node = buildTextNode(section.doc, '甲甲');
            const reading = findGlyphBox(buildTextNode(section.doc, 'ji'));

            const shapes = drawShapes(createTextRange(node, 0, node, 1));

            expect(readEdges(shapes[0])).toEqual([0, 0, 10 + OUTSET, 10 + OUTSET]);
            expect(shapes).toHaveLength(1);
            expect(measureOverlapArea(shapes, reading)).toBe(0);
        });

        it('a sentence ending right before an inline picture: no box reaches into the picture',
            () => {
                const section = layOutFlowing('<p>甲乙。<img id="pic" src="cover.png" alt=""/>丙丁。</p>');
                const picture = placeBox(section, section.doc.getElementById('pic')!, [30, 0, 50, 10]);
                const node = buildTextNode(section.doc, '甲乙。');

                const shapes = drawShapes(createTextRange(node, 0, node, 3));

                expect(measureOverlapArea(shapes, picture)).toBe(0);
                expect(findCoveredTexts(section, shapes, ['甲乙。'])).toEqual([true]);
            });

        it('a sentence starting right after an inline picture on its line: no box reaches into '
            + 'the picture, and the text after it is drawn', () => {
            const section = layOutFlowing('<p>甲乙。<img id="pic" src="cover.png" alt=""/>丙丁。</p>');
            const picture = placeBox(section, section.doc.getElementById('pic')!, [0, 10, 20, 20]);
            const node = buildTextNode(section.doc, '丙丁。');
            placeBox(section, node, [20, 10, 50, 20]);

            const shapes = drawShapes(createTextRange(node, 0, node, 3));

            expect(measureOverlapArea(shapes, picture)).toBe(0);
            expect(findCoveredTexts(section, shapes, ['丙丁。'])).toEqual([true]);
        });

        // The svg's text is drawn by the picture, not read: it is no text of
        // the sentence, and lies inside the svg's box, here line 1.
        it('an inline svg holding <text> inside the sentence: no box in the svg\'s box, '
            + 'and the text before and after it drawn', () => {
            const section = layOutFlowing('<p id="p">甲<svg id="pic"><text>AB</text></svg>乙</p>');
            const picture = placeBox(section, section.doc.getElementById('pic')!, [0, 10, 30, 20]);

            const shapes = drawShapes(createElementRange(section.doc, 'p'));

            expect(measureOverlapArea(shapes, picture)).toBe(0);
            expect(findCoveredTexts(section, shapes, ['甲', '乙'])).toEqual([true, true]);
        });

        // Walking back from 句子 meets the svg's <text> before the svg itself;
        // stopping there as if it were the character before would miss the svg.
        it('a sentence starting right after an svg holding <text>: the walk back passes the '
            + 'svg\'s text, takes the svg, and no box reaches into it', () => {
            const section = layOutFlowing('<p>字<svg id="pic"><text>AB</text></svg>句子</p>');
            const picture = placeBox(section, section.doc.getElementById('pic')!, [0, 10, 30, 20]);
            const node = buildTextNode(section.doc, '句子');

            const shapes = drawShapes(createTextRange(node, 0, node, 2));

            expect(measureOverlapArea(shapes, picture)).toBe(0);
            expect(findCoveredTexts(section, shapes, ['句子'])).toEqual([true]);
        });

        // The text sits on the picture: the picture before it
        // meets its characters' own box, so it is under the text, not beside it.
        it('a sentence laid over a picture: the band is what it is with no picture, '
            + 'the whole sentence marked', () => {
            const section = layOutFlowing('<div><img id="pic" src="cover.png" alt=""/><p>甲乙丙。</p></div>');
            placeBox(section, section.doc.getElementById('pic')!, [0, 0, 100, 50]);
            const node = buildTextNode(section.doc, '甲乙丙。');

            expect(readBoxEdges(drawRegistered(createTextRange(node, 0, node, 4))))
                .toEqual([[0, 0, 40 + OUTSET, 10 + OUTSET]]);
        });

        it('a fixed layout, two text nodes of one sentence placed over a picture: '
            + 'both drawn as with no picture', () => {
            const section = layOutFlowing(
                '<div><img id="pic" src="page.png" alt=""/><span>甲乙</span><span>丙丁</span></div>',
            );
            placeBox(section, section.doc.getElementById('pic')!, [0, 0, 100, 50]);
            const range = createTextRange(buildTextNode(section.doc, '甲乙'), 0, buildTextNode(section.doc, '丙丁'), 2);

            expect(readBoxEdges(drawRegistered(range))).toEqual([
                [0, 0, 20 + OUTSET, 10 + OUTSET],
                [0, 10 - OUTSET, 20 + OUTSET, 20 + OUTSET],
            ]);
        });

        // The line beside a float is the second of its paragraph: walking
        // back from it stops at 強, never reaching the picture, so the
        // float is found as one of its block's.
        it.each([
            ['left', [0, 0, 40, 40], [40, 20, 110, 30]],
            ['right', [70, 0, 110, 40], [0, 20, 70, 30]],
        ] as Array<[string, BoxEdges, BoxEdges]>)('a picture floated %s at the start of the paragraph, '
            + 'a sentence on a later line beside it after 強: no box reaches into the picture',
        (side, pictureEdges, textEdges) => {
            const section = layOutFlowing(
                '<p><img id="pic" class="floated" src="cover.png" alt=""/>第一句。<em>強</em>調之後第二句。</p>',
                { floated: new FakeStyle({ float: side }) },
            );
            const picture = placeBox(section, section.doc.getElementById('pic')!, pictureEdges);
            const node = buildTextNode(section.doc, '調之後第二句。');
            placeBox(section, node, textEdges);

            const shapes = drawShapes(createTextRange(node, 0, node, 7));

            expect(measureOverlapArea(shapes, picture)).toBe(0);
            expect(findCoveredTexts(section, shapes, ['調之後第二句。'])).toEqual([true]);
        });

        // A float written after the text floats up to the start of its line.
        it('a picture floated left written after the text, floated to the start of the line '
            + 'the text is on: no box of 字字字字 reaches into it', () => {
            const section = layOutFlowing(
                '<p>字字字字<em>x</em><img id="pic" class="floated" src="cover.png" alt=""/>後面的字。</p>',
                { floated: new FakeStyle({ float: 'left' }) },
            );
            const picture = placeBox(section, section.doc.getElementById('pic')!, [0, 0, 30, 30]);
            const node = buildTextNode(section.doc, '字字字字');
            placeBox(section, node, [30, 0, 70, 10]);

            const shapes = drawShapes(createTextRange(node, 0, node, 4));

            expect(measureOverlapArea(shapes, picture)).toBe(0);
            expect(findCoveredTexts(section, shapes, ['字字字字'])).toEqual([true]);
        });

        // A float sits beside every line of the block it is laid out in, which
        // the computed `display` decides, not the tag: a book wraps a
        // paragraph's text in a span, or lays a `div` out inline.
        it.each([
            [
                'a span laid out inline',
                '<p><img id="pic" class="floated" src="cover.png" alt=""/>第一句。<em>強</em>'
                + '<span class="inline">調之後第二句。</span></p>',
            ],
            [
                'a div laid out inline',
                '<div><img id="pic" class="floated" src="cover.png" alt=""/>第一句。<em>強</em>'
                + '<div class="inline">調之後第二句。</div></div>',
            ],
        ])('a sentence in %s, the picture floated left in the block around it: '
            + 'no box reaches into the picture', (_, html) => {
            const section = layOutFlowing(html, { floated: new FakeStyle({ float: 'left' }), inline: new FakeStyle({ display: 'inline' }) });
            const picture = placeBox(section, section.doc.getElementById('pic')!, [0, 0, 40, 40]);
            const node = buildTextNode(section.doc, '調之後第二句。');
            placeBox(section, node, [40, 20, 110, 30]);

            const shapes = drawShapes(createTextRange(node, 0, node, 7));

            expect(measureOverlapArea(shapes, picture)).toBe(0);
            expect(findCoveredTexts(section, shapes, ['調之後第二句。'])).toEqual([true]);
        });

        // The other computed `display` values that lay a box out in its
        // parent's line, as a book may set them on the element holding the text.
        it.each([
            'contents', 'ruby', 'ruby-base', 'ruby-text', 'ruby-base-container', 'ruby-text-container',
        ])('a sentence in an element laid out as `display: %s`, the picture floated left in the '
            + 'block around it: no box reaches into the picture', (display) => {
            const section = layOutFlowing(
                '<p><img id="pic" class="floated" src="cover.png" alt=""/>第一句。<em>強</em>'
                + '<span class="laidOut">調之後第二句。</span></p>',
                { floated: new FakeStyle({ float: 'left' }), laidOut: new FakeStyle({ display }) },
            );
            const picture = placeBox(section, section.doc.getElementById('pic')!, [0, 0, 40, 40]);
            const node = buildTextNode(section.doc, '調之後第二句。');
            placeBox(section, node, [40, 20, 110, 30]);

            const shapes = drawShapes(createTextRange(node, 0, node, 7));

            expect(measureOverlapArea(shapes, picture)).toBe(0);
            expect(findCoveredTexts(section, shapes, ['調之後第二句。'])).toEqual([true]);
        });

        // Every ancestor is laid out in its parent's line, up to the root
        // element: the root is the block, and its float is found.
        it('every ancestor of the sentence laid out inline, the root element too: '
            + 'the picture floated in the document is cut out of the box', () => {
            const section = layOutFlowing(
                '<p class="inline"><img id="pic" class="floated" src="cover.png" alt=""/>第一句。<em>強</em>'
                + '<span class="inline">調之後第二句。</span></p>',
                { floated: new FakeStyle({ float: 'left' }), inline: new FakeStyle({ display: 'inline' }) },
            );
            section.doc.body.classList.add('inline');
            section.doc.documentElement.classList.add('inline');
            const picture = placeBox(section, section.doc.getElementById('pic')!, [0, 0, 40, 40]);
            const node = buildTextNode(section.doc, '調之後第二句。');
            placeBox(section, node, [40, 20, 110, 30]);

            const shapes = drawShapes(createTextRange(node, 0, node, 7));

            expect(measureOverlapArea(shapes, picture)).toBe(0);
            expect(findCoveredTexts(section, shapes, ['調之後第二句。'])).toEqual([true]);
        });

        // The block's floats are read from the layout once for the draw, not
        // once per text node of the sentence that sits in the block.
        it('a sentence of two text nodes in a paragraph holding a float: the float\'s box '
            + 'is read once in the draw', () => {
            const section = layOutFlowing(
                '<p><img id="pic" class="floated" src="cover.png" alt=""/>第一句。<em class="inline">強</em>調之後第二句。</p>',
                { floated: new FakeStyle({ float: 'left' }), inline: new FakeStyle({ display: 'inline' }) },
            );
            const readBox = jest.spyOn(section.doc.getElementById('pic')!, 'getBoundingClientRect');

            drawShapes(createTextRange(buildTextNode(section.doc, '強'), 0, buildTextNode(section.doc, '調之後第二句。'), 7));

            expect(readBox).toHaveBeenCalledTimes(1);
        });

        it('the same paragraph with the picture not floated: its box is never read', () => {
            const section = layOutFlowing('<p><img id="pic" src="cover.png" alt=""/>第一句。<em>強</em>調之後第二句。</p>');
            const picture = section.doc.getElementById('pic')!;
            const node = buildTextNode(section.doc, '調之後第二句。');

            const shapes = drawShapes(createTextRange(node, 0, node, 7));

            expect(shapes).toHaveLength(1);
            expect(section.elementsWithBoxesRead.has(picture)).toBe(false);
        });

        // An object that cannot load shows its fallback, text that is read; the
        // object's box is that text's box, so it meets the text's own box.
        it('an object showing its fallback text inside the sentence: that text is in the band, '
            + 'and the text before and after it drawn', () => {
            const section = layOutFlowing(
                '<p id="p">甲<object id="obj" data="missing.svg" type="image/svg+xml">替代文字</object>乙</p>',
            );
            placeBox(section, section.doc.getElementById('obj')!, [0, 10, 40, 20]);

            const shapes = drawShapes(createElementRange(section.doc, 'p'));

            expect(findCoveredTexts(section, shapes, ['甲', '替代文字', '乙'])).toEqual([true, true, true]);
        });

        it('an object showing a picture right after the sentence: no box reaches into it, '
            + 'as with an img', () => {
            const section = layOutFlowing(
                '<p>甲乙。<object id="obj" data="cover.png" type="image/png"></object>丙丁。</p>',
            );
            const picture = placeBox(section, section.doc.getElementById('obj')!, [30, 0, 50, 10]);
            const node = buildTextNode(section.doc, '甲乙。');

            const shapes = drawShapes(createTextRange(node, 0, node, 3));

            expect(measureOverlapArea(shapes, picture)).toBe(0);
            expect(findCoveredTexts(section, shapes, ['甲乙。'])).toEqual([true]);
        });

        // 甲乙 is line 1 (10 to 20) and its box reaches to 23; the picture
        // under it leaves the box a band 0.5 px high below the picture.
        it('a picture whose edge ends within 1 px of a box\'s edge: the sliver left is dropped, '
            + 'the rest of the box and the sentence\'s other box kept', () => {
            const section = layOutFlowing('<p>丙丁<span>甲乙</span><img id="pic" src="cover.png" alt=""/></p>');
            placeBox(section, section.doc.getElementById('pic')!, [0, 20, 30, 22.5]);
            const range = createTextRange(buildTextNode(section.doc, '丙丁'), 0, buildTextNode(section.doc, '甲乙'), 2);

            expect(readBoxEdges(drawRegistered(range))).toEqual([
                [0, 0, 20 + OUTSET, 10 + OUTSET],
                [0, 10 - OUTSET, 20 + OUTSET, 20],
            ]);
        });

        // The walk out of the sentence stops at the first character past it;
        // a picture further on is out of the 3 px a box reaches. Reading it
        // would mean finding pictures across the whole chapter.
        it.each([
            ['the rest of the sentence\'s own text node', '<p>甲乙。字<img id="pic" src="cover.png" alt=""/></p>'],
            ['a character in the next element', '<p>甲乙。<b>字</b><img id="pic" src="cover.png" alt=""/></p>'],
            ['an inline space', '<p>甲乙。<span> </span><img id="pic" src="cover.png" alt=""/></p>'],
        ])('a picture not floated past %s after the sentence: its box is never read', (_, html) => {
            const section = layOutFlowing(html);
            const picture = section.doc.getElementById('pic')!;
            placeBox(section, picture, [40, 0, 60, 10]);
            const node = section.doc.querySelector('p')!.firstChild!;

            drawShapes(createTextRange(node, 0, node, 3));

            expect(section.elementsWithBoxesRead.has(picture)).toBe(false);
        });

        // Known debt: a float reaching down from the block before is not looked for.
        it('a picture floated in the paragraph before: its box is never read', () => {
            const section = layOutFlowing(
                '<p><img id="pic" class="floated" src="cover.png" alt=""/>前段</p><p>甲乙。字</p>',
                { floated: new FakeStyle({ float: 'left' }) },
            );
            const picture = section.doc.getElementById('pic')!;
            const node = buildTextNode(section.doc, '甲乙。字');

            drawShapes(createTextRange(node, 0, node, 3));

            expect(section.elementsWithBoxesRead.has(picture)).toBe(false);
        });

        it('pictures floated in the same paragraph, one before and one after the sentence with '
            + 'characters between: both cut out of the box', () => {
            const section = layOutFlowing(
                '<p><img id="before" class="floatLeft" src="a.png" alt=""/>甲乙丙丁。<b>戊</b>己庚辛壬。'
                + '<b>癸</b>子丑寅。<img id="after" class="floatRight" src="b.png" alt=""/></p>',
                { floatLeft: new FakeStyle({ float: 'left' }), floatRight: new FakeStyle({ float: 'right' }) },
            );
            const before = placeBox(section, section.doc.getElementById('before')!, [0, 0, 40, 60]);
            const after = placeBox(section, section.doc.getElementById('after')!, [90, 0, 130, 60]);
            const node = buildTextNode(section.doc, '己庚辛壬。');
            placeBox(section, node, [40, 20, 90, 30]);

            const shapes = drawShapes(createTextRange(node, 0, node, 5));

            expect([measureOverlapArea(shapes, before), measureOverlapArea(shapes, after)]).toEqual([0, 0]);
            expect(findCoveredTexts(section, shapes, ['己庚辛壬。'])).toEqual([true]);
        });

        // Between the paragraphs: zero-width characters, text with no box
        // (display: none) and the source's newline, white space collapsed
        // away. None is a character on the page, so the walk goes on.
        it('a picture after text with no width or no box: the walk passes them and cuts the '
            + 'picture out', () => {
            const section = layOutFlowing(
                '<p>甲乙。<span>​­</span><span class="gone">隱</span></p>\n'
                + '<p><img id="pic" src="cover.png" alt=""/>丙丁。</p>',
                { gone: new FakeStyle({ display: 'none' }) },
            );
            const picture = placeBox(section, section.doc.getElementById('pic')!, [30, 0, 50, 10]);
            const node = buildTextNode(section.doc, '甲乙。');

            const shapes = drawShapes(createTextRange(node, 0, node, 3));

            expect(measureOverlapArea(shapes, picture)).toBe(0);
            expect(findCoveredTexts(section, shapes, ['甲乙。'])).toEqual([true]);
        });

        // 乙丙丁戊己 is line 2 (20 to 30): ji placed just under its middle,
        // the picture right of its end.
        it('one box meeting a reading in its middle and a picture at its end: no box left reaches '
            + 'into either, and the text stays in the band', () => {
            const section = layOutFlowing(
                '<p><ruby><rb>甲</rb><rtc>ji</rtc></ruby>乙丙丁戊己<img id="pic" src="cover.png" alt=""/></p>',
            );
            const reading = placeBox(section, buildTextNode(section.doc, 'ji'), [10, 30, 30, 31.5]);
            const picture = placeBox(section, section.doc.getElementById('pic')!, [50, 20, 70, 30]);
            const node = buildTextNode(section.doc, '乙丙丁戊己');

            const shapes = drawShapes(createTextRange(node, 0, node, 5));

            expect([measureOverlapArea(shapes, reading), measureOverlapArea(shapes, picture)]).toEqual([0, 0]);
            expect(findCoveredTexts(section, shapes, ['乙丙丁戊己'])).toEqual([true]);
        });

        it('a float of the paragraph that meets no box: the box as it is', () => {
            const section = layOutFlowing(
                '<p><img id="pic" class="floated" src="cover.png" alt=""/>甲乙。</p>',
                { floated: new FakeStyle({ float: 'left' }) },
            );
            placeBox(section, section.doc.getElementById('pic')!, [200, 200, 240, 240]);
            const node = buildTextNode(section.doc, '甲乙。');

            expect(readBoxEdges(drawRegistered(createTextRange(node, 0, node, 3))))
                .toEqual([[0, 0, 30 + OUTSET, 10 + OUTSET]]);
        });

        it('the chapter\'s last sentence, followed by pictures only: the walk ends at the end of the '
            + 'document, no error, and no box reaches into either picture', () => {
            const section = layOutFlowing(
                '<p>甲乙。</p><p><img id="a" src="a.png" alt=""/></p><p><img id="b" src="b.png" alt=""/></p>',
            );
            const first = placeBox(section, section.doc.getElementById('a')!, [30, 0, 50, 10]);
            const second = placeBox(section, section.doc.getElementById('b')!, [0, 10, 30, 20]);
            const node = buildTextNode(section.doc, '甲乙。');
            let shapes: SvgPathShape[] = [];

            expect(() => { shapes = drawShapes(createTextRange(node, 0, node, 3)); }).not.toThrow();
            expect([measureOverlapArea(shapes, first), measureOverlapArea(shapes, second)]).toEqual([0, 0]);
            expect(findCoveredTexts(section, shapes, ['甲乙。'])).toEqual([true]);
        });
    });

    describe('what the layout shows', () => {
        it('a hidden middle of the sentence is not drawn; aria-hidden text, a footnote marker '
            + 'and transparent text are', () => {
            const section = layOutFlowing(
                '<p id="p">甲<span class="hidden">乙</span>丙<span aria-hidden="true">丁</span>'
                + '<a epub:type="noteref" href="#n1">1</a><span class="clear">戊</span></p>',
                { hidden: new FakeStyle({ visibility: 'hidden' }), clear: new FakeStyle({ opacity: '0' }) },
            );

            expect(readTextsUnder(section, createElementRange(section.doc, 'p')))
                .toEqual(['甲', '丙', '丁', '1', '戊']);
        });

        it('text with no box (display: none) is not drawn', () => {
            const section = layOutFlowing(
                '<p id="p">甲<span class="gone">乙</span>丙</p>',
                { gone: new FakeStyle({ display: 'none' }) },
            );

            expect(readTextsUnder(section, createElementRange(section.doc, 'p'))).toEqual(['甲', '丙']);
        });

        it('transparent text (opacity: 0) is drawn: it is read aloud, so it is marked', () => {
            const section = layOutFlowing('<p class="clear">甲乙</p>', { clear: new FakeStyle({ opacity: '0' }) });
            const node = buildTextNode(section.doc, '甲乙');

            expect(readBoxEdges(drawRegistered(createTextRange(node, 0, node, 2))))
                .toEqual([[0, 0, 20 + OUTSET, 10 + OUTSET]]);
        });

        it('a long line an ancestor cuts with overflow: only the part left showing, '
            + 'and nothing of the part on another page', () => {
            const section = layOutFlowing(
                '<div class="frame"><p>甲乙丙丁戊</p><p>己庚</p></div>',
                { frame: new FakeStyle({ overflow: 'hidden', box: new FakeBox(30, 100) }) },
            );
            section.nodesOnNextPage.add(buildTextNode(section.doc, '己庚'));
            const range = createTextRange(buildTextNode(section.doc, '甲乙丙丁戊'), 0, buildTextNode(section.doc, '己庚'), 2);

            // The overflow box cuts the outset off the right; below the line it shows.
            expect(readBoxEdges(drawRegistered(range))).toEqual([[0, 0, 30, 10 + OUTSET]]);
        });

        it('a range with no box, or boxes cut too slim to see: an empty group, still registered, '
            + 'drawn once a relayout gives it a box', () => {
            const sheet: FakeSheet = { gone: new FakeStyle({ display: 'none' }), slit: new FakeStyle({ overflow: 'hidden', box: new FakeBox(1, 100) }) };
            const section = layOutFlowing('<p class="gone">甲乙</p><div class="slit"><p>丙丁</p></div>', sheet);
            const page = new DrawnPage();
            const hidden = buildTextNode(section.doc, '甲乙');
            const slim = buildTextNode(section.doc, '丙丁');

            const hiddenGroup = page.register(createTextRange(hidden, 0, hidden, 2), 'ng-read-aloud:0');
            const slimGroup = page.register(createTextRange(slim, 0, slim, 2), 'ng-read-aloud:1');
            expect([readNegativeShapes(hiddenGroup), readNegativeShapes(slimGroup)]).toEqual([[], []]);
            expect(isFilledWhite(hiddenGroup)).toBe(true);
            expect(page.overlayer.element.children).toHaveLength(2);

            delete sheet.gone;
            page.overlayer.redraw();

            // foliate redraws the keys in the order they were added.
            const redrawnShapeCounts = Array.from(page.overlayer.element.children)
                .map((group) => readNegativeShapes(group).length);
            expect(redrawnShapeCounts).toEqual([1, 0]);
        });
    });

    describe('letter spacing and the reader\'s zhuyin (the mark is one band with no gap '
        + 'between characters, and the zhuyin the reader draws is inverted with it)', () => {
        it('letter spacing of 6.5 px across, four characters: one box 66 wide, '
            + 'the spacing inside it', () => {
            const section = layOutFlowing('<p class="zhuyin">甲乙丙丁</p>', {
                zhuyin: { letterSpacing: `${ZHUYIN_LETTER_SPACING_PX}px` },
            });
            const node = buildTextNode(section.doc, '甲乙丙丁');

            expect(readBoxEdges(drawRegistered(createTextRange(node, 0, node, 4)))).toEqual([
                [0, 0, 4 * (10 + ZHUYIN_LETTER_SPACING_PX) + OUTSET, 10 + OUTSET],
            ]);
        });

        it('with no letter spacing, the same four characters: one box 40 wide', () => {
            const section = layOutFlowing('<p>甲乙丙丁</p>');
            const node = buildTextNode(section.doc, '甲乙丙丁');

            expect(readBoxEdges(drawRegistered(createTextRange(node, 0, node, 4))))
                .toEqual([[0, 0, 40 + OUTSET, 10 + OUTSET]]);
        });

        it('letter spacing, a range from the middle of one node to the middle of another: '
            + 'one box per node, over the range\'s characters and their spacing', () => {
            const section = layOutFlowing('<p class="zhuyin">甲乙丙<b>丁戊己</b></p>', {
                zhuyin: { letterSpacing: `${ZHUYIN_LETTER_SPACING_PX}px` },
            });
            const range = createTextRange(buildTextNode(section.doc, '甲乙丙'), 1, buildTextNode(section.doc, '丁戊己'), 2);
            const spacedCharacter = 10 + ZHUYIN_LETTER_SPACING_PX;

            expect(readBoxEdges(drawRegistered(range))).toEqual([
                [spacedCharacter - OUTSET, 0, 3 * spacedCharacter + OUTSET, 10 + OUTSET],
                [0, 10 - OUTSET, 2 * spacedCharacter + OUTSET, 20 + OUTSET],
            ]);
            expect(readTextsUnder(section, range)).toEqual(['乙丙', '丁戊']);
        });

        it('letter spacing, a node of only zero-width characters (a zero width space, a soft hyphen): '
            + 'no box for it; the nodes around it are drawn', () => {
            const section = layOutFlowing('<p id="p" class="zhuyin">甲乙<span>​­</span>丙</p>', {
                zhuyin: { letterSpacing: `${ZHUYIN_LETTER_SPACING_PX}px` },
            });
            const range = createElementRange(section.doc, 'p');

            expect(readBoxEdges(drawRegistered(range))).toEqual([
                [0, 0, 2 * (10 + ZHUYIN_LETTER_SPACING_PX) + OUTSET, 10 + OUTSET],
                [0, 20 - OUTSET, 10 + ZHUYIN_LETTER_SPACING_PX + OUTSET, 30 + OUTSET],
            ]);
            expect(readTextsUnder(section, range)).toEqual(['甲乙', '丙']);
        });

        it('letter spacing, a node with zero-width characters between its characters: '
            + 'one continuous box over the node', () => {
            const section = layOutFlowing('<p class="zhuyin">甲​乙­丙</p>', {
                zhuyin: { letterSpacing: `${ZHUYIN_LETTER_SPACING_PX}px` },
            });
            const node = section.doc.querySelector('p')!.firstChild!;

            expect(readBoxEdges(drawRegistered(createTextRange(node, 0, node, 5)))).toEqual([
                [0, 0, 3 * (10 + ZHUYIN_LETTER_SPACING_PX) + OUTSET, 10 + OUTSET],
            ]);
        });

        it('letter spacing, a zero width space, a soft hyphen and the paragraph\'s closing newline: '
            + 'one continuous band, and no box of negative width', () => {
            const section = layOutFlowing('<p class="zhuyin">甲​乙­丙\n</p>', {
                zhuyin: { letterSpacing: `${ZHUYIN_LETTER_SPACING_PX}px` },
            });
            const node = section.doc.querySelector('p')!.firstChild!;

            const shapes = readNegativeShapes(drawRegistered(createTextRange(node, 0, node, 6)));

            expect(shapes.map(readEdges)).toEqual([[0, 0, 3 * (10 + ZHUYIN_LETTER_SPACING_PX) + OUTSET, 10 + OUTSET]]);
            expect(shapes.every((shape) => shape.width > 0)).toBe(true);
        });

        it('letter spacing, a paragraph opening on a newline and an indent: one continuous band '
            + 'from the paragraph\'s left, and no box of negative width', () => {
            const section = layOutFlowing('<p class="zhuyin">\n    甲乙</p>', {
                zhuyin: { letterSpacing: `${ZHUYIN_LETTER_SPACING_PX}px` },
            });
            const node = section.doc.querySelector('p')!.firstChild!;

            const shapes = readNegativeShapes(drawRegistered(createTextRange(node, 0, node, 7)));

            expect(shapes.map(readEdges)).toEqual([[0, 0, 2 * (10 + ZHUYIN_LETTER_SPACING_PX) + OUTSET, 10 + OUTSET]]);
            expect(shapes.every((shape) => shape.width > 0)).toBe(true);
        });

        it('letter spacing 0, negative, or vertical writing: one box per node, '
            + 'the same way as spacing above 0', () => {
            const section = layOutFlowing(
                '<p class="none">甲乙丙丁</p><p class="tight">甲乙丙丁</p><p class="upright">甲乙丙丁</p>',
                {
                    none: new FakeStyle({ letterSpacing: '0px' }),
                    tight: new FakeStyle({ letterSpacing: '-2px' }),
                    upright: { letterSpacing: `${ZHUYIN_LETTER_SPACING_PX}px`, writingMode: 'vertical-rl' },
                },
            );
            const [none, tight, upright] = Array.from(section.doc.querySelectorAll('p'), (p) => p.firstChild!);

            expect([none, tight, upright].map((node) => readBoxEdges(drawRegistered(createTextRange(node, 0, node, 4)))))
                .toEqual([
                    [[0, 0, 40 + OUTSET, 10 + OUTSET]],
                    [[0, 10 - OUTSET, 32 + OUTSET, 20 + OUTSET]],
                    [[0, 20 - OUTSET, 66 + OUTSET, 30 + OUTSET]],
                ]);
        });

        // 甲乙丙 is line 1 (10 to 20); the pinyin of 甲 sits above it, its
        // descender reaching 1 px into the characters' own box, inside the
        // 3 px the box reaches up.
        it('pinyin or kana mode, a reading above 甲 reaching 1 px into the characters: '
            + 'no box reaches into the reading, and the box reaches out as before everywhere else, '
            + 'above 乙丙 included', () => {
            const section = layOutFlowing('<p>前</p><p>甲乙丙</p>');
            const node = buildTextNode(section.doc, '甲乙丙');
            const reading = createPageBox([0, 4, 10, 11]);
            const page = new DrawnPage();
            page.aboveReadingBoxes = [reading];

            const group = page.register(createTextRange(node, 0, node, 3));

            expect(measureOverlapArea(readNegativeShapes(group), reading)).toBe(0);
            expect(readSortedBoxEdges(group)).toEqual([
                [10, 10 - OUTSET, 30 + OUTSET, 11],
                [0, 11, 30 + OUTSET, 20 + OUTSET],
            ]);
        });

        it('pinyin or kana mode, the same sentence with no reading drawn by it: '
            + 'only the characters\' own line box', () => {
            const section = layOutFlowing('<p>甲乙丙</p>');
            const node = buildTextNode(section.doc, '甲乙丙');
            const page = new DrawnPage();
            page.aboveReadingBoxes = [];

            expect(readBoxEdges(page.register(createTextRange(node, 0, node, 3))))
                .toEqual([[0, 0, 30 + OUTSET, 10 + OUTSET]]);
        });
    });

    // The reading aid draws no zhuyin beside a character that is not there,
    // so a box with no character in it reaches over no column: reached out
    // to the column's outer edge it would invert a band of empty page.
    describe('the document draws zhuyin, and a box too slim to hold a character', () => {
        /** The zhuyin mode's horizontal layout, and the vertical one, which has no letter spacing. */
        const ZHUYIN_SHEET: FakeSheet = {
            across: { letterSpacing: `${ZHUYIN_LETTER_SPACING_PX}px` },
            upright: new FakeStyle({ writingMode: 'vertical-rl' }),
        };

        it.each(['across', 'upright'])('%s, a node of only zero-width characters '
            + '(a zero width space, a soft hyphen): no box', (layoutClass) => {
            const section = layOutFlowing(`<p class="${layoutClass}">甲乙<span id="z">​­</span>丙</p>`,
                ZHUYIN_SHEET);
            const zeroWidthNode = section.doc.getElementById('z')!.firstChild!;
            const page = new DrawnPage();
            page.isDrawingZhuyinInDocument = true;

            expect(readBoxEdges(page.register(createTextRange(zeroWidthNode, 0, zeroWidthNode, 2)))).toEqual([]);
        });

        it.each(['across', 'upright'])('%s, the paragraph\'s closing newline at the line\'s end, '
            + 'a box 0 wide: no box', (layoutClass) => {
            const section = layOutFlowing(`<p class="${layoutClass}">甲乙\n</p>`, ZHUYIN_SHEET);
            const node = section.doc.querySelector('p')!.firstChild!;
            const page = new DrawnPage();
            page.isDrawingZhuyinInDocument = true;

            expect(readBoxEdges(page.register(createTextRange(node, 2, node, 3)))).toEqual([]);
        });
    });

    describe('vertical zhuyin (the reader draws it right of each character, in the gap between columns)', () => {
        /** The text of a vertical page in a 10 px font with no letter spacing, and the column after it. */
        const VERTICAL_SHEET: FakeSheet = { upright: new FakeStyle({ writingMode: 'vertical-rl' }) };
        const VERTICAL_HTML = '<p class="upright">甲乙丙丁</p><p class="upright">戊己</p>';

        /** Where the box of `甲乙丙丁` ends once it reaches over the zhuyin column the reader draws beside it. */
        function findZhuyinOuterRight(): number {
            const glyphBox = new DOMRect(0, 0, 40, 10);
            return Math.max(glyphBox.right, findZhuyinColumnBox(glyphBox, 10, 0).right);
        }

        it('the document draws zhuyin: the box\'s right edge reaches the zhuyin column\'s '
            + 'outer edge, tone marks included, and the next column\'s text stays outside', () => {
            const section = layOutFlowing(VERTICAL_HTML, VERTICAL_SHEET);
            const node = buildTextNode(section.doc, '甲乙丙丁');
            const range = createTextRange(node, 0, node, 4);
            const page = new DrawnPage();
            page.isDrawingZhuyinInDocument = true;

            const outerRight = findZhuyinOuterRight();

            expect(outerRight).toBeGreaterThan(40);
            expect(readBoxEdges(page.register(range))).toEqual([[0, 0, roundEdge(outerRight + OUTSET), 10 + OUTSET]]);
            expect(readTextsUnderDrawing(
                section.doc,
                () => drawNegative(range, new FakeReadingAidService(true) as never),
            )).toEqual(['甲乙丙丁']);
        });

        it.each(['vertical-rl', 'vertical-lr'])('the document draws zhuyin, and the book sets its own letter spacing in %s '
            + 'text: the box still reaches the column\'s outer edge, as the spacing is down the line', (writingMode) => {
            const section = layOutFlowing('<p class="upright">甲乙丙丁</p>', {
                upright: { letterSpacing: `${ZHUYIN_LETTER_SPACING_PX}px`, writingMode },
            });
            const node = buildTextNode(section.doc, '甲乙丙丁');
            const page = new DrawnPage();
            page.isDrawingZhuyinInDocument = true;

            const [[, , right]] = readBoxEdges(page.register(createTextRange(node, 0, node, 4)));

            // The fake layout flows the four characters across, spacing included.
            const boxRight = 4 * 10 + 4 * ZHUYIN_LETTER_SPACING_PX;
            expect(right).toBe(roundEdge(findZhuyinColumnBox(new DOMRect(0, 0, boxRight, 10), 10, 0).right + OUTSET));
        });

        // The book's own rt sits right of its base, where the zhuyin column
        // is drawn: placed from the characters' right edge to the column's
        // outer edge. It meets the characters' own box by nothing, so it is
        // beside them and cut out, though it lies inside the column.
        it('the document draws zhuyin, the book\'s rt laid out in the zhuyin column: '
            + 'no box reaches into the rt, and the characters stay in the band', () => {
            const section = layOutFlowing(
                '<p class="upright"><ruby>甲乙丙丁<rt>ㄐㄧㄚˇ</rt></ruby></p><p class="upright">戊己</p>',
                VERTICAL_SHEET,
            );
            const reading = placeBox(section, buildTextNode(section.doc, 'ㄐㄧㄚˇ'), [40, 0, findZhuyinOuterRight(), 10]);
            const node = buildTextNode(section.doc, '甲乙丙丁');
            const page = new DrawnPage();
            page.isDrawingZhuyinInDocument = true;

            const shapes = readNegativeShapes(page.register(createTextRange(node, 0, node, 4)));

            expect(measureOverlapArea(shapes, reading)).toBe(0);
            expect(findCoveredTexts(section, shapes, ['甲乙丙丁'])).toEqual([true]);
        });

        // A vertical book: 甲乙丙丁 placed as a column, x 100 to 110, y 100
        // to 140; the pinyin of 甲 lies on its side right of it, reaching 1 px
        // into the characters' own box.
        it('a vertical book in pinyin mode (the document draws no zhuyin), a reading '
            + 'right of 甲: the right edge steps back to the reading\'s left edge beside it, and is the '
            + 'characters\' own reached out 3 px everywhere else', () => {
            const section = layOutVerticalBook(VERTICAL_HTML);
            const node = buildTextNode(section.doc, '甲乙丙丁');
            placeBox(section, node, [100, 100, 110, 140]);
            const reading = createPageBox([109, 100, 116, 110]);
            const page = new DrawnPage();
            page.isDrawingZhuyinInDocument = false;
            page.aboveReadingBoxes = [reading];

            const group = page.register(createTextRange(node, 0, node, 4));

            expect(measureOverlapArea(readNegativeShapes(group), reading)).toBe(0);
            expect(readSortedBoxEdges(group)).toEqual([
                [100 - OUTSET, 100 - OUTSET, 109, 140 + OUTSET],
                [109, 100 - OUTSET, 110 + OUTSET, 100],
                [109, 110, 110 + OUTSET, 140 + OUTSET],
            ]);
        });

        it('switched from pinyin to zhuyin: the next redraw reaches the zhuyin column', () => {
            const section = layOutFlowing(VERTICAL_HTML, VERTICAL_SHEET);
            const node = buildTextNode(section.doc, '甲乙丙丁');
            const page = new DrawnPage();
            const before = readBoxEdges(page.register(createTextRange(node, 0, node, 4)));

            page.isDrawingZhuyinInDocument = true;
            page.overlayer.redraw();

            expect(before).toEqual([[0, 0, 40 + OUTSET, 10 + OUTSET]]);
            expect(readBoxEdges(page.overlayer.element.lastElementChild!))
                .toEqual([[0, 0, roundEdge(findZhuyinOuterRight() + OUTSET), 10 + OUTSET]]);
        });

        it('horizontal zhuyin: the column sits in the letter spacing, '
            + 'so the right edge stays the spacing\'s', () => {
            const section = layOutFlowing('<p class="zhuyin">甲乙丙丁</p>', {
                zhuyin: { letterSpacing: `${ZHUYIN_LETTER_SPACING_PX}px` },
            });
            const node = buildTextNode(section.doc, '甲乙丙丁');
            const page = new DrawnPage();
            page.isDrawingZhuyinInDocument = true;

            expect(readBoxEdges(page.register(createTextRange(node, 0, node, 4))))
                .toEqual([[0, 0, 4 * (10 + ZHUYIN_LETTER_SPACING_PX) + OUTSET, 10 + OUTSET]]);
        });
    });

    // the mark is on the text only. The pinyin and kana the
    // reading aid draws above the text (right of it, vertically) reach their
    // descenders into the characters' own box, and the box reaches 3 px past
    // it, so each box the aid answers is cut out of every box it meets.
    describe('the reading aid\'s readings above the text, cut out of the boxes', () => {
        /** The sentence of these cases, on line 1 (10 to 20) with a line above it. */
        const SENTENCE_ON_SECOND_LINE_HTML = '<p>前</p><p>甲乙丙</p>';

        /**
         * The vertical column these cases place a sentence of four characters
         * in; reached out 3 px, its box is x 97 to 113, y 97 to 143.
         */
        const VERTICAL_COLUMN: BoxEdges = [100, 100, 110, 140];

        /** The sentence 中文日本 of a vertical book placed in {@link VERTICAL_COLUMN}, with the column after it. */
        function layOutVerticalSentence(): FakeLaidOutSection {
            const section = layOutVerticalBook('<p>中文日本</p><p>戊己</p>');
            placeBox(section, buildTextNode(section.doc, '中文日本'), VERTICAL_COLUMN);
            return section;
        }

        /** Draws the whole of 中文日本 on [page]. */
        function drawVerticalSentence(section: FakeLaidOutSection, page: DrawnPage): Element {
            const node = buildTextNode(section.doc, '中文日本');
            return page.register(createTextRange(node, 0, node, 4));
        }

        // A Chinese book in the zhuyin mode, its letter spacing open: the
        // aid draws furigana above the Japanese 日本 (characters 2 and 3, x
        // 33 to 66), and zhuyin, inverted with the text, in the spacing.
        it('the zhuyin mode across, furigana above a Japanese run: the furigana is cut out, '
            + 'and the box still holds the letter spacing the zhuyin sits in', () => {
            const section = layOutFlowing('<p>前</p><p class="zhuyin">中文日本</p>', {
                zhuyin: { letterSpacing: `${ZHUYIN_LETTER_SPACING_PX}px` },
            });
            const node = buildTextNode(section.doc, '中文日本');
            const furigana = createPageBox([33, 4, 66, 11]);
            const page = new DrawnPage();
            page.isDrawingZhuyinInDocument = true;
            page.aboveReadingBoxes = [furigana];

            const group = page.register(createTextRange(node, 0, node, 4));

            const spacedRight = 4 * (10 + ZHUYIN_LETTER_SPACING_PX) + OUTSET;
            expect(measureOverlapArea(readNegativeShapes(group), furigana)).toBe(0);
            expect(readSortedBoxEdges(group)).toEqual([
                [0, 10 - OUTSET, 33, 11],
                [66, 10 - OUTSET, spacedRight, 11],
                [0, 11, spacedRight, 20 + OUTSET],
            ]);
        });

        // Vertical, the zhuyin column is right of the characters and the box
        // reaches over it; furigana right of 日本 (y 120 to 140) is cut out of
        // that box, columns kept whole left and right of it.
        it('the zhuyin mode in a vertical book, furigana right of a Japanese run: '
            + 'the box still reaches the zhuyin column\'s outer edge, and the furigana is cut out', () => {
            const section = layOutVerticalSentence();
            const furigana = createPageBox([109, 120, 116, 140]);
            const page = new DrawnPage();
            page.isDrawingZhuyinInDocument = true;
            page.aboveReadingBoxes = [furigana];

            const group = drawVerticalSentence(section, page);

            const glyphBox = createPageBox(VERTICAL_COLUMN);
            const outerRight = roundEdge(Math.max(glyphBox.right, findZhuyinColumnBox(glyphBox, 10, 0).right) + OUTSET);
            expect(outerRight).toBeGreaterThan(116);
            expect(measureOverlapArea(readNegativeShapes(group), furigana)).toBe(0);
            expect(readSortedBoxEdges(group)).toEqual([
                [97, 97, 109, 143],
                [109, 97, 116, 120],
                [116, 97, outerRight, 143],
                [109, 140, 116, 143],
            ]);
        });

        // The book's own readings stand 5 px off their characters in vertical
        // text, for a highlight's line: next to the column before.
        it('a vertical book, a reading the book writes in the next column reaching into the box\'s '
            + 'outset on the left: it is cut out, and one further away is not measured', () => {
            const section = layOutVerticalBook('<p>中文日本</p><p>己<ruby>戊<rt>ぼ</rt></ruby>'
                + '<ruby>庚<rt>こう</rt></ruby></p>');
            placeBox(section, buildTextNode(section.doc, '中文日本'), VERTICAL_COLUMN);
            // Text between the two, so the reading isn't right beside the sentence.
            placeBox(section, buildTextNode(section.doc, '己'), [70, 100, 86, 116]);
            const [near, far] = Array.from(section.doc.querySelectorAll('rt'));
            placeBox(section, near, [91, 120, 99, 130]);
            placeBox(section, near.firstChild!, [91, 120, 99, 130]);
            placeBox(section, far, [61, 120, 69, 130]);
            // Its text is never measured, or this would be cut out too.
            placeBox(section, far.firstChild!, [91, 100, 99, 110]);
            const page = new DrawnPage();

            const group = drawVerticalSentence(section, page);

            expect(readSortedBoxEdges(group)).toEqual([
                [97, 97, 99, 120],
                [99, 97, 113, 143],
                [97, 130, 99, 143],
            ]);
        });

        // Vertical pinyin: the line after the sentence is the column left of
        // it, and the tone mark of its reading, drawn right of that column,
        // reaches into the 3 px the sentence's box reaches left; it meets the
        // sentence's own characters nowhere.
        it('a vertical book in pinyin mode, the next line\'s reading reaching into the box\'s '
            + 'outset on the left: it is cut out too, and the characters stay in the band', () => {
            const section = layOutVerticalSentence();
            const nextLineReading = createPageBox([90.5, 120, 98.5, 130]);
            const page = new DrawnPage();
            page.aboveReadingBoxes = [nextLineReading];

            const group = drawVerticalSentence(section, page);

            const shapes = readNegativeShapes(group);
            expect(measureOverlapArea(shapes, nextLineReading)).toBe(0);
            expect(isCoveredByShapes(shapes, createPageBox(VERTICAL_COLUMN))).toBe(true);
            expect(readSortedBoxEdges(group)).toEqual([
                [97, 97, 98.5, 120],
                [98.5, 97, 113, 143],
                [97, 130, 98.5, 143],
            ]);
        });

        // A reading the aid draws is never under the text (unlike a picture
        // the text is laid over), so it is cut out however much of the
        // characters' own box it covers.
        it('a reading over the top half of the characters\' own box: cut out all the same', () => {
            const section = layOutFlowing(SENTENCE_ON_SECOND_LINE_HTML);
            const node = buildTextNode(section.doc, '甲乙丙');
            const reading = createPageBox([0, 6, 30, 15]);
            const page = new DrawnPage();
            page.aboveReadingBoxes = [reading];

            const group = page.register(createTextRange(node, 0, node, 3));

            expect(measureOverlapArea(readNegativeShapes(group), reading)).toBe(0);
            expect(readSortedBoxEdges(group)).toEqual([
                [30, 10 - OUTSET, 30 + OUTSET, 15],
                [0, 15, 30 + OUTSET, 20 + OUTSET],
            ]);
        });

        // The sentence with three readings on the page: one far up and
        // left of it, the one above 甲 reaching 1 px into the characters, and
        // one far down and right. Whatever is compared with the readings
        // first must hold all three, or the one above 甲 is skipped.
        it('three readings, one far up-left, one reaching 1 px into 甲, one far down-right: '
            + 'no box reaches into the reading above 甲, and the box reaches out as before everywhere else',
        () => {
            const section = layOutFlowing(SENTENCE_ON_SECOND_LINE_HTML);
            const node = buildTextNode(section.doc, '甲乙丙');
            const reading = createPageBox([0, 4, 10, 11]);
            const page = new DrawnPage();
            page.aboveReadingBoxes = [
                createPageBox([-60, -50, -50, -45]),
                reading,
                createPageBox([500, 500, 510, 505]),
            ];

            const group = page.register(createTextRange(node, 0, node, 3));

            expect(measureOverlapArea(readNegativeShapes(group), reading)).toBe(0);
            expect(readSortedBoxEdges(group)).toEqual([
                [10, 10 - OUTSET, 30 + OUTSET, 11],
                [0, 11, 30 + OUTSET, 20 + OUTSET],
            ]);
        });

        // Two readings side by side along the column, 0.5 px apart, both
        // reaching 1 px into the characters. Cut in rows, the gap would leave
        // a band 0.5 px high across the whole box, too slim to keep, and the
        // characters under it would go with it.
        it('a vertical book, two readings 0.5 px apart along the column: the slice of the characters '
            + 'level with the gap stays in the band', () => {
            const section = layOutVerticalSentence();
            const readings = [createPageBox([109, 100, 116, 119.75]), createPageBox([109, 120.25, 116, 140])];
            const page = new DrawnPage();
            page.aboveReadingBoxes = readings;

            const group = drawVerticalSentence(section, page);

            const shapes = readNegativeShapes(group);
            expect(readings.map((reading) => measureOverlapArea(shapes, reading))).toEqual([0, 0]);
            expect(isCoveredByShapes(shapes, new FakePageBox(100, 119.75, 109, 120.25))).toBe(true);
            expect(readSortedBoxEdges(group)).toEqual([
                [97, 97, 109, 143],
                [109, 97, 113, 100],
                [109, 140, 113, 143],
            ]);
        });

        it('across, two readings 0.5 px apart along the line: the slice of the characters below the '
            + 'gap stays in the band; the box is cut in rows', () => {
            const section = layOutFlowing(SENTENCE_ON_SECOND_LINE_HTML);
            const node = buildTextNode(section.doc, '甲乙丙');
            const readings = [createPageBox([0, 4, 14.75, 11]), createPageBox([15.25, 4, 30, 11])];
            const page = new DrawnPage();
            page.aboveReadingBoxes = readings;

            const group = page.register(createTextRange(node, 0, node, 3));

            const shapes = readNegativeShapes(group);
            expect(readings.map((reading) => measureOverlapArea(shapes, reading))).toEqual([0, 0]);
            expect(isCoveredByShapes(shapes, new FakePageBox(14.75, 11, 15.25, 20))).toBe(true);
            expect(readSortedBoxEdges(group)).toEqual([
                [30, 10 - OUTSET, 30 + OUTSET, 11],
                [0, 11, 30 + OUTSET, 20 + OUTSET],
            ]);
        });

        // The book's own readings in a vertical book are cut the same way:
        // かん and じ lie right of 漢 and 字, 0.5 px apart along the column,
        // each meeting the characters' own box by nothing.
        it('a vertical book, the book\'s two rt laid out 0.5 px apart along the column: '
            + 'the slice of the characters level with the gap stays in the band', () => {
            const section = layOutVerticalBook('<p><ruby>漢<rt>かん</rt></ruby><ruby>字<rt>じ</rt></ruby></p>');
            const first = buildTextNode(section.doc, '漢');
            const second = buildTextNode(section.doc, '字');
            placeBox(section, first, [100, 100, 110, 120]);
            placeBox(section, second, [100, 120, 110, 140]);
            const readings = [
                placeBox(section, buildTextNode(section.doc, 'かん'), [110, 100, 117, 119.75]),
                placeBox(section, buildTextNode(section.doc, 'じ'), [110, 120.25, 117, 140]),
            ];

            const shapes = drawShapes(createTextRange(first, 0, second, 1));

            expect(readings.map((reading) => measureOverlapArea(shapes, reading))).toEqual([0, 0]);
            expect(isCoveredByShapes(shapes, new FakePageBox(100, 119.75, 110, 120.25))).toBe(true);
            expect(findCoveredTexts(section, shapes, ['漢', '字'])).toEqual([true, true]);
        });

        /** A sentence of three text nodes, each on a line of its own, and the boxes it is drawn with alone. */
        const THREE_NODE_HTML = '<p>甲乙<b>丙丁</b>戊己</p><p>庚辛</p>';
        const THREE_NODE_BOXES: BoxEdges[] = [
            [10 - OUTSET, 0, 20 + OUTSET, 10 + OUTSET],
            [0, 10 - OUTSET, 20 + OUTSET, 20 + OUTSET],
            [0, 20 - OUTSET, 10 + OUTSET, 30 + OUTSET],
        ];

        /** The range from 乙 to 戊 of {@link THREE_NODE_HTML}. */
        function createThreeNodeRange(section: FakeLaidOutSection): Range {
            return createTextRange(buildTextNode(section.doc, '甲乙'), 1, buildTextNode(section.doc, '戊己'), 1);
        }

        it('a sentence of three text nodes: the reading aid is asked once per draw, for that document',
            () => {
                const section = layOutFlowing(THREE_NODE_HTML);
                const page = new DrawnPage();
                page.aboveReadingBoxes = [createPageBox([500, 500, 510, 505])];

                /** Whether each ask so far was for the section's document, in order. */
                function readQueriesForSection(): boolean[] {
                    return page.aboveReadingQueries.map((doc) => doc === section.doc);
                }

                page.register(createThreeNodeRange(section));
                const queriesOfFirstDraw = readQueriesForSection();
                page.overlayer.redraw();

                expect(queriesOfFirstDraw).toEqual([true]);
                expect(readQueriesForSection()).toEqual([true, true]);
            });

        // Most of an element wrapping a whole chapter is away from every
        // reading: its boxes are compared with the readings' bounds, never
        // with each reading, so a sentence of more nodes reads no more.
        it('a sentence away from every reading: the readings\' edges are read no more often in a draw '
            + 'of three text nodes than in a draw of one', () => {
            const section = layOutFlowing(THREE_NODE_HTML);
            const oneNode = buildTextNode(section.doc, '甲乙');

            /** How many times the readings' edges are read in one draw of [range]. */
            function countReadingReadsInDraw(range: Range): number {
                const readings = [
                    new ReadCountingRect(createPageBox([500, 500, 510, 505])),
                    new ReadCountingRect(createPageBox([600, 0, 610, 5])),
                ];
                const page = new DrawnPage();
                page.aboveReadingBoxes = readings;
                page.register(range);
                return readings.reduce((sum, reading) => sum + reading.readCount, 0);
            }

            const readsWithOneNode = countReadingReadsInDraw(createTextRange(oneNode, 0, oneNode, 2));
            const readsWithThreeNodes = countReadingReadsInDraw(createThreeNodeRange(section));

            expect(readsWithThreeNodes).toBe(readsWithOneNode);
        });

        /**
         * How many times the edges and size of one reading at [reading] are
         * read in one draw of a two-character sentence placed at [sentence].
         */
        function countReadingReadsNear(reading: BoxEdges, sentence: BoxEdges): number {
            const section = layOutFlowing('<p>甲乙</p>');
            const node = buildTextNode(section.doc, '甲乙');
            placeBox(section, node, sentence);
            const counted = new ReadCountingRect(createPageBox(reading));
            const page = new DrawnPage();
            page.aboveReadingBoxes = [counted];
            page.register(createTextRange(node, 0, node, 2));
            return counted.readCount;
        }

        /** The sentence of the two cases below, away from the page's top left. */
        const SENTENCE_FAR_FROM_ORIGIN: BoxEdges = [100, 100, 120, 110];

        // The bounds hold the readings' right edge as it is: a reading that
        // ends well left of a sentence is no nearer to it for starting far
        // from the page's left edge.
        it('a reading ending 57 px left of the sentence, starting 30 px from the page\'s left: '
            + 'read no more often than one far away', () => {
            const readsFarAway = countReadingReadsNear([500, 500, 510, 505], SENTENCE_FAR_FROM_ORIGIN);

            expect(countReadingReadsNear([30, 100, 40, 105], SENTENCE_FAR_FROM_ORIGIN)).toBe(readsFarAway);
        });

        // The same for the bottom edge: a reading ending above the sentence.
        it('a reading ending 27 px above the sentence, starting 60 px from the page\'s top: '
            + 'read no more often than one far away', () => {
            const readsFarAway = countReadingReadsNear([500, 500, 510, 505], SENTENCE_FAR_FROM_ORIGIN);

            expect(countReadingReadsNear([100, 60, 120, 70], SENTENCE_FAR_FROM_ORIGIN)).toBe(readsFarAway);
        });

        it('no reading drawn in the document: the boxes are those drawn with no reading aid', () => {
            const section = layOutFlowing(THREE_NODE_HTML);
            const page = new DrawnPage();
            page.aboveReadingBoxes = [];

            expect(readBoxEdges(page.register(createThreeNodeRange(section)))).toEqual(THREE_NODE_BOXES);
        });

        it('no reading drawn in the document: no box is compared with the readings\' bounds', () => {
            const section = layOutFlowing(THREE_NODE_HTML);
            const compareWithBounds = jest.spyOn(BookTextViewportRectEntity.prototype, 'hasOverlapWith');
            const page = new DrawnPage();
            page.aboveReadingBoxes = [];

            page.register(createThreeNodeRange(section));

            expect(compareWithBounds).not.toHaveBeenCalled();
        });

        it('readings drawn elsewhere on the page, away from every box: the boxes are those drawn '
            + 'with no reading', () => {
            const section = layOutFlowing(THREE_NODE_HTML);
            const page = new DrawnPage();
            page.aboveReadingBoxes = [createPageBox([500, 500, 510, 505]), createPageBox([600, 0, 610, 5])];

            expect(readBoxEdges(page.register(createThreeNodeRange(section)))).toEqual(THREE_NODE_BOXES);
        });
    });

    describe('the margin round the marked text', () => {
        it('each box reaches 3 px past its text on every side', () => {
            const section = layOutFlowing('<p>甲乙丙丁</p><p>戊己庚辛</p>');
            const node = buildTextNode(section.doc, '戊己庚辛');

            // 己庚 is characters 1 and 2 of line 1: x 10 to 30, y 10 to 20.
            expect(readBoxEdges(drawRegistered(createTextRange(node, 1, node, 3))))
                .toEqual([[10 - OUTSET, 10 - OUTSET, 30 + OUTSET, 20 + OUTSET]]);
        });

        it('the boxes of two lines reaching into each other stay in the one path of the one '
            + 'group, so the overlap is inverted once', () => {
            const section = layOutFlowing('<p>甲乙</p><p>丙丁</p>');
            const range = createTextRange(buildTextNode(section.doc, '甲乙'), 0, buildTextNode(section.doc, '丙丁'), 2);

            const group = drawRegistered(range);

            expect(group.querySelectorAll('path')).toHaveLength(1);
            expect(readBoxEdges(group)).toEqual([
                [0, 0, 20 + OUTSET, 10 + OUTSET],
                [0, 10 - OUTSET, 20 + OUTSET, 20 + OUTSET],
            ]);
        });
    });

    describe('drawn again by foliate', () => {
        it('a relayout (letter spacing turned on, the text moved a page on) redraws it '
            + 'from the new layout', () => {
            const sheet: FakeSheet = {};
            const section = layOutFlowing('<p class="aid">甲乙丙丁戊己</p>', sheet);
            const node = buildTextNode(section.doc, '甲乙丙丁戊己');
            const page = new DrawnPage();
            const before = readBoxEdges(page.register(createTextRange(node, 1, node, 3)));

            sheet.aid = new FakeStyle({ letterSpacing: `${ZHUYIN_LETTER_SPACING_PX}px` });
            section.nodesOnNextPage.add(node);
            page.overlayer.redraw();

            expect(before).toEqual([[10 - OUTSET, 0, 30 + OUTSET, 10 + OUTSET]]);
            // The second and third characters, each 10 wide plus 6.5 of spacing.
            expect(readBoxEdges(page.overlayer.element.lastElementChild!)).toEqual([
                [FLOWED_PAGE_WIDTH + 16.5 - OUTSET, 0, FLOWED_PAGE_WIDTH + 49.5 + OUTSET, 10 + OUTSET],
            ]);
        });

        it('a sentence a page break splits: both pages\' parts in the one group', () => {
            const section = layOutFlowing('<p>甲乙<span>丙丁</span></p>');
            const second = buildTextNode(section.doc, '丙丁');
            section.nodesOnNextPage.add(second);
            const range = createTextRange(buildTextNode(section.doc, '甲乙'), 1, second, 1);

            expect(readBoxEdges(drawRegistered(range))).toEqual([
                [10 - OUTSET, 0, 20 + OUTSET, 10 + OUTSET],
                [FLOWED_PAGE_WIDTH - OUTSET, 10 - OUTSET, FLOWED_PAGE_WIDTH + 10 + OUTSET, 20 + OUTSET],
            ]);
        });

        it('the range\'s text taken out of the document: an empty group and no error, '
            + 'and foliate\'s redraw still redraws the other keys', () => {
            const section = layOutFlowing('<p id="gone">甲乙</p><p>丙丁</p>');
            const page = new DrawnPage();
            const goneNode = buildTextNode(section.doc, '甲乙');
            const keptNode = buildTextNode(section.doc, '丙丁');
            page.register(createTextRange(goneNode, 0, goneNode, 2), 'ng-read-aloud:0');
            page.register(createTextRange(keptNode, 0, keptNode, 2), 'ng-read-aloud:1');

            section.doc.getElementById('gone')!.remove();

            expect(() => page.overlayer.redraw()).not.toThrow();
            const [goneGroup, keptGroup] = Array.from(page.overlayer.element.children);
            expect(readNegativeShapes(goneGroup)).toEqual([]);
            expect(readNegativeShapes(keptGroup)).toHaveLength(1);
        });
    });
});

describe('TextMarkNegativeDrawDataSource: a range in a document with no window', () => {
    it('a range over no text draws an empty group and no error', () => {
        const section = layOutFlowing('<p id="empty"></p>');
        // A document made apart from any page has no `defaultView` to read a style from.
        Object.defineProperty(section.doc, 'defaultView', { value: null, configurable: true });
        const range = section.doc.createRange();
        range.selectNodeContents(section.doc.getElementById('empty')!);

        expect(() => drawRegistered(range)).not.toThrow();
        expect(readNegativeShapes(drawRegistered(range))).toEqual([]);
    });
});

describe('TextMarkNegativeDrawDataSource.draw', () => {
    it('fills the margins over the negative, beside its group, each in its colour', () => {
        const section = layOutFlowing('<p>甲乙</p>');
        const range = createTextRange(buildTextNode(section.doc, '甲乙'), 0, buildTextNode(section.doc, '甲乙'), 2);
        const boxes = textMarkNegativeDrawDataSource.findShownBoxes(range, new FakeReadingAidService() as never);

        const group = textMarkNegativeDrawDataSource.draw(boxes, [
            new TextMarkMarginEntity(new SharedCssColorEntity('rgb(1, 2, 3)'), [
                new BookTextViewportRectEntity(0, 0, 2, 10),
                new BookTextViewportRectEntity(18, 0, 20, 10),
            ]),
        ]);

        expect(group.localName).toBe('g');
        expect(readBlendMode(group)).toBe('');
        expect(group.hasAttribute('fill')).toBe(false);
        const [negative, margin] = Array.from(group.children);
        expect(group.children).toHaveLength(2);
        expect([isFilledWhite(negative), readBlendMode(negative)]).toEqual([true, 'difference']);
        expect([margin.getAttribute('fill'), margin.getAttribute('d')]).toEqual(['rgb(1, 2, 3)', 'M0 0H2V10H0ZM18 0H20V10H18Z']);
    });
});
