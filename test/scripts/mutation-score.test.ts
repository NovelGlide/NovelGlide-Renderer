import { gradeMutationReport } from '../../scripts/mutation-score.cjs';

/** One mutant of a Stryker report: its id and what became of it. */
class MutantStub {
    constructor(readonly id: string, readonly status: string) {}
}

function buildMutantsWith(...statuses: string[]): MutantStub[] {
    return statuses
        .map((status, index) => new MutantStub(String(index), status));
}

describe('gradeMutationReport', () => {
    it('scores total, not covered: a mutant no test reached counts against the file', () => {
        const report = {
            files: { 'src/A.ts': { mutants: buildMutantsWith('Killed', 'Killed', 'Killed', 'Survived', 'NoCoverage') } },
        };

        expect(gradeMutationReport(report, [], 80)).toEqual([
            {
                file: 'src/A.ts', detected: 3, valid: 5, score: 60, passed: false,
            },
        ]);
    });

    it('counts a timeout as detected', () => {
        const report = { files: { 'src/A.ts': { mutants: buildMutantsWith('Timeout', 'Killed') } } };

        expect(gradeMutationReport(report, [], 80)[0]).toMatchObject({ detected: 2, valid: 2, score: 100 });
    });

    it('leaves compile errors, runtime errors and ignored mutants out of the denominator', () => {
        const report = {
            files: {
                'src/A.ts': { mutants: buildMutantsWith('Killed', 'Survived', 'CompileError', 'RuntimeError', 'Ignored') },
            },
        };

        expect(gradeMutationReport(report, [], 80)[0]).toMatchObject({ detected: 1, valid: 2, score: 50 });
    });

    it('passes a file scoring exactly the threshold and fails one just below it', () => {
        const report = {
            files: {
                'src/AtBar.ts': { mutants: buildMutantsWith('Killed', 'Killed', 'Killed', 'Killed', 'Survived') },
                'src/BelowBar.ts': {
                    mutants: buildMutantsWith(...Array(79).fill('Killed'), ...Array(21).fill('Survived')),
                },
            },
        };

        expect(gradeMutationReport(report, [], 80).map((row) => [row.file, row.passed])).toEqual([
            ['src/AtBar.ts', true],
            ['src/BelowBar.ts', false],
        ]);
    });

    // Only for an existing file: the mutation run rejects a path with no file behind it
    // before Stryker runs (mutation-run.test.ts).
    it('lists an existing requested file with no mutant in its ranges as n/a, and passes it', () => {
        const report = { files: { 'src/B.ts': { mutants: buildMutantsWith('Killed') } } };

        expect(gradeMutationReport(report, ['src/A.ts', 'src/B.ts'], 80)).toEqual([
            {
                file: 'src/A.ts', detected: 0, valid: 0, score: null, passed: true,
            },
            {
                file: 'src/B.ts', detected: 1, valid: 1, score: 100, passed: true,
            },
        ]);
    });

    it('passes a file whose only mutants are invalid, as n/a', () => {
        const report = { files: { 'src/A.ts': { mutants: buildMutantsWith('CompileError') } } };

        expect(gradeMutationReport(report, [], 80)[0]).toMatchObject({ score: null, passed: true });
    });

    it('refuses a report from an unfinished run', () => {
        const report = { files: { 'src/A.ts': { mutants: buildMutantsWith('Killed', 'Pending') } } };

        expect(() => gradeMutationReport(report, [], 80)).toThrow('unfinished run');
    });

    it('refuses a status it does not know', () => {
        const report = { files: { 'src/A.ts': { mutants: buildMutantsWith('Exploded') } } };

        expect(() => gradeMutationReport(report, [], 80)).toThrow('unknown mutant status "Exploded"');
    });
});
