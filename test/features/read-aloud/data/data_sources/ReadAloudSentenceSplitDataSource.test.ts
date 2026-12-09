import * as fs from 'fs';

import { ReadAloudSentenceSpanEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSentenceSpanEntity';
import { ReadAloudSentenceSplitDataSource } from '@src/features/read-aloud/data/data_sources/ReadAloudSentenceSplitDataSource';
import { ReadAloudTextCleanDataSource } from '@src/features/read-aloud/data/data_sources/ReadAloudTextCleanDataSource';
import { resolveRepoPath } from '../../../../support/RepoPath';

/**
 * Unit tests for `ReadAloudSentenceSplitDataSource`
 * (`src/features/read-aloud/domain/services/ReadAloudSentenceSplitDataSource.ts`). The host
 * keys its audio by the (cleaned) sentence text, so the cut must stay stable for
 * any input, including the cuts that look odd ("U.S.'s"): every row of
 * `test/fixtures/sentence_splitter/sentence_cases.json` holds a text and
 * the sentences it must give.
 *
 * Techniques: fixture table, one test per cutting rule, equivalence classes and boundaries for the space and
 * closer sets, offset invariants over every fixture row, edge inputs.
 */

/** One row of `test/fixtures/sentence_splitter/sentence_cases.json`. */
interface ReadAloudSentenceCaseFixture {
    name: string;
    text: string;
    pieces: string[];
}

const fixtureCases: ReadAloudSentenceCaseFixture[] = JSON.parse(
    fs.readFileSync(resolveRepoPath('test/fixtures/sentence_splitter/sentence_cases.json'), 'utf-8'),
);

const splitter = new ReadAloudSentenceSplitDataSource();

function split(text: string): ReadAloudSentenceSpanEntity[] {
    return splitter.split(text);
}

function splitIntoTexts(text: string): string[] {
    return split(text).map((sentence) => sentence.text);
}

describe('ReadAloudSentenceSplitDataSource', () => {
    describe('shared fixture with Dart', () => {
        it.each(fixtureCases.map((row) => [row.name, row] as const))(
            '%s',
            (_name, row) => {
                expect(splitIntoTexts(row.text)).toStrictEqual(row.pieces);
            },
        );

        it.each(fixtureCases.map((row) => [row.name, row] as const))(
            '%s: each sentence\'s span, cleaned, is its text',
            (_name, row) => {
                const cleaner = new ReadAloudTextCleanDataSource();

                for (const sentence of split(row.text)) {
                    expect(sentence.startOffset).toBeLessThan(sentence.endOffset);
                    expect(sentence.endOffset).toBeLessThanOrEqual(row.text.length);
                    expect(cleaner.clean(row.text.slice(sentence.startOffset, sentence.endOffset)))
                        .toBe(sentence.text);
                }
            },
        );
    });

    describe('a line break always ends a sentence', () => {
        it('a line with no end mark is its own sentence, in English and in Chinese verse', () => {
            expect(splitIntoTexts('line one\nline two')).toStrictEqual(['line one', 'line two']);
            expect(splitIntoTexts('床前明月光\n疑是地上霜')).toStrictEqual(['床前明月光', '疑是地上霜']);
        });

        it('a heading is never the start of the paragraph after it', () => {
            expect(splitIntoTexts('第一章\n今天天氣很好。')).toStrictEqual(['第一章', '今天天氣很好。']);
        });

        it('a carriage return alone is a space, not a line break', () => {
            expect(split('a\rb')).toStrictEqual([new ReadAloudSentenceSpanEntity('a b', 0, 3)]);
        });

        it('U+2028 and U+2029 are not line breaks: they stay inside the sentence', () => {
            expect(splitIntoTexts('a b')).toStrictEqual(['a b']);
            expect(splitIntoTexts('a b')).toStrictEqual(['a b']);
        });

        it('lines joined with a line break cut as each line cuts alone, so no sentence spans two blocks', () => {
            const lines = ['第一句。', 'Second one.', '第三句！'];

            expect(splitIntoTexts(lines.join('\n'))).toStrictEqual(lines);
            expect(lines.flatMap((line) => splitIntoTexts(line))).toStrictEqual(lines);
        });

        it('a block with no end mark at its end does not run into the next block', () => {
            expect(['開始', '結束。'].flatMap((block) => splitIntoTexts(block))).toStrictEqual(['開始', '結束。']);
        });
    });

    describe('full-width end marks', () => {
        it.each([['。'], ['！'], ['？']])('%s ends a sentence even with a letter right after it', (mark) => {
            expect(splitIntoTexts(`前${mark}後`)).toStrictEqual([`前${mark}`, '後']);
        });

        it('a full-width end mark right after an end stays with its sentence', () => {
            expect(splitIntoTexts('本当！？次の文。')).toStrictEqual(['本当！？', '次の文。']);
        });

        it('an ASCII end mark right after a full-width one stays with it, whatever follows', () => {
            expect(splitIntoTexts('好。.x')).toStrictEqual(['好。.', 'x']);
            expect(splitIntoTexts('好。!x')).toStrictEqual(['好。!', 'x']);
        });

        it('an ideographic comma or a full stop lookalike does not end a sentence', () => {
            expect(splitIntoTexts('一、二．三')).toStrictEqual(['一、二．三']);
        });
    });

    describe('ASCII end marks', () => {
        it.each([['.'], ['!'], ['?']])('%s before a space ends a sentence', (mark) => {
            expect(splitIntoTexts(`One${mark} Two`)).toStrictEqual([`One${mark}`, 'Two']);
        });

        it.each([['.'], ['!'], ['?']])('%s at the end of a line ends a sentence', (mark) => {
            expect(splitIntoTexts(`One${mark}\nTwo`)).toStrictEqual([`One${mark}`, 'Two']);
        });

        it.each([['.'], ['!'], ['?']])('%s before a letter does not end a sentence', (mark) => {
            expect(splitIntoTexts(`One${mark}Two`)).toStrictEqual([`One${mark}Two`]);
        });

        it('a dot inside a number does not end a sentence', () => {
            expect(splitIntoTexts('3.14')).toStrictEqual(['3.14']);
        });

        it('an ellipsis ends a sentence only where its last dot meets a space', () => {
            expect(splitIntoTexts('Wait...what')).toStrictEqual(['Wait...what']);
            expect(splitIntoTexts('Go home... now.')).toStrictEqual(['Go home...', 'now.']);
            expect(splitIntoTexts('a..')).toStrictEqual(['a..']);
        });

        it('"?!" before a letter does not cut: the first mark is followed by a mark, not a space', () => {
            expect(splitIntoTexts('What?!x')).toStrictEqual(['What?!x']);
            expect(splitIntoTexts('What?! Yes')).toStrictEqual(['What?!', 'Yes']);
        });

        it('an abbreviation followed by a space ends a sentence', () => {
            expect(splitIntoTexts('Mr. Smith left.')).toStrictEqual(['Mr.', 'Smith left.']);
        });

        it('an apostrophe after an abbreviation\'s dot is a closer: "U.S.\'s" is cut after the apostrophe', () => {
            expect(split('U.S.\'s economy.')).toStrictEqual([
                new ReadAloudSentenceSpanEntity('U.S.\'', 0, 5),
                new ReadAloudSentenceSpanEntity('s economy.', 5, 15),
            ]);
        });

        it('"story. Next", the text left once a footnote marker is taken out, is two sentences', () => {
            expect(splitIntoTexts('The story. Next sentence.')).toStrictEqual(['The story.', 'Next sentence.']);
        });
    });

    describe('what counts as a space after an ASCII end mark', () => {
        // A space is Unicode White_Space plus U+FEFF, after cleaning.
        it.each([
            ['U+0020 space', ' '],
            ['U+00A0 no-break space', ' '],
            ['U+1680 ogham space', ' '],
            ['U+2000 en quad', ' '],
            ['U+200A hair space', ' '],
            ['U+2028 line separator', ' '],
            ['U+2029 paragraph separator', ' '],
            ['U+202F narrow no-break space', ' '],
            ['U+205F math space', ' '],
            ['U+3000 ideographic space', '　'],
            ['U+FEFF byte order mark', '﻿'],
        ])('%s ends the sentence and is not kept', (_name, space) => {
            expect(split(`a.${space}b`)).toStrictEqual([
                new ReadAloudSentenceSpanEntity('a.', 0, 2),
                new ReadAloudSentenceSpanEntity('b', 3, 4),
            ]);
        });

        it.each([
            ['tab', '\t'],
            ['vertical tab', '\u000B'],
            ['form feed', '\u000C'],
            ['carriage return', '\r'],
            ['U+0085 next line', '\u0085'],
        ])('a %s, cleaned to a space, ends the sentence', (_name, control) => {
            expect(split(`a.${control}b`)).toStrictEqual([
                new ReadAloudSentenceSpanEntity('a.', 0, 2),
                new ReadAloudSentenceSpanEntity('b', 3, 4),
            ]);
        });

        it.each([
            ['U+200B zero width space', '​'],
            ['U+180E Mongolian vowel separator', '᠎'],
        ])('%s is not a space: the sentence goes on', (_name, char) => {
            expect(splitIntoTexts(`a.${char}b`)).toStrictEqual([`a.${char}b`]);
        });

        it('cleaning comes before cutting: a removed control between the mark and a letter does not cut', () => {
            expect(split('a.\u0001b')).toStrictEqual([new ReadAloudSentenceSpanEntity('a.b', 0, 4)]);
        });

        it('cleaning comes before cutting: a removed control between the mark and a space still cuts', () => {
            expect(split('a.\u0001 b')).toStrictEqual([
                new ReadAloudSentenceSpanEntity('a.', 0, 2),
                new ReadAloudSentenceSpanEntity('b', 4, 5),
            ]);
        });
    });

    describe('closing quotes', () => {
        const closers = ['」', '』', '）', ')', '”', '’', '"', '\'', '】', ']'];

        it.each(closers.map((closer) => [closer]))(
            '%s right after an ASCII end mark ends the sentence and stays with it',
            (closer) => {
                expect(split(`x.${closer}y`)).toStrictEqual([
                    new ReadAloudSentenceSpanEntity(`x.${closer}`, 0, 3),
                    new ReadAloudSentenceSpanEntity('y', 3, 4),
                ]);
            },
        );

        it.each(closers.map((closer) => [closer]))(
            '%s right after a full-width end mark stays with the sentence',
            (closer) => {
                expect(splitIntoTexts(`好。${closer}再見。`)).toStrictEqual([`好。${closer}`, '再見。']);
            },
        );

        it.each(closers.map((closer) => [closer]))(
            '%s with no end mark before it does not end a sentence',
            (closer) => {
                expect(splitIntoTexts(`a${closer}b`)).toStrictEqual([`a${closer}b`]);
            },
        );

        it.each([['》'], ['〉'], ['“'], ['‘'], ['「'], ['『'], ['（']])(
            '%s is not a closer: after an ASCII mark it does not cut, after a full-width one it starts the next sentence',
            (other) => {
                expect(splitIntoTexts(`a.${other}b`)).toStrictEqual([`a.${other}b`]);
                expect(splitIntoTexts(`好。${other}b`)).toStrictEqual(['好。', `${other}b`]);
            },
        );

        it('a closer that opens the text ends nothing: it stays with the sentence after it', () => {
            expect(splitIntoTexts('\'Tis the season.')).toStrictEqual(['\'Tis the season.']);
        });

        it('several closers and end marks in a row all stay with the sentence', () => {
            expect(splitIntoTexts('「『好。』」！next')).toStrictEqual(['「『好。』」！', 'next']);
            expect(splitIntoTexts('He said, "Go!") Next.')).toStrictEqual(['He said, "Go!")', 'Next.']);
        });

        it('a space ends the run of trailing marks: a closer after it starts the next sentence, dropped when nothing else follows', () => {
            expect(splitIntoTexts('a. 」b')).toStrictEqual(['a.', '」b']);
            expect(splitIntoTexts('a. 」')).toStrictEqual(['a.']);
        });
    });

    describe('a sentence is never cut inside', () => {
        it('commas never cut, full-width or ASCII', () => {
            expect(splitIntoTexts('春天來了，花開了，鳥叫了。')).toStrictEqual(['春天來了，花開了，鳥叫了。']);
            expect(splitIntoTexts('one, two, three.')).toStrictEqual(['one, two, three.']);
        });

        it('colons and semicolons never cut', () => {
            expect(splitIntoTexts('我說：去吧；走。')).toStrictEqual(['我說：去吧；走。']);
        });

        it.each([
            ['First; second. Third', ['First; second.', 'Third']],
            ['Note: this stays. Next', ['Note: this stays.', 'Next']],
            ['He came; she left: home.', ['He came; she left: home.']],
            ['一、 二， 三； 四： 五。', ['一、 二， 三； 四： 五。']],
        ])('a semicolon, colon or comma before a space does not end a sentence: %s', (text, pieces) => {
            expect(splitIntoTexts(text)).toStrictEqual(pieces);
        });

        it('2500 code points in one sentence is one sentence that lies where its text does', () => {
            const lead = '前の文。';
            const sentence = `${'あ'.repeat(2500)}。`;
            const block = `${lead}${sentence}後の文。`;

            const result = split(block);

            expect(result.map((s) => s.text)).toStrictEqual([lead, sentence, '後の文。']);
            expect(result[1]).toStrictEqual(
                new ReadAloudSentenceSpanEntity(sentence, lead.length, lead.length + sentence.length),
            );
            expect(block.slice(result[1].startOffset, result[1].endOffset)).toBe(sentence);
        });

        it('1001 astral code points in one sentence is still one sentence', () => {
            const sentence = `${'𠮷'.repeat(1001)}。`;

            expect(split(sentence)).toStrictEqual([new ReadAloudSentenceSpanEntity(sentence, 0, 2003)]);
        });

        it('a long sentence with many commas is one sentence spanning its whole block', () => {
            const clauses: string[] = [];
            for (let i = 0; i < 12; i++) {
                clauses.push(`clause number ${i} of a very long sentence`);
            }
            const sentence = `${clauses.join(', ')}.`;
            expect(sentence.length).toBeGreaterThan(400);

            expect(split(sentence)).toStrictEqual([new ReadAloudSentenceSpanEntity(sentence, 0, sentence.length)]);
        });
    });

    describe('trimming', () => {
        it('a sentence loses the spaces around it and keeps those inside', () => {
            expect(splitIntoTexts('  a  b.   c.  ')).toStrictEqual(['a  b.', 'c.']);
        });

        it('full-width and no-break spaces around a sentence are trimmed too', () => {
            expect(splitIntoTexts('　好。 　')).toStrictEqual(['好。']);
        });

        it('a zero width space is not trimmed', () => {
            expect(splitIntoTexts('​好。')).toStrictEqual(['​好。']);
        });
    });

    describe('a sentence with no letter or digit is dropped', () => {
        it.each([
            ['◇◆◇'],
            ['……。'],
            ['* * *'],
            ['――'],
            ['!!!'],
            ['😀。'],
            ['́。'],
            ['_。'],
        ])('%s is dropped', (text) => {
            expect(split(text)).toStrictEqual([]);
        });

        it.each([
            ['an ASCII letter', 'a'],
            ['an ASCII digit', '3.'],
            ['a CJK ideograph', '好。'],
            ['a full-width digit (Nd)', '１。'],
            ['a circled digit (No)', '①。'],
            ['a Roman numeral (Nl)', 'Ⅻ。'],
            ['the long vowel mark ー (Lm)', 'ー。'],
            ['the iteration mark 々 (Lm)', '々。'],
            ['a hangul syllable', '안。'],
            ['an astral ideograph', '𠮷。'],
        ])('a sentence with %s is kept', (_name, text) => {
            expect(splitIntoTexts(text)).toStrictEqual([text]);
        });

        it('a dropped sentence takes nothing from its neighbours', () => {
            expect(split('……。好。')).toStrictEqual([new ReadAloudSentenceSpanEntity('好。', 3, 5)]);
            expect(split('。。好')).toStrictEqual([new ReadAloudSentenceSpanEntity('好', 2, 3)]);
            expect(splitIntoTexts('a. . b')).toStrictEqual(['a.', 'b']);
        });

        it('symbols inside a sentence stay', () => {
            expect(splitIntoTexts('★ 他來了！\n※注意：門開著。')).toStrictEqual(['★ 他來了！', '※注意：門開著。']);
        });

        it('a block of symbols between real sentences adds no sentence', () => {
            expect(['開始。', '◇◆◇', '結束。'].flatMap((block) => splitIntoTexts(block)))
                .toStrictEqual(['開始。', '結束。']);
        });
    });

    describe('offsets are into the text as given, UTF-16, end exclusive', () => {
        it('plain sentences lie exactly where their text is', () => {
            const text = '今天天氣很好。他問。';

            expect(split(text)).toStrictEqual([
                new ReadAloudSentenceSpanEntity('今天天氣很好。', 0, 7),
                new ReadAloudSentenceSpanEntity('他問。', 7, 10),
            ]);
        });

        it('leading and trailing whitespace lie outside the sentence', () => {
            expect(split('  a.  ')).toStrictEqual([new ReadAloudSentenceSpanEntity('a.', 2, 4)]);
            expect(split('\t a. \t')).toStrictEqual([new ReadAloudSentenceSpanEntity('a.', 2, 4)]);
            expect(split('　好。')).toStrictEqual([new ReadAloudSentenceSpanEntity('好。', 1, 3)]);
        });

        it('the space between two sentences lies in neither', () => {
            expect(split('Mr. Smith left.')).toStrictEqual([
                new ReadAloudSentenceSpanEntity('Mr.', 0, 3),
                new ReadAloudSentenceSpanEntity('Smith left.', 4, 15),
            ]);
        });

        it('consecutive line breaks lie in no sentence', () => {
            expect(split('a\n\n\nb')).toStrictEqual([
                new ReadAloudSentenceSpanEntity('a', 0, 1),
                new ReadAloudSentenceSpanEntity('b', 4, 5),
            ]);
            expect(split('\n\na.')).toStrictEqual([new ReadAloudSentenceSpanEntity('a.', 2, 4)]);
        });

        it('a Windows line end: the carriage return is trimmed off the line before it', () => {
            expect(split('a\r\nb')).toStrictEqual([
                new ReadAloudSentenceSpanEntity('a', 0, 1),
                new ReadAloudSentenceSpanEntity('b', 3, 4),
            ]);
        });

        it('a removed control before a sentence lies outside it', () => {
            expect(split('\u0001好。')).toStrictEqual([new ReadAloudSentenceSpanEntity('好。', 1, 3)]);
        });

        it('a removed control after a sentence\'s end mark lies outside it', () => {
            expect(split('好。\u0001再見。')).toStrictEqual([
                new ReadAloudSentenceSpanEntity('好。', 0, 2),
                new ReadAloudSentenceSpanEntity('再見。', 3, 6),
            ]);
        });

        it('a removed control inside a sentence lies inside its span, so the span is longer than the text', () => {
            const result = split('你\u0001好。');

            expect(result).toStrictEqual([new ReadAloudSentenceSpanEntity('你好。', 0, 4)]);
        });

        it('a removed control between an end mark and its closer lies inside the span', () => {
            expect(split('好。\u0001」b')).toStrictEqual([
                new ReadAloudSentenceSpanEntity('好。」', 0, 4),
                new ReadAloudSentenceSpanEntity('b', 4, 5),
            ]);
        });

        it('a tab inside a sentence is a space in the text and a tab in the span', () => {
            const text = 'a\tb。';

            const result = split(text);

            expect(result).toStrictEqual([new ReadAloudSentenceSpanEntity('a b。', 0, 4)]);
            expect(text.slice(result[0].startOffset, result[0].endOffset)).toBe('a\tb。');
        });

        it('an astral character inside a sentence counts two code units', () => {
            expect(split('𠮷野家。𠮷')).toStrictEqual([
                new ReadAloudSentenceSpanEntity('𠮷野家。', 0, 5),
                new ReadAloudSentenceSpanEntity('𠮷', 5, 7),
            ]);
        });

        it('a removed astral private-use character before a sentence counts two code units', () => {
            expect(split('\u{F0000}好。')).toStrictEqual([new ReadAloudSentenceSpanEntity('好。', 2, 4)]);
        });

        it('a removed lone surrogate before a sentence counts one code unit', () => {
            expect(split('\uDC00好。')).toStrictEqual([new ReadAloudSentenceSpanEntity('好。', 1, 3)]);
        });

        it('a removed lone surrogate inside a sentence lies inside its span', () => {
            expect(split('a\uD800b.')).toStrictEqual([new ReadAloudSentenceSpanEntity('ab.', 0, 4)]);
        });

        it('offsets run across lines: a sentence on a later line counts from the start of the whole text', () => {
            expect(split('你好。\n◇◆◇\n再見。')).toStrictEqual([
                new ReadAloudSentenceSpanEntity('你好。', 0, 3),
                new ReadAloudSentenceSpanEntity('再見。', 8, 11),
            ]);
        });

        it('a block cut on its own counts from its own start', () => {
            expect(split('再見。')).toStrictEqual([new ReadAloudSentenceSpanEntity('再見。', 0, 3)]);
        });
    });

    describe('edge inputs', () => {
        it('an empty text has no sentence', () => {
            expect(split('')).toStrictEqual([]);
        });

        it('a text of only whitespace has no sentence', () => {
            expect(split(' ')).toStrictEqual([]);
            expect(split(' \n\t\n  ')).toStrictEqual([]);
            expect(split('　 ')).toStrictEqual([]);
        });

        it('a text of only symbols has no sentence', () => {
            expect(split('◇◆◇\n……。\n* * *')).toStrictEqual([]);
        });

        it('a text of only removed characters has no sentence', () => {
            expect(split('\u0001。\n')).toStrictEqual([]);
        });

        it('one sentence with no end mark is one sentence', () => {
            expect(split('abc')).toStrictEqual([new ReadAloudSentenceSpanEntity('abc', 0, 3)]);
        });

        it('an end mark at the very end closes the only sentence', () => {
            expect(split('abc.')).toStrictEqual([new ReadAloudSentenceSpanEntity('abc.', 0, 4)]);
            expect(split('abc。')).toStrictEqual([new ReadAloudSentenceSpanEntity('abc。', 0, 4)]);
        });

        it('a text ending in a closer keeps the closer in its last sentence', () => {
            expect(split('Go.”')).toStrictEqual([new ReadAloudSentenceSpanEntity('Go.”', 0, 4)]);
            expect(split('好。」')).toStrictEqual([new ReadAloudSentenceSpanEntity('好。」', 0, 3)]);
        });

        it('a text ending in a line break has no empty last sentence', () => {
            expect(split('end.\n')).toStrictEqual([new ReadAloudSentenceSpanEntity('end.', 0, 4)]);
        });

        it('trailing spaces after the last end mark make no sentence', () => {
            expect(split('a.　　')).toStrictEqual([new ReadAloudSentenceSpanEntity('a.', 0, 2)]);
        });
    });
});
