import { ReadAloudElementRangesRequestDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudElementRangesRequestDto';

/**
 * `ReadAloudElementRangesRequestDto` (`src/features/read-aloud/data/data_transfer_objects/ReadAloudElementRangesRequestDto.ts`):
 * the `readAloudElementRanges` request Dart sends, read off the bridge by `parse`.
 */

/** The payload `parse` accepts, as Dart encodes it; each rejected row changes one thing. */
function buildGoodPayload(): Record<string, unknown> {
    return {
        requestId: 'r-1',
        sectionHref: 'OEBPS/ch1.xhtml',
        elementIds: ['p1', 's2'],
    };
}

/** [buildGoodPayload] without [key]. */
function buildGoodPayloadWithout(key: string): Record<string, unknown> {
    const payload = buildGoodPayload();
    delete payload[key];
    return payload;
}

describe('ReadAloudElementRangesRequestDto.parse', () => {
    it('reads a request into an instance with every field, the ids in order', () => {
        const request = ReadAloudElementRangesRequestDto.parse(buildGoodPayload());

        expect(request).toStrictEqual(
            new ReadAloudElementRangesRequestDto('r-1', 'OEBPS/ch1.xhtml', ['p1', 's2']),
        );
    });

    it('reads an empty id list as one', () => {
        expect(ReadAloudElementRangesRequestDto.parse({ ...buildGoodPayload(), elementIds: [] })?.elementIds)
            .toEqual([]);
    });

    it('keeps its own copy of the ids', () => {
        const ids = ['p1'];

        const request = ReadAloudElementRangesRequestDto.parse({ ...buildGoodPayload(), elementIds: ids });
        ids.push('p2');

        expect(request?.elementIds).toEqual(['p1']);
    });

    it.each<[string, unknown]>([
        ['null', null],
        ['a string', 'readAloudElementRanges'],
        ['an array', [buildGoodPayload()]],
        ['no requestId', buildGoodPayloadWithout('requestId')],
        ['no sectionHref', buildGoodPayloadWithout('sectionHref')],
        ['no elementIds', buildGoodPayloadWithout('elementIds')],
        ['an empty requestId', { ...buildGoodPayload(), requestId: '' }],
        ['a numeric requestId', { ...buildGoodPayload(), requestId: 1 }],
        ['an empty sectionHref', { ...buildGoodPayload(), sectionHref: '' }],
        ['null elementIds', { ...buildGoodPayload(), elementIds: null }],
        ['elementIds given as a string', { ...buildGoodPayload(), elementIds: 'p1' }],
        ['elementIds given as an object', { ...buildGoodPayload(), elementIds: { 0: 'p1' } }],
        ['an empty id', { ...buildGoodPayload(), elementIds: ['p1', ''] }],
        ['a numeric id', { ...buildGoodPayload(), elementIds: ['p1', 2] }],
        ['a null id', { ...buildGoodPayload(), elementIds: [null] }],
    ])('rejects %s', (_, payload) => {
        expect(ReadAloudElementRangesRequestDto.parse(payload)).toBeNull();
    });
});
