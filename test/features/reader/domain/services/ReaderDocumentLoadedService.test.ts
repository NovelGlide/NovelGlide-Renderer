jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

jest.mock('@src/core/foliate/data/data_sources/FoliateBookEntryDataSource', () => ({
    FoliateBookEntryDataSource: { fetchAsync: jest.fn() },
}));

import { ImageTapService } from '@src/features/image-tap/domain/services/ImageTapService';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * `ReaderDocumentLoadedService`: what the reader does to every section document
 * as it loads (on screen, preloaded or kept for read-aloud). Written from the
 * service's design: swipe blocking first, then the image
 * tap, the text selection, the tap lookup, the text style before the first
 * layout, the reading aid's spacing last.
 */
describe('ReaderDocumentLoadedService', () => {
    const page = new ReaderPage();

    beforeEach(() => {
        page.setUp();
    });

    afterEach(() => {
        page.tearDown();
    });

    /** A section document holding one picture, and the picture. */
    class DocumentWithImage {
        constructor(readonly doc: Document, readonly image: Element) {}
    }

    /** A section document holding one picture. */
    function createDocumentWithImage(): DocumentWithImage {
        const doc = page.createSectionDocument();
        const image = doc.createElement('img');
        doc.body.appendChild(image);
        return new DocumentWithImage(doc, image);
    }

    /** The two listeners jsdom's selector engine adds to a document on its first selector match; not the reader's. */
    const JSDOM_OWN_LISTENERS = ['mouseover', 'mouseout'];

    /** Records every listener the reader adds to [doc] and [image], as `<target>:<type>`, in order. */
    function recordListeners(doc: Document, image: Element): string[] {
        const added: string[] = [];
        const addToDoc = doc.addEventListener.bind(doc);
        jest.spyOn(doc, 'addEventListener').mockImplementation((type: string, ...rest: any[]) => {
            if (!JSDOM_OWN_LISTENERS.includes(type)) {
                added.push(`doc:${type}`);
            }
            (addToDoc as any)(type, ...rest);
        });
        const addToImage = image.addEventListener.bind(image);
        jest.spyOn(image, 'addEventListener').mockImplementation((type: string, ...rest: any[]) => {
            added.push(`image:${type}`);
            (addToImage as any)(type, ...rest);
        });
        return added;
    }

    const LISTENERS_IN_ORDER = [
        'doc:touchmove',
        'image:pointerdown', 'image:pointerup', 'image:pointercancel',
        'doc:selectionchange',
        'doc:pointerdown', 'doc:pointerup',
    ];

    it('a section in view gets the swipe blocker, then the image tap, the selection and the tap lookup', async () => {
        await page.graph.flutter.sendMainAsync({});
        const { doc, image } = createDocumentWithImage();
        const added = recordListeners(doc, image);

        page.loadSectionInView(doc);

        expect(added).toEqual(LISTENERS_IN_ORDER);
    });

    it('a section a preload slot loads gets the same, in the same order', async () => {
        await page.graph.flutter.sendMainAsync({});
        const { doc, image } = createDocumentWithImage();
        const added = recordListeners(doc, image);

        page.loadSectionIn(page.views[2], doc, 1);

        expect(added).toEqual(LISTENERS_IN_ORDER);
    });

    it('the image tap is told the book is fixed-layout when the view says so', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.findActiveView().isFixedLayout = true;
        const attach = jest.spyOn(ImageTapService.prototype, 'attachToDoc');
        const { doc } = createDocumentWithImage();

        page.loadSectionInView(doc);

        expect(attach).toHaveBeenCalledWith(doc, true);
    });

    it('the image tap is told the book is reflowable when the view says so', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.findActiveView().isFixedLayout = false;
        const attach = jest.spyOn(ImageTapService.prototype, 'attachToDoc');
        const { doc } = createDocumentWithImage();

        page.loadSectionInView(doc);

        expect(attach).toHaveBeenCalledWith(doc, false);
    });

    it('a document is set up once, however often it is reported loaded', async () => {
        await page.graph.flutter.sendMainAsync({});
        const { doc, image } = createDocumentWithImage();
        const added = recordListeners(doc, image);

        page.loadSectionInView(doc);
        page.loadSectionInView(doc);

        expect(added).toEqual(LISTENERS_IN_ORDER);
    });

    it('the reader\'s text style is on the document\'s root when the reading aid makes its room', async () => {
        await page.graph.flutter.sendMainAsync({});
        const doc = page.createSectionDocument();
        const seenBySpacing: string[] = [];
        jest.spyOn(ReadingAidService.prototype, 'applySpacingOnLoad').mockImplementation((loaded: Document) => {
            seenBySpacing.push(loaded.documentElement.style.getPropertyValue('--reader-font-size'));
        });
        page.graph.flutter.sendSetFontSize(21);

        page.loadSectionIn(page.views[1], doc);

        expect(seenBySpacing).toEqual(['21px']);
    });

    it('the justified class is on a document as it loads when Flutter turned justification on', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.graph.flutter.sendSetJustified(true);
        const doc = page.createSectionDocument();

        page.loadSectionIn(page.views[1], doc);

        expect(doc.documentElement.classList.contains('reader-justified')).toBe(true);
    });
});
