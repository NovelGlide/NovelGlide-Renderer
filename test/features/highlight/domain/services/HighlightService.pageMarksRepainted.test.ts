import { HighlightDocumentRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightDocumentRepositoryImpl';
import { HighlightHostRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightHostRepositoryImpl';
import { HighlightService } from '@src/features/highlight/domain/services/HighlightService';
import { FakeAnnotationReaderRepository, FakeAnnotationView } from '../../../../support/FakeAnnotationView';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeLookupState } from '../../../../support/FakeLookupState';
import { FakeTextMarkService } from '../../../../support/FakeTextMarkService';

/**
 * `HighlightService` sends `pageMarksRepainted` once a selection that went
 * away, or a highlight that was added, changed or removed, is painted: Flutter
 * takes its picture of the page again on it, and a message sent before the
 * paint would make it take the old page again.
 */

const HIGHLIGHT = {
    id: 'highlight-001',
    cfi: 'epubcfi(/6/4!/4/2/1:0)',
    endCfi: 'epubcfi(/6/4!/4/2/1:9)',
    color: '#ffeb3b',
    style: 'highlight',
};

/** A promise a test settles by hand. */
class HeldPromise {
    resolve!: () => void;

    readonly promise = new Promise<void>((resolve) => { this.resolve = resolve; });
}

/** Lets every promise already settled run its callbacks. */
async function flushPromisesAsync(): Promise<void> {
    await new Promise((resolve) => { setTimeout(resolve, 0); });
}

describe('HighlightService — pageMarksRepainted', () => {
    let channel: FakeFlutterChannelDataSource;
    let view: FakeAnnotationView;
    let reader: FakeAnnotationReaderRepository;
    let service: HighlightService;

    function countRepaints(): number {
        return channel.sendMock.mock.calls.filter(([route]) => route === 'pageMarksRepainted').length;
    }

    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
        channel = new FakeFlutterChannelDataSource();
        view = new FakeAnnotationView();
        reader = new FakeAnnotationReaderRepository(view);
        service = new HighlightService(new HighlightDocumentRepositoryImpl(), new HighlightHostRepositoryImpl(channel), reader as any, new FakeLookupState() as any, new FakeTextMarkService());
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('an added highlight is told of only after it is drawn and then painted', async () => {
        const drawing = new HeldPromise();
        const paint = new HeldPromise();
        view.addAnnotation.mockReturnValueOnce(drawing.promise);
        reader.waitForPaintCommitAsync.mockReturnValueOnce(paint.promise);

        channel.receive('addHighlight', HIGHLIGHT);
        await flushPromisesAsync();
        expect(reader.waitForPaintCommitAsync).not.toHaveBeenCalled();

        drawing.resolve();
        await flushPromisesAsync();
        expect(reader.waitForPaintCommitAsync).toHaveBeenCalledTimes(1);
        expect(countRepaints()).toBe(0);

        paint.resolve();
        await flushPromisesAsync();
        expect(countRepaints()).toBe(1);
    });

    it('a removed highlight is told of only after it is taken off', async () => {
        channel.receive('addHighlight', HIGHLIGHT);
        await flushPromisesAsync();
        channel.sendMock.mockClear();
        const removal = new HeldPromise();
        view.deleteAnnotation.mockReturnValueOnce(removal.promise);

        channel.receive('removeHighlight', { id: HIGHLIGHT.id });
        await flushPromisesAsync();
        expect(countRepaints()).toBe(0);

        removal.resolve();
        await flushPromisesAsync();
        expect(countRepaints()).toBe(1);
    });

    it('removing a highlight the page does not hold tells nothing', async () => {
        channel.receive('removeHighlight', { id: 'unknown' });
        await flushPromisesAsync();

        expect(countRepaints()).toBe(0);
    });

    it('a changed highlight is told of once, after the new drawing', async () => {
        channel.receive('addHighlight', HIGHLIGHT);
        await flushPromisesAsync();
        channel.sendMock.mockClear();
        const drawing = new HeldPromise();
        view.addAnnotation.mockReturnValueOnce(drawing.promise);

        channel.receive('updateHighlight', { ...HIGHLIGHT, color: '#4caf50' });
        await flushPromisesAsync();
        expect(countRepaints()).toBe(0);

        drawing.resolve();
        await flushPromisesAsync();
        expect(countRepaints()).toBe(1);
    });

    it('loaded highlights are told of once, after the old ones are off and every new one is drawn', async () => {
        channel.receive('loadHighlights', { highlights: [HIGHLIGHT] });
        await flushPromisesAsync();
        channel.sendMock.mockClear();
        const removal = new HeldPromise();
        const drawing = new HeldPromise();
        view.deleteAnnotation.mockReturnValueOnce(removal.promise);
        view.addAnnotation.mockReturnValueOnce(drawing.promise);

        channel.receive('loadHighlights', { highlights: [{ ...HIGHLIGHT, id: 'highlight-002' }] });
        removal.resolve();
        await flushPromisesAsync();
        expect(countRepaints()).toBe(0);

        drawing.resolve();
        await flushPromisesAsync();
        expect(countRepaints()).toBe(1);
    });

    it('a drawing that fails is reported, and the page is still told of', async () => {
        const error = new Error('draw failed');
        view.addAnnotation.mockRejectedValueOnce(error);

        channel.receive('addHighlight', HIGHLIGHT);
        await flushPromisesAsync();

        expect(console.error).toHaveBeenCalledWith(error);
        expect(countRepaints()).toBe(1);
    });

    it('a wait for the paint that fails is reported, and the page is still told of', async () => {
        const error = new Error('paint failed');
        reader.waitForPaintCommitAsync.mockRejectedValueOnce(error);

        channel.receive('addHighlight', HIGHLIGHT);
        await flushPromisesAsync();

        expect(console.error).toHaveBeenCalledWith(error);
        expect(countRepaints()).toBe(1);
    });

    it('a message the host refuses is reported', async () => {
        const error = new Error('send failed');
        channel.sendMock.mockImplementationOnce(() => { throw error; });

        channel.receive('addHighlight', HIGHLIGHT);
        await flushPromisesAsync();

        expect(console.error).toHaveBeenCalledWith(error);
    });

    it('a selection is told of when it goes away, not when it is made or moved, nor when there was none', async () => {
        const frame = document.createElement('iframe');
        document.body.appendChild(frame);
        const doc = frame.contentDocument as Document;
        doc.body.textContent = 'whale';
        view.renderer.getContents.mockReturnValue([]);
        service.attachSelectionListener(doc);
        // Told by hand: jsdom sends its own selectionchange late, and it repeats nothing.
        const selection = doc.getSelection() as Selection;

        doc.dispatchEvent(new Event('selectionchange'));
        await flushPromisesAsync();
        expect(countRepaints()).toBe(0);

        selection.selectAllChildren(doc.body);
        doc.dispatchEvent(new Event('selectionchange'));
        doc.dispatchEvent(new Event('selectionchange'));
        await flushPromisesAsync();
        expect(countRepaints()).toBe(0);

        selection.removeAllRanges();
        doc.dispatchEvent(new Event('selectionchange'));
        doc.dispatchEvent(new Event('selectionchange'));
        await flushPromisesAsync();
        expect(countRepaints()).toBe(1);

        frame.remove();
    });
});
