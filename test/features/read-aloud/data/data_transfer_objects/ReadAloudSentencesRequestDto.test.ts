import { ReadAloudSentencesRequestDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudSentencesRequestDto';

/**
 * `ReadAloudSentencesRequestDto` (`src/features/read-aloud/data/data_transfer_objects/ReadAloudSentencesRequestDto.ts`):
 * the `readAloudSentences` request Dart sends, read off the bridge by `parse`.
 * Its `cfi` is where to start reading; null starts at the section's first sentence.
 */

/** The payload `parse` accepts, as Dart encodes it; each rejected row changes one thing. */
function buildGoodPayload(): Record<string, unknown> {
    return {
        requestId: 'r-1',
        sectionHref: 'OEBPS/ch1.xhtml',
        cfi: 'epubcfi(/6/4!/4/2/1:3)',
        count: 40,
    };
}

/** [buildGoodPayload] without [key]. */
function buildGoodPayloadWithout(key: string): Record<string, unknown> {
    const payload = buildGoodPayload();
    delete payload[key];
    return payload;
}

describe('ReadAloudSentencesRequestDto.parse', () => {
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warn.mockRestore();
    });

    it('reads a request from a position into an instance with every field', () => {
        const request = ReadAloudSentencesRequestDto.parse(buildGoodPayload());

        expect(request).toBeInstanceOf(ReadAloudSentencesRequestDto);
        expect(request?.requestId).toBe('r-1');
        expect(request?.sectionHref).toBe('OEBPS/ch1.xhtml');
        expect(request?.cfi).toBe('epubcfi(/6/4!/4/2/1:3)');
        expect(request?.count).toBe(40);
        expect(request?.withReadings).toBe(false);
    });

    it('reads a request from the section start, whose cfi is null', () => {
        const request = ReadAloudSentencesRequestDto.parse({ ...buildGoodPayload(), cfi: null });

        expect(request).toBeInstanceOf(ReadAloudSentencesRequestDto);
        expect(request?.requestId).toBe('r-1');
        expect(request?.sectionHref).toBe('OEBPS/ch1.xhtml');
        expect(request?.cfi).toBeNull();
        expect(request?.count).toBe(40);
    });

    it('builds an instance from its fields in the wire order', () => {
        const request = new ReadAloudSentencesRequestDto('r-2', 'OEBPS/ch2.xhtml', null, 3, true);

        expect(request).toStrictEqual(ReadAloudSentencesRequestDto.parse({
            requestId: 'r-2', sectionHref: 'OEBPS/ch2.xhtml', cfi: null, count: 3, withReadings: true,
        }));
    });

    it('takes a count of 1, the smallest positive integer', () => {
        expect(ReadAloudSentencesRequestDto.parse({ ...buildGoodPayload(), count: 1 })?.count).toBe(1);
    });

    it.each<[string, unknown]>([
        ['null', null],
        ['a string', 'readAloudSentences'],
        ['a number', 42],
        ['an array', [buildGoodPayload()]],
        ['no requestId', buildGoodPayloadWithout('requestId')],
        ['no sectionHref', buildGoodPayloadWithout('sectionHref')],
        ['no cfi', buildGoodPayloadWithout('cfi')],
        ['no count', buildGoodPayloadWithout('count')],
        ['a numeric requestId', { ...buildGoodPayload(), requestId: 1 }],
        ['a null requestId', { ...buildGoodPayload(), requestId: null }],
        ['an empty requestId', { ...buildGoodPayload(), requestId: '' }],
        ['a numeric sectionHref', { ...buildGoodPayload(), sectionHref: 3 }],
        ['an empty sectionHref', { ...buildGoodPayload(), sectionHref: '' }],
        ['a numeric cfi', { ...buildGoodPayload(), cfi: 7 }],
        ['a cfi given as an object', { ...buildGoodPayload(), cfi: { cfi: 'epubcfi(/6/4!/4/2/1:3)' } }],
        ['an empty cfi', { ...buildGoodPayload(), cfi: '' }],
        ['a count given as a string', { ...buildGoodPayload(), count: '40' }],
        ['a fractional count', { ...buildGoodPayload(), count: 1.5 }],
        ['a count of zero', { ...buildGoodPayload(), count: 0 }],
        ['a negative count', { ...buildGoodPayload(), count: -1 }],
        ['a NaN count', { ...buildGoodPayload(), count: Number.NaN }],
        ['an infinite count', { ...buildGoodPayload(), count: Number.POSITIVE_INFINITY }],
    ])('rejects %s', (_, payload) => {
        expect(ReadAloudSentencesRequestDto.parse(payload)).toBeNull();
    });
});
