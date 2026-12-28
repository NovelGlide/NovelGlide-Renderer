import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';

/**
 * `FoliateFixedLayoutDataSource`: the scale of the frame a document sits in.
 * jsdom lays nothing out, so the frame's two widths are set by hand: its
 * layout width (`clientWidth`) and its box on screen
 * (`getBoundingClientRect`, which a CSS transform scales).
 *
 * Techniques: equivalence partitioning (scaled down, scaled up, unscaled, no
 * frame), boundary value (a frame with no width).
 */
describe('FoliateFixedLayoutDataSource', () => {
    const reader = new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource());

    /** A document in a frame whose layout width is [clientWidth] and whose box is [boxWidth] wide. */
    function buildDocument(clientWidth: number, boxWidth: number): Document {
        const frame = document.createElement('iframe');
        document.body.append(frame);
        Object.defineProperty(frame, 'clientWidth', { value: clientWidth });
        jest.spyOn(frame, 'getBoundingClientRect').mockReturnValue({ width: boxWidth } as DOMRect);
        return frame.contentDocument!;
    }

    afterEach(() => {
        document.body.replaceChildren();
        jest.restoreAllMocks();
    });

    it('is the box over the layout width, below 1 for a page shrunk to fit', () => {
        expect(reader.readFrameScale(buildDocument(600, 450))).toBe(0.75);
    });

    it('is above 1 for a page grown to fit', () => {
        expect(reader.readFrameScale(buildDocument(400, 800))).toBe(2);
    });

    it('is 1 for a frame that is not scaled', () => {
        expect(reader.readFrameScale(buildDocument(600, 600))).toBe(1);
    });

    it('is 1 for a frame with no layout width, which would divide by zero', () => {
        expect(reader.readFrameScale(buildDocument(0, 450))).toBe(1);
    });

    it('is 1 for a document in no frame', () => {
        expect(reader.readFrameScale(document)).toBe(1);
    });

    it('is 1 for a document that has no window', () => {
        expect(reader.readFrameScale(document.implementation.createHTMLDocument('detached'))).toBe(1);
    });
});
