import { FoliatePreloadSlotEntity } from '@src/core/foliate/domain/entities/FoliatePreloadSlotEntity';

/** `FoliatePreloadSlotEntity` (`src/core/foliate/domain/entities/FoliatePreloadSlotEntity.ts`): a class made with `new`, its arguments in field order. */
describe('FoliatePreloadSlotEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [document.createElement('div'), 'READY', 4, null];
        const entity = new FoliatePreloadSlotEntity(...args);

        expect(entity).toBeInstanceOf(FoliatePreloadSlotEntity);
        expect(entity.view).toBe(args[0]);
        expect(entity.state).toBe(args[1]);
        expect(entity.sectionIndex).toBe(args[2]);
        expect(entity.load).toBe(args[3]);
    });
});
