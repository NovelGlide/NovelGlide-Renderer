import { ReadAloudCfiTextPositionEntity } from '@src/features/read-aloud/domain/entities/ReadAloudCfiTextPositionEntity';

/** `ReadAloudCfiTextPositionEntity` (`src/features/read-aloud/domain/entities/ReadAloudCfiTextPositionEntity.ts`): a class made with `new`, its arguments in field order. */
describe('ReadAloudCfiTextPositionEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = ['/4/2', 7] as const;
        const entity = new ReadAloudCfiTextPositionEntity(...args);

        expect(entity).toBeInstanceOf(ReadAloudCfiTextPositionEntity);
        expect(entity.path).toBe(args[0]);
        expect(entity.chunkOffset).toBe(args[1]);
    });
});
