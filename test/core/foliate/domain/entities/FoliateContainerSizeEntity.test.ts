import { FoliateContainerSizeEntity } from '@src/core/foliate/domain/entities/FoliateContainerSizeEntity';

/** `FoliateContainerSizeEntity` (`src/core/foliate/domain/entities/FoliateContainerSizeEntity.ts`): a class made with `new`, its arguments in field order. */
describe('FoliateContainerSizeEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [320, 480];
        const entity = new FoliateContainerSizeEntity(...args);

        expect(entity).toBeInstanceOf(FoliateContainerSizeEntity);
        expect(entity.width).toBe(args[0]);
        expect(entity.height).toBe(args[1]);
    });
});
