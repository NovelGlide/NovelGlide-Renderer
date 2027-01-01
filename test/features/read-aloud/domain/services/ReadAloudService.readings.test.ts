import { ReadingAidReadingEntity } from '@src/features/reading-aid/domain/entities/ReadingAidReadingEntity';
import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { buildBookTextDocumentRepository } from '../../../../support/CoreParts';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import {
    FakeLaidOutSectionReaderRepository, FakeLinklessSpineBook, FakeSpineSection,
} from '../../../../support/FakeLaidOutSectionReaderRepository';
import { layOut, tearDownLayout } from '../../../../support/FakeLayout';
import { FakeTextMarkService } from '../../../../support/FakeTextMarkService';
import { buildReadAloudServiceMarking } from '../../../../support/ReadAloudServiceBuilder';

/**
 * `ReadAloudService` answering `readAloudSentences` with the readings a voice
 * must be told: which ruby it hands `ReadingAidService`, and what it sends.
 */

const HREF = 'OEBPS/ch1.xhtml';

/** A reading aid that tells one reading per sentence, its length, and keeps what it was asked. */
class FakeSpokenReadings {
    readonly asks: [string, readonly ReadingAidReadingEntity[]][] = [];

    async findSpokenReadingsAsync(
        text: string,
        rubies: readonly ReadingAidReadingEntity[],
    ): Promise<ReadingAidReadingEntity[]> {
        this.asks.push([text, rubies]);
        return [new ReadingAidReadingEntity(0, 1, `told${text.length}`)];
    }
}

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const readingAid = new FakeSpokenReadings();

/** Serves [bodyHtml], asks for its sentences with [extra] and gives the reply. */
async function askAsync(bodyHtml: string, extra: Record<string, unknown>, isReadable = true): Promise<[string, any]> {
    const { doc } = layOut(bodyHtml, {});
    buildReadAloudServiceMarking(
        flutterChannelDataSource,
        new FakeLaidOutSectionReaderRepository(
            new FakeLinklessSpineBook([new FakeSpineSection(HREF)]),
            async () => {
                if (!isReadable) {
                    throw new Error('section could not be laid out');
                }
                return doc;
            },
        ) as never,
        new FakeTextMarkService(),
        buildBookTextDocumentRepository(),
        readingAid as unknown as ReadingAidService,
    );
    const ask = flutterChannelDataSource.registerMock.mock.calls
        .find(([route]) => route === 'readAloudSentences')?.[1] as (data: unknown) => void;
    ask({ requestId: 'r', sectionHref: HREF, cfi: null, count: 10, ...extra });
    while (flutterChannelDataSource.sendMock.mock.calls.length === 0) {
        await new Promise((resolve) => { setTimeout(resolve, 0); });
    }
    const [route, reply] = flutterChannelDataSource.sendMock.mock.calls[0];
    return [route as string, JSON.parse(JSON.stringify(reply))];
}

beforeEach(() => {
    readingAid.asks.length = 0;
    flutterChannelDataSource.registerMock.mockClear();
    flutterChannelDataSource.sendMock.mockClear();
});

afterEach(tearDownLayout);

describe('ReadAloudService: sentences with readings', () => {
    const body = '<p>夜だ。<ruby>宇\u009f宙<rt>そら</rt></ruby>へ\u009f<ruby>往<rt>ゆ</rt></ruby>く。</p>';

    it('hands over each sentence with the ruby in it, placed in the cleaned text', async () => {
        await askAsync(body, { withReadings: true });

        expect(readingAid.asks).toEqual([
            ['夜だ。', []],
            ['宇宙へ往く。', [
                new ReadingAidReadingEntity(0, 2, 'そら', true),
                new ReadingAidReadingEntity(3, 1, 'ゆ', true),
            ]],
        ]);
    });

    it('hands over no ruby whose base the cleaned text lacks', async () => {
        await askAsync('<p>こ<ruby>\ue000<rt>そら</rt></ruby>へ<ruby>往<rt>ゆ</rt></ruby>く。</p>', { withReadings: true });

        expect(readingAid.asks).toEqual([['こへ往く。', [new ReadingAidReadingEntity(2, 1, 'ゆ', true)]]]);
    });

    it('sends the readings it was told in place of the ruby', async () => {
        const [route, reply] = await askAsync(body, { withReadings: true });

        expect(route).toBe('readAloudSentences');
        expect(reply).toMatchObject({ requestId: 'r', isSectionStart: true, isSectionEnd: true });
        expect(reply.sentences.map((sentence: any) => [sentence.text, sentence.readings])).toEqual([
            ['夜だ。', [{ start: 0, length: 1, reading: 'told3', isFromBook: false }]],
            ['宇宙へ往く。', [{ start: 0, length: 1, reading: 'told6', isFromBook: false }]],
        ]);
    });

    it('asks for no reading when the request did not', async () => {
        const [, reply] = await askAsync(body, {});

        expect(readingAid.asks).toEqual([]);
        expect(reply.sentences.map((sentence: any) => sentence.readings)).toEqual([[], []]);
    });

    it('answers a section it cannot read as failed', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const [route, reply] = await askAsync(body, { withReadings: true }, false);
        warn.mockRestore();

        expect(route).toBe('readAloudSentencesFailed');
        expect(reply).toEqual({ requestId: 'r' });
    });
});
