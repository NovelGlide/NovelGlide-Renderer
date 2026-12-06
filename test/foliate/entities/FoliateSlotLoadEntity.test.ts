import { FoliateSlotLoadEntity } from '@src/foliate/entities/FoliateSlotLoadEntity';

/** `FoliateSlotLoadEntity` (`src/foliate/entities/FoliateSlotLoadEntity.ts`): a class made with `new`, its arguments in field order. */
describe('FoliateSlotLoadEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [Promise.resolve()];
        const entity = new FoliateSlotLoadEntity(...args);

        expect(entity).toBeInstanceOf(FoliateSlotLoadEntity);
        expect(entity.done).toBe(args[0]);
    });
});
