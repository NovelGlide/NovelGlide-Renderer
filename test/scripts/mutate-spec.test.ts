import {
    countLines, formatMutateSpec, isMutableSource, listFilesInMutateSpec, listUnbackedMutateEntries,
    parseChangedLineRanges,
} from '../../scripts/mutate-spec.cjs';

function buildDiffOf(...lines: string[]): string {
    return `${lines.join('\n')}\n`;
}

describe('parseChangedLineRanges', () => {
    it('reads each hunk\'s new-side range; an omitted count is one line', () => {
        const diff = buildDiffOf(
            'diff --git a/src/A.ts b/src/A.ts',
            'index 1111111..2222222 100644',
            '--- a/src/A.ts',
            '+++ b/src/A.ts',
            '@@ -3 +3 @@ export class A {',
            '-    old();',
            '+    renewed();',
            '@@ -10,0 +11,4 @@',
            '+a', '+b', '+c', '+d',
        );

        expect(parseChangedLineRanges(diff)).toEqual(new Map([['src/A.ts', [[3, 3], [11, 14]]]]));
    });

    it('drops a pure-deletion hunk: a zero new-side count leaves no line to mutate', () => {
        const diff = buildDiffOf(
            'diff --git a/src/A.ts b/src/A.ts',
            '--- a/src/A.ts',
            '+++ b/src/A.ts',
            '@@ -5,2 +4,0 @@',
            '-gone();', '-gone();',
            '@@ -20 +18,2 @@',
            '+x', '+y',
        );

        expect(parseChangedLineRanges(diff)).toEqual(new Map([['src/A.ts', [[18, 19]]]]));
    });

    it('gives a deleted file no ranges and a new file its whole length', () => {
        const diff = buildDiffOf(
            'diff --git a/src/Old.ts b/src/Old.ts',
            'deleted file mode 100644',
            '--- a/src/Old.ts',
            '+++ /dev/null',
            '@@ -1,3 +0,0 @@',
            '-a', '-b', '-c',
            'diff --git a/src/New.ts b/src/New.ts',
            'new file mode 100644',
            '--- /dev/null',
            '+++ b/src/New.ts',
            '@@ -0,0 +1,2 @@',
            '+a', '+b',
        );

        expect(parseChangedLineRanges(diff)).toEqual(new Map([['src/New.ts', [[1, 2]]]]));
    });

    it('keys a renamed file by its new path', () => {
        const diff = buildDiffOf(
            'diff --git a/src/Before.ts b/src/After.ts',
            'similarity index 90%',
            'rename from src/Before.ts',
            'rename to src/After.ts',
            '--- a/src/Before.ts',
            '+++ b/src/After.ts',
            '@@ -7 +7 @@',
            '-a', '+b',
        );

        expect([...parseChangedLineRanges(diff).keys()]).toEqual(['src/After.ts']);
    });

    it('does not read an added line that looks like a file header as one', () => {
        // The added source line `++ b/src/Evil.ts` prints as `+++ b/src/Evil.ts`.
        const diff = buildDiffOf(
            'diff --git a/src/A.ts b/src/A.ts',
            '--- a/src/A.ts',
            '+++ b/src/A.ts',
            '@@ -1,0 +2,2 @@',
            '+++ b/src/Evil.ts',
            '+ok',
            '@@ -9 +11 @@',
            '-a', '+b',
        );

        expect(parseChangedLineRanges(diff)).toEqual(new Map([['src/A.ts', [[2, 3], [11, 11]]]]));
    });

    it('keeps files apart', () => {
        const diff = buildDiffOf(
            'diff --git a/src/A.ts b/src/A.ts',
            '--- a/src/A.ts',
            '+++ b/src/A.ts',
            '@@ -1 +1 @@',
            '-a', '+b',
            'diff --git a/src/B.ts b/src/B.ts',
            '--- a/src/B.ts',
            '+++ b/src/B.ts',
            '@@ -4 +4,3 @@',
            '-a', '+b', '+c', '+d',
        );

        expect(parseChangedLineRanges(diff)).toEqual(new Map([
            ['src/A.ts', [[1, 1]]],
            ['src/B.ts', [[4, 6]]],
        ]));
    });

    it('returns no ranges for an empty diff', () => {
        expect(parseChangedLineRanges('')).toEqual(new Map());
    });

    it('throws on a hunk header git would never print', () => {
        const diff = buildDiffOf(
            'diff --git a/src/A.ts b/src/A.ts',
            '--- a/src/A.ts',
            '+++ b/src/A.ts',
            '@@ garbage @@',
        );

        expect(() => parseChangedLineRanges(diff)).toThrow('Malformed hunk header: @@ garbage @@');
    });
});

describe('isMutableSource', () => {
    it.each([
        ['src/app/AppContainer.ts', true],
        ['src/features/read-aloud/domain/services/ReadAloudTextRepositoryImpl.ts', true],
        ['src/core/foliate/types/FoliateView.d.ts', false],
        ['src/app/index.js', false],
        ['test/app/AppContainer.test.ts', false],
        ['scripts/src/x.ts', false],
    ])('%s → %s', (file, expected) => {
        expect(isMutableSource(file)).toBe(expected);
    });
});

describe('formatMutateSpec', () => {
    it('joins every range into one argument, ordered by file then start line', () => {
        const ranges = new Map<string, Array<[number, number]>>([
            ['src/b.ts', [[40, 41], [3, 9]]],
            ['src/a.ts', [[7, 7]]],
        ]);

        expect(formatMutateSpec(ranges)).toBe('src/a.ts:7-7,src/b.ts:3-9,src/b.ts:40-41');
    });

    it('is empty when there are no ranges', () => {
        expect(formatMutateSpec(new Map())).toBe('');
    });
});

describe('listFilesInMutateSpec', () => {
    it('strips line and line:column ranges, a leading ./, and duplicates', () => {
        const spec = 'src/b.ts:3-9, ./src/a.ts,src/b.ts:40:2-41:8,src/a.ts';

        expect(listFilesInMutateSpec(spec)).toEqual(['src/a.ts', 'src/b.ts']);
    });

    it('leaves glob entries to Stryker', () => {
        expect(listFilesInMutateSpec('src/**/*.ts,src/a.ts,!src/b.ts')).toEqual(['src/a.ts']);
    });
});

describe('countLines', () => {
    it.each([
        ['', 0],
        ['a', 1],
        ['a\n', 1],
        ['a\nb', 2],
        ['a\nb\n', 2],
        ['\n', 1],
    ])('%j → %d', (text, expected) => {
        expect(countLines(text)).toBe(expected);
    });
});

describe('listUnbackedMutateEntries', () => {
    const lineCounts = new Map([['src/a.ts', 10]]);
    function countLinesOf(file: string): number | null {
        return lineCounts.get(file) ?? null;
    }

    it('flags a path with no file behind it, as written', () => {
        expect(listUnbackedMutateEntries('src/a.ts,./src/Typo.ts:1-3', countLinesOf)).toEqual(['./src/Typo.ts:1-3']);
    });

    it('flags a range that starts past the last line, and keeps one that starts on it', () => {
        expect(listUnbackedMutateEntries('src/a.ts:11-12,src/a.ts:10-12,src/a.ts:3:1-4:2', countLinesOf))
            .toEqual(['src/a.ts:11-12']);
    });

    it('leaves glob entries to Stryker', () => {
        expect(listUnbackedMutateEntries('src/**/*.ts,!src/gone.ts', countLinesOf)).toEqual([]);
    });
});
