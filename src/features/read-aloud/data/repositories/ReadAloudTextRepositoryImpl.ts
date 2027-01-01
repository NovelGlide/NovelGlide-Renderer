import type { ReadAloudElementRangesEntity } from '../../domain/entities/ReadAloudElementRangesEntity';
import type { ReadAloudElementRangesRequestEntity } from '../../domain/entities/ReadAloudElementRangesRequestEntity';
import type { ReadAloudOffsetInRangeEntity } from '../../domain/entities/ReadAloudOffsetInRangeEntity';
import type { ReadAloudOffsetInRangeRequestEntity } from '../../domain/entities/ReadAloudOffsetInRangeRequestEntity';
import type { ReadAloudSentenceBeforeEntity } from '../../domain/entities/ReadAloudSentenceBeforeEntity';
import type { ReadAloudSentenceBeforeRequestEntity } from '../../domain/entities/ReadAloudSentenceBeforeRequestEntity';
import type { ReadAloudSectionReplyEntity } from '../../domain/entities/ReadAloudSectionReplyEntity';
import { ReadAloudSectionTextEntity } from '../../domain/entities/ReadAloudSectionTextEntity';
import type { ReadAloudSentencesEntity } from '../../domain/entities/ReadAloudSentencesEntity';
import { ReadAloudSentencesFailedEntity } from '../../domain/entities/ReadAloudSentencesFailedEntity';
import type { ReadAloudSentencesRequestEntity } from '../../domain/entities/ReadAloudSentencesRequestEntity';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { FoliateBook } from '../../../../core/foliate/types/FoliateBook';
import { ReadAloudReplyBuildError } from '../../domain/exceptions/ReadAloudReplyBuildError';
import type { FoliateSectionHrefDataSource } from '../../../../core/foliate/data/data_sources/FoliateSectionHrefDataSource';
import type { ReadAloudSectionTextDataSource } from '../data_sources/ReadAloudSectionTextDataSource';
import type { BookTextDocumentRepository } from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';
import type { ReadAloudTextRepository } from '../../domain/repositories/ReadAloudTextRepository';

/**
 * Answers Dart's requests about the text read aloud, cut from a section's
 * laid-out document and its read text as `BookTextDocumentRepository` judges
 * it, by `ReadAloudSectionTextDataSource`: the sentences, each with the CFI
 * of its first character and of the place after its last, and where an
 * element's read text lies. Each method gives what `ReadAloudService` sends
 * back, under the request's own `requestId`, whatever else is in flight:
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
export class ReadAloudTextRepositoryImpl implements ReadAloudTextRepository {
    constructor(
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _bookTextDocumentRepository: BookTextDocumentRepository,
        private readonly _readAloudSectionTextDataSource: ReadAloudSectionTextDataSource,
        private readonly _foliateSectionHrefDataSource: FoliateSectionHrefDataSource,
    ) {}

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
            (section, points) => this._readAloudSectionTextDataSource.buildSentencesReply(
                request.requestId,
                section,
                points.length === 0 ? null : points[0],
                request.count,
                request.withReadings,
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
            (section, points) => this._readAloudSectionTextDataSource.buildSentenceBeforeReply(
                request.requestId,
                section,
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
            (section) => this._readAloudSectionTextDataSource.buildElementRangesReply(
                request.requestId,
                section,
                request.elementIds,
            ),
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
            (section, [start, end, point]) => this._readAloudSectionTextDataSource
                .buildOffsetInRangeReply(request.requestId, section, start, end, point),
        );
    }

    /**
     * What [buildReply] gives for the section [sectionHref] names, read in
     * its laid-out document, and the places [cfis] name in that document, in
     * their order; or the failed reply for [requestId] when it cannot be
     * read; [route] names the request in the log. Rejects only with what
     * building the reply threw.
     */
    private async _answerAsync<TReply extends ReadAloudSectionReplyEntity>(
        route: string,
        requestId: string,
        sectionHref: string,
        cfis: readonly string[],
        buildReply: (section: ReadAloudSectionTextEntity, points: readonly Range[]) => TReply,
    ): Promise<TReply | ReadAloudSentencesFailedEntity> {
        const { view } = this._foliateReaderRepository;
        const index = this._foliateSectionHrefDataSource
            .findSectionIndex(view.book.sections, sectionHref);
        if (index === null) {
            console.warn(`${route}: no section named by the href`);
            return new ReadAloudSentencesFailedEntity(requestId);
        }
        const sectionCfi = view.getCFI(index);
        try {
            const anchors = cfis.map((cfi) => this._findAnchor(cfi, sectionCfi));
            return await this._foliateReaderRepository.readLaidOutSectionAsync(
                index,
                (doc) => this._buildReplyAsync(
                    doc,
                    view.book,
                    index,
                    sectionCfi,
                    anchors.map((anchor) => anchor(doc)),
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
     * Where [cfi] leads in a document of the section whose own CFI is
     * [sectionCfi]. A fixed-layout page reports its place as the section's
     * own CFI, which names no point inside the document and which foliate
     * cannot resolve to a range: it leads to the document's start.
     */
    private _findAnchor(cfi: string, sectionCfi: string): (doc: Document) => Range {
        if (cfi !== sectionCfi) {
            return this._foliateReaderRepository.view.resolveCFI(cfi).anchor;
        }
        // A new range is collapsed at the document's start.
        return (doc) => doc.createRange();
    }

    /**
     * What [buildReply] gives for [doc], the laid-out document of section
     * [index] of [book] whose own CFI is [sectionCfi], and [points]. Runs
     * inside the read: a temporary view lets its document go once the read
     * settles. What it throws leaves as a {@link ReadAloudReplyBuildError}.
     */
    private async _buildReplyAsync<TReply extends ReadAloudSectionReplyEntity>(
        doc: Document,
        book: FoliateBook,
        index: number,
        sectionCfi: string,
        points: readonly Range[],
        buildReply: (section: ReadAloudSectionTextEntity, points: readonly Range[]) => TReply,
    ): Promise<TReply> {
        try {
            return buildReply(
                new ReadAloudSectionTextEntity(
                    doc,
                    await this._bookTextDocumentRepository.listBlocksAsync(doc, book, index),
                    sectionCfi,
                ),
                points,
            );
        } catch (e: unknown) {
            throw new ReadAloudReplyBuildError(e);
        }
    }
}
