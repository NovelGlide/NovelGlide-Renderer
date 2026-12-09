import { FoliateTemporaryLayoutEntity } from '@src/core/foliate/domain/entities/FoliateTemporaryLayoutEntity';

/** `FoliateTemporaryLayoutEntity` (`src/core/foliate/domain/entities/FoliateTemporaryLayoutEntity.ts`): a class made with `new`, its arguments in field order. */
describe('FoliateTemporaryLayoutEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [Promise.resolve(), Promise.resolve(), 1, 2];
        const entity = new FoliateTemporaryLayoutEntity(...args);

        expect(entity).toBeInstanceOf(FoliateTemporaryLayoutEntity);
        expect(entity.laidOut).toBe(args[0]);
        expect(entity.ended).toBe(args[1]);
        expect(entity.readCount).toBe(args[2]);
        expect(entity.endReads).toBe(args[3]);
    });
});
