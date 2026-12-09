/**
 * Unit tests for `ReadingAidAboveDrawDataSource.measureReadingWidth`
 * (`src/features/reading-aid/data/data_sources/ReadingAidAboveDrawDataSource.ts`).
 *
 * A reading's width is measured in the canvas's 2D context, in the font size
 * asked for; with no 2D context (jsdom has no canvas) it is 0. A measurer is
 * built per case, so none has made a canvas context yet.
 */
import { ReadingAidAboveDrawDataSource } from '@src/features/reading-aid/data/data_sources/ReadingAidAboveDrawDataSource';
import { FakeTextMetrics } from '../../../../support/FakeTextMetrics';


/** A 2D context whose glyphs are as wide as the font set on it is high. */
class FakeSquareGlyphContext {
    font = '';

    measureText(text: string): TextMetrics {
        const width = Array.from(text).length * parseFloat(this.font);
        return new FakeTextMetrics(width);
    }
}

/** Makes a canvas give [context] for `getContext('2d')` and nothing for any other kind of context. */
function installCanvasContext(context: FakeSquareGlyphContext): void {
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
        ((contextId: string) => (contextId === '2d' ? context : null)) as typeof HTMLCanvasElement.prototype.getContext,
    );
}

afterEach(() => {
    jest.restoreAllMocks();
});

describe('ReadingAidAboveDrawDataSource.measureReadingWidth', () => {
    it('a reading is as wide as the canvas measures it in the font size asked for', () => {
        installCanvasContext(new FakeSquareGlyphContext());
        const measurer = new ReadingAidAboveDrawDataSource();

        expect([measurer.measureReadingWidth('ふりが', 12), measurer.measureReadingWidth('ふりが', 6)]).toEqual([36, 18]);
    });

    it('with no 2D context from the canvas, a reading has no width', () => {
        const measurer = new ReadingAidAboveDrawDataSource();

        expect(measurer.measureReadingWidth('ふりが', 12)).toBe(0);
    });
});
