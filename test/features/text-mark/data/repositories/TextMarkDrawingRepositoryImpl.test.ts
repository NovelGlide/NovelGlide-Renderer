import type { TextMarkReadingAidAreasEntity } from '@src/features/text-mark/domain/entities/TextMarkReadingAidAreasEntity';
import { Overlayer } from '@foliate/overlayer.js';

import { TextMarkDrawingRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkDrawingRepositoryImpl';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { TextMarkLayerEnum } from '@src/features/text-mark/domain/entities/TextMarkLayerEnum';
import { TextMarkRangeEntity, type TextMarkPositionResolver } from '@src/features/text-mark/domain/entities/TextMarkRangeEntity';
import { TextMarkStyleEnum } from '@src/features/text-mark/domain/entities/TextMarkStyleEnum';
import { installHighlightApi, installHighlightConstructorOnly } from '../../../../support/FakeHighlightApi';
import { layOut, tearDownLayout, buildTextNode, type FakeSheet, FakeStyle, FakeLayoutOptions } from '../../../../support/FakeLayout';
import { FakeOverlayer } from '../../../../support/FakeOverlayer';
import { type FakeOverlayerMark } from '../../../../support/FakeOverlayerMark';
import { isFilledWhite, readBlendMode, readTextsUnderDrawing } from '../../../../support/NegativeDrawing';
import { FakeReadingAidService } from '../../../../support/FakeReadingAidService';

/**
 * `TextMarkDrawingRepositoryImpl` (`src/features/text-mark/domain/services/TextMarkDrawingRepositoryImpl.ts`) painting one
 * layer of marks over the text of one section document, or erasing it.
 *
 * There is one way to paint, the same on Android and iOS: each
 * range not collapsed in the document is registered on foliate's overlayer
 * under its own key (`<layer>:<index>`), collapsed at its start so a tap never
 * lands on it, with a draw function that draws the range's negative
 * (`TextMarkNegativeDrawDataSource`). The CSS Custom Highlight API is never touched,
 * whatever the engine has. A document can be painted once foliate has given
 * it an overlayer; `TextMarkService` asks before it paints, so the painter is
 * only handed a document that has one.
 *
 * Painting puts no class on the book's elements. The only thing it puts on
 * them is the stroke's attribute: the element
 * holding each text node the mark inverts gets `data-ng-read-aloud-text`,
 * which the stylesheet draws in the theme's text colour with a stroke of the
 * page colour, and erasing takes it off again, leaving the element as the book
 * wrote it, `class` attribute included. A book's reading (rt, rp, rtc) gives
 * its element none, and neither does text the book made transparent.
 *
 * Sections are laid out with the fake layout's flowing text, so what a mark
 * inverts is read back as the characters under its drawing.
 */

/** The section the ranges are in. */
const SECTION_INDEX = 2;

/** The read-aloud layer's name: the prefix of its overlayer keys. */
const READ_ALOUD_LAYER_NAME = 'ng-read-aloud';

/** Three sentences in one text node. */
const THREE_SENTENCES_HTML = '<p id="a">甲乙丙。丁戊己。庚辛。</p>';

/** A painter for a document the reading aid draws no zhuyin and no reading above the text in. */
function createPainter(): TextMarkPainter {
    return new TextMarkPainter(new FakeReadingAidService() as never);
}

/** The repository, painting and erasing with the reading aid's areas [readingAidAreas]. */
class TextMarkPainter {
    private readonly _repository = new TextMarkDrawingRepositoryImpl();

    constructor(private readonly _readingAidAreas: TextMarkReadingAidAreasEntity) {}

    canPaintInDocument(overlayer: Overlayer | null): overlayer is Overlayer {
        return this._repository.canPaintInDocument(overlayer);
    }

    paintLayerInDocument(
        layer: TextMarkLayerEnum,
        style: TextMarkStyleEnum,
        ranges: readonly TextMarkRangeEntity[],
        doc: Document,
        overlayer: Overlayer,
    ): void {
        this._repository.paintLayerInDocument(layer, style, ranges, doc, overlayer, this._readingAidAreas);
    }

    eraseLayerFromDocument(
        layer: TextMarkLayerEnum,
        ranges: readonly TextMarkRangeEntity[],
        doc: Document,
        overlayer: Overlayer | null,
    ): void {
        this._repository.eraseLayerFromDocument(layer, ranges, doc, overlayer, this._readingAidAreas);
    }
}

/**
 * The place before the character at [offset] of the first text of [selector],
 * found in whichever document of the section it is asked in, as foliate's
 * CFI anchors are.
 */
function buildPositionResolver(selector: string, offset: number): TextMarkPositionResolver {
    function resolvePositionInDocument(doc: Document): Range {
        const range = doc.createRange();
        range.setStart(doc.querySelector(selector)!.firstChild!, offset);
        return range;
    }
    return resolvePositionInDocument;
}

/** The text of section [SECTION_INDEX] from [startOffset] to [endOffset] of the first text of `#a`. */
function createMarkRange(startOffset: number, endOffset: number): TextMarkRangeEntity {
    return new TextMarkRangeEntity(
        SECTION_INDEX,
        buildPositionResolver('#a', startOffset),
        buildPositionResolver('#a', endOffset),
    );
}

/** 甲乙丙。 */
function createFirstSentenceRange(): TextMarkRangeEntity {
    return createMarkRange(0, 4);
}

/** 丁戊己。 */
function createSecondSentenceRange(): TextMarkRangeEntity {
    return createMarkRange(4, 8);
}

/** 丁戊己。 asked for backwards: its end is before its start, so it collapses in the document. */
function createCollapsedRange(): TextMarkRangeEntity {
    return createMarkRange(8, 4);
}

/** A section document of [html], styled by [sheet], with text flowing, and an overlayer. */
function createContent(html: string = THREE_SENTENCES_HTML, sheet: FakeSheet = {}): FakeLoadedContent<FakeOverlayer> {
    return new FakeLoadedContent(layOut(html, sheet, FakeLayoutOptions.buildFlowingText()).doc, 0, new FakeOverlayer());
}

/** A section document foliate has not given an overlayer yet. */
function createContentWithoutOverlayer(): FakeLoadedContent<FakeOverlayer> {
    return new FakeLoadedContent(layOut(THREE_SENTENCES_HTML, {}, FakeLayoutOptions.buildFlowingText()).doc);
}

/** Runs [mark]'s draw function as foliate does, with the boxes of its range. */
function drawMark(mark: FakeOverlayerMark): Element {
    return mark.draw(mark.range.getClientRects(), mark.options);
}

/** The read-aloud marks [content]'s overlayer shows. */
function findReadAloudMarks(content: FakeLoadedContent<FakeOverlayer>): FakeOverlayerMark[] {
    return content.overlayer?.marks.filter((mark) => mark.key.startsWith(`${READ_ALOUD_LAYER_NAME}:`)) ?? [];
}

/** The text each read-aloud mark of [content] inverts, read under its drawing. */
function readMarkedTexts(content: FakeLoadedContent<FakeOverlayer>): string[] {
    return findReadAloudMarks(content)
        .map((mark) => readTextsUnderDrawing(content.doc, () => drawMark(mark)).join(''));
}

/** Paints [ranges] as the read-aloud layer of [content]. */
function paintReadAloudLayer(
    painter: TextMarkDrawingRepositoryImpl,
    ranges: readonly TextMarkRangeEntity[],
    content: FakeLoadedContent<FakeOverlayer>,
): void {
    painter.paintLayerInDocument(
        TextMarkLayerEnum.ReadAloud,
        TextMarkStyleEnum.Negative,
        ranges,
        content.doc,
        content.overlayer! as any,
    );
}

/** Erases the read-aloud layer, painted from [ranges], from [content]. */
function eraseReadAloudLayer(
    painter: TextMarkDrawingRepositoryImpl,
    ranges: readonly TextMarkRangeEntity[],
    content: FakeLoadedContent<FakeOverlayer>,
): void {
    painter.eraseLayerFromDocument(
        TextMarkLayerEnum.ReadAloud,
        ranges,
        content.doc,
        (content.overlayer ?? null) as any,
    );
}

/** Every element of [doc] that carries a class. */
function findClassedElements(doc: Document): Element[] {
    return Array.from(doc.querySelectorAll('[class]'));
}

/**
 * The attribute the element holding a text node the mark inverts gets: the
 * stylesheet draws its text in the theme's text colour with a stroke of the
 * page colour.
 */
const STROKE_ATTRIBUTE = 'data-ng-read-aloud-text';

/** [element] as a selector of its tag, its id and its classes, e.g. `p#a.book`. */
function describeElement(element: Element): string {
    const id = element.id === '' ? '' : `#${element.id}`;
    return `${element.localName}${id}${Array.from(element.classList, (name) => `.${name}`).join('')}`;
}

/** The elements of [content] that carry the stroke's attribute, described as {@link describeElement} does. */
function findStrokedElements(content: FakeLoadedContent<FakeOverlayer>): string[] {
    return Array.from(content.doc.querySelectorAll(`[${STROKE_ATTRIBUTE}]`), describeElement);
}

/**
 * The text of section [SECTION_INDEX] from character [startOffset] of the
 * text node [startText] to character [endOffset] of the text node [endText].
 */
function createTextSpanRange(
    startText: string,
    startOffset: number,
    endText: string,
    endOffset: number,
): TextMarkRangeEntity {
    function resolveStartInDocument(doc: Document): Range {
        const range = doc.createRange();
        range.setStart(buildTextNode(doc, startText), startOffset);
        return range;
    }
    function resolveEndInDocument(doc: Document): Range {
        const range = doc.createRange();
        range.setStart(buildTextNode(doc, endText), endOffset);
        return range;
    }
    return new TextMarkRangeEntity(SECTION_INDEX, resolveStartInDocument, resolveEndInDocument);
}

/** The whole element [id] of section [SECTION_INDEX], as the recorded voice marks one. */
function createElementMarkRange(id: string): TextMarkRangeEntity {
    function resolveBeforeElement(doc: Document): Range {
        const range = doc.createRange();
        range.setStartBefore(doc.getElementById(id)!);
        return range;
    }
    function resolveAfterElement(doc: Document): Range {
        const range = doc.createRange();
        range.setStartAfter(doc.getElementById(id)!);
        return range;
    }
    return new TextMarkRangeEntity(SECTION_INDEX, resolveBeforeElement, resolveAfterElement);
}

afterEach(() => {
    tearDownLayout();
});

describe('TextMarkDrawingRepositoryImpl', () => {
    it('names the read-aloud layer ng-read-aloud, the prefix of its overlayer keys', () => {
        expect(TextMarkLayerEnum.ReadAloud).toBe(READ_ALOUD_LAYER_NAME);
    });

    it('has one style, the negative', () => {
        expect(Object.keys(TextMarkStyleEnum).filter((key) => Number.isNaN(Number(key)))).toEqual(['Negative']);
    });

    describe('one way on every engine (Android and iPhone the same)', () => {
        it('with the CSS Custom Highlight API: the negative on the overlayer, '
            + 'and CSS.highlights untouched', () => {
            const content = createContent();
            const highlightMap = installHighlightApi(content.doc);

            paintReadAloudLayer(createPainter(), [createSecondSentenceRange()], content);

            expect(highlightMap.size).toBe(0);
            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
            const group = drawMark(findReadAloudMarks(content)[0]);
            expect([isFilledWhite(group), readBlendMode(group)]).toEqual([true, 'difference']);
        });

        it('without the API: the same negative, not foliate\'s highlight', () => {
            const content = createContent();
            installHighlightConstructorOnly(content.doc);

            paintReadAloudLayer(createPainter(), [createSecondSentenceRange()], content);

            const [mark] = findReadAloudMarks(content);
            expect(mark.draw).not.toBe(Overlayer.highlight);
            const group = drawMark(mark);
            expect([isFilledWhite(group), readBlendMode(group)]).toEqual([true, 'difference']);
            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
        });

        it('registers each range collapsed at its start, in a Range of the section\'s own window', () => {
            const content = createContent();

            paintReadAloudLayer(createPainter(), [createSecondSentenceRange()], content);

            // A Range of the section's own window.
            const { Range: SectionRange } = content.doc.defaultView as Window & typeof globalThis;
            const [mark] = findReadAloudMarks(content);
            expect(mark.range).toBeInstanceOf(SectionRange);
            expect(mark.range.collapsed).toBe(true);
            expect([mark.range.startContainer, mark.range.startOffset])
                .toEqual([content.doc.querySelector('#a')!.firstChild, 4]);
        });

        it('painting puts no class on any element; the stroke\'s attribute is on the '
            + 'element holding the sentence\'s text only, and the element beside it gets none', () => {
            const content = createContent('<p id="a">甲乙丙。丁戊己。庚辛。</p><div id="e"><p>壬癸。</p></div>');

            paintReadAloudLayer(createPainter(), [createSecondSentenceRange()], content);

            expect(findClassedElements(content.doc)).toEqual([]);
            expect(findStrokedElements(content)).toEqual(['p#a']);
        });
    });

    describe('an element the recorded voice reads', () => {
        it('its range in the negative style inverts the element\'s text only; no element '
            + 'gets a class, the elements holding its text get the stroke\'s attribute, and its rt none', () => {
            const content = createContent('<p id="a">甲乙丙。</p><div id="e"><p>丁戊。</p><p>己<ruby>庚<rt>こう</rt></ruby>。</p></div>');
            function resolveBeforeElement(doc: Document): Range {
                const range = doc.createRange();
                range.setStartBefore(doc.getElementById('e')!);
                return range;
            }
            function resolveAfterElement(doc: Document): Range {
                const range = doc.createRange();
                range.setStartAfter(doc.getElementById('e')!);
                return range;
            }

            paintReadAloudLayer(
                createPainter(),
                [new TextMarkRangeEntity(SECTION_INDEX, resolveBeforeElement, resolveAfterElement)],
                content,
            );

            expect(readMarkedTexts(content)).toEqual(['丁戊。己庚。']);
            expect(findClassedElements(content.doc)).toEqual([]);
            expect(findStrokedElements(content)).toEqual(['p', 'p', 'ruby']);
        });
    });

    describe('keys and ranges', () => {
        it('two ranges of a layer: two keys, one mark each; erasing leaves neither', () => {
            const content = createContent();
            const painter = createPainter();
            const ranges = [createFirstSentenceRange(), createSecondSentenceRange()];

            paintReadAloudLayer(painter, ranges, content);
            const keysPainted = findReadAloudMarks(content).map((mark) => mark.key);
            const textsPainted = readMarkedTexts(content);
            eraseReadAloudLayer(painter, ranges, content);

            expect(keysPainted).toEqual([`${READ_ALOUD_LAYER_NAME}:0`, `${READ_ALOUD_LAYER_NAME}:1`]);
            expect(textsPainted).toEqual(['甲乙丙。', '丁戊己。']);
            expect(findReadAloudMarks(content)).toEqual([]);
        });

        it('the same range painted twice: one key and one drawing on the page', () => {
            const content = createContent();
            const overlayer = new Overlayer();
            const painter = createPainter();

            for (let round = 0; round < 2; round += 1) {
                painter.paintLayerInDocument(
                    TextMarkLayerEnum.ReadAloud,
                    TextMarkStyleEnum.Negative,
                    [createSecondSentenceRange()],
                    content.doc,
                    overlayer,
                );
            }

            expect(overlayer.element.children).toHaveLength(1);
        });

        it('a range collapsed in the document is not registered and throws nothing; '
            + 'the layer\'s other ranges are painted', () => {
            const content = createContent();
            const ranges = [createFirstSentenceRange(), createCollapsedRange(), createSecondSentenceRange()];

            expect(() => paintReadAloudLayer(createPainter(), ranges, content)).not.toThrow();

            expect(findReadAloudMarks(content)).toHaveLength(2);
            expect(readMarkedTexts(content)).toEqual(['甲乙丙。', '丁戊己。']);
        });

        it('only a collapsed range: nothing registered, no error, and the frame keeps no background', () => {
            const content = createContent();

            expect(() => paintReadAloudLayer(createPainter(), [createCollapsedRange()], content)).not.toThrow();

            expect(findReadAloudMarks(content)).toEqual([]);
            const frame = content.doc.defaultView!.frameElement as HTMLElement;
            expect(frame.style.getPropertyValue('background-color')).toBe('');
        });
    });

    describe('erasing', () => {
        it('the next sentence: the old sentence\'s mark is gone and only the new one shows', () => {
            const content = createContent();
            const painter = createPainter();
            paintReadAloudLayer(painter, [createFirstSentenceRange()], content);

            eraseReadAloudLayer(painter, [createFirstSentenceRange()], content);
            paintReadAloudLayer(painter, [createSecondSentenceRange()], content);

            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
        });

        it('stopping: every key of the layer is gone from the overlayer', () => {
            const content = createContent();
            const painter = createPainter();
            const ranges = [createFirstSentenceRange(), createSecondSentenceRange()];
            paintReadAloudLayer(painter, ranges, content);

            eraseReadAloudLayer(painter, ranges, content);

            expect(content.overlayer!.marks).toEqual([]);
        });

        it('a reader highlight over the same text keeps its mark, and no other key is touched', () => {
            const content = createContent();
            const annotationRange = content.doc.createRange();
            annotationRange.selectNodeContents(content.doc.querySelector('#a')!.firstChild!);
            content.overlayer!.add('annotation', annotationRange, Overlayer.highlight, { color: 'yellow' });
            content.overlayer!.add('search:0', annotationRange, Overlayer.underline, { color: 'red' });
            const painter = createPainter();
            paintReadAloudLayer(painter, [createSecondSentenceRange()], content);

            eraseReadAloudLayer(painter, [createSecondSentenceRange()], content);

            expect(content.overlayer!.marks.map((mark) => mark.key)).toEqual(['annotation', 'search:0']);
            expect(content.overlayer!.marks[0].range).toBe(annotationRange);
        });

        it('erasing a document never painted, or with no overlayer: nothing happens, no error', () => {
            const content = createContent();
            content.overlayer!.add('annotation', content.doc.createRange(), Overlayer.highlight, { color: 'yellow' });
            const bare = createContentWithoutOverlayer();
            const painter = createPainter();

            expect(() => eraseReadAloudLayer(painter, [createSecondSentenceRange()], content)).not.toThrow();
            expect(() => eraseReadAloudLayer(painter, [createSecondSentenceRange()], bare)).not.toThrow();

            expect(content.overlayer!.marks.map((mark) => mark.key)).toEqual(['annotation']);
            expect(findClassedElements(bare.doc)).toEqual([]);
        });
    });

    // The WebView is transparent, so the negative has a page to invert only
    // where the frame paints the page colour; a frame with no mark keeps no
    // background, so a theme change shows no seam.
    describe('the background of the frame the document is shown in', () => {
        /** What the frame's background reads while a mark is drawn in its document. */
        const PAGE_COLOUR_BACKGROUND = 'var(--reader-page-color)';

        /** The inline background colour of the frame [content]'s document is shown in. */
        function readFrameBackground(content: FakeLoadedContent<FakeOverlayer>): string {
            return (content.doc.defaultView!.frameElement as HTMLElement).style.getPropertyValue('background-color');
        }

        it('painting a range: the frame reads the page colour, and foliate\'s #background beside '
            + 'the frame stays as the book set it', () => {
            const content = createContent();
            const background = document.createElement('div');
            background.id = 'background';
            background.style.background = 'rgb(51, 102, 153)';
            (content.doc.defaultView!.frameElement as HTMLElement).before(background);

            paintReadAloudLayer(createPainter(), [createSecondSentenceRange()], content);

            expect(readFrameBackground(content)).toBe(PAGE_COLOUR_BACKGROUND);
            expect(background.style.background).toBe('rgb(51, 102, 153)');
            expect(content.doc.documentElement.style.getPropertyValue('--reader-page-color')).toBe('');
        });

        it('erasing the layer takes the frame\'s background off', () => {
            const content = createContent();
            const painter = createPainter();
            paintReadAloudLayer(painter, [createSecondSentenceRange()], content);

            eraseReadAloudLayer(painter, [createSecondSentenceRange()], content);

            expect(readFrameBackground(content)).toBe('');
        });

        it('the next sentence painted after the last was erased: the frame reads the page '
            + 'colour again', () => {
            const content = createContent();
            const painter = createPainter();
            paintReadAloudLayer(painter, [createFirstSentenceRange()], content);

            eraseReadAloudLayer(painter, [createFirstSentenceRange()], content);
            paintReadAloudLayer(painter, [createSecondSentenceRange()], content);

            expect(readFrameBackground(content)).toBe(PAGE_COLOUR_BACKGROUND);
        });

        it('a reader highlight left on the overlayer after erasing keeps no background', () => {
            const content = createContent();
            const annotationRange = content.doc.createRange();
            annotationRange.selectNodeContents(content.doc.querySelector('#a')!.firstChild!);
            content.overlayer!.add('annotation', annotationRange, Overlayer.highlight, { color: 'yellow' });
            const painter = createPainter();
            paintReadAloudLayer(painter, [createSecondSentenceRange()], content);

            eraseReadAloudLayer(painter, [createSecondSentenceRange()], content);

            expect(content.overlayer!.marks.map((mark) => mark.key)).toEqual(['annotation']);
            expect(readFrameBackground(content)).toBe('');
        });

        it('a document never painted: no background after erasing', () => {
            const neverPainted = createContent();

            eraseReadAloudLayer(createPainter(), [createSecondSentenceRange()], neverPainted);

            expect(readFrameBackground(neverPainted)).toBe('');
        });

        it('a range with no box yet (display: none): still registered, and the frame reads the '
            + 'page colour, so the mark a relayout draws inverts the page', () => {
            const content = new FakeLoadedContent(layOut('<p id="a" class="gone">甲乙丙。丁戊己。庚辛。</p>', { gone: new FakeStyle({ display: 'none' }) }, FakeLayoutOptions.buildFlowingText()).doc, 0, new FakeOverlayer());

            paintReadAloudLayer(createPainter(), [createSecondSentenceRange()], content);

            expect(findReadAloudMarks(content)).toHaveLength(1);
            expect(readMarkedTexts(content)).toEqual(['']);
            expect(readFrameBackground(content)).toBe(PAGE_COLOUR_BACKGROUND);
        });
    });

    // while a sentence is read, the text of the
    // passage holding it is the theme's text colour with a stroke of the page
    // colour around it, the sentences not read yet included, and goes back as
    // it was once read. The element holding each text node the mark inverts
    // carries the attribute the stylesheet draws that from, not a class: a book
    // may write its own `class` attribute, empty included, and erasing must
    // leave it as written. No inline style is written, so the book's own is
    // never touched.
    describe('the stroke attribute on the elements holding the marked text', () => {
        it('the element holding the sentence\'s text gets the attribute, and so does an <em> '
            + 'inside it; a paragraph the sentence is not in gets none', () => {
            const content = createContent('<p id="a">甲乙<em>丙</em>。丁戊己。</p><p id="b">庚辛。</p>');

            paintReadAloudLayer(createPainter(), [createTextSpanRange('甲乙', 0, '。丁戊己。', 1)], content);

            expect(findStrokedElements(content)).toEqual(['p#a', 'em']);
        });

        it('a sentence not read yet in the same paragraph is stroked with it, '
            + 'and not inverted', () => {
            const content = createContent();

            paintReadAloudLayer(createPainter(), [createFirstSentenceRange()], content);

            expect(findStrokedElements(content)).toEqual(['p#a']);
            expect(readMarkedTexts(content)).toEqual(['甲乙丙。']);
        });

        it('text straight under a <div> beside an <h3>: the <div> holding it gets the attribute, '
            + 'the heading none', () => {
            const content = createContent('<div id="d"><h3>標題</h3>內文<br/>內文</div>');
            // The first 內文, the text straight under the <div> after the heading.
            function resolveStart(doc: Document): Range {
                const range = doc.createRange();
                range.setStart(doc.getElementById('d')!.childNodes[1], 0);
                return range;
            }
            function resolveEnd(doc: Document): Range {
                const range = doc.createRange();
                range.setStart(doc.getElementById('d')!.childNodes[1], 2);
                return range;
            }

            paintReadAloudLayer(createPainter(), [new TextMarkRangeEntity(SECTION_INDEX, resolveStart, resolveEnd)], content);

            expect(findStrokedElements(content)).toEqual(['div#d']);
        });

        it('a ruby sentence: the ruby and the paragraph holding the base get the attribute; '
            + 'rt, rp and rtc none, and rb its own', () => {
            const content = createContent(
                '<p id="a"><ruby id="r">漢<rp>(</rp><rt>かん</rt><rp>)</rp></ruby>字。'
                + '<ruby id="s"><rb>山</rb><rtc>やま</rtc></ruby></p>',
            );

            paintReadAloudLayer(createPainter(), [createElementMarkRange('a')], content);

            expect(findStrokedElements(content)).toEqual([
                'p#a',
                'ruby#r',
                'rb',
            ]);
            expect(content.doc.querySelectorAll(`rt[${STROKE_ATTRIBUTE}], rp[${STROKE_ATTRIBUTE}], rtc[${STROKE_ATTRIBUTE}]`))
                .toHaveLength(0);
        });

        // An inline svg is a picture: its <text> is drawn by the picture, not
        // read, and is no text of the sentence.
        it('an inline svg holding <text> inside the sentence: its <text> gets no attribute; '
            + 'the elements holding the text before and after it do', () => {
            const content = createContent(
                '<p id="a"><span id="before">甲</span><svg><text id="t">AB</text></svg><span id="after">乙。</span></p>',
            );

            paintReadAloudLayer(createPainter(), [createTextSpanRange('甲', 0, '乙。', 2)], content);

            expect(findStrokedElements(content)).toEqual(['span#before', 'span#after']);
            expect(content.doc.querySelectorAll(`svg [${STROKE_ATTRIBUTE}], svg[${STROKE_ATTRIBUTE}]`)).toHaveLength(0);
        });

        it('a span inside an rt gets no attribute; the base\'s ruby does', () => {
            const content = createContent('<p id="a"><ruby id="r">漢<rt><span>かん</span></rt></ruby></p>');

            paintReadAloudLayer(createPainter(), [createElementMarkRange('a')], content);

            expect(findStrokedElements(content)).toEqual(['ruby#r']);
        });

        it('an element whose text the book made fully transparent gets no attribute, nor '
            + 'does a child that inherits the transparency; a half-transparent one does', () => {
            const content = createContent(
                '<p id="a">甲<span class="clearText">乙<b>丙</b></span><span class="faintText">丁</span>。</p>',
                { clearText: new FakeStyle({ color: 'rgba(0, 0, 0, 0)' }), faintText: new FakeStyle({ color: 'rgba(0, 0, 0, 0.5)' }) },
            );

            paintReadAloudLayer(createPainter(), [createElementMarkRange('a')], content);

            expect(findStrokedElements(content)).toEqual(['p#a', 'span.faintText']);
        });

        // The text is fully transparent whatever its red, green and blue are: the
        // one test of that, shared with the reader's own, goes by the alpha.
        it.each([
            ['rgba(0, 0, 0, 0)', false],
            ['rgba(200, 0, 0, 0)', false],
            ['rgba(0, 0, 0, 0.5)', true],
            ['rgb(0, 0, 0)', true],
            // Only a colour that is rgba from its start to its alpha 0 at its end is transparent.
            ['rgba(0,0,0,0)', false],
            ['xrgba(0, 0, 0, 0)', true],
            ['rgba(0, 0, 0, 0) x', true],
        ])('text the book coloured %s: the stroke is on its element: %s', (color, isStroked) => {
            const content = createContent(
                '<p id="a">甲<span class="tinted">乙</span>丙。</p>',
                { tinted: new FakeStyle({ color }) },
            );

            paintReadAloudLayer(createPainter(), [createElementMarkRange('a')], content);

            expect(findStrokedElements(content)).toEqual(isStroked ? ['p#a', 'span.tinted'] : ['p#a']);
        });

        it('transparent text is still inverted: its place in the sentence has a box', () => {
            const content = createContent(
                '<p id="a">甲<span class="clearText">乙</span>丙。</p>',
                { clearText: new FakeStyle({ color: 'rgba(0, 0, 0, 0)' }) },
            );

            paintReadAloudLayer(createPainter(), [createElementMarkRange('a')], content);

            expect(readMarkedTexts(content)).toEqual(['甲乙丙。']);
            expect(findStrokedElements(content)).toEqual(['p#a']);
        });

        it('erasing takes the attribute off every element it was put on; the book\'s own classes '
            + 'and inline styles are as they were, while painted and after', () => {
            const content = createContent(
                '<p id="a" class="book" style="color: rgb(200, 0, 0)">甲乙<em style="paint-order: normal">丙</em>。</p>',
            );
            const paragraph = content.doc.getElementById('a')!;
            const emphasis = content.doc.querySelector('em')!;
            const inlineStylesBefore = [paragraph.getAttribute('style'), emphasis.getAttribute('style')];
            const painter = createPainter();
            const range = createElementMarkRange('a');

            paintReadAloudLayer(painter, [range], content);
            const strokedWhilePainted = findStrokedElements(content);
            const inlineStylesWhilePainted = [paragraph.getAttribute('style'), emphasis.getAttribute('style')];
            eraseReadAloudLayer(painter, [range], content);

            expect(strokedWhilePainted).toEqual(['p#a.book', 'em']);
            expect(inlineStylesWhilePainted).toEqual(inlineStylesBefore);
            expect(findStrokedElements(content)).toEqual([]);
            expect(findClassedElements(content.doc).map(describeElement)).toEqual(['p#a.book']);
            expect([paragraph.getAttribute('style'), emphasis.getAttribute('style')]).toEqual(inlineStylesBefore);
            expect(emphasis.hasAttribute('class')).toBe(false);
        });

        // A book may write an empty `class` attribute; whether the element has one
        // is the book's, so painting and erasing leave it exactly as written.
        it('an element the book wrote class="" on has class="" after the mark is painted and '
            + 'erased, and one with no class attribute has none', () => {
            const content = createContent('<p id="a" class="">甲乙<em id="e">丙</em>。</p>');
            const paragraph = content.doc.getElementById('a')!;
            const emphasis = content.doc.getElementById('e')!;
            const painter = createPainter();
            const range = createElementMarkRange('a');

            paintReadAloudLayer(painter, [range], content);
            const classWhilePainted = [paragraph.getAttribute('class'), emphasis.getAttribute('class')];
            eraseReadAloudLayer(painter, [range], content);

            expect(classWhilePainted).toEqual(['', null]);
            expect(paragraph.getAttribute('class')).toBe('');
            expect(emphasis.hasAttribute('class')).toBe(false);
            expect(findStrokedElements(content)).toEqual([]);
        });

        it('the mark moving to the next paragraph: the attribute leaves the old one and '
            + 'comes to the new one', () => {
            const content = createContent('<p id="a">甲乙丙。</p><p id="b">丁戊己。</p>');
            const painter = createPainter();
            paintReadAloudLayer(painter, [createElementMarkRange('a')], content);

            eraseReadAloudLayer(painter, [createElementMarkRange('a')], content);
            paintReadAloudLayer(painter, [createElementMarkRange('b')], content);

            expect(findStrokedElements(content)).toEqual(['p#b']);
        });

        it('the same range painted twice: the attribute is on the element once, '
            + 'and one erase takes it off', () => {
            const content = createContent();
            const painter = createPainter();
            paintReadAloudLayer(painter, [createSecondSentenceRange()], content);
            paintReadAloudLayer(painter, [createSecondSentenceRange()], content);
            const strokedWhilePainted = findStrokedElements(content);

            eraseReadAloudLayer(painter, [createSecondSentenceRange()], content);

            expect(strokedWhilePainted).toEqual(['p#a']);
            expect(content.doc.getElementById('a')!.hasAttribute(STROKE_ATTRIBUTE)).toBe(false);
            expect(findStrokedElements(content)).toEqual([]);
        });

        it('only a collapsed range: no element gets the attribute or a class', () => {
            const content = createContent();

            paintReadAloudLayer(createPainter(), [createCollapsedRange()], content);

            expect(findClassedElements(content.doc)).toEqual([]);
            expect(findStrokedElements(content)).toEqual([]);
        });

        it('erasing a document never painted leaves the book\'s classes as they were, and the '
            + 'attribute on another document painted with the same range', () => {
            const painted = createContent();
            const neverPainted = createContent('<p id="a" class="book">甲乙丙。丁戊己。庚辛。</p>');
            const painter = createPainter();
            paintReadAloudLayer(painter, [createSecondSentenceRange()], painted);

            eraseReadAloudLayer(painter, [createSecondSentenceRange()], neverPainted);

            expect(findClassedElements(neverPainted.doc).map(describeElement)).toEqual(['p#a.book']);
            expect(findStrokedElements(painted)).toEqual(['p#a']);
        });
    });

    describe('a document with no overlayer yet', () => {
        function canPaintContent(content: FakeLoadedContent<FakeOverlayer>): boolean {
            return createPainter().canPaintInDocument((content.overlayer ?? null) as any);
        }

        it('cannot be painted, with or without the CSS Custom Highlight API', () => {
            const withApi = createContentWithoutOverlayer();
            installHighlightApi(withApi.doc);

            expect([createContentWithoutOverlayer(), withApi].map(canPaintContent)).toEqual([false, false]);
        });

        it('a document with an overlayer can be painted, with or without the API', () => {
            const withApi = createContent();
            installHighlightApi(withApi.doc);

            expect([createContent(), withApi].map(canPaintContent)).toEqual([true, true]);
        });

    });

    describe('on foliate\'s own overlayer', () => {
        it('a tap anywhere on the marked sentence hits no read-aloud key, '
            + 'and hits the reader\'s highlight under it, so its menu opens', () => {
            const content = createContent();
            const overlayer = new Overlayer();
            const annotationRange = content.doc.createRange();
            annotationRange.selectNodeContents(content.doc.querySelector('#a')!.firstChild!);
            overlayer.add('annotation', annotationRange, Overlayer.highlight, { color: 'yellow' });
            createPainter().paintLayerInDocument(
                TextMarkLayerEnum.ReadAloud,
                TextMarkStyleEnum.Negative,
                [createSecondSentenceRange()],
                content.doc,
                overlayer,
            );

            // 丁戊己。 is characters 4 to 8 of line 0: x 40 to 80, y 0 to 10.
            const points = [40, 45, 55, 65, 79.9].map((x) => ({ x, y: 5 }));

            expect(points.map((point) => overlayer.hitTest(point)[0])).toEqual(points.map(() => 'annotation'));
        });

        it('with no other mark, a tap on the marked sentence hits nothing', () => {
            const content = createContent();
            const overlayer = new Overlayer();
            createPainter().paintLayerInDocument(
                TextMarkLayerEnum.ReadAloud,
                TextMarkStyleEnum.Negative,
                [createSecondSentenceRange()],
                content.doc,
                overlayer,
            );

            expect([40, 60, 79].map((x) => overlayer.hitTest({ x, y: 5 }))).toEqual([[], [], []]);
        });

        it('a reader highlight added before the mark sits under it, one added after sits over it', () => {
            const content = createContent();
            const overlayer = new Overlayer();
            const annotationRange = content.doc.createRange();
            annotationRange.selectNodeContents(content.doc.querySelector('#a')!.firstChild!);
            overlayer.add('before', annotationRange, Overlayer.highlight, { color: 'yellow' });

            createPainter().paintLayerInDocument(
                TextMarkLayerEnum.ReadAloud,
                TextMarkStyleEnum.Negative,
                [createSecondSentenceRange()],
                content.doc,
                overlayer,
            );
            overlayer.add('after', annotationRange, Overlayer.highlight, { color: 'yellow' });

            // foliate's highlight leaves its colour on the group; the mark's group is the white one.
            const order = Array.from(overlayer.element.children)
                .map((group) => (isFilledWhite(group) ? 'mark' : group.getAttribute('fill')));
            expect(order).toEqual(['yellow', 'mark', 'yellow']);
        });
    });
});
