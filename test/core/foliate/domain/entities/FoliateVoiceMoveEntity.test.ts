import { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';

/** `FoliateVoiceMoveEntity` (`src/core/foliate/domain/entities/FoliateVoiceMoveEntity.ts`): a class made with `new`, its arguments in field order. */
describe('FoliateVoiceMoveEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = ['hq', 'k', {}, 2, true, () => undefined];
        const entity = new FoliateVoiceMoveEntity(...args);

        expect(entity).toBeInstanceOf(FoliateVoiceMoveEntity);
        expect(entity.voice).toBe(args[0]);
        expect(entity.key).toBe(args[1]);
        expect(entity.target).toBe(args[2]);
        expect(entity.pagesOn).toBe(args[3]);
        expect(entity.isNextPage).toBe(args[4]);
        expect(entity.arrive).toBe(args[5]);
    });
});
