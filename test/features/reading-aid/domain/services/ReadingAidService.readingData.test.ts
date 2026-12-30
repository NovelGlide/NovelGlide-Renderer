/**
 * `ReadingAidService` while the host downloads the reading files: a Chinese
 * notation draws nothing and finds single characters until `setReadingData`
 * says its file is there.
 */

import { ReadingAidHostRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { FakeBooklessFoliateReaderRepository } from '../../../../support/FakeBooklessFoliateReaderRepository';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeReadingDictionaries, PINYIN_FILE_PATH, ZHUYIN_FILE_PATH } from '../../../../support/FakeReadingDictionaries';
import { buildReadingAidService } from '../../../../support/ReadingAidParts';

describe('ReadingAidService: the reading files the host has', () => {
    const dictionaries = new FakeReadingDictionaries();
    let channel: FakeFlutterChannelDataSource;
    let service: ReadingAidService;

    beforeEach(() => {
        dictionaries.install();
        dictionaries.serveReadings(ZHUYIN_FILE_PATH, '漢字\tㄏㄢˋ ㄗˋ\n');
        dictionaries.serveReadings(PINYIN_FILE_PATH, '漢字\than4 zi4\n');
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
        jest.restoreAllMocks();
    });

    it('no file yet: a tap finds the character alone, nothing is fetched and no error is sent', async () => {
        const word = await service.findWordAtAsync('漢字', 0);

        expect(word?.surface).toBe('漢');
        expect(dictionaries.fetchedPaths).toEqual([]);
        expect(channel.sendMock).not.toHaveBeenCalledWith('onReadingAidError', expect.anything());
    });

    it('the file arrives: the same tap finds the word, and the file is fetched once', async () => {
        await service.findWordAtAsync('漢字', 0);

        channel.receive('setReadingData', { zhReadingMode: 'taiwanZhuyin' });
        channel.receive('setReadingData', { zhReadingMode: 'taiwanZhuyin' });

        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢字');
        expect((await service.findWordAtAsync('漢字', 1))?.surface).toBe('漢字');
        expect(dictionaries.fetchedPaths).toEqual([ZHUYIN_FILE_PATH]);
    });

    it('a file that failed to load is tried again only once the host sends it again', async () => {
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        dictionaries.clearFiles();
        channel.receive('setReadingData', { zhReadingMode: 'taiwanZhuyin' });
        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢');
        await service.findWordAtAsync('漢字', 0);
        expect(dictionaries.fetchedPaths).toEqual([ZHUYIN_FILE_PATH]);

        dictionaries.serveReadings(ZHUYIN_FILE_PATH, '漢字\tㄏㄢˋ ㄗˋ\n');
        channel.receive('setReadingData', { zhReadingMode: 'taiwanZhuyin' });
        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢字');
    });

    it('the file of the other notation leaves the tap as it was', async () => {
        channel.receive('setReadingData', { zhReadingMode: 'hanyuPinyin' });

        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢');
        expect(dictionaries.fetchedPaths).toEqual([]);
    });

    it.each(['furigana', 'auto', '', undefined])('%p names no reading file: it is warned of and dropped', async (zhReadingMode) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        channel.receive('setReadingData', { zhReadingMode });

        expect(warn).toHaveBeenCalledWith('setReadingData: malformed payload');
        expect((await service.findWordAtAsync('漢字', 0))?.surface).toBe('漢');
    });

    it.each([
        ['the notation drawn', true, 'taiwanZhuyin', 1],
        ['the other notation', true, 'hanyuPinyin', 0],
        ['the notation of an aid that is off', false, 'taiwanZhuyin', 0],
        // The page has the readings already.
        ['a notation the host sent before', true, 'taiwanZhuyin', 1, 2],
    ])('%s: the page is drawn again %#', (_case, enabled, arrived, redraws, times = 1) => {
        channel.receive('setReadingAid', { enabled, zhReadingMode: 'taiwanZhuyin', language: 'chinese' });
        const redraw = jest.spyOn(service, 'redrawReadings').mockImplementation(() => undefined);

        for (let time = 0; time < times; time += 1) {
            channel.receive('setReadingData', { zhReadingMode: arrived });
        }

        expect(redraw).toHaveBeenCalledTimes(redraws);
    });
});
