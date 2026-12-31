import { buildBookTextBlockDataSource } from '../../../../support/CoreParts';
import { FakeCfiReaderRepository } from '../../../../support/FakeCfiReaderRepository';
import type { View } from '@foliate/view.js';

import { HighlightDocumentRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightDocumentRepositoryImpl';
import { HighlightEntity } from '@src/features/highlight/domain/entities/HighlightEntity';
import type { HighlightAnnotationListener } from '@src/features/highlight/domain/repositories/HighlightAnnotationListener';
import { FakeAnnotationView } from '../../../../support/FakeAnnotationView';
import { buildTextMarkColorRepository } from '../../../../support/TextMarkParts';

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
    const repository = new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository());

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

        describe('a line along the text', () => {
            // Every text node lies in one box, 30 thick with a font of 20: the
            // characters, centred in it, run from 15 to 35.
            const BOX = new DOMRect(10, 5, 30, 200);

            /** The text of each range whose boxes were read. */
            let measured: string[] = [];

            beforeEach(() => {
                measured = [];
            });

            it.each([
                ['Chinese by the file', 'zh-Hant', 'ja', 13],
                ['Chinese by the book, where the file says nothing', '', ['zh-TW', 'en'], 13],
                ['Japanese by the file', 'ja', 'zh', 35],
                ['no language at all', '', undefined, 35],
            ])('an underline runs down vertical text, in Chinese left of the characters and else '
                + 'right of them: %s', (_, fileLanguage, bookLanguage, x) => {
                const [line] = drawLine('underline', { fileLanguage, bookLanguage }).querySelectorAll('rect');

                expect(line.getAttribute('x')).toBe(String(x));
                expect(line.getAttribute('y')).toBe('5');
                expect(line.getAttribute('height')).toBe('200');
                expect(line.getAttribute('width')).toBe('2');
            });

            it.each([
                ['zh', 'M15 5l-3 '],
                ['ja', 'M38 5l-3 '],
            ])('a squiggly line beside vertical text (%s) keeps to the same side', (fileLanguage, start) => {
                const line = drawLine('squiggly', { fileLanguage });

                expect(line.querySelector('path')!.getAttribute('d')!.startsWith(start)).toBe(true);
            });

            it('an underline of a book that runs its columns from left to right is beside them too', () => {
                const line = drawLine('underline', { fileLanguage: 'ja', writingMode: 'vertical-lr' })
                    .querySelector('rect')!;

                expect(line.getAttribute('x')).toBe('35');
                expect(line.getAttribute('height')).toBe('200');
            });

            it('a strikethrough of vertical text runs down its middle', () => {
                const line = drawLine('strikethrough', { fileLanguage: 'ja' }).querySelector('rect')!;

                expect(line.getAttribute('x')).toBe('25');
                expect(line.getAttribute('height')).toBe('200');
            });

            it('an underline of horizontal text runs across at the bottom', () => {
                const line = drawLine('underline', { fileLanguage: 'zh', writingMode: 'horizontal-tb' })
                    .querySelector('rect')!;

                expect(line.getAttribute('x')).toBe('10');
                expect(line.getAttribute('y')).toBe('203');
                expect(line.getAttribute('width')).toBe('30');
            });

            it('a book with no metadata has no language: the line stays on the right', () => {
                const line = drawLine('underline', { hasMetadata: false }).querySelector('rect')!;

                expect(line.getAttribute('x')).toBe('35');
            });

            it.each(['vertical-rl', 'horizontal-tb'])(
                '%s: a reading the book writes over its text takes no line',
                (writingMode) => {
                    const line = drawLine('underline', {
                        html: '<p>片<ruby><rb>眇</rb><rp>（</rp><rt>すがめ</rt><rp>）</rp></ruby>の</p>',
                        writingMode,
                    });

                    expect(measured).toEqual(['片', '眇', 'の']);
                    expect(line.querySelectorAll('rect')).toHaveLength(3);
                },
            );

            it('a formula drawn as a picture takes no line', () => {
                const formula = '<math class="reader-formula"><mi>x</mi></math>';

                drawLine('underline', { html: `<p>甲${formula}乙</p>` });

                expect(measured).toEqual(['甲', '乙']);
            });

            it('only the part of the text inside the highlight takes a line', () => {
                const doc = buildDocument('<p>甲乙<b>丙</b>丁戊</p><p>己</p>', 'ja', 'vertical-rl');
                const [first, , last] = listTexts(doc);
                const range = doc.createRange();
                range.setStart(first, 1);
                range.setEnd(last, 1);

                drawLineOver(range, new FakeAnnotationView(null), 'underline');

                expect(measured).toEqual(['乙', '丙', '丁']);
            });

            it('a highlight from one element to another takes the text between them, not after', () => {
                const doc = buildDocument('<p>甲</p><p>乙</p><p>丙</p><p>丁</p>', 'ja', 'vertical-rl');
                const range = doc.createRange();
                range.setStart(doc.body, 1);
                range.setEnd(doc.body, 3);

                drawLineOver(range, new FakeAnnotationView(null), 'underline');

                expect(measured).toEqual(['乙', '丙']);
            });

            it('a highlight inside one text node takes a line under that part alone', () => {
                const doc = buildDocument('<p>甲乙丙</p><p>丁</p>', 'ja', 'vertical-rl');
                const [text] = listTexts(doc);
                const range = doc.createRange();
                range.setStart(text, 1);
                range.setEnd(text, 2);

                drawLineOver(range, new FakeAnnotationView(null), 'underline');

                expect(measured).toEqual(['乙']);
            });

            function drawLine(
                style: string,
                {
                    html = '<p>甲乙</p>', fileLanguage = '', bookLanguage = undefined, writingMode = 'vertical-rl',
                    hasMetadata = true,
                }: {
                    html?: string;
                    fileLanguage?: string;
                    bookLanguage?: string | string[];
                    writingMode?: string;
                    hasMetadata?: boolean;
                },
            ): SVGElement {
                const doc = buildDocument(html, fileLanguage, writingMode);
                const range = doc.createRange();
                range.selectNodeContents(doc.body);
                const metadata = { language: bookLanguage };
                const view = Object.assign(
                    new FakeAnnotationView(null),
                    { book: hasMetadata ? { metadata } : {} },
                );
                return drawLineOver(range, view, style);
            }

            function buildDocument(html: string, language: string, writingMode: string): Document {
                const doc = buildFrameDocument(html);
                doc.documentElement.lang = language;
                // jsdom lays nothing out and doesn't know writing-mode.
                doc.defaultView!.Range.prototype.getClientRects = function getBoxes(): DOMRectList {
                    measured.push(this.toString());
                    return [BOX] as unknown as DOMRectList;
                };
                jest.spyOn(doc.defaultView!, 'getComputedStyle')
                    .mockReturnValue({
                        writingMode, fontSize: '20px', color: 'rgb(0, 0, 0)',
                        backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none',
                    } as CSSStyleDeclaration);
                return doc;
            }

            function listTexts(doc: Document): Text[] {
                const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
                const texts: Text[] = [];
                while (walker.nextNode()) {
                    texts.push(walker.currentNode as Text);
                }
                return texts;
            }

            function drawLineOver(range: Range, view: FakeAnnotationView, style: string): SVGElement {
                const marked = new HighlightEntity('h-1', CFI, END_CFI, '#ff0', style);
                repository.listenAnnotations(view as unknown as View, buildListener(marked));

                const doc = range.startContainer.ownerDocument!;
                const [drawFn, options] = askToDraw(view, doc, range).mock.calls[0];
                return drawFn([BOX], options);
            }
        });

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
            // jsdom can't compute the styles of a `math` element.
            jest.spyOn(doc.defaultView!, 'getComputedStyle')
                .mockReturnValue({ backgroundImage: 'none' } as CSSStyleDeclaration);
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
