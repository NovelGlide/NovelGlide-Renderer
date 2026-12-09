import { ReadAloudElementRangeEntity } from '../../domain/entities/ReadAloudElementRangeEntity';
import { ReadAloudElementRangesEntity } from '../../domain/entities/ReadAloudElementRangesEntity';
import { ReadAloudOffsetInRangeEntity } from '../../domain/entities/ReadAloudOffsetInRangeEntity';
import type { ReadAloudBlockCfiDataSource } from './ReadAloudBlockCfiDataSource';
import { ReadAloudBlockTextSliceEntity } from '../../domain/entities/ReadAloudBlockTextSliceEntity';
import type { ReadAloudTextCleaner } from '../../domain/services/read-aloud/ReadAloudTextCleaner';
import { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';
import { ReadAloudTextPointLocator } from '../../domain/services/read-aloud/ReadAloudTextPointLocator';
import type { BookTextBlockEntity } from '../../../../core/book-text/domain/entities/BookTextBlockEntity';
import { BookTextPositionEntity } from '../../../../core/book-text/domain/entities/BookTextPositionEntity';
import type { BookTextReadingEntity } from '../../../../core/book-text/domain/entities/BookTextReadingEntity';

/**
 * Measures the read text of one laid-out section document, for one request:
 * where an element's read characters lie, and how many lie between two
 * places. It reads the same blocks the sentences are cut from and writes
 * CFIs with the same writer, so its CFIs compare directly with a sentence's,
 * and counts as a sentence's `readFromOffset` does: UTF-16 code units of the
 * cleaned text.
 *
 * A place is a `Range` in the same document, placed among the read
 * characters by {@link ReadAloudTextPointLocator}: a character counts as after
 * it from the place's own position on.
 */
export class ReadAloudTextMeasureDataSource {
    private readonly _blockReader = new BookTextBlockDataSource();
    /** Each block's read text once it has been read, by block index; held for the one request. */
    private readonly _readingMap = new Map<number, BookTextReadingEntity>();

    constructor(
        private readonly _doc: Document,
        private readonly _blocks: readonly BookTextBlockEntity[],
        private readonly _cfiWriter: ReadAloudBlockCfiDataSource,
        private readonly _cleaner: ReadAloudTextCleaner,
    ) {}

    /** The reply to [requestId]: the range of each element [elementIds] names, in order. */
    buildElementRangesReply(
        requestId: string,
        elementIds: readonly string[],
    ): ReadAloudElementRangesEntity {
        return new ReadAloudElementRangesEntity(
            requestId,
            elementIds.map((elementId) => this._findElementRange(elementId)),
        );
    }

    /**
     * The reply to [requestId]: how many read characters lie from [start]
     * up to [point], or up to [end] when [point] is past it.
     */
    buildOffsetInRangeReply(
        requestId: string,
        start: Range,
        end: Range,
        point: Range,
    ): ReadAloudOffsetInRangeEntity {
        // `compareBoundaryPoints` gives 1 exactly for a place after [end]; at
        // [end] itself either range counts the same.
        const until = point.compareBoundaryPoints(Range.START_TO_START, end) === 1 ? end : point;
        return new ReadAloudOffsetInRangeEntity(
            requestId,
            this._countCleaned(this._sliceBetween(start, until)),
        );
    }

    /** Null when the section has no element [elementId], or none of its text is read. */
    private _findElementRange(elementId: string): ReadAloudElementRangeEntity | null {
        const element = this._doc.getElementById(elementId);
        if (element === null) {
            return null;
        }
        const start = this._doc.createRange();
        start.setStart(element, 0);
        const end = this._doc.createRange();
        end.setStart(element, element.childNodes.length);
        const slices = this._sliceBetween(start, end);
        if (slices.length === 0) {
            return null;
        }
        const first = slices[0];
        const last = slices[slices.length - 1];
        const lastPosition = last.reading.positions[last.endOffset - 1];
        return new ReadAloudElementRangeEntity(
            elementId,
            this._cfiWriter.writeCfi(first.reading.positions[first.startOffset]),
            this._cfiWriter.writeCfi(
                new BookTextPositionEntity(lastPosition.node, lastPosition.offset + 1),
            ),
            this._countCleaned(slices),
        );
    }

    /**
     * The read characters from [start] up to [end], one slice per block that
     * holds some. Blocks follow one another in document order, each one's
     * text nodes before the next one's first, so only the blocks from the
     * last one starting before [start] to the last one starting before [end]
     * can hold any; a block's positions are in document order too, so the
     * ones between the two places are one run.
     */
    private _sliceBetween(start: Range, end: Range): ReadAloudBlockTextSliceEntity[] {
        const startLocator = new ReadAloudTextPointLocator(start);
        const endLocator = new ReadAloudTextPointLocator(end);
        const lastIndex = endLocator.findLastBlockStartingBefore(this._blocks);
        const slices: ReadAloudBlockTextSliceEntity[] = [];
        for (let index = Math.max(0, startLocator.findLastBlockStartingBefore(this._blocks));
            index <= lastIndex;
            index += 1) {
            const reading = this._readBlock(index);
            const { positions } = reading;
            const startOffset = startLocator.countBefore(positions.length, (at) => positions[at]);
            const endOffset = endLocator.countBefore(positions.length, (at) => positions[at]);
            if (startOffset < endOffset) {
                slices.push(new ReadAloudBlockTextSliceEntity(reading, startOffset, endOffset));
            }
        }
        return slices;
    }

    /** How many UTF-16 code units [slices] hold once cleaned, as a sentence's text is. */
    private _countCleaned(slices: readonly ReadAloudBlockTextSliceEntity[]): number {
        return slices.reduce(
            (count, { reading, startOffset, endOffset }) => count
                + this._cleaner.clean(reading.text.slice(startOffset, endOffset)).length,
            0,
        );
    }

    private _readBlock(index: number): BookTextReadingEntity {
        let reading = this._readingMap.get(index);
        if (reading === undefined) {
            reading = this._blockReader.readBlock(this._blocks[index]);
            this._readingMap.set(index, reading);
        }
        return reading;
    }
}
