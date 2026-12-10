import { ReadingAidInkOverhangEntity } from '@src/features/reading-aid/domain/entities/ReadingAidInkOverhangEntity';

/** `ReadingAidInkOverhangEntity` (`src/features/reading-aid/domain/entities/ReadingAidInkOverhangEntity.ts`): a class made with `new`, its arguments in field order. */
describe('ReadingAidInkOverhangEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [1.5, 2];
        const entity = new ReadingAidInkOverhangEntity(...args);

        expect(entity).toBeInstanceOf(ReadingAidInkOverhangEntity);
        expect(entity.start).toBe(args[0]);
        expect(entity.end).toBe(args[1]);
    });
});
