import { findFloorViolations } from '../../scripts/check-bundle-floor.cjs';

describe('findFloorViolations', () => {
    it('finds nothing in syntax iOS 15.0 parses: class fields, private methods, named groups, optional chaining', () => {
        const source = `
            class A { #x = 1; static y = 2; #m() { return this.#x; } get() { return this.#m(); } }
            const r = /(?<year>\\d{4})-(?<month>\\d{2})/u.exec('2026-12');
            const v = r?.groups?.year ?? 'none';
            let n = null; n ??= 3;
        `;

        expect(findFloorViolations(source)).toEqual([]);
    });

    it('names a regex lookbehind with its line', () => {
        const source = "const a = 1;\nconst b = 'x'.replace(/(?<=a)b/g, '');";

        expect(findFloorViolations(source)).toEqual(['line 2: regex lookbehind /(?<=a)b/ (iOS 16.4)']);
    });

    it('names a negative lookbehind, but not a string that spells one', () => {
        expect(findFloorViolations('/(?<!a)b/.test(c);')).toHaveLength(1);
        expect(findFloorViolations("const s = '(?<=a)b'; const t = /\\(?<=x/;")).toEqual([]);
    });

    it('refuses the regex v flag with the rest of what ES2022 does not parse', () => {
        expect(findFloorViolations('/[\\p{L}--[a-z]]/v.test(a);')).toEqual([
            expect.stringMatching(/^does not parse as ES2022: /),
        ]);
    });

    it('names a class static block', () => {
        expect(findFloorViolations('class A { static { A.x = 1; } }')).toEqual([
            'line 1: class static block (iOS 16.4)',
        ]);
    });

    it('does not take a static field or method for a static block', () => {
        expect(findFloorViolations('class A { static x = 1; static m() { return 2; } }')).toEqual([]);
    });

    it('names `#x in object`', () => {
        expect(findFloorViolations('class A { #x; static has(o) { return #x in o; } }')).toEqual([
            'line 1: #x in object (iOS 16.4)',
        ]);
    });

    it('reports a bundle that is not ES2022 syntax as a whole', () => {
        const [violation, ...rest] = findFloorViolations('const a = await import("x"); using b = c;');

        expect(violation).toMatch(/^does not parse as ES2022: /);
        expect(rest).toEqual([]);
    });
});
