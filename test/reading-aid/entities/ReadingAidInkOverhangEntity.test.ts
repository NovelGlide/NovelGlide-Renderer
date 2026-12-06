import { ReadingAidInkOverhangEntity } from '@src/reading-aid/entities/ReadingAidInkOverhangEntity';

/** `ReadingAidInkOverhangEntity` (`src/reading-aid/entities/ReadingAidInkOverhangEntity.ts`): a class made with `new`, its arguments in field order. */
describe('ReadingAidInkOverhangEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [1.5, 2];
        const entity = new ReadingAidInkOverhangEntity(...args);

        expect(entity).toBeInstanceOf(ReadingAidInkOverhangEntity);
        expect(entity.start).toBe(args[0]);
        expect(entity.end).toBe(args[1]);
    });
});
