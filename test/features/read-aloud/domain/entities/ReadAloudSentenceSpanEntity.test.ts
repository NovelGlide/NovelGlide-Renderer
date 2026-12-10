import { ReadAloudSentenceSpanEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSentenceSpanEntity';

/**
 * Unit tests for `ReadAloudSentenceSpanEntity` (`src/features/read-aloud/domain/entities/ReadAloudSentenceSpanEntity.ts`):
 * a sentence's cleaned
 * text and where it lies in the text given to the splitter, in UTF-16 code
 * units, `endOffset` exclusive. Removed characters lie inside the span, so the
 * span need not be as long as the text.
 */

describe('ReadAloudSentenceSpanEntity', () => {
    it('keeps the text and both offsets it is built with', () => {
        const sentence = new ReadAloudSentenceSpanEntity('你好。', 3, 7);

        expect(sentence.text).toBe('你好。');
        expect(sentence.startOffset).toBe(3);
        expect(sentence.endOffset).toBe(7);
    });
});
