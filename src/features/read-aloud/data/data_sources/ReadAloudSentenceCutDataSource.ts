import { ReadAloudSentenceBeforeEntity } from '../../domain/entities/ReadAloudSentenceBeforeEntity';
import { ReadAloudSentenceEntity } from '../../domain/entities/ReadAloudSentenceEntity';
import { ReadAloudSentencesEntity } from '../../domain/entities/ReadAloudSentencesEntity';
import type { ReadAloudBlockCfiDataSource } from './ReadAloudBlockCfiDataSource';
import { ReadAloudBlockSentencesEntity } from '../../domain/entities/ReadAloudBlockSentencesEntity';
import { ReadAloudSentencePlaceEntity } from '../../domain/entities/ReadAloudSentencePlaceEntity';
import type { ReadAloudSentenceSplitter } from '../../domain/services/read-aloud/ReadAloudSentenceSplitter';
import type { ReadAloudTextCleaner } from '../../domain/services/read-aloud/ReadAloudTextCleaner';
import { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';
import { ReadAloudTextPointLocator } from '../../domain/services/read-aloud/ReadAloudTextPointLocator';
import type { BookTextBlockEntity } from '../../../../core/book-text/domain/entities/BookTextBlockEntity';
import { BookTextPositionEntity } from '../../../../core/book-text/domain/entities/BookTextPositionEntity';

/**
 * The sentences of one laid-out section document, for one request. Blocks
 * are cut into sentences only as the request reaches them: a window from the
 * middle of a long section cuts the blocks it gives and the next one that
 * has a sentence, and the blocks back to the previous one that has a
 * sentence, never the whole section.
 *
 * A position is a `Range` in the same document, placed among the read
 * characters by {@link ReadAloudTextPointLocator}.
 */
export class ReadAloudSentenceCutDataSource {
    private readonly _blockReader = new BookTextBlockDataSource();
    constructor(
        private readonly _blocks: readonly BookTextBlockEntity[],
        private readonly _cfiWriter: ReadAloudBlockCfiDataSource,
        private readonly _splitter: ReadAloudSentenceSplitter,
        private readonly _cleaner: ReadAloudTextCleaner,
    ) {}

    /**
     * The reply to [requestId]: up to [count] sentences from the one holding
     * the first read character not before [point], or from the section's
     * first sentence when [point] is null. A read character belongs to a
     * sentence, so a point in the blank between two sentences, or in a
     * symbol-only sentence that is dropped, starts at the next sentence.
     */
    buildSentencesReply(
        requestId: string,
        point: Range | null,
        count: number,
    ): ReadAloudSentencesEntity {
        const start = point === null ? this._findFirstFrom(0) : this._findStartAt(point);
        if (start === null) {
            return new ReadAloudSentencesEntity(requestId, [], 0, false, true);
        }
        const sentences: ReadAloudSentenceEntity[] = [];
        let next: ReadAloudSentencePlaceEntity | null = start;
        while (next !== null && sentences.length < count) {
            sentences.push(this._buildSentence(next));
            next = this._findNext(next);
        }
        return new ReadAloudSentencesEntity(
            requestId,
            sentences,
            point === null ? 0 : this._measureReadFromOffset(start, point),
            this._isSectionFirst(start),
            next === null,
        );
    }

    /**
     * The reply to [requestId]: the last sentence that starts before
     * [point] — the one ending at or before it, or the one running across
     * it — or the section's last sentence when [point] is null.
     */
    buildSentenceBeforeReply(
        requestId: string,
        point: Range | null,
    ): ReadAloudSentenceBeforeEntity {
        const place = point === null
            ? this._findLastBefore(this._blocks.length)
            : this._findLastStartingBefore(point);
        if (place === null) {
            return new ReadAloudSentenceBeforeEntity(requestId, null, false);
        }
        return new ReadAloudSentenceBeforeEntity(
            requestId,
            this._buildSentence(place),
            this._isSectionFirst(place),
        );
    }

    private _findStartAt(point: Range): ReadAloudSentencePlaceEntity | null {
        const locator = new ReadAloudTextPointLocator(point);
        const blockIndex = locator.findLastBlockStartingBefore(this._blocks);
        if (blockIndex >= 0) {
            const block = this._cut(blockIndex);
            const { positions } = block.reading;
            // The first sentence whose last character is not before the point.
            const spanIndex = locator.countBefore(
                block.spans.length,
                (index) => positions[block.spans[index].endOffset - 1],
            );
            if (spanIndex < block.spans.length) {
                return new ReadAloudSentencePlaceEntity(block, spanIndex);
            }
        }
        return this._findFirstFrom(blockIndex + 1);
    }

    /**
     * Where in [place]'s sentence text, in UTF-16 code units, to read from:
     * past its characters before [point]. A sentence of a block after the
     * point has none before it and is read whole.
     */
    private _measureReadFromOffset(place: ReadAloudSentencePlaceEntity, point: Range): number {
        const { span } = place;
        const { positions, text } = place.block.reading;
        const before = new ReadAloudTextPointLocator(point).countBefore(
            span.endOffset - span.startOffset,
            (index) => positions[span.startOffset + index],
        );
        // The sentence's text is cleaned, so a character the cleaning
        // removed before the point does not count.
        return this._cleaner.clean(text.slice(span.startOffset, span.startOffset + before)).length;
    }

    private _findLastStartingBefore(point: Range): ReadAloudSentencePlaceEntity | null {
        const locator = new ReadAloudTextPointLocator(point);
        const blockIndex = locator.findLastBlockStartingBefore(this._blocks);
        if (blockIndex >= 0) {
            const block = this._cut(blockIndex);
            const { positions } = block.reading;
            const spanIndex = locator.countBefore(
                block.spans.length,
                (index) => positions[block.spans[index].startOffset],
            ) - 1;
            if (spanIndex >= 0) {
                return new ReadAloudSentencePlaceEntity(block, spanIndex);
            }
        }
        return this._findLastBefore(blockIndex);
    }

    private _findNext(place: ReadAloudSentencePlaceEntity): ReadAloudSentencePlaceEntity | null {
        return place.spanIndex + 1 < place.block.spans.length
            ? new ReadAloudSentencePlaceEntity(place.block, place.spanIndex + 1)
            : this._findFirstFrom(place.block.index + 1);
    }

    /** Whether no sentence of the section comes before [place]'s. */
    private _isSectionFirst(place: ReadAloudSentencePlaceEntity): boolean {
        return place.spanIndex === 0 && this._findLastBefore(place.block.index) === null;
    }

    /** The first sentence of block [blockIndex] or a later one. */
    private _findFirstFrom(blockIndex: number): ReadAloudSentencePlaceEntity | null {
        for (let index = blockIndex; index < this._blocks.length; index += 1) {
            const block = this._cut(index);
            if (block.spans.length > 0) {
                return new ReadAloudSentencePlaceEntity(block, 0);
            }
        }
        return null;
    }

    /** The last sentence of a block before block [blockIndex]. */
    private _findLastBefore(blockIndex: number): ReadAloudSentencePlaceEntity | null {
        for (let index = blockIndex - 1; index >= 0; index -= 1) {
            const block = this._cut(index);
            if (block.spans.length > 0) {
                return new ReadAloudSentencePlaceEntity(block, block.spans.length - 1);
            }
        }
        return null;
    }

    private _cut(index: number): ReadAloudBlockSentencesEntity {
        const reading = this._blockReader.readBlock(this._blocks[index]);
        return new ReadAloudBlockSentencesEntity(
            index,
            reading,
            this._splitter.split(reading.text),
        );
    }

    /**
     * [place]'s sentence. The splitter's offsets index the block's read text,
     * each of whose code units has its place in the DOM; the end is the place
     * after the last code unit.
     */
    private _buildSentence(place: ReadAloudSentencePlaceEntity): ReadAloudSentenceEntity {
        const { span } = place;
        const { positions } = place.block.reading;
        const last = positions[span.endOffset - 1];
        return new ReadAloudSentenceEntity(
            span.text,
            this._cfiWriter.writeCfi(positions[span.startOffset]),
            this._cfiWriter.writeCfi(new BookTextPositionEntity(last.node, last.offset + 1)),
        );
    }
}
