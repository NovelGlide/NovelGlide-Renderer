import { ReadingAidAboveDrawDataSource } from '@src/features/reading-aid/data/data_sources/ReadingAidAboveDrawDataSource';
import { ReadingAidZhuyinDrawDataSource } from '@src/features/reading-aid/data/data_sources/ReadingAidZhuyinDrawDataSource';
import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
import { ReadingAidDocumentRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDocumentRepositoryImpl';
import { ReadingAidDrawingRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDrawingRepositoryImpl';
import { ReadingAidHostRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { ReadingAidBookScriptEnum } from '@src/features/reading-aid/domain/entities/ReadingAidBookScriptEnum';
import { ReadingAidNotationEnum } from '@src/features/reading-aid/domain/entities/ReadingAidNotationEnum';
import type { ReadingAidDictionaryRepository } from '@src/features/reading-aid/domain/repositories/ReadingAidDictionaryRepository';
import type { ReadingAidHostRepository } from '@src/features/reading-aid/domain/repositories/ReadingAidHostRepository';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { ReadingAidFuriganaAligner } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidFuriganaAligner';
import { ReadingAidFuriganaFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidFuriganaFinder';
import { ReadingAidJaSpokenReadingFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidJaSpokenReadingFinder';
import { ReadingAidNumberedPinyinSpeller } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidNumberedPinyinSpeller';
import { ReadingAidZhSpokenReadingFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhSpokenReadingFinder';
import { ReadingAidLanguageResolver } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidLanguageResolver';
import { ReadingAidPinyinToneReader } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidPinyinToneReader';
import { ReadingAidToneSandhiRule } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidToneSandhiRule';
import { ReadingAidWordFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidWordFinder';
import {
    READING_AID_PINYIN_FILE_PATH, READING_AID_ZHUYIN_FILE_PATH, ReadingAidZhReadingFinder,
} from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder';
import { ReadingAidZhContextRule } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhContextRule';
import { ReadingAidZhVariantMapper } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhVariantMapper';
import { ReadingAidZhWordMatcher } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhWordMatcher';
import { ReadingAidZhuyinToneReader } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhuyinToneReader';
import type { FoliateReaderRepository } from '@src/core/foliate/domain/repositories/FoliateReaderRepository';
import type { BookTextDocumentRepository } from '@src/core/book-text/domain/repositories/BookTextDocumentRepository';
import type { FlutterChannelDataSource } from '@src/core/flutter/data/data_sources/FlutterChannelDataSource';

import { buildBookTextDocumentRepository } from './CoreParts';

/**
 * The reading aid's parts, each built with the parts the container hands it,
 * so a test never lists a reading-aid class's constructor parameters.
 */

/** A `ReadingAidDrawingRepositoryImpl` over its two draw data sources. */
export function buildReadingAidDrawingRepository(): ReadingAidDrawingRepositoryImpl {
    return new ReadingAidDrawingRepositoryImpl(
        new ReadingAidAboveDrawDataSource(),
        new ReadingAidZhuyinDrawDataSource(),
    );
}

/** The zhuyin Finder: the 教育部 table, read as 注音. */
export function buildReadingAidZhuyinReadingFinder(
    dictionaryRepository: ReadingAidDictionaryRepository = new ReadingAidDictionaryRepositoryImpl(),
): ReadingAidZhReadingFinder {
    const variantMapper = new ReadingAidZhVariantMapper();
    return new ReadingAidZhReadingFinder(
        dictionaryRepository,
        new ReadingAidZhWordMatcher(variantMapper),
        variantMapper,
        new ReadingAidZhContextRule(),
        new ReadingAidToneSandhiRule(),
        new ReadingAidZhuyinToneReader(),
        READING_AID_ZHUYIN_FILE_PATH,
    );
}

/** The pinyin Finder: the CC-CEDICT table, read as 漢語拼音. */
export function buildReadingAidPinyinReadingFinder(
    dictionaryRepository: ReadingAidDictionaryRepository = new ReadingAidDictionaryRepositoryImpl(),
): ReadingAidZhReadingFinder {
    const variantMapper = new ReadingAidZhVariantMapper();
    return new ReadingAidZhReadingFinder(
        dictionaryRepository,
        new ReadingAidZhWordMatcher(variantMapper),
        variantMapper,
        new ReadingAidZhContextRule(),
        new ReadingAidToneSandhiRule(),
        new ReadingAidPinyinToneReader(),
        READING_AID_PINYIN_FILE_PATH,
    );
}

/** The furigana Finder, over [dictionaryRepository]'s kuromoji tokenizer. */
export function buildReadingAidFuriganaFinder(
    dictionaryRepository: ReadingAidDictionaryRepository = new ReadingAidDictionaryRepositoryImpl(),
): ReadingAidFuriganaFinder {
    return new ReadingAidFuriganaFinder(dictionaryRepository, new ReadingAidFuriganaAligner());
}

/** A `ReadingAidWordFinder`, cutting Chinese with [dictionaryRepository]'s word lists. */
export function buildReadingAidWordFinder(
    dictionaryRepository: ReadingAidDictionaryRepository = new ReadingAidDictionaryRepositoryImpl(),
): ReadingAidWordFinder {
    return new ReadingAidWordFinder(dictionaryRepository, new ReadingAidFuriganaAligner());
}

/** The host of a reader who has every reading file and word list when the book opens. */
class ReadingFilesHostRepository extends ReadingAidHostRepositoryImpl {
    listenReadingData(onNotation: (notation: ReadingAidNotationEnum) => void): void {
        super.listenReadingData(onNotation);
        onNotation(ReadingAidNotationEnum.Zhuyin);
        onNotation(ReadingAidNotationEnum.Pinyin);
        onNotation(ReadingAidNotationEnum.Furigana);
    }

    listenWordList(onScript: (script: ReadingAidBookScriptEnum) => void): void {
        super.listenWordList(onScript);
        onScript(ReadingAidBookScriptEnum.Hant);
        onScript(ReadingAidBookScriptEnum.Hans);
    }
}

/**
 * A real `ReadingAidService` over [foliateReaderRepository], listening on
 * [flutterChannelDataSource], with its own dictionaries (one repository its
 * three Finders share, as the container's), drawing and documents. The host has every reading file
 * from the start, unless [hostRepository] says otherwise.
 */
export function buildReadingAidService(
    foliateReaderRepository: FoliateReaderRepository,
    flutterChannelDataSource: FlutterChannelDataSource,
    bookTextDocumentRepository: BookTextDocumentRepository = buildBookTextDocumentRepository(),
    hostRepository: ReadingAidHostRepository = new ReadingFilesHostRepository(flutterChannelDataSource),
): ReadingAidService {
    const dictionaryRepository = new ReadingAidDictionaryRepositoryImpl();
    const zhuyinReadingFinder = buildReadingAidZhuyinReadingFinder(dictionaryRepository);
    const furiganaFinder = buildReadingAidFuriganaFinder(dictionaryRepository);
    return new ReadingAidService(
        new ReadingAidDocumentRepositoryImpl(),
        hostRepository,
        foliateReaderRepository,
        buildReadingAidDrawingRepository(),
        bookTextDocumentRepository,
        new ReadingAidLanguageResolver(foliateReaderRepository),
        dictionaryRepository,
        buildReadingAidWordFinder(dictionaryRepository),
        zhuyinReadingFinder,
        buildReadingAidPinyinReadingFinder(dictionaryRepository),
        furiganaFinder,
        new ReadingAidZhSpokenReadingFinder(zhuyinReadingFinder, new ReadingAidNumberedPinyinSpeller()),
        new ReadingAidJaSpokenReadingFinder(furiganaFinder, new ReadingAidFuriganaAligner()),
    );
}
