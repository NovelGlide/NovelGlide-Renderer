import { LookupSentenceEntity } from '@src/features/lookup/domain/entities/LookupSentenceEntity';
import { LookupTextSpanEntity } from '@src/features/lookup/domain/entities/LookupTextSpanEntity';
import { LookupSentenceFinder } from '@src/features/lookup/domain/services/lookup/LookupSentenceFinder';

describe('LookupSentenceFinder.findSentenceAround', () => {
    const finder = new LookupSentenceFinder();

    /** The sentence around the first [word] in [text]. */
    function findAround(text: string, word: string): LookupSentenceEntity | null {
        return finder.findSentenceAround(
            text,
            new LookupTextSpanEntity(text.indexOf(word), word.length),
        );
    }

    it.each([
        ['She gave up. He went home early. They left.', 'went', 'He went home early.', 3],
        ['雨が降った。ご飯を食べました。寝た。', '食べ', 'ご飯を食べました。', 3],
        ['他走了。他看着我！我笑了。', '看着', '他看着我！', 1],
    ])('takes the one sentence of %s the word is in', (text, word, sentence, start) => {
        expect(findAround(text, word)).toEqual(
            new LookupSentenceEntity(sentence, start, word.length),
        );
    });

    it('puts a sentence the source breaks over lines on one line', () => {
        expect(findAround('\n    He   went home.\n  ', 'went')).toEqual(
            new LookupSentenceEntity('He went home.', 3, 4),
        );
    });

    it('takes the whole text when it ends no sentence', () => {
        expect(findAround('went', 'went')).toEqual(new LookupSentenceEntity('went', 0, 4));
    });

    it('finds none for a word outside the text', () => {
        expect(finder.findSentenceAround('Hi.', new LookupTextSpanEntity(9, 2))).toBeNull();
    });
});
