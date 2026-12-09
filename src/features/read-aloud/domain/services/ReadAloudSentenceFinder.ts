import type { View } from '@foliate/view.js';

import type { ReadAloudElementRangesEntity } from '../../domain/entities/ReadAloudElementRangesEntity';
import type { ReadAloudElementRangesRequestEntity } from '../entities/ReadAloudElementRangesRequestEntity';
import type { ReadAloudOffsetInRangeEntity } from '../../domain/entities/ReadAloudOffsetInRangeEntity';
import type { ReadAloudOffsetInRangeRequestEntity } from '../entities/ReadAloudOffsetInRangeRequestEntity';
import type { ReadAloudSentenceBeforeEntity } from '../../domain/entities/ReadAloudSentenceBeforeEntity';
import type { ReadAloudSentenceBeforeRequestEntity } from '../entities/ReadAloudSentenceBeforeRequestEntity';
import type { ReadAloudSectionReplyEntity } from '../../domain/entities/ReadAloudSectionReplyEntity';
import type { ReadAloudSentencesEntity } from '../../domain/entities/ReadAloudSentencesEntity';
import { ReadAloudSentencesFailedEntity } from '../../domain/entities/ReadAloudSentencesFailedEntity';
import type { ReadAloudSentencesRequestEntity } from '../entities/ReadAloudSentencesRequestEntity';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import { ReadAloudBlockCfiWriter } from './ReadAloudBlockCfiWriter';
import { ReadAloudReplyBuildError } from '../exceptions/ReadAloudReplyBuildError';
import { ReadAloudSentenceSplitter } from './ReadAloudSentenceSplitter';
import { ReadAloudTextCleaner } from './ReadAloudTextCleaner';
import { FoliateSectionHrefDataSource } from '../../../../core/foliate/data/data_sources/FoliateSectionHrefDataSource';
import { ReadAloudSectionSentenceCutter } from './ReadAloudSectionSentenceCutter';
import { ReadAloudSectionTextMeasurer } from './ReadAloudSectionTextMeasurer';
import type { BookTextDocumentRepository } from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';
import type { BookTextBlockEntity } from '../../../../core/book-text/domain/entities/BookTextBlockEntity';

/**
 * Builds a reply from a section's laid-out [doc], its read [blocks], the
 * [cfiWriter] for that section, and the [points] the request's CFIs name in
 * [doc], in the request's order.
 */
type ReadAloudSectionReplyBuilder<TReply extends ReadAloudSectionReplyEntity> = (
    doc: Document,
    blocks: readonly BookTextBlockEntity[],
    cfiWriter: ReadAloudBlockCfiWriter,
    points: readonly Range[],
) => TReply;

/**
 * Answers Dart's requests about the text read aloud, cut from a section's
 * laid-out document and its read text as `BookTextDocumentRepository` judges
 * it: the sentences, each with the CFI of its first character and of the
 * place after its last, and where an element's read text lies. Each method
 * gives what `ReadAloudService` sends back, under the request's own
 * `requestId`, whatever else is in flight:
 * - {@link findSentencesAsync} ({@link ReadAloudSentencesRequestEntity}):
 *   `ReadAloudSentencesEntity`.
 * - {@link findSentenceBeforeAsync} ({@link ReadAloudSentenceBeforeRequestEntity}):
 *   `ReadAloudSentenceBeforeEntity`.
 * - {@link findElementRangesAsync} ({@link ReadAloudElementRangesRequestEntity}):
 *   `ReadAloudElementRangesEntity`.
 * - {@link findOffsetInRangeAsync} ({@link ReadAloudOffsetInRangeRequestEntity}):
 *   `ReadAloudOffsetInRangeEntity`.
 *
 * Each gives `ReadAloudSentencesFailedEntity` instead when the section cannot be
 * read, and rejects only with what building the reply threw.
 */
export class ReadAloudSentenceFinder {
    private readonly _foliateReaderRepository: FoliateReaderRepository;
    private readonly _bookTextDocumentRepository: BookTextDocumentRepository;

    private readonly _splitter = new ReadAloudSentenceSplitter();

    private readonly _cleaner = new ReadAloudTextCleaner();
    private readonly _sectionHrefResolver = new FoliateSectionHrefDataSource();

    constructor(
        foliateReaderRepository: FoliateReaderRepository,
        bookTextDocumentRepository: BookTextDocumentRepository,
    ) {
        this._foliateReaderRepository = foliateReaderRepository;
        this._bookTextDocumentRepository = bookTextDocumentRepository;
    }

    findSentencesAsync(
        request: ReadAloudSentencesRequestEntity,
    ): Promise<
        ReadAloudSentencesEntity
        | ReadAloudSentencesFailedEntity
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
        request: ReadAloudSentenceBeforeRequestEntity,
    ): Promise<
        ReadAloudSentenceBeforeEntity
        | ReadAloudSentencesFailedEntity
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
        request: ReadAloudElementRangesRequestEntity,
    ): Promise<
        ReadAloudElementRangesEntity
        | ReadAloudSentencesFailedEntity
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
        request: ReadAloudOffsetInRangeRequestEntity,
    ): Promise<
        ReadAloudOffsetInRangeEntity
        | ReadAloudSentencesFailedEntity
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
        cfiWriter: ReadAloudBlockCfiWriter,
    ): ReadAloudSectionSentenceCutter {
        return new ReadAloudSectionSentenceCutter(blocks, cfiWriter, this._splitter, this._cleaner);
    }

    /**
     * What [buildReply] gives for the section [sectionHref] names and the
     * places [cfis] name in its laid-out document, or the failed reply for
     * [requestId] when it cannot be read; [route] names the request in the
     * log. Rejects only with what building the reply threw.
     */
    private async _answerAsync<TReply extends ReadAloudSectionReplyEntity>(
        route: string,
        requestId: string,
        sectionHref: string,
        cfis: readonly string[],
        buildReply: ReadAloudSectionReplyBuilder<TReply>,
    ): Promise<TReply | ReadAloudSentencesFailedEntity> {
        const { view } = this._foliateReaderRepository;
        const index = this._sectionHrefResolver.findSectionIndex(view.book.sections, sectionHref);
        if (index === null) {
            console.warn(`${route}: no section named by the href`);
            return new ReadAloudSentencesFailedEntity(requestId);
        }
        const cfiWriter = new ReadAloudBlockCfiWriter(view.getCFI(index));
        try {
            const anchors = cfis.map((cfi) => view.resolveCFI(cfi).anchor);
            return await this._foliateReaderRepository.readLaidOutSectionAsync(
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
            if (e instanceof ReadAloudReplyBuildError) {
                throw e.cause;
            }
            // What is left is foliate's, untyped: a section it cannot lay out,
            // or a position it cannot resolve. Dart waits for an answer to
            // every request, so each is answered as failed and Dart goes on to
            // the next section.
            console.warn(`${route}: section unreadable`, e);
            return new ReadAloudSentencesFailedEntity(requestId);
        }
    }

    /**
     * What [buildReply] gives for [doc], the laid-out document of section
     * [index] of [book], and [points]. Runs inside the read: a temporary view
     * lets its document go once the read settles. What it throws leaves as a
     * {@link ReadAloudReplyBuildError}.
     */
    private async _buildReplyAsync<TReply extends ReadAloudSectionReplyEntity>(
        doc: Document,
        book: View['book'],
        index: number,
        points: readonly Range[],
        cfiWriter: ReadAloudBlockCfiWriter,
        buildReply: ReadAloudSectionReplyBuilder<TReply>,
    ): Promise<TReply> {
        try {
            return buildReply(
                doc,
                await this._bookTextDocumentRepository.listBlocksAsync(doc, book, index),
                cfiWriter,
                points,
            );
        } catch (e: unknown) {
            throw new ReadAloudReplyBuildError(e);
        }
    }
}
