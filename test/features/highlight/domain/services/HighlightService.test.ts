import { buildBookTextBlockDataSource } from '../../../../support/CoreParts';
import { FakeCfiReaderRepository } from '../../../../support/FakeCfiReaderRepository';
import { HighlightDocumentRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightDocumentRepositoryImpl';
/**
 * `HighlightService` picks the overlayer function a highlight is drawn with
 * from the `style` string Dart sends, and draws a plain highlight for any
 * string it does not know — so a style the two sides stopped agreeing on
 * would change how a reader's highlight looks with no error on either side.
 *
 * Each style the host sends
 * (`test/fixtures/reader_bridge_codes/codes.json`) is sent through the `addHighlight` route and read back as the
 * function foliate's `draw-annotation` event is answered with. `STYLE_MAP`
 * and the event handler are private; the route and the event are the public
 * path to them.
 *
 * The overlayer is foliate's real one, so the four names are also checked
 * against the functions it actually has.
 *
 * Techniques: decision table (one row per style), error guessing (a style no
 * row names).
 */

import { HighlightHostRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightHostRepositoryImpl';
import { Overlayer } from '@foliate/overlayer.js';
import type { OverlayerDrawFn } from '@foliate/overlayer.js';

import { HighlightService } from '@src/features/highlight/domain/services/HighlightService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeLookupState } from '../../../../support/FakeLookupState';
import { FakeTextMarkService } from '../../../../support/FakeTextMarkService';
import { FakeAnnotationReaderRepository, FakeAnnotationView } from '../../../../support/FakeAnnotationView';
import { readBridgeCodesOf } from '../../../../support/BridgeCodes';
import { readWireOf } from '../../../../support/WireJson';
import { BookTextBlockDataSource } from '@src/core/book-text/data/data_sources/BookTextBlockDataSource';
import { LookupHostRepositoryImpl } from '@src/features/lookup/data/repositories/LookupHostRepositoryImpl';
import { LookupEnglishWordFinder } from '@src/features/lookup/domain/services/lookup/LookupEnglishWordFinder';
import { LookupSentenceFinder } from '@src/features/lookup/domain/services/lookup/LookupSentenceFinder';
import { LookupService } from '@src/features/lookup/domain/services/LookupService';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { FakeLookupReaderRepository } from '../../../../support/FakeLookupReaderRepository';
import { firePointer } from '../../../../support/FirePointer';
import { LookupReadingAid } from '../../../../support/LookupReadingAid';
import { buildLoneZhWord } from '../../../../support/ReadingAidWords';
import type { ReadingAidWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidWordEntity';
import { buildLookupDocumentRepository } from '../../../../support/LookupTaps';
import { buildTextMarkColorRepository } from '../../../../support/TextMarkParts';

jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

const flutterChannelDataSource = new FakeFlutterChannelDataSource();

/** Calls the callback the service registered for [route], as Flutter's message would. */
function receive(route: string, data: unknown): void {
    flutterChannelDataSource.receive(route, data);
}
const CFI = 'epubcfi(/6/4!/4/2/1:0)';
const END_CFI = 'epubcfi(/6/4!/4/2/1:9)';
const COLOR = '#ffeb3b';

/** A `<foliate-view>` stand-in: real events, no book. The end CFI resolves to nothing, so the drawn range is left as given. */
function makeView(): FakeAnnotationView {
    return new FakeAnnotationView();
}

const RECTS = [new DOMRect(10, 20, 100, 16)];

/** A range over text laid out at [RECTS]. */
function buildRange(): Range {
    const range = document.createRange();
    range.selectNodeContents(document.body);
    range.cloneRange = () => Object.assign(document.createRange(), { getClientRects: () => RECTS });
    return range;
}

/** The shape [draw] draws over [RECTS]: filled or stroked, and what it is made of. Its colour goes by the page. */
function readDrawing(draw: OverlayerDrawFn): string {
    const drawing = draw(RECTS, { color: COLOR }) as Element;
    return `${drawing.getAttribute('fill') === 'none'} ${drawing.innerHTML}`;
}

/**
 * Adds one highlight with [style] over the bridge, has foliate ask how to
 * draw it over [RECTS], and returns the function the service answers with.
 */
function drawFunctionOf(style: string): OverlayerDrawFn {
    const view = makeView();
    const service = new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), new FakeAnnotationReaderRepository(view) as any, new FakeLookupState() as any, new FakeTextMarkService());
    receive('addHighlight', {
        id: 'highlight-001', cfi: CFI, endCfi: END_CFI, color: COLOR, style,
    });
    service.attachToView(view);

    const draw = jest.fn();
    view.dispatchEvent(new CustomEvent('draw-annotation', {
        detail: {
            draw, annotation: { value: CFI }, doc: null, range: buildRange(),
        },
    }));

    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw.mock.calls[0][1]).toEqual({ color: COLOR });
    return draw.mock.calls[0][0];
}

describe('HighlightService — the styles Dart sends (shared fixture)', () => {
    const { sent, neverSent } = readBridgeCodesOf('HighlightStyle');
    const drawFunctionOfStyle: Record<string, OverlayerDrawFn> = {
        highlight: Overlayer.highlight,
        underline: Overlayer.underline,
        squiggly: Overlayer.squiggly,
        strikethrough: Overlayer.strikethrough,
    };

    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('has a drawing function for every style Dart sends, and for no other', () => {
        expect(neverSent).toEqual([]);
        expect(Object.keys(drawFunctionOfStyle).sort()).toEqual([...sent].sort());
    });

    it('foliate has a function of its own for each of the four styles', () => {
        const functions = Object.values(drawFunctionOfStyle);

        for (const drawFunction of functions) {
            expect(typeof drawFunction).toBe('function');
        }
        expect(new Set(functions.map(readDrawing)).size).toBe(functions.length);
    });

    it.each(sent)('style "%s" is drawn with its own function', (code) => {
        expect(readDrawing(drawFunctionOf(code))).toBe(readDrawing(drawFunctionOfStyle[code]));
    });

    // `highlight` is also the fallback, so its row above cannot tell the
    // style being recognised from it being fallen back to; this is the
    // fallback's own case.
    it('a style it does not know is drawn as a plain highlight', () => {
        expect(readDrawing(drawFunctionOf('wavy'))).toBe(readDrawing(Overlayer.highlight));
    });
});

describe('HighlightService — a malformed message from Dart', () => {
    const GOOD = {
        id: 'highlight-001', cfi: CFI, endCfi: END_CFI, color: COLOR, style: 'highlight',
    };

    let view: ReturnType<typeof makeView>;
    let warn: jest.SpyInstance;

    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        view = makeView();
        new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), new FakeAnnotationReaderRepository(view) as any, new FakeLookupState() as any, new FakeTextMarkService());
        receive('addHighlight', GOOD);
        view.addAnnotation.mockClear();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    // The whole message is not
    // handled, and the highlights already held stay as they are.
    it.each([
        ['addHighlight', undefined], ['addHighlight', {}], ['updateHighlight', { id: 'highlight-001' }],
        ['loadHighlights', undefined], ['loadHighlights', { highlights: 'x' }],
        ['loadHighlights', { highlights: [GOOD, { id: 'bad' }] }],
        ['removeHighlight', {}],
    ])('%s with %p is warned of and ignored: nothing drawn, nothing removed', (route, payload) => {
        receive(route, payload);

        expect(view.addAnnotation).not.toHaveBeenCalled();
        expect(view.deleteAnnotation).not.toHaveBeenCalled();
        expect(warn.mock.calls).toEqual([[`${route}: malformed payload`]]);
    });
});

describe('HighlightService — an empty-string id', () => {
    it('addHighlight with id "" is stored and drawn, as the id of any other highlight is', () => {
        const view = makeView();
        const service = new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), new FakeAnnotationReaderRepository(view) as any, new FakeLookupState() as any, new FakeTextMarkService());

        receive('addHighlight', {
            id: '', cfi: CFI, endCfi: END_CFI, color: COLOR, style: 'highlight',
        });
        service.attachToView(view);

        expect(view.addAnnotation).toHaveBeenCalledTimes(1);
        expect(view.addAnnotation.mock.calls[0][0]).toMatchObject({ value: CFI });
    });
});

describe('HighlightService — updateHighlight', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('a new colour for a held highlight takes the old drawing off and draws it again in the new colour', () => {
        const view = makeView();
        new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), new FakeAnnotationReaderRepository(view) as any, new FakeLookupState() as any, new FakeTextMarkService());
        receive('addHighlight', {
            id: 'highlight-001', cfi: CFI, endCfi: END_CFI, color: COLOR, style: 'highlight',
        });
        view.addAnnotation.mockClear();

        receive('updateHighlight', {
            id: 'highlight-001', cfi: CFI, endCfi: END_CFI, color: '#4caf50', style: 'underline',
        });

        expect(view.deleteAnnotation.mock.calls).toEqual([[{ value: CFI, color: COLOR, style: 'highlight' }]]);
        expect(view.addAnnotation.mock.calls).toEqual([[{ value: CFI, color: '#4caf50', style: 'underline' }]]);
    });
});

describe('HighlightService — restoring, loading and removing', () => {
    const OTHER_CFI = 'epubcfi(/6/6!/4/2/1:0)';
    const FIRST = {
        id: 'highlight-001', cfi: CFI, endCfi: END_CFI, color: COLOR, style: 'highlight',
    };
    const SECOND = {
        id: 'highlight-002', cfi: OTHER_CFI, endCfi: END_CFI, color: COLOR, style: 'highlight',
    };
    let log: jest.SpyInstance;

    beforeEach(() => {
        log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
        flutterChannelDataSource.sendMock.mockClear();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('a section that loads gets only the highlights that resolve to it', () => {
        const view = new FakeAnnotationView({ index: 1 });
        const service = new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), new FakeAnnotationReaderRepository(view) as any, new FakeLookupState() as any, new FakeTextMarkService());
        receive('addHighlight', FIRST);
        service.attachToView(view);
        view.addAnnotation.mockClear();

        view.dispatchEvent(new CustomEvent('create-overlay', { detail: { index: 0 } }));
        expect(view.addAnnotation).not.toHaveBeenCalled();

        view.dispatchEvent(new CustomEvent('create-overlay', { detail: { index: 1 } }));
        expect(view.addAnnotation.mock.calls).toEqual([[{ value: CFI, color: COLOR, style: 'highlight' }]]);
    });

    it('a highlight whose position resolves to nothing is not drawn, and a section shown meanwhile is attached without error', () => {
        const view = new FakeAnnotationView(null);
        view.renderer.getContents.mockReturnValue([{ index: 0 }]);
        const service = new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), new FakeAnnotationReaderRepository(view) as any, new FakeLookupState() as any, new FakeTextMarkService());
        receive('addHighlight', FIRST);
        view.addAnnotation.mockClear();

        expect(() => service.attachToView(view)).not.toThrow();

        expect(view.addAnnotation).not.toHaveBeenCalled();
    });

    it('a fixed-layout spread holds two sections: each gets the highlights that resolve to it when the view is attached', () => {
        const view = new FakeAnnotationView({ index: 1 });
        view.resolveNavigation.mockImplementation((cfi: string) => ({ index: cfi === CFI ? 1 : 2 }));
        view.renderer.getContents.mockReturnValue([{ index: 1 }, { index: 2 }]);
        const service = new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), new FakeAnnotationReaderRepository(view) as any, new FakeLookupState() as any, new FakeTextMarkService());
        receive('addHighlight', FIRST);
        receive('addHighlight', SECOND);
        view.addAnnotation.mockClear();

        service.attachToView(view);

        expect(view.addAnnotation.mock.calls).toEqual([
            [{ value: CFI, color: COLOR, style: 'highlight' }],
            [{ value: OTHER_CFI, color: COLOR, style: 'highlight' }],
        ]);
    });

    it('loading highlights logs how many arrived', () => {
        new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), new FakeAnnotationReaderRepository(makeView()) as any, new FakeLookupState() as any, new FakeTextMarkService());

        receive('loadHighlights', { highlights: [FIRST, SECOND] });

        expect(log).toHaveBeenCalledWith('[Highlight] loadHighlights count=2');
    });

    it('removing one highlight takes only that one off, and logs its id', () => {
        const view = makeView();
        const service = new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), new FakeAnnotationReaderRepository(view) as any, new FakeLookupState() as any, new FakeTextMarkService());
        receive('addHighlight', FIRST);
        receive('addHighlight', SECOND);
        service.attachToView(view);

        receive('removeHighlight', { id: 'highlight-002' });

        expect(log).toHaveBeenCalledWith('[Highlight] removeHighlight id=highlight-002');
        expect(view.deleteAnnotation.mock.calls).toEqual([[{ value: OTHER_CFI, color: COLOR, style: 'highlight' }]]);
    });
});

/** The view of the section document: it holds the document and turns a range into a CFI. */
class FakeSelectingView extends FakeAnnotationView {
    readonly getCFI = jest.fn((_index: number, _range: unknown) => 'epubcfi(/6/4!/4/2/1:0)');

    constructor(doc: Document) {
        super();
        this.renderer.getContents.mockReturnValue([{ index: 2, doc }]);
    }
}

describe('HighlightService — a selection that ends', () => {
    let frame: HTMLIFrameElement;
    let doc: Document;
    let service: HighlightService;
    let view: FakeSelectingView;
    let reader: FakeAnnotationReaderRepository;

    /** Lets the debounce of the selection change run out. */
    function settleSelection(): void {
        doc.dispatchEvent(new Event('selectionchange'));
        jest.advanceTimersByTime(300);
    }

    function listRoutesSent(): string[] {
        return flutterChannelDataSource.sendMock.mock.calls.map(([route]) => route as string);
    }

    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        flutterChannelDataSource.sendMock.mockClear();
        // An iframe's document is a real section document, with a real selection of its own.
        frame = document.createElement('iframe');
        document.body.appendChild(frame);
        doc = frame.contentDocument as Document;
        doc.body.textContent = ' 鯨 ';
        view = new FakeSelectingView(doc);
        reader = new FakeAnnotationReaderRepository(view);
        service = new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), reader as any, new FakeLookupState() as any, new FakeTextMarkService());
        service.attachSelectionListener(doc);
    });

    afterEach(() => {
        frame.remove();
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('text being selected calls off the wait for a preloaded page, and the page has a selection until it is dropped', () => {
        const selection = doc.getSelection() as Selection;
        doc.dispatchEvent(new Event('selectionchange'));
        expect(service.isTextSelected).toBe(false);
        expect(reader.stopPreloadedPageWait).not.toHaveBeenCalled();

        selection.selectAllChildren(doc.body);
        doc.dispatchEvent(new Event('selectionchange'));
        expect(service.isTextSelected).toBe(true);
        expect(reader.stopPreloadedPageWait).toHaveBeenCalledTimes(1);

        selection.removeAllRanges();
        doc.dispatchEvent(new Event('selectionchange'));
        expect(service.isTextSelected).toBe(false);
        expect(reader.stopPreloadedPageWait).toHaveBeenCalledTimes(1);
    });

    it('text selected in one of two documents in view counts', () => {
        const other = document.implementation.createHTMLDocument();
        jest.spyOn(view.renderer, 'getContents').mockReturnValue([{ doc: other }, { doc }] as any);
        (doc.getSelection() as Selection).selectAllChildren(doc.body);

        expect(service.isTextSelected).toBe(true);
    });

    it('a selection that is dropped after Flutter was told of it is reported dismissed once, and a drop with none held says nothing', () => {
        const selection = doc.getSelection() as Selection;
        settleSelection();
        expect(listRoutesSent()).toEqual([]);

        selection.selectAllChildren(doc.body);
        settleSelection();
        expect(flutterChannelDataSource.sendMock.mock.calls.map(([route, dto]) => [route, readWireOf(dto)]))
            .toEqual([['onTextSelected', {
                startCfi: 'epubcfi(/6/4!/4/2/1:0)', endCfi: 'epubcfi(/6/4!/4/2/1:0)', text: '鯨',
            }]]);

        selection.removeAllRanges();
        settleSelection();
        settleSelection();

        expect(flutterChannelDataSource.sendMock.mock.calls.slice(1)).toEqual([['onSelectionDismissed']]);
        expect((console.log as jest.Mock).mock.calls.filter(([message]) => String(message).includes('dismissed')))
            .toEqual([['[Highlight] selection dismissed (was active)']]);
    });

    it('a new selection is reported at once, and the changes a dragged handle makes only once it rests', () => {
        doc.body.textContent = 'ghostly castle';
        const text = doc.body.firstChild as Text;
        const selection = doc.getSelection() as Selection;
        const listTextsSent = (): string[] => flutterChannelDataSource.sendMock.mock.calls
            .map(([, dto]) => (readWireOf(dto) as { text: string }).text);

        selection.setBaseAndExtent(text, 0, text, 7);
        doc.dispatchEvent(new Event('selectionchange'));
        expect(listRoutesSent()).toEqual(['onTextSelected']);
        expect(listTextsSent()).toEqual(['ghostly']);

        for (const end of [9, 11, 14]) {
            selection.setBaseAndExtent(text, 0, text, end);
            doc.dispatchEvent(new Event('selectionchange'));
            jest.advanceTimersByTime(299);
        }
        expect(listTextsSent()).toEqual(['ghostly']);

        jest.advanceTimersByTime(1);
        expect(listTextsSent()).toEqual(['ghostly', 'ghostly castle']);
    });

    it('a selection that collapses for a moment while a handle is dragged is not reported dismissed', () => {
        const selection = doc.getSelection() as Selection;
        selection.selectAllChildren(doc.body);
        settleSelection();

        selection.removeAllRanges();
        doc.dispatchEvent(new Event('selectionchange'));
        jest.advanceTimersByTime(100);
        selection.selectAllChildren(doc.body);
        settleSelection();

        expect(listRoutesSent()).not.toContain('onSelectionDismissed');
    });

    it('adding a highlight takes the selection away in each document shown', () => {
        doc.getSelection()?.selectAllChildren(doc.body);

        receive('addHighlight', {
            id: 'h-1', cfi: CFI, endCfi: END_CFI, color: COLOR, style: 'highlight',
        });

        expect(doc.getSelection()?.rangeCount).toBe(0);
    });

    it('Flutter\'s clearSelection takes the selection away in each document shown', () => {
        doc.getSelection()?.selectAllChildren(doc.body);

        receive('clearSelection', undefined);

        expect(doc.getSelection()?.rangeCount).toBe(0);
    });

    it('a tap in the page margins takes the selection away and reports it dismissed once', () => {
        service.attachToView(view as never);
        doc.getSelection()?.selectAllChildren(doc.body);
        settleSelection();
        flutterChannelDataSource.sendMock.mockClear();

        view.dispatchEvent(new MouseEvent('click'));

        expect(doc.getSelection()?.rangeCount).toBe(0);
        expect(listRoutesSent()).toEqual(['onSelectionDismissed']);
        settleSelection();
        expect(listRoutesSent()).toEqual(['onSelectionDismissed']);
    });

    it('a document foliate has unloaded (no doc) is passed over when the selection is cleared', () => {
        doc.getSelection()?.selectAllChildren(doc.body);
        view.renderer.getContents.mockReturnValue([{ index: 1, doc: undefined }, { index: 2, doc }]);

        receive('clearSelection', undefined);
        receive('addHighlight', {
            id: 'h-2', cfi: CFI, endCfi: END_CFI, color: COLOR, style: 'highlight',
        });

        expect(doc.getSelection()?.rangeCount).toBe(0);
    });

    it('a document with no selection at all is a dropped one', () => {
        // A document with no window has no selection, as foliate's unloaded section has none.
        const windowless = document.implementation.createHTMLDocument('windowless');
        expect(windowless.getSelection()).toBeNull();
        service.attachSelectionListener(windowless);
        doc.getSelection()?.selectAllChildren(doc.body);
        settleSelection();

        windowless.dispatchEvent(new Event('selectionchange'));
        jest.advanceTimersByTime(300);

        expect(listRoutesSent()).toEqual(['onTextSelected', 'onSelectionDismissed']);
    });
});

describe('HighlightService — a selection while a word is being looked up', () => {
    let frame: HTMLIFrameElement;
    let doc: Document;
    let lookupState: FakeLookupState;

    function listRoutesSent(): string[] {
        return flutterChannelDataSource.sendMock.mock.calls.map(([route]) => route as string);
    }

    /** Selects the whole body and tells the document, as a browser does. */
    function selectBody(): void {
        doc.getSelection()?.selectAllChildren(doc.body);
        doc.dispatchEvent(new Event('selectionchange'));
    }

    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        flutterChannelDataSource.sendMock.mockClear();
        frame = document.createElement('iframe');
        document.body.appendChild(frame);
        doc = frame.contentDocument as Document;
        doc.body.textContent = 'whale';
        lookupState = new FakeLookupState(true);
        new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), new FakeAnnotationReaderRepository(new FakeSelectingView(doc)) as any, lookupState as any)
            .attachSelectionListener(doc);
    });

    afterEach(() => {
        frame.remove();
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('it is taken away from the document and nothing is sent about it, also after the debounce', () => {
        selectBody();

        expect(doc.getSelection()?.rangeCount).toBe(0);
        // The browser reports the removal as a change of its own.
        doc.dispatchEvent(new Event('selectionchange'));
        jest.advanceTimersByTime(300);
        jest.runOnlyPendingTimers();
        expect(listRoutesSent()).toEqual([]);
    });

    it('a selection that arrives again during the same lookup is taken away too', () => {
        selectBody();
        jest.advanceTimersByTime(100);
        selectBody();
        jest.advanceTimersByTime(300);

        expect(doc.getSelection()?.rangeCount).toBe(0);
        expect(listRoutesSent()).toEqual([]);
    });

    it('once the lookup has closed, a selection is reported as usual and so is its dismissal', () => {
        selectBody();
        jest.advanceTimersByTime(300);

        lookupState.isLookingUp = false;
        selectBody();
        jest.advanceTimersByTime(300);

        expect(doc.getSelection()?.toString()).toBe('whale');
        expect(listRoutesSent()).toEqual(['onTextSelected']);
        doc.getSelection()?.removeAllRanges();
        doc.dispatchEvent(new Event('selectionchange'));
        jest.advanceTimersByTime(300);
        expect(listRoutesSent()).toEqual(['onTextSelected', 'onSelectionDismissed']);
    });
});

describe('HighlightService with LookupService — one press on one document', () => {
    let frame: HTMLIFrameElement;
    let doc: Document;
    let lookupService: LookupService;
    let findWord: LookupReadingAid['findWord'];

    function listRoutesSent(): string[] {
        return flutterChannelDataSource.sendMock.mock.calls.map(([route]) => route as string);
    }

    function selectBody(): void {
        doc.getSelection()?.selectAllChildren(doc.body);
        doc.dispatchEvent(new Event('selectionchange'));
    }

    function pointerDown(): void {
        firePointer(doc.body, 'pointerdown', 50, 50, { timeStamp: 5000 });
    }

    function pointerUp(): void {
        firePointer(doc.body, 'pointerup', 50, 50, { timeStamp: 5300 });
    }

    /** The routes sent, each once: how often a resting selection is reported is not what these tests pin. */
    function listDistinctRoutesSent(): string[] {
        return [...new Set(listRoutesSent())];
    }

    /** Lets the word be found, the selection debounce run out and the removal be reported. */
    async function settleAsync(): Promise<void> {
        await jest.advanceTimersByTimeAsync(300);
        doc.dispatchEvent(new Event('selectionchange'));
        await jest.advanceTimersByTimeAsync(300);
    }

    /** Both services over a section document of [text], each listening to it; a press lands on the first character. */
    function attachBoth(text: string): void {
        const textNode = doc.createTextNode(text);
        doc.body.appendChild(textNode);
        const createRange = doc.createRange.bind(doc);
        jest.spyOn(doc, 'createRange').mockImplementation((): Range => {
            const range = createRange();
            Object.assign(range, {
                getBoundingClientRect: (): DOMRect => new DOMRect(10, 20, 30, 15),
                getClientRects: (): DOMRect[] => [],
            });
            return range;
        });
        Object.assign(doc, {
            caretRangeFromPoint: (): Range => {
                const range = doc.createRange();
                range.setStart(textNode, 0);
                return range;
            },
        });
        const readingAid = new LookupReadingAid(flutterChannelDataSource);
        findWord = readingAid.findWord;
        lookupService = new LookupService(
            new LookupHostRepositoryImpl(flutterChannelDataSource),
            new FakeLookupReaderRepository([new FakeLoadedContent(doc, 0)]) as never,
            readingAid.service,
            buildLookupDocumentRepository(),
            new LookupEnglishWordFinder(),
            new LookupSentenceFinder(),
            buildTextMarkColorRepository(),
        );
        lookupService.attachTapListener(doc);
        new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), new FakeAnnotationReaderRepository(new FakeSelectingView(doc)) as any, lookupService)
            .attachSelectionListener(doc);
    }

    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
        flutterChannelDataSource.sendMock.mockClear();
        frame = document.createElement('iframe');
        document.body.appendChild(frame);
        doc = frame.contentDocument as Document;
    });

    afterEach(() => {
        frame.remove();
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it.each(['whale', '鯨'])('%s: pointerup, then the selection: onWordTapped, and the selection is gone from the page without being reported', async (text: string) => {
        attachBoth(text);

        pointerDown();
        pointerUp();
        selectBody();
        await settleAsync();

        expect(listRoutesSent()).toEqual(['onWordTapped', 'pageMarksRepainted']);
        expect(doc.getSelection()?.rangeCount).toBe(0);
    });

    it.each(['whale', '鯨'])('%s: the selection, then pointerup: only onTextSelected, and the selection stays', async (text: string) => {
        attachBoth(text);

        pointerDown();
        selectBody();
        pointerUp();
        await settleAsync();

        expect(listDistinctRoutesSent()).toEqual(['onTextSelected']);
        expect(doc.getSelection()?.toString()).toBe(text);
    });

    it('a later press can select text while a word is still being found; the word then takes that selection away', async () => {
        let finishSearch: (word: ReadingAidWordEntity) => void = () => undefined;
        attachBoth('鯨');
        findWord.mockReturnValueOnce(new Promise((resolve) => {
            finishSearch = resolve;
        }));
        pointerDown();
        pointerUp();
        await settleAsync();

        pointerDown();
        selectBody();
        await settleAsync();
        expect(listDistinctRoutesSent()).toEqual(['onTextSelected']);
        expect(doc.getSelection()?.toString()).toBe('鯨');

        finishSearch(buildLoneZhWord(0, '鯨'));
        await jest.advanceTimersByTimeAsync(0);
        expect(listDistinctRoutesSent()).toEqual(['onTextSelected', 'onWordTapped']);
        expect(doc.getSelection()?.rangeCount).toBe(0);

        await settleAsync();
        doc.dispatchEvent(new Event('selectionchange'));
        await settleAsync();
        expect(doc.getSelection()?.rangeCount).toBe(0);
        expect(listDistinctRoutesSent()).toEqual(['onTextSelected', 'onWordTapped', 'pageMarksRepainted', 'onSelectionDismissed']);
    });

    it('after the popover is closed, a selection on the same document is reported again', async () => {
        attachBoth('whale');
        pointerDown();
        pointerUp();
        await settleAsync();

        pointerDown();
        pointerUp();
        selectBody();
        await settleAsync();

        expect(listDistinctRoutesSent()).toEqual(['onWordTapped', 'onLookupDismissRequested', 'onTextSelected']);
    });
});
