import { countCleaned, readAloud } from '../../../../support/ReadAloudRawSections';

/**
 * How `ReadAloudSectionTextDataSource`
 * (`src/features/read-aloud/data/data_sources/ReadAloudSectionTextDataSource.ts`)
 * cleans the text it reads aloud, asked through its sentences over a block
 * read as it is (`ReadAloudRawSections`): [clean] gives the sentences' text,
 * one per line, so a text with a letter and no end mark reads as the whole
 * text cleaned.
 * The host keys its audio by the (cleaned) sentence text, so the cleaning must
 * stay stable, character class by character
 * class: a tab, vertical tab, form feed,
 * carriage return or U+0085 becomes a space; every other C0 / C1 control, lone
 * surrogate, private-use character and U+FFFE / U+FFFF is removed; a line
 * break stays; everything else, the last plane's noncharacters included, stays.
 *
 * Techniques: equivalence classes (spaced controls, removed controls, kept
 * text), boundary values on each removed range (first, last, one outside),
 * idempotence.
 */

function clean(text: string): string {
    return readAloud(text);
}

function formatCodePoint(codePoint: number): string {
    return `U+${codePoint.toString(16).toUpperCase()}`;
}

describe('ReadAloudSectionTextDataSource cleaning the text', () => {
    describe('text with nothing to clean', () => {
        it('comes back as it is, in any script, with its spaces and line breaks', () => {
            const text = '今日は  晴れ。\nHello, world!\n안녕 𠮷野家';

            expect(clean(text)).toBe(text);
        });

        it('an empty text is empty', () => {
            expect(clean('')).toBe('');
        });

        it('a line break stays a line break', () => {
            expect(clean('a\nb')).toBe('a\nb');
        });

        it('U+2028 and U+2029 are not controls and stay as they are', () => {
            expect(clean('a b c')).toBe('a b c');
        });
    });

    describe('controls that become a space', () => {
        it.each([
            ['tab', '\t'],
            ['vertical tab', '\u000B'],
            ['form feed', '\u000C'],
            ['carriage return', '\r'],
            ['next line U+0085', '\u0085'],
        ])('a %s becomes one space', (_name, control) => {
            expect(clean(`a${control}b`)).toBe('a b');
        });

        it('a Windows line end is a space and a line break, not two breaks', () => {
            expect(clean('one.\r\ntwo.')).toBe('one.\ntwo.');
            expect(countCleaned('one.\r\ntwo.')).toBe('one. \ntwo.'.length);
        });
    });

    describe('characters that are removed', () => {
        it('every other C0 control, U+0000 to U+001F, is removed', () => {
            const kept = new Set([0x09, 0x0a, 0x0b, 0x0c, 0x0d]);
            const controls: number[] = [];
            for (let c = 0x00; c <= 0x1f; c++) {
                if (!kept.has(c)) {
                    controls.push(c);
                }
            }

            expect(clean(`a${String.fromCodePoint(...controls)}b`)).toBe('ab');
        });

        it('DEL and every C1 control but U+0085, U+007F to U+009F, are removed', () => {
            const controls: number[] = [0x7f];
            for (let c = 0x80; c <= 0x9f; c++) {
                if (c !== 0x85) {
                    controls.push(c);
                }
            }

            expect(clean(`a${String.fromCodePoint(...controls)}b`)).toBe('ab');
        });

        it('a lone high or low surrogate is removed, a pair is kept', () => {
            expect(clean('a\uD800b')).toBe('ab');
            expect(clean('a\uDBFFb')).toBe('ab');
            expect(clean('a\uDC00b')).toBe('ab');
            expect(clean('a\uDFFFb')).toBe('ab');
            expect(clean('a𠮷b')).toBe('a𠮷b');
        });

        it('a low surrogate before a high one is two lone surrogates, both removed', () => {
            expect(clean('a\uDC00\uD800b')).toBe('ab');
        });

        it('a high surrogate at the very end is removed', () => {
            expect(clean('ab\uD800')).toBe('ab');
        });

        it('U+FFFE and U+FFFF are removed', () => {
            expect(clean('a￾b￿c')).toBe('abc');
        });

        it('a text of nothing but removed characters is empty', () => {
            expect(clean('\u0001￿\uD800')).toBe('');
        });
    });

    describe('the edges of every removed range', () => {
        it.each([
            0x00, 0x1f,
            0x7f, 0x9f,
            0xd800, 0xdfff,
            0xe000, 0xf8ff,
            0xfffe, 0xffff,
            0xf0000, 0xffffd,
            0x100000, 0x10fffd,
        ].map((codePoint) => [formatCodePoint(codePoint), codePoint] as const))(
            '%s is removed',
            (_name, codePoint) => {
                expect(clean(`a${String.fromCodePoint(codePoint)}b`)).toBe('ab');
            },
        );

        // The last plane's noncharacters (U+FFFFE, U+FFFFF, U+10FFFE, U+10FFFF)
        // are outside the listed ranges and are kept.
        it.each([
            0x20, 0x7e,
            0xa0,
            0xd7ff,
            0xf900,
            0xfffd,
            0x10000,
            0xeffff,
            0xffffe, 0xfffff,
            0x10fffe, 0x10ffff,
        ].map((codePoint) => [formatCodePoint(codePoint), codePoint] as const))(
            '%s, just outside a removed range, is kept',
            (_name, codePoint) => {
                const char = String.fromCodePoint(codePoint);

                expect(clean(`a${char}b`)).toBe(`a${char}b`);
            },
        );

        it('a character outside the BMP that is not private-use is kept whole', () => {
            expect(clean('a😀b')).toBe('a😀b');
        });
    });

    describe('cleaning is stable', () => {
        it('cleaning twice changes nothing more', () => {
            const text = 'x\ty\r\n\u0001z\uD800';

            expect(clean(clean(text))).toBe(clean(text));
        });
    });
});
