import { BookTextJudgementEntity } from '@src/core/book-text/domain/entities/BookTextJudgementEntity';

/** `BookTextJudgementEntity` (`src/core/book-text/domain/entities/BookTextJudgementEntity.ts`): a judgement with no node measured and no blocks cut yet. */
describe('BookTextJudgementEntity', () => {
    it('holds its walk, with no node shown and no blocks asked for yet', () => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const entity = new BookTextJudgementEntity(walker);

        expect(entity.unmeasured).toBe(walker);
        expect(entity.shown.size).toBe(0);
        expect(entity.blocks).toBeNull();
    });
});
