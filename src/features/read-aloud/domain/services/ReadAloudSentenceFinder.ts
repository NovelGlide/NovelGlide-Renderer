import type { View } from '@foliate/view.js';

import type { ReadAloudElementRangesDto } from '../../data/data_transfer_objects/ReadAloudElementRangesDto';
import type { ReadAloudElementRangesRequestDto } from '../../data/data_transfer_objects/ReadAloudElementRangesRequestDto';
import type { ReadAloudOffsetInRangeDto } from '../../data/data_transfer_objects/ReadAloudOffsetInRangeDto';
import type { ReadAloudOffsetInRangeRequestDto } from '../../data/data_transfer_objects/ReadAloudOffsetInRangeRequestDto';
import type { ReadAloudSentenceBeforeDto } from '../../data/data_transfer_objects/ReadAloudSentenceBeforeDto';
import type { ReadAloudSentenceBeforeRequestDto } from '../../data/data_transfer_objects/ReadAloudSentenceBeforeRequestDto';
import type { ReadAloudSectionReplyDto } from '../../data/data_transfer_objects/ReadAloudSectionReplyDto';
import type { ReadAloudSentencesDto } from '../../data/data_transfer_objects/ReadAloudSentencesDto';
import { ReadAloudSentencesFailedDto } from '../../data/data_transfer_objects/ReadAloudSentencesFailedDto';
import type { ReadAloudSentencesRequestDto } from '../../data/data_transfer_objects/ReadAloudSentencesRequestDto';
import type { FoliateReaderRepositoryImpl } from '../../../../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { ReadAloudBlockCfiDataSource } from '../../data/data_sources/ReadAloudBlockCfiDataSource';
import { ReadAloudReplyBuildException } from '../exceptions/ReadAloudReplyBuildException';
import { ReadAloudSentenceSplitter } from './ReadAloudSentenceSplitter';
import { ReadAloudTextCleaner } from './ReadAloudTextCleaner';
import { SharedSectionHrefResolver } from '../../../../core/shared/domain/services/SharedSectionHrefResolver';
import { ReadAloudSectionSentenceCutter } from './ReadAloudSectionSentenceCutter';
import { ReadAloudSectionTextMeasurer } from './ReadAloudSectionTextMeasurer';
import type { BookTextReadableService } from '../../../../core/book-text/domain/services/BookTextReadableService';
import type { BookTextBlockEntity } from '../../../../core/book-text/domain/entities/BookTextBlockEntity';

/**
 * Builds a reply from a section's laid-out [doc], its read [blocks], the
 * [cfiWriter] for that section, and the [points] the request's CFIs name in
 * [doc], in the request's order.
 */
type ReadAloudSectionReplyBuilder<TReply extends ReadAloudSectionReplyDto> = (
    doc: Document,
    blocks: readonly BookTextBlockEntity[],
    cfiWriter: ReadAloudBlockCfiDataSource,
    points: readonly Range[],
) => TReply;

/**
 * Answers Dart's requests about the text read aloud, cut from a section's
 * laid-out document and its read text as `BookTextReadableService` judges
 * it: the sentences, each with the CFI of its first character and of the
 * place after its last, and where an element's read text lies. Each method
 * gives what `ReadAloudService` sends back, under the request's own
 * `requestId`, whatever else is in flight:
 * - {@link findSentencesAsync} ({@link ReadAloudSentencesRequestDto}):
 *   `ReadAloudSentencesDto`.
 * - {@link findSentenceBeforeAsync} ({@link ReadAloudSentenceBeforeRequestDto}):
 *   `ReadAloudSentenceBeforeDto`.
 * - {@link findElementRangesAsync} ({@link ReadAloudElementRangesRequestDto}):
 *   `ReadAloudElementRangesDto`.
 * - {@link findOffsetInRangeAsync} ({@link ReadAloudOffsetInRangeRequestDto}):
 *   `ReadAloudOffsetInRangeDto`.
 *
 * Each gives `ReadAloudSentencesFailedDto` instead when the section cannot be
 * read, and rejects only with what building the reply threw.
 */
export class ReadAloudSentenceFinder {
    private readonly _foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    private readonly _bookTextReadableService: BookTextReadableService;

    private readonly _splitter = new ReadAloudSentenceSplitter();

    private readonly _cleaner = new ReadAloudTextCleaner();
    private readonly _sectionHrefResolver = new SharedSectionHrefResolver();

    constructor(foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl, bookTextReadableService: BookTextReadableService) {
        this._foliateReaderRepositoryImpl = foliateReaderRepositoryImpl;
        this._bookTextReadableService = bookTextReadableService;
    }

    findSentencesAsync(
        request: ReadAloudSentencesRequestDto,
    ): Promise<
        ReadAloudSentencesDto
        | ReadAloudSentencesFailedDto
    > {
        return this._answerAsync(
            'readAloudSentences',
            request.requestId,
            request.sectionHref,
            request.cfi === null ? [] : [request.cfi],
            (_doc, blocks, cfiWriter, points) => this._createSentences(blocks, cfiWriter)
                .buildSentencesReply(
                    request.requestId,
                    points.length === 0 ? null : points[0],
                    request.count,
                ),
        );
    }

    findSentenceBeforeAsync(
        request: ReadAloudSentenceBeforeRequestDto,
    ): Promise<
        ReadAloudSentenceBeforeDto
        | ReadAloudSentencesFailedDto
    > {
        return this._answerAsync(
            'readAloudSentenceBefore',
            request.requestId,
            request.sectionHref,
            request.cfi === null ? [] : [request.cfi],
            (_doc, blocks, cfiWriter, points) => this._createSentences(blocks, cfiWriter)
                .buildSentenceBeforeReply(
                    request.requestId,
                    points.length === 0 ? null : points[0],
                ),
        );
    }

    findElementRangesAsync(
        request: ReadAloudElementRangesRequestDto,
    ): Promise<
        ReadAloudElementRangesDto
        | ReadAloudSentencesFailedDto
    > {
        return this._answerAsync(
            'readAloudElementRanges',
            request.requestId,
            request.sectionHref,
            [],
            (doc, blocks, cfiWriter) => new ReadAloudSectionTextMeasurer(
                doc,
                blocks,
                cfiWriter,
                this._cleaner,
            ).buildElementRangesReply(request.requestId, request.elementIds),
        );
    }

    findOffsetInRangeAsync(
        request: ReadAloudOffsetInRangeRequestDto,
    ): Promise<
        ReadAloudOffsetInRangeDto
        | ReadAloudSentencesFailedDto
    > {
        return this._answerAsync(
            'readAloudOffsetInRange',
            request.requestId,
            request.sectionHref,
            [request.startCfi, request.endCfi, request.cfi],
            (doc, blocks, cfiWriter, [start, end, point]) => new ReadAloudSectionTextMeasurer(
                doc,
                blocks,
                cfiWriter,
                this._cleaner,
            ).buildOffsetInRangeReply(request.requestId, start, end, point),
        );
    }

    private _createSentences(
        blocks: readonly BookTextBlockEntity[],
        cfiWriter: ReadAloudBlockCfiDataSource,
    ): ReadAloudSectionSentenceCutter {
        return new ReadAloudSectionSentenceCutter(blocks, cfiWriter, this._splitter, this._cleaner);
    }

    /**
     * What [buildReply] gives for the section [sectionHref] names and the
     * places [cfis] name in its laid-out document, or the failed reply for
     * [requestId] when it cannot be read; [route] names the request in the
     * log. Rejects only with what building the reply threw.
     */
    private async _answerAsync<TReply extends ReadAloudSectionReplyDto>(
        route: string,
        requestId: string,
        sectionHref: string,
        cfis: readonly string[],
        buildReply: ReadAloudSectionReplyBuilder<TReply>,
    ): Promise<TReply | ReadAloudSentencesFailedDto> {
        const { view } = this._foliateReaderRepositoryImpl;
        const index = this._sectionHrefResolver.findSectionIndex(view.book.sections, sectionHref);
        if (index === null) {
            console.warn(`${route}: no section named by the href`);
            return new ReadAloudSentencesFailedDto(requestId);
        }
        const cfiWriter = new ReadAloudBlockCfiDataSource(view.getCFI(index));
        try {
            const anchors = cfis.map((cfi) => view.resolveCFI(cfi).anchor);
            return await this._foliateReaderRepositoryImpl.readLaidOutSectionAsync(
                index,
                (doc) => this._buildReplyAsync(
                    doc,
                    view.book,
                    index,
                    anchors.map((anchor) => anchor(doc)),
                    cfiWriter,
                    buildReply,
                ),
            );
        } catch (e: unknown) {
            if (e instanceof ReadAloudReplyBuildException) {
                throw e.cause;
            }
            // What is left is foliate's, untyped: a section it cannot lay out,
            // or a position it cannot resolve. Dart waits for an answer to
            // every request, so each is answered as failed and Dart goes on to
            // the next section.
            console.warn(`${route}: section unreadable`, e);
            return new ReadAloudSentencesFailedDto(requestId);
        }
    }

    /**
     * What [buildReply] gives for [doc], the laid-out document of section
     * [index] of [book], and [points]. Runs inside the read: a temporary view
     * lets its document go once the read settles. What it throws leaves as a
     * {@link ReadAloudReplyBuildException}.
     */
    private async _buildReplyAsync<TReply extends ReadAloudSectionReplyDto>(
        doc: Document,
        book: View['book'],
        index: number,
        points: readonly Range[],
        cfiWriter: ReadAloudBlockCfiDataSource,
        buildReply: ReadAloudSectionReplyBuilder<TReply>,
    ): Promise<TReply> {
        try {
            return buildReply(
                doc,
                await this._bookTextReadableService.listBlocksAsync(doc, book, index),
                cfiWriter,
                points,
            );
        } catch (e: unknown) {
            throw new ReadAloudReplyBuildException(e);
        }
    }
}
