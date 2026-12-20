import { FoliatePositionEntity } from '@src/core/foliate/domain/entities/FoliatePositionEntity';

/** `FoliatePositionEntity` (`src/core/foliate/domain/entities/FoliatePositionEntity.ts`): a class made with `new`, its arguments in field order. */
describe('FoliatePositionEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [{}, 2, 5, true, false, ['epubcfi(/6/4)']] as const;
        const entity = new FoliatePositionEntity(...args);

        expect(entity).toBeInstanceOf(FoliatePositionEntity);
        expect(entity.detail).toBe(args[0]);
        expect(entity.chapterCurrentPage).toBe(args[1]);
        expect(entity.chapterTotalPage).toBe(args[2]);
        expect(entity.isAtStart).toBe(args[3]);
        expect(entity.isAtEnd).toBe(args[4]);
        expect(entity.pageCfis).toBe(args[5]);
    });
});
