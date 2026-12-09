import { ReadingAidAboveDrawDataSource } from '../data_sources/ReadingAidAboveDrawDataSource';
import { ReadingAidTextMeasureDataSource } from '../data_sources/ReadingAidTextMeasureDataSource';
import { ReadingAidZhuyinDrawDataSource } from '../data_sources/ReadingAidZhuyinDrawDataSource';
import type { ReadingAidDrawingRepository } from '../../domain/repositories/ReadingAidDrawingRepository';

/**
 * The reading aid's drawing, over one canvas measuring context shared by the
 * measures and the above draw.
 */
export class ReadingAidDrawingRepositoryImpl implements ReadingAidDrawingRepository {
    private readonly _measureDataSource = new ReadingAidTextMeasureDataSource();

    private readonly _aboveDrawDataSource = new ReadingAidAboveDrawDataSource(
        this._measureDataSource,
    );

    private readonly _zhuyinDrawDataSource = new ReadingAidZhuyinDrawDataSource();

    drawAboveReading(rects: DOMRectList, options?: Record<string, unknown>): SVGElement {
        return this._aboveDrawDataSource.drawReading(rects, options);
    }

    drawZhuyinReading(rects: DOMRectList, options?: Record<string, unknown>): SVGElement {
        return this._zhuyinDrawDataSource.drawReading(rects, options);
    }

    findAboveReadingBoxesOf(groups: readonly SVGElement[]): DOMRect[] {
        return this._aboveDrawDataSource.findAboveReadingBoxesOf(groups);
    }

    findZhuyinColumnBox(glyphBox: DOMRect, baseFontSize: number, letterSpacing: number): DOMRect {
        return this._zhuyinDrawDataSource.findZhuyinColumnBox(
            glyphBox,
            baseFontSize,
            letterSpacing,
        );
    }

    measureReadingWidth(reading: string, fontSizePx: number): number {
        return this._measureDataSource.measureReadingWidth(reading, fontSizePx);
    }
}
