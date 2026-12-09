import { ReadingAidFuriganaSegmentEntity } from '@src/features/reading-aid/domain/entities/ReadingAidFuriganaSegmentEntity';

/** `ReadingAidFuriganaSegmentEntity` (`src/features/reading-aid/domain/entities/ReadingAidFuriganaSegmentEntity.ts`): a class made with `new`, its arguments in field order: `text`, then `isKana`. */
describe('ReadingAidFuriganaSegmentEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = ['まえ', true] as const;
        const entity = new ReadingAidFuriganaSegmentEntity(...args);

        expect(entity).toBeInstanceOf(ReadingAidFuriganaSegmentEntity);
        expect(entity.text).toBe(args[0]);
        expect(entity.isKana).toBe(args[1]);
    });

    it('holds false for a segment that is not kana', () => {
        expect(new ReadingAidFuriganaSegmentEntity('前', false).isKana).toBe(false);
    });
});
