import { LookupEnglishWordFinder } from '@src/features/lookup/domain/services/lookup/LookupEnglishWordFinder';

/**
 * `LookupEnglishWordFinder` (src/features/lookup/domain/services/lookup/LookupEnglishWordFinder.ts):
 * which tap is English, the word it falls in, how that word is normalized,
 * its hyphenated compound and the words of its sentence around it.
 */
const finder = new LookupEnglishWordFinder();

/** The word the finder finds at the first [marker] in [text]. */
function findAt(text: string, marker: string) {
    return finder.findWordAt(text, text.indexOf(marker));
}

describe('LookupEnglishWordFinder.isWordCharacter', () => {
    it.each([
        ['a', true],
        ['Z', true],
        ['é', true],
        ['ß', true],
        ['1', false],
        ['-', false],
        ['’', false],
        ['字', false],
        ['か', false],
        ['', false],
    ])('%p → %p', (char, expected) => {
        expect(finder.isWordCharacter(char)).toBe(expected);
    });
});

describe('LookupEnglishWordFinder.normalizeWord', () => {
    it.each([
        ['Paris', 'Paris'],
        ['“Hello', 'Hello'],
        ['Alice’s', 'Alice'],
        ['Alice\'s', 'Alice'],
        ['dogs\'', 'dogs'],
        ['it’s', 'it\'s'],
        ['That\'s', 'That\'s'],
        ['don’t', 'don\'t'],
        ['I’m', 'I\'m'],
        ['...', ''],
    ])('%p → %p', (word, expected) => {
        expect(finder.normalizeWord(word)).toBe(expected);
    });
});

describe('LookupEnglishWordFinder.findWordAt', () => {
    it('finds the tapped word, its span and up to four words each side in its sentence', () => {
        const text = 'It rained. Then one day she finally gave up smoking for good, they said. The end.';
        const word = findAt(text, 'gave')!;
        expect(word.surface).toBe('gave');
        expect(text.substr(word.start, word.length)).toBe('gave');
        expect(word.compound).toBe('');
        expect(word.wordsBefore).toEqual(['one', 'day', 'she', 'finally']);
        expect(word.wordsAfter).toEqual(['up', 'smoking', 'for', 'good']);
    });

    it('never reaches across a sentence', () => {
        const word = findAt('Stop. Look up! Go.', 'Look')!;
        expect(word.wordsBefore).toEqual([]);
        expect(word.wordsAfter).toEqual(['up']);
    });

    it('finds the word from a tap on any of its letters', () => {
        const text = 'a wonderful day';
        expect(finder.findWordAt(text, text.indexOf('l'))!.surface).toBe('wonderful');
    });

    it('keeps the case: the host looks the word up as written first', () => {
        expect(findAt('The cat sat.', 'The')!.surface).toBe('The');
    });

    it('drops the possessive and the curly quotes around the word', () => {
        const text = 'She took “Alice’s” hat.';
        const word = findAt(text, 'Alice')!;
        expect(word.surface).toBe('Alice');
        expect(word.wordsAfter).toEqual(['hat']);
    });

    it('keeps a contraction whole', () => {
        expect(findAt('I don’t know.', 'don')!.surface).toBe('don\'t');
    });

    it('gives the whole hyphenated word as the compound of each of its parts', () => {
        const text = 'a well-known man';
        const known = findAt(text, 'known')!;
        expect(known.surface).toBe('known');
        expect(known.compound).toBe('well-known');
        expect(findAt(text, 'well')!.compound).toBe('well-known');
    });

    it('writes a typographic hyphen as a plain one in the compound', () => {
        expect(findAt('a mother\u2011in\u2011law', 'in')!.compound).toBe('mother-in-law');
    });

    it('does not join words a spaced dash stands between', () => {
        expect(findAt('yes - no', 'no')!.compound).toBe('');
    });

    it('finds no word on punctuation, a space or a number', () => {
        const text = 'Wait, 42 apples.';
        expect(finder.findWordAt(text, text.indexOf(','))).toBeNull();
        expect(finder.findWordAt(text, text.indexOf(' '))).toBeNull();
        expect(finder.findWordAt(text, text.indexOf('4'))).toBeNull();
    });

    it('finds a Latin word inside Chinese or Japanese text', () => {
        const text = '他說 hello 就走了。';
        const word = findAt(text, 'hello')!;
        expect(word.surface).toBe('hello');
        expect(text.substr(word.start, word.length)).toBe('hello');
    });
});
