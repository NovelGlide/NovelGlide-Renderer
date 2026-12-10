import { ReadingAidPageDrawRecordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidPageDrawRecordEntity';

/** `ReadingAidPageDrawRecordEntity` (`src/features/reading-aid/domain/entities/ReadingAidPageDrawRecordEntity.ts`): a class made with `new`, its arguments in field order. */
describe('ReadingAidPageDrawRecordEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [['k'], new Map<string, SVGElement>()] as const;
        const entity = new ReadingAidPageDrawRecordEntity(...args);

        expect(entity).toBeInstanceOf(ReadingAidPageDrawRecordEntity);
        expect(entity.keys).toBe(args[0]);
        expect(entity.aboveReadingMap).toBe(args[1]);
    });
});
