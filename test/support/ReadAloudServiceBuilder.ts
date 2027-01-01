import { ReadAloudBookRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudBookRepositoryImpl';
import { ReadAloudHighlightRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudHighlightRepositoryImpl';
import { ReadAloudTextRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudTextRepositoryImpl';
import { ReadAloudHostRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudHostRepositoryImpl';
import { ReadAloudSectionTextDataSource } from '@src/features/read-aloud/data/data_sources/ReadAloudSectionTextDataSource';
import type { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import type { FlutterChannelDataSource } from '@src/core/flutter/data/data_sources/FlutterChannelDataSource';
import type { FoliateReaderRepository } from '@src/core/foliate/domain/repositories/FoliateReaderRepository';
import { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';
import { TextMarkHostRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkHostRepositoryImpl';
import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { createPlainReadingAidService } from './PlainReadingAidService';
import { buildReadingAidService } from './ReadingAidParts';
import { FakeTextMarkService } from './FakeTextMarkService';
import {
    buildBookTextBlockDataSource, buildBookTextDocumentRepository, buildFoliateSectionHrefDataSource,
} from './CoreParts';
import { buildTextMarkDrawingRepository, buildTextMarkColorRepository } from './TextMarkParts';

/** A `ReadAloudSectionTextDataSource` built as the container builds it. */
export function buildReadAloudSectionTextDataSource(): ReadAloudSectionTextDataSource {
    return new ReadAloudSectionTextDataSource(buildBookTextBlockDataSource());
}

/**
 * A real `TextMarkService` over [foliateReaderRepository], listening on
 * [flutterChannelDataSource], over a real `ReadingAidService`, built as
 * `ReaderGraph` builds it.
 */
export function buildTextMarkServiceOver(
    foliateReaderRepository: FoliateReaderRepository,
    flutterChannelDataSource: FlutterChannelDataSource,
): TextMarkService {
    return new TextMarkService(
        new TextMarkHostRepositoryImpl(flutterChannelDataSource),
        foliateReaderRepository,
        buildReadingAidService(foliateReaderRepository, flutterChannelDataSource),
        buildTextMarkDrawingRepository(),
        buildTextMarkColorRepository(),
    );
}

/**
 * A `ReadAloudService` built the way the container builds it, with every
 * part handed in positionally, over a `FakeTextMarkService` and a new
 * `BookTextDocumentRepositoryImpl`. It registers its 10 routes when built.
 */
export function buildReadAloudService(
    flutterChannelDataSource: FlutterChannelDataSource,
    foliateReaderRepository: FoliateReaderRepository,
): ReadAloudService {
    return buildReadAloudServiceReading(flutterChannelDataSource, foliateReaderRepository, buildBookTextDocumentRepository());
}

/** As {@link buildReadAloudService}, over the [bookTextDocumentRepository] a test reads and spies on. */
export function buildReadAloudServiceReading(
    flutterChannelDataSource: FlutterChannelDataSource,
    foliateReaderRepository: FoliateReaderRepository,
    bookTextDocumentRepository: BookTextDocumentRepositoryImpl,
): ReadAloudService {
    return buildReadAloudServiceMarking(
        flutterChannelDataSource,
        foliateReaderRepository,
        new FakeTextMarkService(),
        bookTextDocumentRepository,
    );
}

/** As {@link buildReadAloudService}, over the [textMarkService] a test draws through the [bookTextDocumentRepository] it reads through, and the [readingAidService] that judges readings. */
export function buildReadAloudServiceMarking(
    flutterChannelDataSource: FlutterChannelDataSource,
    foliateReaderRepository: FoliateReaderRepository,
    textMarkService: TextMarkService,
    bookTextDocumentRepository: BookTextDocumentRepositoryImpl,
    readingAidService: ReadingAidService = createPlainReadingAidService(),
): ReadAloudService {
    const bookTextBlockDataSource = buildBookTextBlockDataSource();
    const foliateSectionHrefDataSource = buildFoliateSectionHrefDataSource();
    const readAloudSectionTextDataSource = new ReadAloudSectionTextDataSource(bookTextBlockDataSource);
    return new ReadAloudService(
        new ReadAloudHostRepositoryImpl(flutterChannelDataSource),
        new ReadAloudTextRepositoryImpl(
            foliateReaderRepository,
            bookTextDocumentRepository,
            readAloudSectionTextDataSource,
            foliateSectionHrefDataSource,
        ),
        new ReadAloudHighlightRepositoryImpl(
            foliateReaderRepository,
            bookTextDocumentRepository,
            bookTextBlockDataSource,
            readAloudSectionTextDataSource,
        ),
        new ReadAloudBookRepositoryImpl(foliateReaderRepository, foliateSectionHrefDataSource),
        foliateReaderRepository,
        textMarkService,
        readingAidService,
    );
}
