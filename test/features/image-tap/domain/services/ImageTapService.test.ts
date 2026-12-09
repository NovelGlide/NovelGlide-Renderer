import { FoliateFrameScaleDataSource } from '@src/core/foliate/data/data_sources/FoliateFrameScaleDataSource';
import { ImageTapImageRepositoryImpl } from '@src/features/image-tap/data/repositories/ImageTapImageRepositoryImpl';
import { ImageTapHostRepositoryImpl } from '@src/features/image-tap/data/repositories/ImageTapHostRepositoryImpl';
import { ImageTapService } from '@src/features/image-tap/domain/services/ImageTapService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { firePointer } from '../../../../support/FirePointer';
import { waitUntilAsync } from '../../../../support/WaitUntil';
import { FakeFoliateBlobDataSource } from '../../../../support/FakeFoliateBlobDataSource';

/**
 * `ImageTapService`: which gestures on a picture open it in the host's
 * viewer. A tap does (one finger, held briefly, moved little). A swipe is the
 * page turn, a long press the platform's own, and a second finger a pinch:
 * none of those open it. How far a finger moved is judged on the screen, so a
 * fixed-layout page drawn at 0.5 counts twice the document's pixels.
 *
 * jsdom has no `PointerEvent`: the events are `MouseEvent`s of the pointer
 * types, given the pointer fields the service reads.
 *
 * Techniques: equivalence partitioning (tap, swipe, long press, pinch),
 * boundary value (the slop and the hold limit), decision table (element kind
 * by source kind), error guessing (a missing blob, a failed fetch).
 */

/**
 * Lets the async send (blob, then the file reader) run to its end. A tap that
 * opens the picture is waited for until its message is posted ([isOpened]);
 * for one that must open nothing there is no event to wait for, so it is a
 * short fixed wait, which a slow runner can only make a false pass, never a failure.
 */
/** The reader of a fixed-layout book and of a reflowed one: only `isFixedLayout` is read. */
/** A reader repository over a book of the given layout, reading frame scales as the real one does. */
function buildReaderRepository(isFixedLayout: boolean): never {
    const frameScaleDataSource = new FoliateFrameScaleDataSource();
    return {
        isFixedLayout,
        readFrameScale: (doc: Document): number => frameScaleDataSource.readScale(doc),
    } as never;
}

const FIXED_LAYOUT_BOOK = buildReaderRepository(true);
const REFLOWED_BOOK = buildReaderRepository(false);

async function settleAsync(isOpened?: () => boolean): Promise<void> {
    if (isOpened) {
        await waitUntilAsync(isOpened, 'the picture to open');
        return;
    }
    await new Promise((resolve) => {
        setTimeout(resolve, 20);
    });
}

describe('ImageTapService', () => {
    let channel: FakeFlutterChannelDataSource;
    let registry: FakeFoliateBlobDataSource;
    let service: ImageTapService;
    let image: HTMLImageElement;

    beforeEach(() => {
        channel = new FakeFlutterChannelDataSource();
        registry = new FakeFoliateBlobDataSource();
        registry.getMock.mockReturnValue(new Blob(['png-bytes'], { type: 'image/png' }));
        service = new ImageTapService({ imageTapHostRepository: new ImageTapHostRepositoryImpl({ flutterChannelDataSource: channel }), imageTapImageRepository: new ImageTapImageRepositoryImpl({ foliateBlobDataSource: registry }), foliateReaderRepository: FIXED_LAYOUT_BOOK });
        document.body.innerHTML = '<img id="pic" src="blob:http://x/one">';
        image = document.getElementById('pic') as HTMLImageElement;
        service.attachToDoc(document);
    });

    afterEach(() => {
        document.body.replaceChildren();
        jest.restoreAllMocks();
    });

    /** A finger down at (10, 10) then up [dx] along x after [ms]. */
    async function tap(dx: number = 0, ms: number = 50, isExpectedToOpen: boolean = false): Promise<void> {
        firePointer(image, 'pointerdown', 10, 10, { timeStamp: 1000 });
        firePointer(image, 'pointerup', 10 + dx, 10, { timeStamp: 1000 + ms });
        await settleAsync(isExpectedToOpen ? () => channel.sendMock.mock.calls.length > 0 : undefined);
    }

    describe('a tap', () => {
        it('opens the picture: the bytes go to the host as a data URL', async () => {
            await tap(0, 50, true);

            expect(channel.sendMock).toHaveBeenCalledTimes(1);
            expect(channel.sendMock).toHaveBeenCalledWith('imageClick', expect.objectContaining({
                src: expect.stringMatching(/^data:image\/png;base64,/),
            }));
        });

        it('takes the tap away from what is under the picture', () => {
            const up = jest.fn();
            document.body.addEventListener('pointerup', up);

            firePointer(image, 'pointerdown', 10, 10);
            firePointer(image, 'pointerup', 10, 10, { timeStamp: 50 });

            expect(up).not.toHaveBeenCalled();
        });

        it('keeps the tap from becoming a click or a selection on the page under it', () => {
            firePointer(image, 'pointerdown', 10, 10);
            const up = firePointer(image, 'pointerup', 10, 10, { timeStamp: 50 });

            expect(up.defaultPrevented).toBe(true);
        });

        it('may move as far as the slop, and no further (10 screen px)', async () => {
            await tap(10, 50, true);
            expect(channel.sendMock).toHaveBeenCalledTimes(1);

            channel.sendMock.mockClear();
            await tap(10.5);
            expect(channel.sendMock).not.toHaveBeenCalled();
        });

        it('may be held as long as the limit, and no longer (500 ms)', async () => {
            await tap(0, 500, true);
            expect(channel.sendMock).toHaveBeenCalledTimes(1);

            channel.sendMock.mockClear();
            await tap(0, 501);
            expect(channel.sendMock).not.toHaveBeenCalled();
        });
    });

    describe('a gesture that is not a tap', () => {
        it('a swipe over the picture is the page turn: nothing opens', async () => {
            await tap(80);

            expect(channel.sendMock).not.toHaveBeenCalled();
        });

        it('a swipe along y is judged by the distance, not the x alone', async () => {
            firePointer(image, 'pointerdown', 10, 10);
            firePointer(image, 'pointerup', 10, 40, { timeStamp: 50 });
            await settleAsync();

            expect(channel.sendMock).not.toHaveBeenCalled();
        });

        it('a long press leaves the picture closed', async () => {
            await tap(0, 900);

            expect(channel.sendMock).not.toHaveBeenCalled();
        });

        it('a second finger makes a pinch: neither finger opens it', async () => {
            firePointer(image, 'pointerdown', 10, 10, { pointerId: 1 });
            firePointer(image, 'pointerdown', 30, 10, { pointerId: 2, isPrimary: false });
            firePointer(image, 'pointerup', 10, 10, { pointerId: 1, timeStamp: 50 });
            firePointer(image, 'pointerup', 30, 10, { pointerId: 2, isPrimary: false, timeStamp: 50 });
            await settleAsync();

            expect(channel.sendMock).not.toHaveBeenCalled();
        });

        it('a tap after a pinch opens it again', async () => {
            firePointer(image, 'pointerdown', 10, 10, { pointerId: 1 });
            firePointer(image, 'pointerdown', 30, 10, { pointerId: 2, isPrimary: false });
            firePointer(image, 'pointerup', 10, 10, { pointerId: 1, timeStamp: 50 });
            firePointer(image, 'pointerup', 30, 10, { pointerId: 2, isPrimary: false, timeStamp: 50 });

            await tap(0, 50, true);

            expect(channel.sendMock).toHaveBeenCalledTimes(1);
        });

        it('a touch the system cancels (a swipe it took for scrolling) opens nothing, even when its pointer id comes up again', async () => {
            firePointer(image, 'pointerdown', 10, 10);
            firePointer(image, 'pointercancel', 10, 10);
            firePointer(image, 'pointerup', 10, 10, { timeStamp: 50 });
            await settleAsync();

            expect(channel.sendMock).not.toHaveBeenCalled();
        });

        it('a swipe is left to the page: the pointerup goes on to the page turn and is not prevented', () => {
            const pageUp = jest.fn();
            document.body.addEventListener('pointerup', pageUp);

            firePointer(image, 'pointerdown', 10, 10);
            const up = firePointer(image, 'pointerup', 90, 10, { timeStamp: 50 });

            expect(up.defaultPrevented).toBe(false);
            expect(pageUp).toHaveBeenCalledTimes(1);
        });

        it('a long press is left to the platform: its pointerup is not prevented', () => {
            const pageUp = jest.fn();
            document.body.addEventListener('pointerup', pageUp);

            firePointer(image, 'pointerdown', 10, 10, { timeStamp: 1000 });
            const up = firePointer(image, 'pointerup', 10, 10, { timeStamp: 1900 });

            expect(up.defaultPrevented).toBe(false);
            expect(pageUp).toHaveBeenCalledTimes(1);
        });

        it('a pointerup with no pointerdown before it is left to the page', () => {
            const pageUp = jest.fn();
            document.body.addEventListener('pointerup', pageUp);

            const up = firePointer(image, 'pointerup', 10, 10, { timeStamp: 50 });

            expect(up.defaultPrevented).toBe(false);
            expect(pageUp).toHaveBeenCalledTimes(1);
        });

        it('a pointerup with no pointerdown before it opens nothing', async () => {
            firePointer(image, 'pointerup', 10, 10, { timeStamp: 50 });
            await settleAsync();

            expect(channel.sendMock).not.toHaveBeenCalled();
        });
    });

    describe('on a page drawn at another scale', () => {
        /** A document in a frame whose box is [boxWidth] wide for a layout width of 600. */
        function buildScaledDocument(boxWidth: number): Document {
            const frame = document.createElement('iframe');
            document.body.append(frame);
            Object.defineProperty(frame, 'clientWidth', { value: 600 });
            jest.spyOn(frame, 'getBoundingClientRect').mockReturnValue({ width: boxWidth } as DOMRect);
            const doc = frame.contentDocument!;
            doc.body.innerHTML = '<img id="scaled" src="blob:http://x/scaled">';
            return doc;
        }

        async function tapScaledOnce(doc: Document, dx: number, isExpectedToOpen: boolean = false): Promise<void> {
            const scaled = doc.getElementById('scaled')!;
            firePointer(scaled, 'pointerdown', 10, 10);
            firePointer(scaled, 'pointerup', 10 + dx, 10, { timeStamp: 50 });
            await settleAsync(isExpectedToOpen ? () => channel.sendMock.mock.calls.length > 0 : undefined);
        }

        it('judges the slop on the screen: a page shrunk to a third lets a finger travel three times the pixels', async () => {
            const doc = buildScaledDocument(200);
            service.attachToDoc(doc);

            await tapScaledOnce(doc, 30, true);
            expect(channel.sendMock).toHaveBeenCalledTimes(1);

            channel.sendMock.mockClear();
            await tapScaledOnce(doc, 31);
            expect(channel.sendMock).not.toHaveBeenCalled();
        });

        it('judges the slop on the screen: a page grown to double lets a finger travel half the pixels', async () => {
            const doc = buildScaledDocument(1200);
            service.attachToDoc(doc);

            await tapScaledOnce(doc, 5, true);
            expect(channel.sendMock).toHaveBeenCalledTimes(1);

            channel.sendMock.mockClear();
            await tapScaledOnce(doc, 6);
            expect(channel.sendMock).not.toHaveBeenCalled();
        });
    });

    describe('on a reflowable book (no fixed-layout rules)', () => {
        let reflowable: HTMLImageElement;

        beforeEach(() => {
            document.body.innerHTML = '<img id="flow" src="blob:http://x/flow">';
            reflowable = document.getElementById('flow') as HTMLImageElement;
            const fresh = new ImageTapService({ imageTapHostRepository: new ImageTapHostRepositoryImpl({ flutterChannelDataSource: channel }), imageTapImageRepository: new ImageTapImageRepositoryImpl({ foliateBlobDataSource: registry }), foliateReaderRepository: REFLOWED_BOOK });
            fresh.attachToDoc(document);
        });

        it('a picture held 0.6 s and then released still opens', async () => {
            firePointer(reflowable, 'pointerdown', 10, 10, { timeStamp: 1000 });
            firePointer(reflowable, 'pointerup', 10, 10, { timeStamp: 1600 });
            await settleAsync(() => channel.sendMock.mock.calls.length > 0);

            expect(channel.sendMock).toHaveBeenCalledTimes(1);
        });

        it('a second finger does not cancel the first finger\'s tap', async () => {
            firePointer(reflowable, 'pointerdown', 10, 10, { pointerId: 1, timeStamp: 1000 });
            firePointer(reflowable, 'pointerdown', 30, 10, { pointerId: 2, isPrimary: false, timeStamp: 1000 });
            firePointer(reflowable, 'pointerup', 10, 10, { pointerId: 1, timeStamp: 1050 });
            await settleAsync(() => channel.sendMock.mock.calls.length > 0);

            expect(channel.sendMock).toHaveBeenCalledTimes(1);
        });

        it('a movement over 10 screen px still opens nothing', async () => {
            firePointer(reflowable, 'pointerdown', 10, 10, { timeStamp: 1000 });
            firePointer(reflowable, 'pointerup', 20.5, 10, { timeStamp: 1050 });
            await settleAsync();

            expect(channel.sendMock).not.toHaveBeenCalled();
        });
    });

    describe('which pictures it listens to', () => {
        it('wires a document once, however often it is attached', async () => {
            service.attachToDoc(document);
            service.attachToDoc(document);

            await tap();

            expect(channel.sendMock).toHaveBeenCalledTimes(1);
        });

        it('listens once per picture, however often the document is attached', () => {
            const listen = jest.spyOn(image, 'addEventListener');
            const other = new ImageTapService({ imageTapHostRepository: new ImageTapHostRepositoryImpl({ flutterChannelDataSource: channel }), imageTapImageRepository: new ImageTapImageRepositoryImpl({ foliateBlobDataSource: registry }), foliateReaderRepository: FIXED_LAYOUT_BOOK });

            other.attachToDoc(document);
            other.attachToDoc(document);

            expect(listen.mock.calls.map((call) => call[0])).toEqual(['pointerdown', 'pointerup', 'pointercancel']);
        });

        it('opens an SVG image by its href, as a calibre cover holds the picture', async () => {
            document.body.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg"><image id="svgpic" href="blob:http://x/svg"/></svg>';
            const svgImage = document.getElementById('svgpic')!;
            const fresh = new ImageTapService({ imageTapHostRepository: new ImageTapHostRepositoryImpl({ flutterChannelDataSource: channel }), imageTapImageRepository: new ImageTapImageRepositoryImpl({ foliateBlobDataSource: registry }), foliateReaderRepository: FIXED_LAYOUT_BOOK });
            fresh.attachToDoc(document);

            firePointer(svgImage, 'pointerdown', 10, 10);
            firePointer(svgImage, 'pointerup', 10, 10, { timeStamp: 50 });
            await settleAsync(() => channel.sendMock.mock.calls.length > 0);

            expect(registry.getMock).toHaveBeenCalledWith('blob:http://x/svg');
            expect(channel.sendMock).toHaveBeenCalledTimes(1);
        });

        it('opens an SVG image by its xlink:href, as an older book writes it', async () => {
            document.body.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><image id="svgpic" xlink:href="blob:http://x/xlink"/></svg>';
            const svgImage = document.getElementById('svgpic')!;
            const fresh = new ImageTapService({ imageTapHostRepository: new ImageTapHostRepositoryImpl({ flutterChannelDataSource: channel }), imageTapImageRepository: new ImageTapImageRepositoryImpl({ foliateBlobDataSource: registry }), foliateReaderRepository: FIXED_LAYOUT_BOOK });
            fresh.attachToDoc(document);

            firePointer(svgImage, 'pointerdown', 10, 10);
            firePointer(svgImage, 'pointerup', 10, 10, { timeStamp: 50 });
            await settleAsync(() => channel.sendMock.mock.calls.length > 0);

            expect(registry.getMock).toHaveBeenCalledWith('blob:http://x/xlink');
        });

        it('opens nothing for an SVG image with no href', async () => {
            document.body.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg"><image id="svgpic"/></svg>';
            const svgImage = document.getElementById('svgpic')!;
            const fresh = new ImageTapService({ imageTapHostRepository: new ImageTapHostRepositoryImpl({ flutterChannelDataSource: channel }), imageTapImageRepository: new ImageTapImageRepositoryImpl({ foliateBlobDataSource: registry }), foliateReaderRepository: FIXED_LAYOUT_BOOK });
            fresh.attachToDoc(document);

            firePointer(svgImage, 'pointerdown', 10, 10);
            firePointer(svgImage, 'pointerup', 10, 10, { timeStamp: 50 });
            await settleAsync();

            expect(channel.sendMock).not.toHaveBeenCalled();
        });

        it('opens nothing for an img with no source', async () => {
            document.body.innerHTML = '<img id="pic">';
            image = document.getElementById('pic') as HTMLImageElement;
            const fresh = new ImageTapService({ imageTapHostRepository: new ImageTapHostRepositoryImpl({ flutterChannelDataSource: channel }), imageTapImageRepository: new ImageTapImageRepositoryImpl({ foliateBlobDataSource: registry }), foliateReaderRepository: FIXED_LAYOUT_BOOK });
            fresh.attachToDoc(document);
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

            await tap();

            expect(channel.sendMock).not.toHaveBeenCalled();
            expect(warn).not.toHaveBeenCalled();
        });
    });

    describe('when the bytes cannot be read', () => {
        it('opens nothing and says why on the device, for a blob the registry never held', async () => {
            registry.getMock.mockReturnValue(undefined);
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

            await tap();

            expect(channel.sendMock).not.toHaveBeenCalled();
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('not in registry'));
            expect(warn).toHaveBeenCalledTimes(1);
        });

        it('fetches a same-origin source that is no blob and sends what it answers', async () => {
            document.body.innerHTML = '<img id="pic" src="http://localhost/pic.png">';
            image = document.getElementById('pic') as HTMLImageElement;
            const fresh = new ImageTapService({ imageTapHostRepository: new ImageTapHostRepositoryImpl({ flutterChannelDataSource: channel }), imageTapImageRepository: new ImageTapImageRepositoryImpl({ foliateBlobDataSource: registry }), foliateReaderRepository: FIXED_LAYOUT_BOOK });
            fresh.attachToDoc(document);
            const fetchMock = jest.fn().mockResolvedValue({
                ok: true,
                blob: () => Promise.resolve(new Blob(['fetched'], { type: 'image/jpeg' })),
            });
            global.fetch = fetchMock;

            await tap(0, 50, true);

            expect(fetchMock).toHaveBeenCalledWith('http://localhost/pic.png');
            expect(channel.sendMock).toHaveBeenCalledWith('imageClick', expect.objectContaining({
                src: expect.stringMatching(/^data:image\/jpeg;base64,/),
            }));
        });

        it('fetches a relative SVG image href as the book wrote it when the base of the document is a blob: URL, which cannot resolve it', async () => {
            const doc = document.implementation.createHTMLDocument('section');
            doc.body.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg"><image id="rel" href="pics/one.png"/></svg>';
            Object.defineProperty(doc, 'baseURI', { value: 'blob:http://x/base' });
            const fresh = new ImageTapService({ imageTapHostRepository: new ImageTapHostRepositoryImpl({ flutterChannelDataSource: channel }), imageTapImageRepository: new ImageTapImageRepositoryImpl({ foliateBlobDataSource: registry }), foliateReaderRepository: FIXED_LAYOUT_BOOK });
            fresh.attachToDoc(doc);
            const fetchMock = jest.fn().mockResolvedValue({
                ok: true,
                blob: () => Promise.resolve(new Blob(['fetched'], { type: 'image/png' })),
            });
            global.fetch = fetchMock;
            const rel = doc.getElementById('rel')!;

            firePointer(rel, 'pointerdown', 10, 10);
            firePointer(rel, 'pointerup', 10, 10, { timeStamp: 50 });
            await settleAsync(() => channel.sendMock.mock.calls.length > 0);

            expect(fetchMock).toHaveBeenCalledWith('pics/one.png');
        });

        it('opens nothing and says why on the device when the bytes cannot be turned into a data URL', async () => {
            jest.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function failRead(this: FileReader) {
                this.onerror?.(new ProgressEvent('error') as ProgressEvent<FileReader>);
            });
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

            await tap();

            expect(channel.sendMock).not.toHaveBeenCalled();
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('Image capture failed'));
        });

        it('opens nothing for a fetch that answers an error', async () => {
            document.body.innerHTML = '<img id="pic" src="http://localhost/missing.png">';
            image = document.getElementById('pic') as HTMLImageElement;
            const fresh = new ImageTapService({ imageTapHostRepository: new ImageTapHostRepositoryImpl({ flutterChannelDataSource: channel }), imageTapImageRepository: new ImageTapImageRepositoryImpl({ foliateBlobDataSource: registry }), foliateReaderRepository: FIXED_LAYOUT_BOOK });
            fresh.attachToDoc(document);
            global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 404 });
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

            await tap();

            expect(channel.sendMock).not.toHaveBeenCalled();
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('404'));
        });

        it('keeps the page turning when the capture throws: it only warns', async () => {
            document.body.innerHTML = '<img id="pic" src="http://localhost/boom.png">';
            image = document.getElementById('pic') as HTMLImageElement;
            const fresh = new ImageTapService({ imageTapHostRepository: new ImageTapHostRepositoryImpl({ flutterChannelDataSource: channel }), imageTapImageRepository: new ImageTapImageRepositoryImpl({ foliateBlobDataSource: registry }), foliateReaderRepository: FIXED_LAYOUT_BOOK });
            fresh.attachToDoc(document);
            global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

            await tap();

            expect(channel.sendMock).not.toHaveBeenCalled();
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('Image capture failed'));
        });
    });
});
