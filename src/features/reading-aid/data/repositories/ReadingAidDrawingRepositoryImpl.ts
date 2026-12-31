import type { ReadingAidAboveDrawDataSource } from '../data_sources/ReadingAidAboveDrawDataSource';
import type { ReadingAidZhuyinDrawDataSource } from '../data_sources/ReadingAidZhuyinDrawDataSource';
import type { ReadingAidDrawingRepository } from '../../domain/repositories/ReadingAidDrawingRepository';

/**
 * The reading aid's drawing: the above draw, whose canvas measuring context
 * also gives the measures, and the zhuyin draw.
 */
export class ReadingAidDrawingRepositoryImpl implements ReadingAidDrawingRepository {
    constructor(
        private readonly _readingAidAboveDrawDataSource: ReadingAidAboveDrawDataSource,
        private readonly _readingAidZhuyinDrawDataSource: ReadingAidZhuyinDrawDataSource,
    ) {}

    drawAboveReading(rects: DOMRectList, options?: Record<string, unknown>): SVGElement {
        return this._readingAidAboveDrawDataSource.drawReading(rects, options);
    }

    drawZhuyinReading(rects: Iterable<DOMRect>, options?: Record<string, unknown>): SVGElement {
        return this._readingAidZhuyinDrawDataSource.drawReading(rects, options);
    }

    drawBeforeNextPaint(draw: () => void): void {
        requestAnimationFrame(() => draw());
    }

    recolorReading(drawing: SVGElement, color: string): void {
        for (const text of drawing.children) {
            text.setAttribute('fill', color);
        }
    }

    findAboveReadingBoxesOf(groups: readonly SVGElement[]): DOMRect[] {
        return this._readingAidAboveDrawDataSource.findAboveReadingBoxesOf(groups);
    }

    findZhuyinColumnBox(glyphBox: DOMRect, baseFontSize: number, letterSpacing: number): DOMRect {
        return this._readingAidZhuyinDrawDataSource.findZhuyinColumnBox(
            glyphBox,
            baseFontSize,
            letterSpacing,
        );
    }
}
