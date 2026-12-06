import { ReadAloudFollowTargetEntity } from '@src/read-aloud/entities/ReadAloudFollowTargetEntity';

/** `ReadAloudFollowTargetEntity` (`src/read-aloud/entities/ReadAloudFollowTargetEntity.ts`): a class made with `new`, its arguments in field order. */
describe('ReadAloudFollowTargetEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = ['k', 'anchor'];
        const entity = new ReadAloudFollowTargetEntity(...args);

        expect(entity).toBeInstanceOf(ReadAloudFollowTargetEntity);
        expect(entity.key).toBe(args[0]);
        expect(entity.anchor).toBe(args[1]);
    });
});
