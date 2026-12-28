import { transformSync } from '@babel/core';
import * as fs from 'fs';
import postcss, { type AtRule } from 'postcss';
import foliateNestedCss from '../../scripts/babel-plugin-foliate-nested-css.cjs';
import { resolveRepoPath } from '../support/RepoPath';

function transform(code: string): string {
    const result = transformSync(code, {
        configFile: false,
        babelrc: false,
        plugins: [foliateNestedCss],
    });
    if (result?.code == null) {
        throw new Error('Babel gave no code');
    }
    return result.code;
}

/** The template literal's text a transformed `x = \`…\`` assigns, as the browser reads it. */
function readTemplate(code: string): string {
    return new Function(`let x; ${code} return x;`)() as string;
}

/** The stylesheet inside the first `<style>` block of [html]. */
function readStyle(html: string): string {
    const match = /<style>([\s\S]*?)<\/style>/.exec(html);
    if (match === null) {
        throw new Error('No <style> block');
    }
    return match[1];
}

/** Every rule of [css] as `[at-rule params, selector, declarations]`, in order. */
function listRules(css: string): string[][] {
    const rules: string[][] = [];
    postcss.parse(css).walkRules((rule) => {
        const atRule = rule.parent?.type === 'atrule' ? `@${(rule.parent as AtRule).params}` : '';
        rules.push([
            atRule,
            rule.selector,
            rule.nodes.map((node) => node.toString()).join(';'),
        ]);
    });
    return rules;
}

const NESTED = `x = \`<style>
    #top {
        display: grid;
        --a: 1;
        &.vertical {
            --a: 2;
        }
        @container (orientation: portrait) {
            & {
                --a: 3;
            }
            &.vertical {
                --a: 4;
            }
        }
    }
    </style>
    <div id="top"></div>\`;`;

describe('babel-plugin-foliate-nested-css', () => {
    it('writes the nested rules out, in the order the cascade read them', () => {
        const html = readTemplate(transform(NESTED));

        expect(listRules(readStyle(html))).toEqual([
            ['', '#top', 'display: grid;--a: 1'],
            ['', '#top.vertical', '--a: 2'],
            ['@(orientation: portrait)', '#top', '--a: 3'],
            ['@(orientation: portrait)', '#top.vertical', '--a: 4'],
        ]);
        expect(html).not.toContain('&');
    });

    it('keeps the markup around the stylesheet', () => {
        const html = readTemplate(transform(NESTED));

        expect(html).toMatch(/^<style>/);
        expect(html).toMatch(/<\/style>\n {4}<div id="top"><\/div>$/);
    });

    it('leaves a stylesheet with no nesting as it was, to the byte', () => {
        const flat = 'x = `<style>\n  :host { display: block }\n  #a , #b{color:red}\n  @media (min-width: 1px) { #c { top: 0 } }\n</style><p>text</p>`;';

        expect(transform(flat)).toBe(flat);
    });

    it('leaves a template with no <style> block as it was', () => {
        const code = 'x = `a { b { c: d } }`;';

        expect(transform(code)).toBe(code);
    });

    it('leaves a tagged template to its tag', () => {
        const code = 'x = css`<style>a { &.b { c: d } }</style>`;';

        expect(transform(code)).toBe(code);
    });

    it('flattens a template with an interpolation, in the part that holds the block', () => {
        const html = readTemplate(transform('const n = "1"; x = `<style>a { &.b { c: d } }</style>${n}`;'));

        expect(listRules(readStyle(html))).toEqual([['', 'a.b', 'c: d']]);
        expect(html.endsWith('</style>1')).toBe(true);
    });

    it('keeps the escapes of the text around a block it flattens', () => {
        const html = readTemplate(transform('x = `tab\\there<style>a { &.b { c: d } }</style>`;'));

        expect(html.startsWith('tab\there<style>')).toBe(true);
    });

    it('fails the build for a <style> block that is not CSS', () => {
        expect(() => transform('x = `<style>a { b: </style>`;')).toThrow(/cannot be parsed as CSS/);
    });

    it('fails the build for nested CSS in a block with a backslash', () => {
        const code = 'x = `<style>a { &.b { content: "\\\\201C" } }</style>`;';

        expect(() => transform(code)).toThrow(/with a backslash in its <style> block cannot be flattened/);
    });

    it('does not mind a backslash in a block that has no nesting', () => {
        const code = 'x = `<style>a { content: "\\\\201C" }</style>`;';

        expect(transform(code)).toBe(code);
    });

    describe('on foliate-js/paginator.js', () => {
        const paginator = transform(fs.readFileSync(resolveRepoPath('node_modules/foliate-js/paginator.js'), 'utf8'));
        const rules = listRules(readStyleOf(paginator));

        function readStyleOf(code: string): string {
            const match = /<style>([\s\S]*?)<\/style>/.exec(code);
            if (match === null) {
                throw new Error('No <style> block in paginator.js');
            }
            return match[1];
        }

        function findRule(atRule: string, selector: string): string | undefined {
            return rules.find((rule) => rule[0] === atRule && rule[1] === selector)?.[2];
        }

        it('leaves its shadow stylesheet with no nested rule', () => {
            let nested = 0;
            postcss.parse(readStyleOf(paginator)).walk((node) => {
                if ((node.type === 'rule' || node.type === 'atrule') && node.parent?.type === 'rule') {
                    nested += 1;
                }
            });

            expect(nested).toBe(0);
        });

        it('gives the vertical writing mode and the portrait container the rules it had', () => {
            expect(findRule('', '#top.vertical')).toContain('--_max-width: var(--_max-block-size)');
            expect(findRule('@(orientation: portrait)', '#top'))
                .toBe('--_max-column-count-spread: var(--_max-column-count-portrait)');
            expect(findRule('@(orientation: portrait)', '#top.vertical'))
                .toBe('--_max-column-count-spread: var(--_max-column-count)');
        });
    });
});
