import { FakeCfiReaderRepository } from '../../../../support/FakeCfiReaderRepository';
import type { View } from '@foliate/view.js';

import { HighlightDocumentRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightDocumentRepositoryImpl';
import { HighlightEntity } from '@src/features/highlight/domain/entities/HighlightEntity';
import type { HighlightAnnotationListener } from '@src/features/highlight/domain/repositories/HighlightAnnotationListener';
import { FakeAnnotationView } from '../../../../support/FakeAnnotationView';

const CFI = 'epubcfi(/6/4!/4/2/1:0)';
const END_CFI = 'epubcfi(/6/4!/4/2/1:9)';

/** A section document in a frame, so it has a selection of its own, holding [html]. */
function buildFrameDocument(html: string): Document {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const doc = frame.contentDocument as Document;
    doc.body.innerHTML = html;
    return doc;
}

/** Gives every range of [doc] the boxes [measure] answers; jsdom lays nothing out. */
function layOutRanges(doc: Document, measure: (range: Range) => DOMRect[]): void {
    const view = doc.defaultView as Window & typeof globalThis;
    view.Range.prototype.getClientRects = function getClientRects(this: Range) {
        return measure(this) as never;
    };
}

/** A listener that draws [highlight] for every annotation. */
function buildListener(highlight: HighlightEntity | null): HighlightAnnotationListener {
    return {
        onSectionOverlayCreated: jest.fn(),
        findHighlightToDraw: jest.fn(() => highlight),
    };
}

describe('HighlightDocumentRepositoryImpl', () => {
    const repository = new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never);

    afterEach(() => {
        document.body.replaceChildren();
    });

    describe('readSelection', () => {
        it('a selection across two nodes: its text, and a collapsed range at each of its ends', () => {
            const doc = buildFrameDocument('<p>甲乙<b>丙丁</b></p>');
            const first = doc.querySelector('p')!.firstChild as Text;
            const second = doc.querySelector('b')!.firstChild as Text;
            const range = doc.createRange();
            range.setStart(first, 1);
            range.setEnd(second, 1);
            doc.getSelection()!.addRange(range);

            const selection = repository.readSelection(doc)!;

            expect(selection.text).toBe('乙丙');
            expect([selection.start.startContainer, selection.start.startOffset]).toEqual([first, 1]);
            expect(selection.start.collapsed).toBe(true);
            expect([selection.end.startContainer, selection.end.startOffset]).toEqual([second, 1]);
            expect(selection.end.collapsed).toBe(true);
        });

        it('the selection the reader made is left as it was', () => {
            const doc = buildFrameDocument('<p>甲乙丙</p>');
            doc.getSelection()!.selectAllChildren(doc.body);

            repository.readSelection(doc);

            expect(doc.getSelection()!.isCollapsed).toBe(false);
            expect(doc.getSelection()!.toString()).toBe('甲乙丙');
        });

        it('no selection, a collapsed one, or one holding no range is none', () => {
            const doc = buildFrameDocument('<p>甲乙丙</p>');
            expect(repository.readSelection(doc)).toBeNull();

            doc.getSelection()!.collapse(doc.querySelector('p')!.firstChild, 1);
            expect(repository.readSelection(doc)).toBeNull();

            // A selection an engine reports as not collapsed while it holds no range.
            const empty = { getSelection: () => ({ isCollapsed: false, rangeCount: 0 }) } as unknown as Document;
            expect(repository.readSelection(empty)).toBeNull();

            expect(repository.readSelection(document.implementation.createHTMLDocument(''))).toBeNull();
        });
    });

    it('clearSelection takes the selection away', () => {
        const doc = buildFrameDocument('<p>甲乙丙</p>');
        doc.getSelection()!.selectAllChildren(doc.body);

        repository.clearSelection(doc);

        expect(doc.getSelection()!.rangeCount).toBe(0);
    });

    describe('drawing an annotation foliate asks for', () => {
        const highlight = new HighlightEntity('h-1', CFI, END_CFI, '#ff0', 'underline');

        /** Has [view] ask for the annotation keyed [CFI] in [doc] over [range]; returns its `draw`. */
        function askToDraw(view: FakeAnnotationView, doc: Document | null, range: Range | null): jest.Mock {
            const draw = jest.fn();
            view.dispatchEvent(new CustomEvent('draw-annotation', {
                detail: { draw, annotation: { value: CFI }, doc, range },
            }));
            return draw;
        }

        it('an annotation that is no highlight any more is not drawn, and nothing is thrown', () => {
            const view = new FakeAnnotationView();
            // Called directly: an exception in a dispatched listener is swallowed.
            const add = jest.spyOn(view, 'addEventListener');
            repository.listenAnnotations(view as unknown as View, buildListener(null));
            const [, handler] = add.mock.calls.find(([type]) => type === 'draw-annotation')!;
            const draw = jest.fn();

            expect(() => (handler as (e: Event) => void)(new CustomEvent('draw-annotation', {
                detail: { draw, annotation: { value: CFI }, doc: null, range: null },
            }))).not.toThrow();
            expect(draw).not.toHaveBeenCalled();
            expect(view.resolveCFI).not.toHaveBeenCalled();
        });

        it('a highlight reaching past its start node is drawn to its end CFI', () => {
            const doc = buildFrameDocument('<p>甲乙<b>丙丁</b></p>');
            const first = doc.querySelector('p')!.firstChild as Text;
            const second = doc.querySelector('b')!.firstChild as Text;
            const end = doc.createRange();
            end.setStart(second, 2);
            const anchor = jest.fn(() => end);
            const view = new FakeAnnotationView({ anchor });
            repository.listenAnnotations(view as unknown as View, buildListener(highlight));
            const range = doc.createRange();
            range.setStart(first, 0);
            range.setEnd(first, 1);

            const draw = askToDraw(view, doc, range);

            expect(view.resolveCFI).toHaveBeenCalledWith(END_CFI);
            expect(anchor).toHaveBeenCalledWith(doc);
            expect([range.endContainer, range.endOffset]).toEqual([second, 2]);
            expect(draw).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({ color: '#ff0' }));
        });

        it.each([
            ['underline', '28'],
            ['strikethrough', '20'],
        ])('in vertical text %s runs down the column, not across it', (style, x) => {
            const doc = buildFrameDocument('<p>甲乙</p>');
            const view = new FakeAnnotationView(null);
            const vertical = new HighlightEntity('h-1', CFI, END_CFI, '#ff0', style);
            repository.listenAnnotations(view as unknown as View, buildListener(vertical));
            // jsdom doesn't know writing-mode.
            jest.spyOn(doc.defaultView!, 'getComputedStyle')
                .mockReturnValue({ writingMode: 'vertical-rl' } as CSSStyleDeclaration);

            layOutRanges(doc, () => [new DOMRect(10, 5, 20, 200)]);

            const [drawFn, options] = askToDraw(view, doc, doc.createRange()).mock.calls[0];
            const line = drawFn([], options).querySelector('rect');

            expect(line.getAttribute('x')).toBe(x);
            expect(line.getAttribute('height')).toBe('200');
            expect(line.getAttribute('width')).toBe('2');
        });

        // The left edge of the text is 10, the right one 30.
        it.each([
            ['Chinese by the file', 'zh-Hant', 'ja', 'vertical-rl', 10],
            ['Chinese by the book, where the file says nothing', '', ['zh-TW', 'en'], 'vertical-rl', 10],
            ['Japanese by the file', 'ja', 'zh', 'vertical-rl', 28],
            ['no language at all', '', undefined, 'vertical-rl', 28],
        ])('an underline beside vertical text: %s', (_, fileLanguage, bookLanguage, writingMode, x) => {
            const line = drawLine('underline', fileLanguage, bookLanguage, writingMode);

            expect(line.querySelector('rect')!.getAttribute('x')).toBe(String(x));
            expect(line.querySelector('rect')!.getAttribute('height')).toBe('200');
        });

        it('a squiggly line beside vertical Chinese starts 3 px inside the left edge and goes out to it', () => {
            const line = drawLine('squiggly', 'zh', undefined, 'vertical-rl');

            expect(line.querySelector('path')!.getAttribute('d')).toMatch(/^M13 5l-3 /);
        });

        it('a strikethrough of vertical Chinese stays in the middle, and an underline across at the bottom', () => {
            expect(drawLine('strikethrough', 'zh', undefined, 'vertical-rl')
                .querySelector('rect')!.getAttribute('x')).toBe('20');
            const underline = drawLine('underline', 'zh', undefined, 'horizontal-tb').querySelector('rect')!;
            expect(underline.getAttribute('y')).toBe('203');
            expect(underline.getAttribute('width')).toBe('20');
        });

        it('a book with no metadata has no language: the line stays on the right', () => {
            const doc = buildLanguageDocument('');
            const view = Object.assign(new FakeAnnotationView(null), { book: {} });

            const line = drawLineIn(doc, view, 'underline');

            expect(line.querySelector('rect')!.getAttribute('x')).toBe('28');
        });

        /** The drawing of [style] over one box of text, in a file and a book of these languages. */
        function drawLine(
            style: string,
            fileLanguage: string,
            bookLanguage: string | string[] | undefined,
            writingMode: string,
        ): SVGElement {
            const doc = buildLanguageDocument(fileLanguage, writingMode);
            const view = Object.assign(
                new FakeAnnotationView(null),
                { book: { metadata: { language: bookLanguage } } },
            );
            return drawLineIn(doc, view, style);
        }

        function buildLanguageDocument(fileLanguage: string, writingMode = 'vertical-rl'): Document {
            const doc = buildFrameDocument('<p>甲乙</p>');
            doc.documentElement.lang = fileLanguage;
            // jsdom doesn't know writing-mode.
            jest.spyOn(doc.defaultView!, 'getComputedStyle')
                .mockReturnValue({ writingMode } as CSSStyleDeclaration);
            return doc;
        }

        function drawLineIn(doc: Document, view: FakeAnnotationView, style: string): SVGElement {
            const marked = new HighlightEntity('h-1', CFI, END_CFI, '#ff0', style);
            repository.listenAnnotations(view as unknown as View, buildListener(marked));

            layOutRanges(doc, () => [new DOMRect(10, 5, 20, 200)]);

            const [drawFn, options] = askToDraw(view, doc, doc.createRange()).mock.calls[0];
            return drawFn([], options);
        }

        it('with no document the range is drawn as given: the end is not looked for in one', () => {
            const anchor = jest.fn();
            const view = new FakeAnnotationView({ anchor });
            repository.listenAnnotations(view as unknown as View, buildListener(highlight));

            const draw = askToDraw(view, null, null);

            expect(anchor).not.toHaveBeenCalled();
            expect(draw).toHaveBeenCalledTimes(1);
        });

        it('a document whose frame is already gone is still drawn', () => {
            const detached = document.implementation.createHTMLDocument();
            const view = new FakeAnnotationView(null);
            repository.listenAnnotations(view as unknown as View, buildListener(highlight));

            const draw = askToDraw(view, detached, detached.createRange());

            expect(detached.defaultView).toBeNull();
            expect(draw).toHaveBeenCalledTimes(1);
        });

        it.each([
            ['both ends resolve', [], 0],
            ['the start does not', [CFI], 1],
            ['the end does not', [END_CFI], 1],
        ])('a CFI that can\'t be resolved is reported once: %s', (_, lostCfis, reports) => {
            const doc = buildFrameDocument('<p>甲乙</p>');
            const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            const view = new FakeAnnotationView({ index: 1, anchor: () => doc.createRange() });
            const resolved = view.resolveCFI(CFI);
            view.resolveCFI.mockImplementation((cfi) => ((lostCfis as string[]).includes(cfi) ? null : resolved));
            repository.listenAnnotations(view as unknown as View, buildListener(highlight));

            askToDraw(view, doc, doc.createRange());

            expect(error).toHaveBeenCalledTimes(reports as number);
            error.mockRestore();
        });

        it('an end CFI that resolves to nothing leaves the range as given, and is reported without the CFI', () => {
            const doc = buildFrameDocument('<p>甲乙</p>');
            const text = doc.querySelector('p')!.firstChild as Text;
            const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            const view = new FakeAnnotationView(null);
            repository.listenAnnotations(view as unknown as View, buildListener(highlight));
            const range = doc.createRange();
            range.setStart(text, 0);
            range.setEnd(text, 1);

            const draw = askToDraw(view, doc, range);

            expect([range.endContainer, range.endOffset]).toEqual([text, 1]);
            expect(draw).toHaveBeenCalledTimes(1);
            expect(error.mock.calls).toEqual([['[Highlight] a CFI could not be resolved']]);
            error.mockRestore();
        });
    });

    describe('a formula drawn as a picture takes no highlight', () => {
        const FORMULA = '<math xmlns="http://www.w3.org/1998/Math/MathML" class="reader-formula"><mi>x</mi></math>';
        const highlight = new HighlightEntity('h-1', CFI, END_CFI, '#ff0', 'highlight');

        /** The text each piece of a range covers, one box per piece that covers any, as wide as the text is long. */
        function layOutText(doc: Document): string[] {
            const texts: string[] = [];
            layOutRanges(doc, (range) => {
                const text = range.toString();
                if (text === '') {
                    return [];
                }
                texts.push(text);
                return [new DOMRect(texts.length * 100, 0, text.length, 10)];
            });
            return texts;
        }

        /** Draws a highlight over [range] of [doc]: the text of each piece it covers. */
        function drawPieces(doc: Document, range: Range): string[] {
            const texts = layOutText(doc);
            const view = new FakeAnnotationView(null);
            jest.spyOn(console, 'error').mockImplementation(() => undefined);
            repository.listenAnnotations(view as unknown as View, buildListener(highlight));
            const draw = jest.fn();
            view.dispatchEvent(new CustomEvent('draw-annotation', {
                detail: { draw, annotation: { value: CFI }, doc, range },
            }));

            const [drawFn, options] = draw.mock.calls[0];
            // foliate's own boxes cover the formula too, so they are not used.
            const drawing = drawFn([new DOMRect(0, 0, 999, 999)], options) as SVGElement;

            expect(drawing.querySelectorAll('rect')).toHaveLength(texts.length);
            expect(drawing.querySelector('rect[width="999"]')).toBeNull();
            return texts;
        }

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('a formula before or after the range changes nothing', () => {
            const doc = buildFrameDocument(`<p>${FORMULA}前面${FORMULA}</p>`);
            const range = doc.createRange();
            range.setStart(doc.querySelector('p')!.childNodes[1], 1);
            range.setEnd(doc.querySelector('p')!.childNodes[1], 2);
            // Its container is the paragraph, so both formulas are looked at.
            range.setEndBefore(doc.querySelector('p')!.lastChild!);

            expect(drawPieces(doc, range)).toEqual(['面']);
        });

        it('the children of a formula: nothing', () => {
            const doc = buildFrameDocument(`<p>前面${FORMULA}</p>`);
            const range = doc.createRange();
            range.selectNodeContents(doc.querySelector('math')!);

            expect(drawPieces(doc, range)).toEqual([]);
        });

        it('across formulas: the text before, between and after them', () => {
            const doc = buildFrameDocument(`<p>前面${FORMULA}中間<b>${FORMULA}</b>後面</p><p>${FORMULA}別段</p>`);
            const range = doc.createRange();
            range.setStart(doc.querySelector('p')!.firstChild!, 1);
            range.setEnd(doc.querySelector('p')!.lastChild!, 1);

            expect(drawPieces(doc, range)).toEqual(['面', '中間', '後']);
        });

        it('starting or ending inside a formula: only the text outside it', () => {
            const doc = buildFrameDocument(`<p>前${FORMULA}中${FORMULA}後</p>`);
            const [first, second] = Array.from(doc.querySelectorAll('mi'));
            const range = doc.createRange();
            range.setStart(first.firstChild!, 0);
            range.setEnd(second.firstChild!, 1);

            expect(drawPieces(doc, range)).toEqual(['中']);
        });

        it('wholly inside a formula, in one text or over the formula: nothing', () => {
            const doc = buildFrameDocument(`<p>前${FORMULA}後</p>`);
            const inText = doc.createRange();
            inText.selectNodeContents(doc.querySelector('mi')!.firstChild!);
            const inFormula = doc.createRange();
            inFormula.selectNodeContents(doc.querySelector('math')!);

            expect(drawPieces(doc, inText)).toEqual([]);
            expect(drawPieces(doc, inFormula)).toEqual([]);
        });

        it('in one text, with a formula beside it: that text', () => {
            const doc = buildFrameDocument(`<p>前面${FORMULA}</p>`);
            const range = doc.createRange();
            range.selectNodeContents(doc.querySelector('p')!.firstChild!);

            expect(drawPieces(doc, range)).toEqual(['前面']);
        });

        it('a tap on a formula inside a highlight is not on the highlight; one on its text is', () => {
            const doc = buildFrameDocument(`<p>前面${FORMULA}後面</p>`);
            layOutText(doc);
            const at = (node: Node, offset: number): Range => {
                const range = doc.createRange();
                range.setStart(node, offset);
                return range;
            };
            const marked = {
                resolveStartInDocument: () => at(doc.querySelector('p')!.firstChild!, 0),
                resolveEndInDocument: () => at(doc.querySelector('p')!.lastChild!, 2),
            } as never;
            const isTappedAt = (x: number): boolean => {
                layOutText(doc);
                return repository.isOnRange({ doc, x, y: 5 } as never, marked);
            };

            // The pieces lie at 100 to 102 and 200 to 202; the formula is between them.
            expect([100, 101, 150, 200, 202].map(isTappedAt)).toEqual([true, true, false, true, false]);
        });
    });
});
