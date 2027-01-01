import { Overlayer } from '@foliate/overlayer.js';

import { WideContentHostRepositoryImpl } from '@src/features/wide-content/data/repositories/WideContentHostRepositoryImpl';
import { WideContentKindEnum } from '@src/features/wide-content/domain/entities/WideContentKindEnum';
import { WideContentDocumentRepositoryImpl } from '@src/features/wide-content/data/repositories/WideContentDocumentRepositoryImpl';
import { WideContentBadgeDataSource } from '@src/features/wide-content/data/data_sources/WideContentBadgeDataSource';
import { WideContentFormulaDataSource } from '@src/features/wide-content/data/data_sources/WideContentFormulaDataSource';
import { WideContentLayoutDataSource } from '@src/features/wide-content/data/data_sources/WideContentLayoutDataSource';
import { WideContentMarkupDataSource } from '@src/features/wide-content/data/data_sources/WideContentMarkupDataSource';
import { WideContentStyleDataSource } from '@src/features/wide-content/data/data_sources/WideContentStyleDataSource';
import { WideContentOpenLabelsEntity } from '@src/features/wide-content/domain/entities/WideContentOpenLabelsEntity';
import { WideContentPointerEntity } from '@src/features/wide-content/domain/entities/WideContentPointerEntity';
import { WideContentReleaseEntity } from '@src/features/wide-content/domain/entities/WideContentReleaseEntity';
import { WideContentShrinkEntity } from '@src/features/wide-content/domain/entities/WideContentShrinkEntity';
import { WideContentSizeEntity } from '@src/features/wide-content/domain/entities/WideContentSizeEntity';
import { buildDrawnFormula } from '../../../../support/BuildDrawnFormula';
import { readBridgeCodesOf } from '../../../../support/BridgeCodes';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeFoliateBlobDataSource } from '../../../../support/FakeFoliateBlobDataSource';
import { FakeLaidOutSize, FakeResizeObserverRegistry } from '../../../../support/FakeResizeObserver';
import { firePointer } from '../../../../support/FirePointer';

/**
 * The two repositories of `wide-content`: the tables of a section document and
 * the gestures on them, and the message to the host.
 *
 * Techniques: equivalence partitioning, decision table (what a release says of
 * the tap), and the code list both ends share.
 */
describe('WideContentHostRepositoryImpl', () => {
    it('sends every kind of content under the code the host knows it by', () => {
        const channel = new FakeFlutterChannelDataSource();
        const repository = new WideContentHostRepositoryImpl(channel);
        const kinds = Object.values(WideContentKindEnum);

        kinds.forEach((kind) => repository.sendWideContentClick(kind, '<table></table>'));

        expect(kinds).toEqual(readBridgeCodesOf('WideContentKind').sent);
        expect(channel.sendMock.mock.calls).toEqual(
            kinds.map((kind) => ['wideContentClick', { kind, markup: '<table></table>' }]),
        );
    });

    it('setWideContentOpenLabels hands on the labels, and drops malformed ones with a warning', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const channel = new FakeFlutterChannelDataSource();
        const onOpenLabels = jest.fn();
        new WideContentHostRepositoryImpl(channel).listenOpenLabels(onOpenLabels);
        const malformed = [
            'Enlarge', { formula: 'f' }, { table: 't' }, { formula: '', table: 't' }, { formula: 'f', table: '' },
        ];

        channel.receive('setWideContentOpenLabels', { formula: 'Enlarge equation', table: 'Enlarge table' });
        malformed.forEach((data) => channel.receive('setWideContentOpenLabels', data));

        expect(onOpenLabels.mock.calls)
            .toEqual([[new WideContentOpenLabelsEntity('Enlarge equation', 'Enlarge table')]]);
        expect(warn.mock.calls)
            .toEqual(malformed.map(() => ['setWideContentOpenLabels: malformed payload']));
        warn.mockRestore();
    });
});

describe('WideContentDocumentRepositoryImpl', () => {
    const POINTER_FIELDS = { pointerId: 7, isPrimary: true, timeStamp: 123 };
    const POINTER = new WideContentPointerEntity(7, true, 10, 20, 123);
    let repository: WideContentDocumentRepositoryImpl;
    let layout: WideContentLayoutDataSource;

    function find(selector: string): Element {
        return document.querySelector(selector)!;
    }

    const NO_POINTERS = {
        onContentPointerDown: () => undefined,
        onContentPointerUp: () => false,
        onContentPointerCancel: () => undefined,
    };

    /** Draws [content] at half its size, in a box whose badge is at (82, 81), 18 px each way. */
    function shrink(content: Element): void {
        document.body.style.fontSize = '16px';
        document.documentElement.style.columnGap = '60px';
        repository.applyRatios([new WideContentShrinkEntity(content, 0.5, 100)]);
        content.getClientRects = () => [new DOMRect(0, 81, 100, 69)] as never;
    }

    beforeEach(() => {
        layout = new WideContentLayoutDataSource();
        repository = new WideContentDocumentRepositoryImpl(
            layout,
            new WideContentStyleDataSource(layout),
            new WideContentMarkupDataSource(new FakeFoliateBlobDataSource(), new WideContentFormulaDataSource()),
            new WideContentBadgeDataSource(),
        );
        document.body.innerHTML = '<table id="outer" style="font-size: 20px"><tr><td>text<a href="#x">link</a>'
            + '<table id="inner"></table></td></tr></table><p>text</p><table id="second"></table>';
    });

    afterEach(() => {
        jest.restoreAllMocks();
        document.getSelection()!.removeAllRanges();
        document.body.replaceChildren();
        document.body.removeAttribute('style');
        document.documentElement.removeAttribute('style');
    });

    it('finds every table but the ones inside another', () => {
        expect(repository.findContents(document)).toEqual([find('#outer'), find('#second')]);
    });

    it('finds the drawn formulas too, but for those a table holds or that can\'t be given a size', () => {
        const formula = buildDrawnFormula();
        const unstyled = document.createElementNS('http://www.w3.org/1998/Math/MathML', 'math');
        unstyled.setAttribute('class', 'reader-formula');
        const undrawn = buildDrawnFormula();
        undrawn.removeAttribute('class');
        find('p').append(formula, unstyled, undrawn);
        find('#inner').before(buildDrawnFormula());

        expect(repository.findContents(document)).toEqual([find('#outer'), formula, find('#second')]);
        expect(repository.findContents(document).map((content) => repository.readKind(content)))
            .toEqual(['table', 'formula', 'table']);
    });

    it('measures a formula as one', () => {
        const size = new WideContentSizeEntity(200, 100, 100);
        const measureFormula = jest.spyOn(layout, 'measureFormula').mockReturnValue(size);
        const formula = buildDrawnFormula();

        expect(repository.measure(formula)).toBe(size);
        expect(measureFormula.mock.calls).toEqual([[formula]]);
    });

    it('counts the ratio of a formula from another text size', () => {
        const rebaseRatios = jest.spyOn(WideContentStyleDataSource.prototype, 'rebaseRatios');
        const formula = buildDrawnFormula();

        repository.rebaseRatios([formula]);

        expect(rebaseRatios.mock.calls).toEqual([[[formula]]]);
    });

    it('measures, shrinks and reads a table', async () => {
        const table = find('#second');
        const size = new WideContentSizeEntity(200, 100, 100);
        // jsdom has no font size of its own to compute.
        document.body.style.fontSize = '16px';
        jest.spyOn(layout, 'measureTable').mockReturnValue(size);

        expect(repository.measure(table)).toBe(size);
        expect(repository.readRatio(table)).toBe(1);
        expect(repository.isLimited(table)).toBe(false);
        expect(repository.isOutdated(table)).toBe(false);

        repository.applyRatios([new WideContentShrinkEntity(table, 0.5, 100)]);
        expect(repository.readRatio(table)).toBe(0.5);
        expect(repository.isLimited(table)).toBe(true);

        document.body.style.fontSize = '99px';
        expect(repository.isOutdated(table)).toBe(true);
        expect(repository.readTextScale(table)).toBeCloseTo(99 / 16, 6);
        document.body.removeAttribute('style');
        expect(await repository.readMarkupAsync(table)).toBe('<table></table>');

        repository.restore([table]);
        expect(repository.isLimited(table)).toBe(false);
    });

    describe('listenLayout', () => {
        const listener = { onDocumentLayoutChanged: jest.fn() };
        const registry = new FakeResizeObserverRegistry();

        /** Lets the observers hear of what changed, and the next frame be drawn. */
        async function waitForFrameAsync(): Promise<void> {
            await Promise.resolve();
            await new Promise((resolve) => { requestAnimationFrame(resolve); });
        }

        beforeEach(() => {
            registry.install();
            listener.onDocumentLayoutChanged.mockReset();
        });

        afterEach(() => registry.uninstall());

        it('tells of every change of the size of the text', () => {
            repository.listenLayout(document, listener);
            registry.reportSizeIn(document, new FakeLaidOutSize(100, 200));
            registry.reportSizeIn(document, new FakeLaidOutSize(100, 300));

            expect(listener.onDocumentLayoutChanged.mock.calls).toEqual([[document], [document]]);
        });

        it('tells of a new text style, which a page of nothing but a shrunk table does not show', async () => {
            // The other tests' observers are still on this document.
            const styleListener = { onDocumentLayoutChanged: jest.fn() };
            repository.listenLayout(document, styleListener);

            document.documentElement.style.setProperty('--reader-font-size', '20px');
            await waitForFrameAsync();
            document.documentElement.classList.add('justified');
            await waitForFrameAsync();
            document.documentElement.setAttribute('data-other', 'x');
            await waitForFrameAsync();
            ['style', 'class', 'data-other'].forEach((name) => document.documentElement.removeAttribute(name));

            expect(styleListener.onDocumentLayoutChanged).toHaveBeenCalledTimes(2);
        });

        it('tells once of all the styles a dragged slider writes before the next frame', async () => {
            const styleListener = { onDocumentLayoutChanged: jest.fn() };
            repository.listenLayout(document, styleListener);

            for (const size of ['20px', '21px', '22px']) {
                document.documentElement.style.setProperty('--reader-font-size', size);
                await Promise.resolve();
            }
            expect(styleListener.onDocumentLayoutChanged).not.toHaveBeenCalled();
            await waitForFrameAsync();
            document.documentElement.removeAttribute('style');

            expect(styleListener.onDocumentLayoutChanged.mock.calls).toEqual([[document]]);
        });

        it('tells nothing of a document that left its frame before the next one was drawn', async () => {
            const doc = document.implementation.createHTMLDocument('');
            // The other tests' observers may still tell `listener` of their document.
            const lateListener = { onDocumentLayoutChanged: jest.fn() };
            repository.listenLayout(doc, lateListener);

            doc.documentElement.className = 'late';
            await waitForFrameAsync();

            expect(lateListener.onDocumentLayoutChanged).not.toHaveBeenCalled();
        });

        it('lets go of a document that left its frame, and tells of nothing more', async () => {
            const doc = document.implementation.createHTMLDocument('');

            repository.listenLayout(doc, listener);
            registry.reportSizeIn(doc, new FakeLaidOutSize(100, 200));
            const requestFrame = jest.spyOn(window, 'requestAnimationFrame');
            doc.documentElement.className = 'late';
            await Promise.resolve();
            const frameRequests = requestFrame.mock.calls.length;
            requestFrame.mockRestore();

            expect(frameRequests).toBe(0);
            expect(listener.onDocumentLayoutChanged).not.toHaveBeenCalled();
            expect(registry.observers[0].disconnectCount).toBe(1);
        });
    });

    describe('drawBadges', () => {
        let overlayer: Overlayer;

        function countBadges(): number {
            return overlayer.element.querySelectorAll('path').length;
        }

        beforeEach(() => {
            overlayer = new Overlayer();
            // jsdom lays nothing out.
            Range.prototype.getClientRects = () => [] as never;
        });

        afterEach(() => {
            Reflect.deleteProperty(Range.prototype, 'getClientRects');
        });

        it('puts one on each shrunk piece of content, and none on what has its own size', () => {
            repository.drawBadges(document, overlayer, null);
            expect(overlayer.element.childElementCount).toBe(0);

            shrink(find('#second'));
            repository.drawBadges(document, overlayer, null);
            expect(countBadges()).toBe(1);

            shrink(find('#outer'));
            repository.drawBadges(document, overlayer, null);
            repository.drawBadges(document, overlayer, null);
            expect(countBadges()).toBe(2);

            repository.restore([find('#second')]);
            repository.drawBadges(document, overlayer, null);
            expect(overlayer.element.childElementCount).toBe(1);
        });

        it('puts none on content the host can\'t show', () => {
            find('#second').innerHTML = '<tr><td><math><mi>x</mi></math></td></tr>';
            shrink(find('#second'));

            repository.drawBadges(document, overlayer, null);

            expect(countBadges()).toBe(0);
        });

        it('follows the layout, and goes when the content has its own size back', () => {
            shrink(find('#second'));
            repository.drawBadges(document, overlayer, null);

            find('#second').getClientRects = () => [new DOMRect(0, 300, 100, 50)] as never;
            overlayer.redraw();
            expect(overlayer.element.querySelector('path')!.getAttribute('transform')).toBe('translate(82 300)');

            repository.restore([find('#second')]);
            overlayer.redraw();
            expect(countBadges()).toBe(0);
        });

        it('goes by the name of its kind, still so when foliate draws it again, and opens when pressed', () => {
            const formula = buildDrawnFormula();
            find('p').append(formula);
            formula.getClientRects = () => [new DOMRect(0, 100, 100, 50)] as never;
            jest.spyOn(repository, 'readRatio').mockReturnValue(0.5);
            jest.spyOn(WideContentMarkupDataSource.prototype, 'isReadable').mockReturnValue(true);
            find('#outer').getClientRects = () => [new DOMRect(0, 300, 100, 50)] as never;
            find('#second').remove();
            // jsdom can't work out the style of a formula.
            jest.spyOn(window, 'getComputedStyle').mockReturnValue({
                columnGap: '60px', paddingRight: '0px', writingMode: 'horizontal-tb', color: 'red',
            } as CSSStyleDeclaration);
            const onBadgePressed = jest.fn();
            const press = (): void => overlayer.element.querySelectorAll('g').forEach((badge) => {
                badge.dispatchEvent(new Event('click'));
            });

            repository.drawBadges(document, overlayer, new WideContentOpenLabelsEntity('a formula', 'a table'));
            overlayer.redraw();
            const labels = Array.from(overlayer.element.children, (badge) => badge.getAttribute('aria-label'));
            // Nobody listens yet.
            press();
            repository.listenTaps(document, { ...NO_POINTERS, onBadgePressed });
            press();

            expect(labels).toEqual(['a table', 'a formula']);
            expect(onBadgePressed.mock.calls).toEqual([[find('#outer')], [formula]]);
            expect(Array.from(repository.findBadges(document))).toEqual([
                [find('#outer'), overlayer.element.children[0]],
                [formula, overlayer.element.children[1]],
            ]);

            jest.spyOn(repository, 'readRatio').mockImplementation((content) => (content === formula ? 1 : 0.5));
            expect(Array.from(repository.findBadges(document).keys())).toEqual([find('#outer')]);
            repository.drawBadges(document, overlayer, null);
            expect(repository.findBadges(document).size).toBe(0);
        });

        it('there is none to find before the first is drawn', () => {
            shrink(find('#second'));

            expect(repository.findBadges(document).size).toBe(0);
        });

        it('is no part of what foliate hit-tests: its range is empty, right before the content', () => {
            const add = jest.spyOn(overlayer, 'add');
            shrink(find('#second'));

            repository.drawBadges(document, overlayer, null);

            // The key tells it from the drawings of other features.
            expect(add.mock.calls[0][0]).toBe('wide-content-badge:1');
            const range = add.mock.calls[0][1] as Range;
            expect(range.collapsed).toBe(true);
            expect(range.startContainer.childNodes[range.startOffset]).toBe(find('#second'));
        });
    });

    describe('listenTaps', () => {
        const listener = {
            onContentPointerDown: jest.fn(),
            onContentPointerUp: jest.fn<boolean, [WideContentReleaseEntity]>(),
            onContentPointerCancel: jest.fn(),
            onBadgePressed: jest.fn(),
        };
        let textRects: DOMRect[];

        beforeEach(() => {
            Object.values(listener).forEach((mock) => mock.mockReset());
            // jsdom lays nothing out: every piece of text is where these are.
            textRects = [];
            Range.prototype.getClientRects = function getRects(this: Range): never {
                return (this.collapsed ? [] : textRects) as never;
            };
            listener.onContentPointerUp.mockReturnValue(false);
            repository.listenTaps(document, listener);
        });

        afterEach(() => {
            // The document stays, and so does what listens on it: this ends the last press.
            firePointer(document.body, 'pointerdown', 0, 0, POINTER_FIELDS);
            Reflect.deleteProperty(Range.prototype, 'getClientRects');
        });

        it('tells where a finger went down, up and off, on the outermost table', () => {
            firePointer(find('#inner'), 'pointerdown', 10, 20, POINTER_FIELDS);
            firePointer(find('#inner'), 'pointerup', 10, 20, POINTER_FIELDS);
            firePointer(find('#inner'), 'pointercancel', 10, 20, POINTER_FIELDS);

            expect(listener.onContentPointerDown.mock.calls).toEqual([[POINTER]]);
            expect(listener.onContentPointerUp.mock.calls)
                .toEqual([[new WideContentReleaseEntity(document, POINTER, find('#outer'), false, false, false)]]);
            expect(listener.onContentPointerCancel.mock.calls).toEqual([[POINTER]]);
        });

        it('hears nothing of a touch beside a table', () => {
            firePointer(find('p'), 'pointerdown', 10, 20, POINTER_FIELDS);

            expect(listener.onContentPointerDown).not.toHaveBeenCalled();
        });

        it('hears of a touch on the badge of a shrunk table, whatever is under it', () => {
            shrink(find('#second'));
            const at = new WideContentPointerEntity(7, true, 90, 90, 123);
            const onPointerUp = jest.fn();
            find('p').addEventListener('pointerup', onPointerUp);
            document.documentElement.addEventListener('pointerdown', (event) => event.stopPropagation(), { capture: true, once: true });
            listener.onContentPointerUp.mockReturnValue(true);

            firePointer(find('p'), 'pointerdown', 90, 90, POINTER_FIELDS);
            const up = firePointer(find('p'), 'pointerup', 90, 90, POINTER_FIELDS);

            expect(listener.onContentPointerDown.mock.calls).toEqual([[at]]);
            expect(listener.onContentPointerUp.mock.calls)
                .toEqual([[new WideContentReleaseEntity(document, at, find('#second'), false, false, false)]]);
            expect(up.defaultPrevented).toBe(true);
            expect(onPointerUp).not.toHaveBeenCalled();
        });

        it('hears of a finger that went down on the badge and let go beside it, once', () => {
            shrink(find('#second'));

            firePointer(find('p'), 'pointerdown', 90, 82, POINTER_FIELDS);
            firePointer(find('p'), 'pointerup', 90, 79, POINTER_FIELDS);
            firePointer(find('p'), 'pointerdown', 90, 65, POINTER_FIELDS);
            firePointer(find('p'), 'pointerup', 90, 82, POINTER_FIELDS);

            expect(listener.onContentPointerUp.mock.calls.map(([{ content, pointer }]) => [content, pointer.y]))
                .toEqual([[find('#second'), 79]]);
        });

        it('says when a link is under the badge: the link is followed', () => {
            shrink(find('#second'));
            find('p').innerHTML = '<a href="#x">link</a>';

            firePointer(find('p a'), 'pointerdown', 90, 90, POINTER_FIELDS);
            firePointer(find('p a'), 'pointerup', 90, 90, POINTER_FIELDS);

            expect(listener.onContentPointerUp.mock.calls[0][0].isTakenByElement).toBe(true);
        });

        it('hears nothing where the badge would be of a table that is not shrunk, or beside one', () => {
            find('#outer').getClientRects = () => [new DOMRect(0, 100, 100, 50)] as never;
            firePointer(find('p'), 'pointerdown', 90, 90, POINTER_FIELDS);
            firePointer(find('p'), 'pointerup', 90, 90, POINTER_FIELDS);
            shrink(find('#second'));
            firePointer(find('p'), 'pointerdown', 66, 90, POINTER_FIELDS);
            firePointer(find('p'), 'pointerup', 66, 90, POINTER_FIELDS);

            expect(listener.onContentPointerDown).not.toHaveBeenCalled();
            expect(listener.onContentPointerUp).not.toHaveBeenCalled();
        });

        // The badge is at (82, 81) to (100, 99); this is above it.
        describe('a touch near the badge', () => {
            const X = 90;
            const Y = 70;

            /** Taps [target] at ([x], [y]); what the listener heard was let go of. */
            function tap(target: Element, x: number, y: number): Element[] {
                firePointer(target, 'pointerdown', x, y, POINTER_FIELDS);
                firePointer(target, 'pointerup', x, y, POINTER_FIELDS);
                return listener.onContentPointerUp.mock.calls.map(([{ content }]) => content);
            }

            beforeEach(() => shrink(find('#second')));

            it('on the blank of a paragraph is one on the badge', () => {
                textRects = [new DOMRect(0, 60, 89, 20), new DOMRect(91, 60, 9, 20), new DOMRect(0, 40, 100, 20), new DOMRect(0, 71, 100, 9)];

                expect(tap(find('p'), X, Y)).toEqual([find('#second')]);
                expect(listener.onContentPointerDown).toHaveBeenCalledTimes(1);
            });

            it('says whether it was beside the content and its badge', () => {
                tap(find('p'), X, Y);
                tap(find('p'), X, 90);
                tap(find('#second'), X, 110);

                expect(listener.onContentPointerUp.mock.calls.map(([{ isBeside }]) => isBeside))
                    .toEqual([true, false, false]);
            });

            it.each([
                [new DOMRect(90, 70, 20, 20)], [new DOMRect(70, 50, 20, 20)],
            ])('on a word is none', (rect) => {
                textRects = [new DOMRect(0, 0, 10, 10), rect];

                expect(tap(find('p'), X, Y)).toEqual([]);
                expect(listener.onContentPointerDown).not.toHaveBeenCalled();
            });

            it('on a word right under the badge is one all the same', () => {
                textRects = [new DOMRect(0, 60, 200, 40)];

                expect(tap(find('p'), X, 90)).toEqual([find('#second')]);
            });

            it('looks at the text of the element under the finger alone', () => {
                find('p').innerHTML = '<b>word</b><!-- a note -->';
                textRects = [new DOMRect(0, 60, 200, 40)];

                expect(tap(find('p'), X, Y)).toEqual([find('#second')]);
            });

            it.each(['<img>', '<svg><image></image></svg>'])('on a picture is none: %s', (picture) => {
                find('p').innerHTML = picture;

                expect(tap(find('p img, p image'), X, Y)).toEqual([]);
            });

            it('on another table is that one\'s, and on its own table opens it once', () => {
                expect(tap(find('#inner'), X, Y)).toEqual([find('#outer')]);
                expect(listener.onContentPointerDown).toHaveBeenCalledTimes(1);

                expect(tap(find('#second'), X, 110)).toEqual([find('#outer'), find('#second')]);
            });

            it('leaves out a table that is not shrunk, however near its badge would be', () => {
                find('#outer').getClientRects = () => [new DOMRect(0, 90, 100, 5)] as never;

                expect(tap(find('p'), X, Y)).toEqual([find('#second')]);
            });
        });

        it('says when the finger was on a link', () => {
            firePointer(find('a'), 'pointerup', 10, 20, POINTER_FIELDS);

            expect(listener.onContentPointerUp.mock.calls[0][0].isTakenByElement).toBe(true);
        });

        it('takes a tap on a picture in a table before the picture does', () => {
            find('td').innerHTML = '<img>';
            const onImagePointerUp = jest.fn();
            find('img').addEventListener('pointerup', onImagePointerUp);

            firePointer(find('img'), 'pointerup', 10, 20, POINTER_FIELDS);
            listener.onContentPointerUp.mockReturnValue(true);
            firePointer(find('img'), 'pointerup', 10, 20, POINTER_FIELDS);

            expect(onImagePointerUp).toHaveBeenCalledTimes(1);
        });

        it('says when text is selected, and not when only a caret is there', () => {
            const selection = document.getSelection()!;
            selection.collapse(find('p'), 0);
            firePointer(find('td'), 'pointerup', 10, 20, POINTER_FIELDS);
            selection.selectAllChildren(find('p'));
            firePointer(find('td'), 'pointerup', 10, 20, POINTER_FIELDS);

            expect(listener.onContentPointerUp.mock.calls.map(([{ isTextSelected }]) => isTextSelected))
                .toEqual([false, true]);
        });

        it('reads a document with no selection object as one with nothing selected', () => {
            jest.spyOn(document, 'getSelection').mockReturnValue(null);
            firePointer(find('td'), 'pointerup', 10, 20, POINTER_FIELDS);
            jest.restoreAllMocks();

            expect(listener.onContentPointerUp.mock.calls[0][0].isTextSelected).toBe(false);
        });

        it.each([true, false])('a tap taken (%s) goes no further, and one that is not does', (isTaken) => {
            const onBodyPointerUp = jest.fn();
            document.body.addEventListener('pointerup', onBodyPointerUp, { once: true });
            listener.onContentPointerUp.mockReturnValue(isTaken);

            const up = firePointer(find('td'), 'pointerup', 10, 20, POINTER_FIELDS);

            expect(up.defaultPrevented).toBe(isTaken);
            expect(onBodyPointerUp).toHaveBeenCalledTimes(isTaken ? 0 : 1);
            document.body.removeEventListener('pointerup', onBodyPointerUp);
        });
    });
});
