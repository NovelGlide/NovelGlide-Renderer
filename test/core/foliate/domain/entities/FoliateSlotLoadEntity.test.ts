import { FoliateSlotLoadEntity } from '@src/core/foliate/domain/entities/FoliateSlotLoadEntity';

/** `FoliateSlotLoadEntity` (`src/core/foliate/domain/entities/FoliateSlotLoadEntity.ts`): a class made with `new`, its arguments in field order. */
describe('FoliateSlotLoadEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [Promise.resolve()];
        const entity = new FoliateSlotLoadEntity(...args);

        expect(entity).toBeInstanceOf(FoliateSlotLoadEntity);
        expect(entity.done).toBe(args[0]);
    });
});
