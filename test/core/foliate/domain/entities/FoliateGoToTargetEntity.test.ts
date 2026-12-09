import { FoliateGoToTargetEntity } from '@src/core/foliate/domain/entities/FoliateGoToTargetEntity';

/** `FoliateGoToTargetEntity` (`src/core/foliate/domain/entities/FoliateGoToTargetEntity.ts`): a class made with `new`, its arguments in field order. */
describe('FoliateGoToTargetEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [3, 'anchor'];
        const entity = new FoliateGoToTargetEntity(...args);

        expect(entity).toBeInstanceOf(FoliateGoToTargetEntity);
        expect(entity.index).toBe(args[0]);
        expect(entity.anchor).toBe(args[1]);
    });
});
