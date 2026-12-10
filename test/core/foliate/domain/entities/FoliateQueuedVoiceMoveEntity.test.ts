import { FoliateQueuedVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateQueuedVoiceMoveEntity';

/** `FoliateQueuedVoiceMoveEntity` (`src/core/foliate/domain/entities/FoliateQueuedVoiceMoveEntity.ts`): a class made with `new`, its arguments in field order. */
describe('FoliateQueuedVoiceMoveEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = ['hq', 'k', Promise.resolve()];
        const entity = new FoliateQueuedVoiceMoveEntity(...args);

        expect(entity).toBeInstanceOf(FoliateQueuedVoiceMoveEntity);
        expect(entity.voice).toBe(args[0]);
        expect(entity.key).toBe(args[1]);
        expect(entity.promise).toBe(args[2]);
    });
});
