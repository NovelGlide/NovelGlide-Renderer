import { ReadAloudHighlightDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudHighlightDto';

/**
 * `ReadAloudHighlightDto` (`src/features/read-aloud/data/data_transfer_objects/ReadAloudHighlightDto.ts`): the
 * `readAloudHighlight` message Dart sends, read off the bridge by `parse`.
 *
 * A tag in a test name names the behaviour it pins:
 * - a payload missing a field, with a field that is not a string, or
 *   with an empty one is malformed: `parse` gives null and logs nothing (the
 *   service logs).
 * - `elementId` is optional: left out or null, there is no element; a
 *   non-empty string names one; anything else is malformed. `readFromCfi`
 *   is the same.
 */

/** The payload `parse` accepts, as Dart encodes it; each rejected row changes one thing. */
function buildGoodPayload(): Record<string, unknown> {
    return {
        startCfi: 'epubcfi(/6/4!/4/2/1:4)',
        endCfi: 'epubcfi(/6/4!/4/2/1:8)',
    };
}

/** [buildGoodPayload] without [key]. */
function buildGoodPayloadWithout(key: string): Record<string, unknown> {
    const payload = buildGoodPayload();
    delete payload[key];
    return payload;
}

describe('ReadAloudHighlightDto.parse', () => {
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warn.mockRestore();
    });

    it('reads a well-formed payload into an instance with both positions', () => {
        const highlight = ReadAloudHighlightDto.parse(buildGoodPayload());

        expect(highlight).toBeInstanceOf(ReadAloudHighlightDto);
        expect(highlight?.startCfi).toBe('epubcfi(/6/4!/4/2/1:4)');
        expect(highlight?.endCfi).toBe('epubcfi(/6/4!/4/2/1:8)');
    });

    it.each<[string, unknown]>([
        ['null', null],
        ['a string', 'readAloudHighlight'],
        ['a number', 42],
        ['an array', [buildGoodPayload()]],
        ['no startCfi', buildGoodPayloadWithout('startCfi')],
        ['no endCfi', buildGoodPayloadWithout('endCfi')],
        ['a numeric startCfi', { ...buildGoodPayload(), startCfi: 4 }],
        ['a numeric endCfi', { ...buildGoodPayload(), endCfi: 8 }],
        ['a null startCfi', { ...buildGoodPayload(), startCfi: null }],
        ['a null endCfi', { ...buildGoodPayload(), endCfi: null }],
        ['an empty startCfi', { ...buildGoodPayload(), startCfi: '' }],
        ['an empty endCfi', { ...buildGoodPayload(), endCfi: '' }],
    ])('rejects %s, and logs nothing', (_, payload) => {
        expect(ReadAloudHighlightDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });

    it.each<[string, Record<string, unknown>]>([
        ['left out', buildGoodPayload()],
        ['null', { ...buildGoodPayload(), elementId: null }],
    ])('reads no element when elementId is %s', (_, payload) => {
        expect(ReadAloudHighlightDto.parse(payload)?.elementId).toBeNull();
    });

    it('reads the element a non-empty elementId names, with both positions', () => {
        const highlight = ReadAloudHighlightDto.parse({ ...buildGoodPayload(), elementId: 'par12' });

        expect(highlight?.elementId).toBe('par12');
        expect(highlight?.startCfi).toBe('epubcfi(/6/4!/4/2/1:4)');
        expect(highlight?.endCfi).toBe('epubcfi(/6/4!/4/2/1:8)');
    });

    it.each<[string, Record<string, unknown>]>([
        ['left out', buildGoodPayload()],
        ['null', { ...buildGoodPayload(), readFromCfi: null }],
    ])('reads from the start when readFromCfi is %s', (_, payload) => {
        expect(ReadAloudHighlightDto.parse(payload)?.toEntity().readFromCfi).toBeNull();
    });

    it('reads the place a non-empty readFromCfi names', () => {
        const highlight = ReadAloudHighlightDto.parse({ ...buildGoodPayload(), readFromCfi: 'epubcfi(/6/4!/4/2/1:6)' });

        expect(highlight?.toEntity().readFromCfi).toBe('epubcfi(/6/4!/4/2/1:6)');
    });

    it.each<[string, unknown]>([
        ['an empty readFromCfi', ''],
        ['a numeric readFromCfi', 6],
    ])('rejects %s, and logs nothing', (_, readFromCfi) => {
        expect(ReadAloudHighlightDto.parse({ ...buildGoodPayload(), readFromCfi })).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });

    it.each<[string, unknown]>([
        ['an empty elementId', ''],
        ['a numeric elementId', 12],
        ['an elementId list', ['par12']],
    ])('rejects %s, and logs nothing', (_, elementId) => {
        expect(ReadAloudHighlightDto.parse({ ...buildGoodPayload(), elementId })).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });
});
