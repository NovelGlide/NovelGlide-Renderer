import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';

import { createPlainReadingAidService } from './PlainReadingAidService';

/**
 * The three things a text mark's runners ask the reading aid: whether it
 * draws zhuyin in the document, the boxes of the readings it draws above the
 * text, and where a zhuyin column sits. A test sets the first two and may
 * change them between draws; the column is where a real service puts it.
 */
export class FakeReadingAidService {
    /** Whether the reading aid draws zhuyin in the document now. */
    isDrawingZhuyinInDocument: boolean;

    /**
     * The boxes of the readings the reading aid draws above the text (right
     * of it, vertically) in the document now.
     */
    aboveReadingBoxes: DOMRect[] = [];

    /** The document each ask for the above-text boxes named, once per ask, in order. */
    readonly aboveReadingQueries: Document[] = [];

    private plainService: ReadingAidService | null = null;

    constructor(isDrawingZhuyinInDocument: boolean = false) {
        this.isDrawingZhuyinInDocument = isDrawingZhuyinInDocument;
    }

    /** What the reading aid answers for [doc]: the boxes the test gave. */
    findAboveReadingBoxes(doc: Document): DOMRect[] {
        this.aboveReadingQueries.push(doc);
        return this.aboveReadingBoxes;
    }

    /** Where a zhuyin column sits beside [box], as a real service answers it. */
    findZhuyinColumnBox(box: DOMRect, fontSize: number, letterSpacing: number): DOMRect {
        this.plainService ??= createPlainReadingAidService();
        return this.plainService.findZhuyinColumnBox(box, fontSize, letterSpacing);
    }
}
