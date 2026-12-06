import { ReadingAidFuriganaRunEntity } from '@src/reading-aid/entities/ReadingAidFuriganaRunEntity';

/** `ReadingAidFuriganaRunEntity` (`src/reading-aid/entities/ReadingAidFuriganaRunEntity.ts`): a class made with `new`, its arguments in field order. */
describe('ReadingAidFuriganaRunEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = ['前', 'ま'];
        const entity = new ReadingAidFuriganaRunEntity(...args);

        expect(entity).toBeInstanceOf(ReadingAidFuriganaRunEntity);
        expect(entity.text).toBe(args[0]);
        expect(entity.reading).toBe(args[1]);
    });
});
