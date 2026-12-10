import { ReadAloudSentenceBeforeRequestDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudSentenceBeforeRequestDto';

/**
 * `ReadAloudSentenceBeforeRequestDto` (`src/features/read-aloud/data/data_transfer_objects/ReadAloudSentenceBeforeRequestDto.ts`):
 * the `readAloudSentenceBefore` request Dart sends, read off the bridge by
 * `parse`. A null `cfi` names the section's end.
 */

/** The payload `parse` accepts, as Dart encodes it; each rejected row changes one thing. */
function buildGoodPayload(): Record<string, unknown> {
    return {
        requestId: 'r-2',
        sectionHref: 'OEBPS/ch2.xhtml',
        cfi: 'epubcfi(/6/6!/4/2/1:0)',
    };
}

/** [buildGoodPayload] without [key]. */
function buildGoodPayloadWithout(key: string): Record<string, unknown> {
    const payload = buildGoodPayload();
    delete payload[key];
    return payload;
}

describe('ReadAloudSentenceBeforeRequestDto.parse', () => {
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warn.mockRestore();
    });

    it('reads a request before a position into an instance with every field', () => {
        const request = ReadAloudSentenceBeforeRequestDto.parse(buildGoodPayload());

        expect(request).toBeInstanceOf(ReadAloudSentenceBeforeRequestDto);
        expect(request?.requestId).toBe('r-2');
        expect(request?.sectionHref).toBe('OEBPS/ch2.xhtml');
        expect(request?.cfi).toBe('epubcfi(/6/6!/4/2/1:0)');
    });

    it('reads a null cfi, the section end, as null', () => {
        const request = ReadAloudSentenceBeforeRequestDto.parse({ ...buildGoodPayload(), cfi: null });

        expect(request).not.toBeNull();
        expect(request?.cfi).toBeNull();
    });

    it.each<[string, unknown]>([
        ['null', null],
        ['a string', 'readAloudSentenceBefore'],
        ['a number', 42],
        ['an array', [buildGoodPayload()]],
        ['no requestId', buildGoodPayloadWithout('requestId')],
        ['no sectionHref', buildGoodPayloadWithout('sectionHref')],
        ['no cfi', buildGoodPayloadWithout('cfi')],
        ['a numeric requestId', { ...buildGoodPayload(), requestId: 1 }],
        ['an empty requestId', { ...buildGoodPayload(), requestId: '' }],
        ['a numeric sectionHref', { ...buildGoodPayload(), sectionHref: 3 }],
        ['an empty sectionHref', { ...buildGoodPayload(), sectionHref: '' }],
        ['a numeric cfi', { ...buildGoodPayload(), cfi: 7 }],
    ])('rejects %s', (_, payload) => {
        expect(ReadAloudSentenceBeforeRequestDto.parse(payload)).toBeNull();
    });

    it('rejects an empty cfi, which is neither a position nor the section end', () => {
        expect(ReadAloudSentenceBeforeRequestDto.parse({ ...buildGoodPayload(), cfi: '' })).toBeNull();
    });
});
