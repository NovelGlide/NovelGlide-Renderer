import { FoliateGoToTargetEntity } from '@src/core/foliate/domain/entities/FoliateGoToTargetEntity';
import { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';

/** `FoliateVoiceMoveEntity` (`src/core/foliate/domain/entities/FoliateVoiceMoveEntity.ts`): a class made with `new`, its arguments in field order. */
describe('FoliateVoiceMoveEntity', () => {
    it('holds each argument in its field, in order', () => {
        const voice = {};
        const target = new FoliateGoToTargetEntity(2, null);
        const entity = new FoliateVoiceMoveEntity(voice, target);

        expect(entity).toBeInstanceOf(FoliateVoiceMoveEntity);
        expect(entity.voice).toBe(voice);
        expect(entity.target).toBe(target);
    });
});
