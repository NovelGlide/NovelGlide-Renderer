import { ReadAloudOffsetInRangeRequestDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudOffsetInRangeRequestDto';

/**
 * `ReadAloudOffsetInRangeRequestDto` (`src/features/read-aloud/data/data_transfer_objects/ReadAloudOffsetInRangeRequestDto.ts`):
 * the `readAloudOffsetInRange` request Dart sends, read off the bridge by `parse`.
 */

/** The payload `parse` accepts, as Dart encodes it; each rejected row changes one thing. */
function buildGoodPayload(): Record<string, unknown> {
    return {
        requestId: 'r-1',
        sectionHref: 'OEBPS/ch1.xhtml',
        startCfi: 'epubcfi(/6/4!/4/2/1:0)',
        endCfi: 'epubcfi(/6/4!/4/2/1:9)',
        cfi: 'epubcfi(/6/4!/4/2/1:3)',
    };
}

/** [buildGoodPayload] without [key]. */
function buildGoodPayloadWithout(key: string): Record<string, unknown> {
    const payload = buildGoodPayload();
    delete payload[key];
    return payload;
}

describe('ReadAloudOffsetInRangeRequestDto.parse', () => {
    it('reads a request into an instance with every field in the wire order', () => {
        expect(ReadAloudOffsetInRangeRequestDto.parse(buildGoodPayload())).toStrictEqual(
            new ReadAloudOffsetInRangeRequestDto(
                'r-1',
                'OEBPS/ch1.xhtml',
                'epubcfi(/6/4!/4/2/1:0)',
                'epubcfi(/6/4!/4/2/1:9)',
                'epubcfi(/6/4!/4/2/1:3)',
            ),
        );
    });

    it.each<[string, unknown]>([
        ['null', null],
        ['a string', 'readAloudOffsetInRange'],
        ['no requestId', buildGoodPayloadWithout('requestId')],
        ['no sectionHref', buildGoodPayloadWithout('sectionHref')],
        ['no startCfi', buildGoodPayloadWithout('startCfi')],
        ['no endCfi', buildGoodPayloadWithout('endCfi')],
        ['no cfi', buildGoodPayloadWithout('cfi')],
        ['an empty requestId', { ...buildGoodPayload(), requestId: '' }],
        ['an empty sectionHref', { ...buildGoodPayload(), sectionHref: '' }],
        ['a null startCfi', { ...buildGoodPayload(), startCfi: null }],
        ['an empty endCfi', { ...buildGoodPayload(), endCfi: '' }],
        ['a null cfi', { ...buildGoodPayload(), cfi: null }],
        ['a numeric cfi', { ...buildGoodPayload(), cfi: 3 }],
    ])('rejects %s', (_, payload) => {
        expect(ReadAloudOffsetInRangeRequestDto.parse(payload)).toBeNull();
    });
});
