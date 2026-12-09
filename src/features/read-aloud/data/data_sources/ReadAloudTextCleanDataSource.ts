/** Control characters that read as a space once cleaned. */
const SPACED_CONTROLS: ReadonlySet<string> = new Set(['\t', '\v', '\f', '\r', '\u0085']);

/**
 * The code points the cleaning removes, as inclusive [first, last] ranges: C0
 * and C1 controls, lone surrogates, the three private-use areas, U+FFFE and
 * U+FFFF.
 */
const REMOVED_RANGES: ReadonlyArray<readonly [number, number]> = [
    [0x0, 0x1f],
    [0x7f, 0x9f],
    [0xd800, 0xdfff],
    [0xe000, 0xf8ff],
    [0xfffe, 0xffff],
    [0xf0000, 0xffffd],
    [0x100000, 0x10fffd],
];

/**
 * A text cleaned for reading aloud: a tab, vertical tab, form feed, carriage
 * return or U+0085 becomes a space; every other control character, lone
 * surrogate, private-use character and U+FFFE / U+FFFF is removed; a line
 * break stays. Everything else stays, the last plane's noncharacters
 * included.
 *
 * The host keys its audio by the sentence as cleaned here, so the cleaning
 * must not change.
 */
export class ReadAloudTextCleanDataSource {
    clean(text: string): string {
        let cleaned = '';
        for (const char of text) {
            cleaned += this.cleanChar(char) ?? '';
        }
        return cleaned;
    }

    /**
     * Returns [char], one code point (a lone surrogate counts as one), as it
     * is read: itself or a single space. Returns null when the cleaning
     * removes it.
     */
    cleanChar(char: string): string | null {
        if (char === '\n') {
            return char;
        }
        if (SPACED_CONTROLS.has(char)) {
            return ' ';
        }
        return this._isRemoved(char.codePointAt(0)) ? null : char;
    }

    private _isRemoved(codePoint: number): boolean {
        return REMOVED_RANGES.some(([first, last]) => codePoint >= first && codePoint <= last);
    }
}
