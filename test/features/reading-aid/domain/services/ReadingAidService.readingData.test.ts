/**
 * `ReadingAidService` while the host downloads the reading files and the
 * Chinese word lists: a notation draws nothing until `setReadingData` says its
 * file is there, and a tap finds single characters until `setWordList` says the
 * word list is there too.
 */

jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

import kuromoji from '@sglkc/kuromoji';

import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidHostRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { ReadingAidNotationEnum } from '@src/features/reading-aid/domain/entities/ReadingAidNotationEnum';
import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { FakeBooklessFoliateReaderRepository } from '../../../../support/FakeBooklessFoliateReaderRepository';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeReadingDictionaries, PINYIN_FILE_PATH, ZHUYIN_FILE_PATH } from '../../../../support/FakeReadingDictionaries';
import { buildReadingAidService } from '../../../../support/ReadingAidParts';

import { readBridgeCodesOf } from '../../../../support/BridgeCodes';

describe('ReadingAidService: the reading files the host has', () => {
    const dictionaries = new FakeReadingDictionaries();
    let channel: FakeFlutterChannelDataSource;
    let service: ReadingAidService;

    beforeEach(() => {
        dictionaries.install();
        dictionaries.serveReadings(ZHUYIN_FILE_PATH, '漢字\tㄏㄢˋ ㄗˋ\n');
        dictionaries.serveReadings(PINYIN_FILE_PATH, '漢字\than4 zi4\n');
        dictionaries.serveWords('漢字');
        channel = new FakeFlutterChannelDataSource();
        service = buildReadingAidService(
            Object.assign(new FakeBooklessFoliateReaderRepository(), { getAllLoadedContents: () => [] }) as never,
            channel as never,
            undefined,
            new ReadingAidHostRepositoryImpl(channel as never),
        );
    });

    afterEach(() => {
        dictionaries.restore();
        dictionaries.clearFiles();
        dictionaries.fetchMock.mockClear();
        jest.mocked(kuromoji.builder).mockClear();
        jest.restoreAllMocks();
    });

    it('no file yet: a tap finds the character alone, nothing is fetched and no error is sent', async () => {
        const word = await service.findWordAtAsync('漢字', 0);

        expect(word?.surface).toBe('漢');
        expect(dictionaries.fetchedPaths).toEqual([]);
        expect(channel.sendMock).not.toHaveBeenCalledWith('onReadingAidError', expect.anything());
    });

    it('the reading file arrives without the word list: the character alone, with its reading in the text', async () => {
        channel.receive('setReadingData', { notation: 'taiwanZhuyin' });

        const word = await service.findWordAtAsync('漢字', 1);

        expect([word?.surface, word?.readingPerChar]).toEqual(['字', ['ㄗˋ']]);
        expect(kuromoji.builder).not.toHaveBeenCalled();
        expect(channel.sendMock).not.toHaveBeenCalledWith('onReadingAidError', expect.anything());
    });

    it('the word list arrives without the reading file: the character alone', async () => {
        channel.receive('setWordList', { script: 'hant' });

        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢');
        expect(dictionaries.fetchedPaths).toEqual([]);
    });

    it('the word list of the other script leaves the tap as it was', async () => {
        channel.receive('setReadingData', { notation: 'taiwanZhuyin' });
        channel.receive('setWordList', { script: 'hans' });

        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢');
        expect(kuromoji.builder).not.toHaveBeenCalled();
    });

    it('a word list that failed to load is tried again only once the host sends it again', async () => {
        dictionaries.failKuromoji();
        channel.receive('setReadingData', { notation: 'taiwanZhuyin' });
        channel.receive('setWordList', { script: 'hant' });
        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢');
        dictionaries.serveWords('漢字');
        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢');

        channel.receive('setWordList', { script: 'hant' });

        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢字');
    });

    it.each(['unknown', 'taiwanZhuyin', '', undefined])('%p names no word list: it is warned of and dropped', async (script) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        channel.receive('setWordList', { script });

        expect(warn).toHaveBeenCalledWith('setWordList: malformed payload');
    });

    it('the files arrive: the same tap finds the word, and the reading file is fetched once', async () => {
        await service.findWordAtAsync('漢字', 0);
        channel.receive('setWordList', { script: 'hant' });

        channel.receive('setReadingData', { notation: 'taiwanZhuyin' });
        channel.receive('setReadingData', { notation: 'taiwanZhuyin' });

        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢字');
        expect((await service.findWordAtAsync('漢字', 1))?.surface).toBe('漢字');
        expect(dictionaries.fetchedPaths).toEqual([ZHUYIN_FILE_PATH]);
    });

    it('a file that failed to load is tried again only once the host sends it again', async () => {
        channel.receive('setWordList', { script: 'hant' });
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        dictionaries.clearFiles();
        channel.receive('setReadingData', { notation: 'taiwanZhuyin' });
        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢');
        await service.findWordAtAsync('漢字', 0);
        expect(dictionaries.fetchedPaths).toEqual([ZHUYIN_FILE_PATH]);

        dictionaries.serveReadings(ZHUYIN_FILE_PATH, '漢字\tㄏㄢˋ ㄗˋ\n');
        channel.receive('setReadingData', { notation: 'taiwanZhuyin' });
        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢字');
    });

    it('the file of the other notation leaves the tap as it was', async () => {
        channel.receive('setReadingData', { notation: 'hanyuPinyin' });

        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢');
        expect(dictionaries.fetchedPaths).toEqual([]);
    });

    it('no kana dictionary yet: a tap on Japanese finds the character alone, with nothing loaded and no '
        + 'error; once the host has it, the same tap finds the word', async () => {
        dictionaries.serveKuromoji((text) => [new ReadingAidKuromojiTokenEntity(text, text, 'ヨム')]);

        const before = await service.findWordAtAsync('よむ', 1);
        expect([before?.surface, before?.language, before?.words.length]).toEqual(['む', 'ja', 1]);
        expect(kuromoji.builder).not.toHaveBeenCalled();
        expect(channel.sendMock).not.toHaveBeenCalledWith('onReadingAidError', expect.anything());

        channel.receive('setReadingData', { notation: 'furigana' });

        expect((await service.findWordAtAsync('よむ', 1))?.surface).toBe('よむ');
    });

    it('takes every notation the host can send, and no other', () => {
        expect(readBridgeCodesOf('ReadingNotation').sent.sort()).toEqual(Object.values(ReadingAidNotationEnum).sort());
    });

    it.each(readBridgeCodesOf('WordList').sent)('takes the word list %p the host can send', (script) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        channel.receive('setWordList', { script });

        expect(warn).not.toHaveBeenCalled();
    });

    it.each(['japanese', 'auto', '', undefined])('%p names no reading file: it is warned of and dropped', async (notation) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        channel.receive('setReadingData', { notation });

        expect(warn).toHaveBeenCalledWith('setReadingData: malformed payload');
        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢');
    });

    it.each([
        ['the notation drawn', true, 'taiwanZhuyin', 1],
        ['the other notation', true, 'hanyuPinyin', 0],
        // Kana is drawn over the Japanese in a book, whatever the Chinese notation.
        ['the kana over Japanese', true, 'furigana', 1],
        ['the notation of an aid that is off', false, 'taiwanZhuyin', 0],
        // The page has the readings already.
        ['a notation the host sent before', true, 'taiwanZhuyin', 1, 2],
    ])('%s: the page is drawn again %#', (_case, enabled, arrived, redraws, times = 1) => {
        channel.receive('setReadingAid', { enabled, zhReadingMode: 'taiwanZhuyin', language: 'chinese' });
        const redraw = jest.spyOn(service, 'redrawReadings').mockImplementation(() => undefined);

        for (let time = 0; time < times; time += 1) {
            channel.receive('setReadingData', { notation: arrived });
        }

        expect(redraw).toHaveBeenCalledTimes(redraws);
    });
});
