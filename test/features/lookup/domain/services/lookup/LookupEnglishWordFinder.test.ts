import type { LookupFoundWordEntity } from '@src/features/lookup/domain/entities/LookupFoundWordEntity';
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

/** The words beside [word], before it in its sentence. */
function listWordsBefore(word: LookupFoundWordEntity | null): string[] | undefined {
    return word?.words.slice(0, word.tappedIndex).map((each) => each.text);
}

/** The words beside [word], after it in its sentence. */
function listWordsAfter(word: LookupFoundWordEntity | null): string[] | undefined {
    return word?.words.slice(word.tappedIndex + 1).map((each) => each.text);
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
        expect(text.substr(word.span.start, word.span.length)).toBe('gave');
        expect(word.compound).toBe('');
        expect(listWordsBefore(word)).toEqual(['one', 'day', 'she', 'finally']);
        expect(listWordsAfter(word)).toEqual(['up', 'smoking', 'for', 'good']);
    });

    it('never reaches across a sentence', () => {
        const word = findAt('Stop. Look up! Go.', 'Look')!;
        expect(listWordsBefore(word)).toEqual([]);
        expect(listWordsAfter(word)).toEqual(['up']);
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
        expect(listWordsAfter(word)).toEqual(['hat']);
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
        expect(text.substr(word.span.start, word.span.length)).toBe('hello');
    });
});

describe('LookupEnglishWordFinder: words whose \'s is not a possessive', () => {
    it.each([
        'he\'s', 'here\'s', 'how\'s', 'it\'s', 'let\'s', 'she\'s', 'that\'s', 'there\'s',
        'what\'s', 'when\'s', 'where\'s', 'who\'s', 'why\'s',
    ])('%p is kept whole', (word) => {
        expect(finder.normalizeWord(word)).toBe(word);
        expect(finder.normalizeWord(word.replace('\'', '’'))).toBe(word);
    });

    it('every other \'s is a possessive', () => {
        expect(finder.normalizeWord('hers\'s')).toBe('hers');
        expect(finder.normalizeWord('ITS')).toBe('ITS');
        expect(finder.normalizeWord('James’S')).toBe('James');
    });
});

describe('LookupEnglishWordFinder: apostrophes and hyphens a book may print', () => {
    it.each(['\u2018', '\u2019', '\u02BC', '\uFF07'])('%p reads as a plain apostrophe', (mark) => {
        expect(finder.normalizeWord(`don${mark}t`)).toBe('don\'t');
    });

    it.each(['-', '\u2010', '\u2011'])('%p joins the parts of one word', (hyphen) => {
        expect(findAt(`a well${hyphen}known man`, 'known')!.compound).toBe('well-known');
    });

    it('a dash that is not a hyphen does not join words', () => {
        expect(findAt('well\u2013known', 'known')!.compound).toBe('');
    });

    it('keeps a word at the start and the end of the text whole', () => {
        const text = 'Go home';
        expect(listWordsAfter(findAt(text, 'Go'))).toEqual(['home']);
        expect(listWordsBefore(findAt(text, 'home'))).toEqual(['Go']);
        expect(findAt(text, 'home')!.compound).toBe('');
    });

    it('sends at most four words each side, the nearest ones', () => {
        const text = 'one two three four five six seven eight nine';
        const word = findAt(text, 'five')!;
        expect(listWordsBefore(word)).toEqual(['one', 'two', 'three', 'four']);
        expect(listWordsAfter(word)).toEqual(['six', 'seven', 'eight', 'nine']);
        const late = findAt(text, 'six')!;
        expect(listWordsBefore(late)).toEqual(['two', 'three', 'four', 'five']);
        expect(listWordsAfter(late)).toEqual(['seven', 'eight', 'nine']);
    });

    it('drops a context word that is only punctuation once normalized', () => {
        expect(listWordsBefore(findAt('go ’n come', 'come'))).toEqual(['go', 'n']);
    });

    it('a tap past the end of the text finds nothing', () => {
        expect(finder.findWordAt('word', 4)).toBeNull();
    });
});

describe('LookupEnglishWordFinder: words at the edges of a sentence', () => {
    it('trims every punctuation mark at either end, not just one', () => {
        expect(finder.normalizeWord('"(word)"')).toBe('word');
    });

    it('keeps an apostrophe and s inside a word', () => {
        expect(finder.normalizeWord('O\'sullivan')).toBe('O\'sullivan');
    });

    it('a tap on the first letter of a word finds that word, not the space before it', () => {
        expect(finder.findWordAt('hello world', 6)?.surface).toBe('world');
    });

    it('leaves out a context word that is only punctuation', () => {
        expect(listWordsBefore(finder.findWordAt('the ___ cat', 9))).toEqual(['the']);
    });

    it('joins a compound that starts the sentence', () => {
        expect(finder.findWordAt('well-known', 7)?.compound).toBe('well-known');
    });

    it('a hyphen at the start of the sentence joins nothing', () => {
        expect(finder.findWordAt('-word', 2)?.compound).toBe('');
    });

    it('a hyphen at the end of the sentence joins nothing', () => {
        expect(finder.findWordAt('a well-', 3)?.compound).toBe('');
    });

    it('a hyphen after punctuation joins nothing', () => {
        expect(finder.findWordAt(',-word', 3)?.compound).toBe('');
    });
});

describe('LookupEnglishWordFinder: where the words around the tapped one are', () => {
    /** The text each of [spans] covers in [text]. */
    function readSpans(text: string, spans: readonly { start: number; length: number }[]): string[] {
        return spans.map((span) => text.slice(span.start, span.start + span.length));
    }

    it('gives each context word its place in the whole text, in line with the words sent', () => {
        const text = 'It rained. She ___ gave “it” up at last.';
        const word = findAt(text, 'gave')!;
        expect(listWordsBefore(word)).toEqual(['She']);
        expect(readSpans(text, word.words.slice(0, word.tappedIndex).map((w) => w.span))).toEqual(['She']);
        expect(listWordsAfter(word)).toEqual(['it', 'up', 'at', 'last']);
        expect(readSpans(text, word.words.slice(word.tappedIndex + 1).map((w) => w.span))).toEqual(['it', 'up', 'at', 'last']);
    });

    it('gives the place of the whole hyphenated word, or of the tapped word alone', () => {
        const text = 'Yes. A mother-in-law came.';
        expect(readSpans(text, [findAt(text, 'law')!.compoundSpan])).toEqual(['mother-in-law']);
        expect(readSpans(text, [findAt(text, 'came')!.compoundSpan])).toEqual(['came']);
    });
});
