import { ReadingAidPageDrawRecordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidPageDrawRecordEntity';
import { ReadingAidDrawContextEntity } from '@src/features/reading-aid/domain/entities/ReadingAidDrawContextEntity';

/** `ReadingAidDrawContextEntity` (`src/features/reading-aid/domain/entities/ReadingAidDrawContextEntity.ts`): a class made with `new`, its arguments in field order. */
describe('ReadingAidDrawContextEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [{}, 'vertical-rl', new ReadingAidPageDrawRecordEntity(new Set(), false)];
        const entity = new ReadingAidDrawContextEntity(...args);

        expect(entity).toBeInstanceOf(ReadingAidDrawContextEntity);
        expect(entity.overlayer).toBe(args[0]);
        expect(entity.writingMode).toBe(args[1]);
        expect(entity.record).toBe(args[2]);
    });
});
