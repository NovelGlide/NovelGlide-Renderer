jest.mock('@sglkc/kuromoji', () => ({ builder: jest.fn() }));

import kuromoji from '@sglkc/kuromoji';

import { ReadingAidHostRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidReadingEntity } from '@src/features/reading-aid/domain/entities/ReadingAidReadingEntity';
import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { buildBookTextDocumentRepository } from '../../../../support/CoreParts';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeLanguageReaderRepository } from '../../../../support/FakeLanguageReaderRepository';
import { FakeReadingDictionaries, ZHUYIN_FILE_PATH } from '../../../../support/FakeReadingDictionaries';
import { buildReadingAidService } from '../../../../support/ReadingAidParts';

/**
 * `ReadingAidService.findSpokenReadingsAsync`: which book gets readings for a
 * voice, and when their data is loaded.
 */

const dictionaries = new FakeReadingDictionaries();

function buildService(
    language: string,
    hostRepository?: ReadingAidHostRepositoryImpl,
): ReadingAidService {
    return buildReadingAidService(
        new FakeLanguageReaderRepository(language) as never,
        new FakeFlutterChannelDataSource(),
        buildBookTextDocumentRepository(),
        hostRepository,
    );
}

const RUBY = new ReadingAidReadingEntity(0, 2, 'そら');

beforeEach(() => {
    (kuromoji.builder as jest.Mock).mockClear();
    dictionaries.fetchMock.mockClear();
    dictionaries.install();
    dictionaries.serveReadings(ZHUYIN_FILE_PATH, '請\tㄑㄧㄥˇ\n了\t˙ㄌㄜ\n假\tㄐㄧㄚˇ\n請假\tㄑㄧㄥˇ ㄐㄧㄚˋ\n');
    dictionaries.serveKuromoji((text) => [new ReadingAidKuromojiTokenEntity(text, text, 'ウチュウ')]);
});

afterEach(() => dictionaries.restore());

describe('ReadingAidService.findSpokenReadingsAsync', () => {
    it('judges a 繁體 sentence by the 注音 file, with the aid off', async () => {
        const service = buildService('zh-TW');

        expect(await service.findSpokenReadingsAsync('請假', [])).toEqual([new ReadingAidReadingEntity(1, 1, 'jia4')]);
        await service.findSpokenReadingsAsync('請假', []);
        expect(dictionaries.fetchedPaths).toEqual([ZHUYIN_FILE_PATH]);
    });

    it('judges the ruby of a Japanese sentence by the kana dictionary', async () => {
        expect(await buildService('ja').findSpokenReadingsAsync('宇宙', [RUBY])).toMatchObject([
            { start: RUBY.start, length: RUBY.length, reading: RUBY.reading, isFromBook: true },
        ]);
    });

    it('leaves the kana dictionary alone for a Japanese sentence without ruby', async () => {
        expect(await buildService('ja').findSpokenReadingsAsync('宇宙', [])).toEqual([]);
        expect(kuromoji.builder).not.toHaveBeenCalled();
    });

    it.each(['zh-CN', 'zh', 'en'])('tells nothing of a book in %s', async (language) => {
        expect(await buildService(language).findSpokenReadingsAsync('請假', [RUBY])).toEqual([]);
        expect(dictionaries.fetchedPaths).toEqual([]);
    });

    it('tells nothing of an English book, though the file is loaded', async () => {
        const reader = new FakeLanguageReaderRepository('zh-TW');
        const service = buildReadingAidService(
            reader as never,
            new FakeFlutterChannelDataSource(),
            buildBookTextDocumentRepository(),
        );
        await service.findSpokenReadingsAsync('請假', []);
        Object.assign(reader, { view: new FakeLanguageReaderRepository('en').view });

        expect(await service.findSpokenReadingsAsync('請假', [])).toEqual([]);
    });

    it.each(['zh-TW', 'ja'])('tells nothing of a book in %s while the host has no file', async (language) => {
        const hostWithoutFiles = new ReadingAidHostRepositoryImpl(new FakeFlutterChannelDataSource());

        expect(await buildService(language, hostWithoutFiles).findSpokenReadingsAsync('請假', [RUBY])).toEqual([]);
        expect(dictionaries.fetchedPaths).toEqual([]);
        expect(kuromoji.builder).not.toHaveBeenCalled();
    });
});
