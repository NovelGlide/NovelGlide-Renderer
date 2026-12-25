import type { TextMarkReadingAidAreasEntity } from '@src/features/text-mark/domain/entities/TextMarkReadingAidAreasEntity';
import { Overlayer } from '@foliate/overlayer.js';

import { buildTextMarkDrawingRepository } from '../../../../support/TextMarkParts';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { TextMarkLayerEnum } from '@src/features/text-mark/domain/entities/TextMarkLayerEnum';
import { TextMarkRangeEntity, type TextMarkPositionResolver } from '@src/features/text-mark/domain/entities/TextMarkRangeEntity';
import { TextMarkStyleEnum } from '@src/features/text-mark/domain/entities/TextMarkStyleEnum';
import { installHighlightApi, installHighlightConstructorOnly } from '../../../../support/FakeHighlightApi';
import { layOut, tearDownLayout, type FakeSheet, FakeStyle, FakeBox, FakeLayoutOptions } from '../../../../support/FakeLayout';
import { FakeOverlayer } from '../../../../support/FakeOverlayer';
import { type FakeOverlayerMark } from '../../../../support/FakeOverlayerMark';
import { isFilledWhite, readBlendMode, readTextsUnderDrawing } from '../../../../support/NegativeDrawing';
import { FakeReadingAidService } from '../../../../support/FakeReadingAidService';

/**
 * `TextMarkDrawingRepositoryImpl` (`src/features/text-mark/data/repositories/TextMarkDrawingRepositoryImpl.ts`) painting one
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
 * Painting puts no class on the book's elements. The only thing it changes on
 * them is the background of the blocks the marked text sits in
 * (`TextMarkBackingDataSource`), an inline style erasing takes off again.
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
    private readonly _repository = buildTextMarkDrawingRepository();

    constructor(private readonly _readingAidAreas: TextMarkReadingAidAreasEntity) {}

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
        style: TextMarkStyleEnum,
        ranges: readonly TextMarkRangeEntity[],
        doc: Document,
        overlayer: Overlayer | undefined,
    ): void {
        this._repository.eraseLayerFromDocument(layer, style, ranges, doc, overlayer);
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
    const { doc } = layOut(html, sheet, FakeLayoutOptions.buildFlowingText());
    doc.documentElement.style.setProperty('--reader-page-color', 'rgba(255.0, 255.0, 255.0, 1.0)');
    return new FakeLoadedContent(doc, 0, new FakeOverlayer());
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
    painter: TextMarkPainter,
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
    painter: TextMarkPainter,
    ranges: readonly TextMarkRangeEntity[],
    content: FakeLoadedContent<FakeOverlayer>,
): void {
    painter.eraseLayerFromDocument(
        TextMarkLayerEnum.ReadAloud,
        TextMarkStyleEnum.Negative,
        ranges,
        content.doc,
        content.overlayer as any,
    );
}

/** Every element of [doc] that carries a class. */
function findClassedElements(doc: Document): Element[] {
    return Array.from(doc.querySelectorAll('[class]'));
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

    it('an outline is drawn as frames, with no page colour behind the frame element, and erased again', () => {
        const painter = createPainter();
        const content = createContent();
        const overlayer = content.overlayer!;
        const frameStyle = (content.doc.defaultView!.frameElement as HTMLElement).style;

        painter.paintLayerInDocument(TextMarkLayerEnum.PickedHighlight, TextMarkStyleEnum.Outline, [createFirstSentenceRange()], content.doc, overlayer as any);

        expect(overlayer.marks.map(({ key }) => key)).toEqual(['ng-picked-highlight:0']);
        const frames = drawMark(overlayer.marks[0]);
        expect(frames.querySelectorAll('rect')).toHaveLength(1);
        expect(frames.querySelector('path')).toBeNull();
        expect(frameStyle.getPropertyValue('background-color')).toBe('');

        painter.eraseLayerFromDocument(TextMarkLayerEnum.PickedHighlight, TextMarkStyleEnum.Outline, [createFirstSentenceRange()], content.doc, overlayer as any);
        expect(overlayer.marks).toEqual([]);
    });

    it('erasing an outline leaves the page colour a negative in the same document needs', () => {
        const painter = createPainter();
        const content = createContent();
        const frameStyle = (content.doc.defaultView!.frameElement as HTMLElement).style;
        painter.paintLayerInDocument(TextMarkLayerEnum.ReadAloud, TextMarkStyleEnum.Negative, [createFirstSentenceRange()], content.doc, content.overlayer as any);
        painter.paintLayerInDocument(TextMarkLayerEnum.PickedHighlight, TextMarkStyleEnum.Outline, [createSecondSentenceRange()], content.doc, content.overlayer as any);

        painter.eraseLayerFromDocument(TextMarkLayerEnum.PickedHighlight, TextMarkStyleEnum.Outline, [createSecondSentenceRange()], content.doc, content.overlayer as any);

        expect(frameStyle.getPropertyValue('background-color')).toBe('var(--reader-page-color)');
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

        it('painting puts no class on any element', () => {
            const content = createContent('<p id="a">甲乙丙。丁戊己。庚辛。</p><div id="e"><p>壬癸。</p></div>');

            paintReadAloudLayer(createPainter(), [createSecondSentenceRange()], content);

            expect(findClassedElements(content.doc)).toEqual([]);
        });
    });

    describe('an element the recorded voice reads', () => {
        it('its range in the negative style inverts the element\'s text only; no element '
            + 'gets a class', () => {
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
            content.doc.documentElement.style.removeProperty('--reader-page-color');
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

    // The colour behind the marked text is `TextMarkBackingDataSource`'s, which has
    // its own tests; here, when it is painted and taken off.
    describe('the colour behind the marked text', () => {
        /** One paragraph whose box holds its text, on a picture. */
        const PICTURE_SHEET = {
            picture: new FakeStyle({ box: new FakeBox(400, 40), backgroundImage: 'url("sky.png")' }),
        };

        /** A paragraph on a picture, and one after it. */
        function createPictureContent(): FakeLoadedContent<FakeOverlayer> {
            return createContent('<p id="a" class="picture">甲乙丙。丁戊己。</p><p id="b" class="picture">庚辛。</p>', PICTURE_SHEET);
        }

        /** The ids of the elements of [content] painted behind. */
        function findBackedIds(content: FakeLoadedContent<FakeOverlayer>): string[] {
            return Array.from(content.doc.querySelectorAll<HTMLElement>('[style*="linear-gradient"]'), ({ id }) => id);
        }

        it('is painted with the drawing in the paragraph holding the sentence, and taken off with the layer', () => {
            const content = createPictureContent();
            const painter = createPainter();
            const ranges = [createFirstSentenceRange()];
            paintReadAloudLayer(painter, ranges, content);
            findReadAloudMarks(content).forEach(drawMark);
            const idsWhilePainted = findBackedIds(content);

            eraseReadAloudLayer(painter, ranges, content);

            expect(idsWhilePainted).toEqual(['a']);
            expect(findBackedIds(content)).toEqual([]);
            expect(content.doc.getElementById('a')!.hasAttribute('style')).toBe(false);
        });

        it('its margins are filled over the negative', () => {
            const content = createPictureContent();
            paintReadAloudLayer(createPainter(), [createFirstSentenceRange()], content);

            const [group] = findReadAloudMarks(content).map(drawMark);

            expect(Array.from(group.children, ({ localName }) => localName)).toEqual(['g', 'path']);
            expect(group.lastElementChild!.getAttribute('fill')).toBe('rgb(0, 0, 0)');
        });

        it('two ranges of one paragraph: both are painted, and both taken off', () => {
            const content = createPictureContent();
            const painter = createPainter();
            const ranges = [createFirstSentenceRange(), createSecondSentenceRange()];
            paintReadAloudLayer(painter, ranges, content);
            findReadAloudMarks(content).forEach(drawMark);
            const image = content.doc.getElementById('a')!.style.backgroundImage;

            eraseReadAloudLayer(painter, ranges, content);

            expect(image.match(/linear-gradient/g)).toHaveLength(2);
            expect(findBackedIds(content)).toEqual([]);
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
