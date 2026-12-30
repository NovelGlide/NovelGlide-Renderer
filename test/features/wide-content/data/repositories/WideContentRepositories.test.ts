import { WideContentHostRepositoryImpl } from '@src/features/wide-content/data/repositories/WideContentHostRepositoryImpl';
import { WideContentKindEnum } from '@src/features/wide-content/domain/entities/WideContentKindEnum';
import { WideContentDocumentRepositoryImpl } from '@src/features/wide-content/data/repositories/WideContentDocumentRepositoryImpl';
import { WideContentFormulaDataSource } from '@src/features/wide-content/data/data_sources/WideContentFormulaDataSource';
import { WideContentLayoutDataSource } from '@src/features/wide-content/data/data_sources/WideContentLayoutDataSource';
import { WideContentMarkupDataSource } from '@src/features/wide-content/data/data_sources/WideContentMarkupDataSource';
import { WideContentStyleDataSource } from '@src/features/wide-content/data/data_sources/WideContentStyleDataSource';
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
});

describe('WideContentDocumentRepositoryImpl', () => {
    const POINTER_FIELDS = { pointerId: 7, isPrimary: true, timeStamp: 123 };
    const POINTER = new WideContentPointerEntity(7, true, 10, 20, 123);
    let repository: WideContentDocumentRepositoryImpl;
    let layout: WideContentLayoutDataSource;

    function find(selector: string): Element {
        return document.querySelector(selector)!;
    }

    beforeEach(() => {
        layout = new WideContentLayoutDataSource();
        repository = new WideContentDocumentRepositoryImpl(
            layout,
            new WideContentStyleDataSource(layout),
            new WideContentMarkupDataSource(new FakeFoliateBlobDataSource(), new WideContentFormulaDataSource()),
        );
        document.body.innerHTML = '<table id="outer" style="font-size: 20px"><tr><td>text<a href="#x">link</a>'
            + '<table id="inner"></table></td></tr></table><p>text</p><table id="second"></table>';
    });

    afterEach(() => {
        jest.restoreAllMocks();
        document.getSelection()!.removeAllRanges();
        document.body.replaceChildren();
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
        const size = new WideContentSizeEntity(200, 100);
        const measureFormula = jest.spyOn(layout, 'measureFormula').mockReturnValue(size);
        const formula = buildDrawnFormula();

        expect(repository.measure(formula)).toBe(size);
        expect(measureFormula.mock.calls).toEqual([[formula]]);
    });

    it('measures, shrinks and reads a table', async () => {
        const table = find('#second');
        const size = new WideContentSizeEntity(200, 100);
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
            registry.reportSizeIn(doc, new FakeLaidOutSize(0, 0));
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

    describe('listenTaps', () => {
        const listener = {
            onContentPointerDown: jest.fn(),
            onContentPointerUp: jest.fn<boolean, [WideContentReleaseEntity]>(),
            onContentPointerCancel: jest.fn(),
        };

        beforeEach(() => {
            Object.values(listener).forEach((mock) => mock.mockReset());
            listener.onContentPointerUp.mockReturnValue(false);
            repository.listenTaps(document, listener);
        });

        it('tells where a finger went down, up and off, on the outermost table', () => {
            firePointer(find('#inner'), 'pointerdown', 10, 20, POINTER_FIELDS);
            firePointer(find('#inner'), 'pointerup', 10, 20, POINTER_FIELDS);
            firePointer(find('#inner'), 'pointercancel', 10, 20, POINTER_FIELDS);

            expect(listener.onContentPointerDown.mock.calls).toEqual([[POINTER]]);
            expect(listener.onContentPointerUp.mock.calls)
                .toEqual([[new WideContentReleaseEntity(POINTER, find('#outer'), false, false)]]);
            expect(listener.onContentPointerCancel.mock.calls).toEqual([[POINTER]]);
        });

        it('hears nothing of a touch beside a table', () => {
            firePointer(find('p'), 'pointerdown', 10, 20, POINTER_FIELDS);

            expect(listener.onContentPointerDown).not.toHaveBeenCalled();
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
