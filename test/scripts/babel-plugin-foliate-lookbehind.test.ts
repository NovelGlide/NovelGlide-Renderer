import { transformSync } from '@babel/core';
import foliateLookbehind from '../../scripts/babel-plugin-foliate-lookbehind.cjs';

const FOLIATE_CALL = String.raw`css.replace(/(?<=[{\s;])-epub-/gi, '')`;

function transform(code: string): string {
    const result = transformSync(code, {
        configFile: false,
        babelrc: false,
        plugins: [foliateLookbehind],
    });
    if (result?.code == null) {
        throw new Error('Babel gave no code');
    }
    return result.code;
}

/** The rewritten call's regex and replacement, run on `input` as the browser would. */
function runRewritten(input: string): string {
    const code = transform(`${FOLIATE_CALL};`).replace('css.replace', 'input.replace');
    return new Function('input', `return ${code.replace(/;$/, '')}`)(input);
}

describe('babel-plugin-foliate-lookbehind', () => {
    it('rewrites the paginator call into one with no lookbehind', () => {
        const code = transform(`${FOLIATE_CALL};`);

        expect(code).toBe(String.raw`css.replace(/([{\s;])-epub-/gi, "$1");`);
        expect(code).not.toMatch(/\(\?<[=!]/);
    });

    it.each([
        '-epub-writing-mode: vertical-rl',
        'a{-epub-writing-mode:x;-epub-text-align:y}',
        'p { -epub-hyphens: auto; -EPUB-Foo: 1 }',
        'x-epub-y -epub--epub-z ;-epub- {-epub-',
        'no prefix here',
    ])('strips the prefix as the lookbehind did: %s', (input) => {
        expect(runRewritten(input)).toBe(input.replace(/(?<=[{\s;])-epub-/gi, ''));
    });

    it('leaves a regex with a named group, and one with none, as it was', () => {
        const code = transform("a.replace(/(?<name>x)/, ''); b.replace(/y/g, '');");

        expect(code).toBe("a.replace(/(?<name>x)/, '');\nb.replace(/y/g, '');");
    });

    it('does not take an escaped parenthesis for a lookbehind', () => {
        expect(() => transform(String.raw`a.replace(/\(?<=x/, '')`)).not.toThrow();
    });

    it.each([
        ['another lookbehind', "a.replace(/(?<=a)b/g, '')"],
        ['a negative lookbehind', "a.replace(/(?<!a)b/g, '')"],
        ['the known pattern used another way', String.raw`/(?<=[{\s;])-epub-/gi.test(a)`],
        ['the known pattern with another replacement', String.raw`a.replace(/(?<=[{\s;])-epub-/gi, 'x')`],
        ['the known pattern in a call that is not replace', String.raw`a.match(/(?<=[{\s;])-epub-/gi)`],
    ])('fails the build for %s', (_name, code) => {
        expect(() => transform(code)).toThrow(/lookbehind .* syntax error before iOS 16\.4/);
    });
});
