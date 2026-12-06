import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { runMutation } from '../../scripts/mutation-run.cjs';

// Rule 1: `--shard <i>/<n>` runs Stryker on one shard of the work, the file
// being the unit. Rule 2: `--plan` prints the shard count and runs nothing.

const RENDERER = 'renderer';

function buildSourceLines(tag: string, count: number): string[] {
    return Array.from(
        { length: count },
        (_, index) => `export const ${tag}${index + 1} = ${index + 1};`,
    );
}

class FixtureRepo {
    readonly root = fs.mkdtempSync(path.join(os.tmpdir(), 'mutation-shard-'));

    readonly rendererDir = path.join(this.root, RENDERER);

    constructor() {
        this.runGit('init', '-q', '-b', 'main');
    }

    runGit(...args: string[]): string {
        return execFileSync('git', [
            '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
            '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args,
        ], { cwd: this.root, encoding: 'utf8', stdio: 'pipe' });
    }

    write(file: string, lineCount: number): void {
        const filePath = path.join(this.rendererDir, file);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, `${buildSourceLines(path.basename(file, '.ts'), lineCount).join('\n')}\n`);
    }

    editLine(file: string, lineNumber: number): void {
        const filePath = path.join(this.rendererDir, file);
        const lines = fs.readFileSync(filePath, 'utf8').split('\n');
        lines[lineNumber - 1] = `export const edited${lineNumber} = 0;`;
        fs.writeFileSync(filePath, lines.join('\n'));
    }

    commitAll(message: string): void {
        this.runGit('add', '-A');
        this.runGit('commit', '-q', '-m', message);
    }

    remove(): void {
        fs.rmSync(this.root, { recursive: true, force: true });
    }
}

function splitEntries(spec: string): string[] {
    return spec.split(',').sort();
}

function extractFileOfEntry(entry: string): string {
    return entry.replace(/:\d.*$/, '');
}

function listFilesOfSpec(spec: string): string[] {
    return [...new Set(splitEntries(spec).map(extractFileOfEntry))].sort();
}

interface ShardPlan {
    shards: number;
    files: number;
    lines: number;
}

class MutationRunResult {
    constructor(
        readonly status: number,
        readonly specs: string[],
        readonly logs: string[],
        readonly errors: string[],
    ) {}
}

describe('mutation run sharding and planning', () => {
    // One shared fixture holding every source file the cases below name.
    let repo: FixtureRepo;
    let logSpy: jest.SpyInstance;
    let errorSpy: jest.SpyInstance;

    beforeAll(() => {
        repo = new FixtureRepo();
        // Weights 10, 7, 7, 3, 2.
        [['A', 10], ['B', 7], ['C', 7], ['D', 3], ['E', 2]].forEach(([name, count]) => {
            repo.write(`src/five/${name}.ts`, count as number);
        });
        // Equal weights.
        ['a', 'b', 'c'].forEach((name) => repo.write(`src/tie/${name}.ts`, 4));
        // The heavier file sorts later by path.
        repo.write('src/weight/x.ts', 2);
        repo.write('src/weight/y.ts', 9);
        // Ranges.
        repo.write('src/range/R.ts', 10);
        repo.write('src/range/S.ts', 10);
        // Glob.
        repo.write('src/glob/a.ts', 5);
        repo.write('src/glob/deep/b.ts', 3);
        repo.write('src/glob/types.d.ts', 4);
        repo.write('src/glob/plain.js', 4);
        repo.write('src/glob/note.txt', 4);
        // Size boundaries.
        [300, 301, 4800, 4801].forEach((count) => repo.write(`src/size/${count}.ts`, count));
        repo.write('src/size/one.ts', 1);
        repo.write('src/size/two.ts', 2);
        repo.write('src/size/150a.ts', 150);
        repo.write('src/size/150b.ts', 150);
        repo.write('src/size/301b.ts', 301);
        repo.write('src/size/1187.ts', 1187);
        // Sixteen files of 300 lines each.
        Array.from({ length: 16 }, (_, index) => String(index + 1).padStart(2, '0'))
            .forEach((name) => repo.write(`src/many/m${name}.ts`, 300));
        // Column ranges.
        repo.write('src/col/F.ts', 130);
        repo.write('src/col/G.ts', 5);
        repo.commitAll('base');
    });

    afterAll(() => repo.remove());

    beforeEach(() => {
        logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
        errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => jest.restoreAllMocks());

    function runMutationOn(
        args: string[],
        rendererDir = repo.rendererDir,
        reportFiles: (spec: string) => Record<string, string[]> = (spec) => Object.fromEntries(
            listFilesOfSpec(spec).map((file) => [file, ['Killed']]),
        ),
    ): MutationRunResult {
        const specs: string[] = [];
        const runStryker = jest.fn((spec: string) => {
            specs.push(spec);
            const report = reportFiles(spec);
            const reportPath = path.join(rendererDir, 'reports', 'mutation', 'mutation.json');
            fs.mkdirSync(path.dirname(reportPath), { recursive: true });
            fs.writeFileSync(reportPath, JSON.stringify({
                files: Object.fromEntries(Object.entries(report).map(([file, statuses]) => [
                    file, { mutants: statuses.map((status, index) => ({ id: String(index), status })) },
                ])),
            }));
            return 0;
        });
        logSpy.mockClear();
        errorSpy.mockClear();
        const status = runMutation(args, { rendererDir, runStryker });
        return new MutationRunResult(
            status,
            specs,
            logSpy.mock.calls.map((call) => String(call[0])),
            errorSpy.mock.calls.map((call) => String(call[0])),
        );
    }

    function runShardFiles(spec: string, shard: number, count: number): string[] {
        const run = runMutationOn(['--mutate', spec, '--shard', `${shard}/${count}`]);
        return run.specs.length === 0 ? [] : listFilesOfSpec(run.specs[0]);
    }

    function runPlan(spec: string): ShardPlan {
        const run = runMutationOn(['--mutate', spec, '--plan']);
        return JSON.parse(run.logs[0]);
    }

    const FIVE = 'src/five/A.ts,src/five/B.ts,src/five/C.ts,src/five/D.ts,src/five/E.ts';

    describe('--shard assignment', () => {
        it(`[R1.1] puts the files heaviest first, each into the lightest shard`, () => {
            // Weights A10 B7 C7 D3 E2 over 2 shards: A; B; C; D; E.
            expect(runShardFiles(FIVE, 1, 2)).toEqual(['src/five/A.ts', 'src/five/D.ts', 'src/five/E.ts']);
            expect(runShardFiles(FIVE, 2, 2)).toEqual(['src/five/B.ts', 'src/five/C.ts']);
        });

        it(`[R1.2] weighs a file by its lines, not by its path order`, () => {
            const spec = 'src/weight/x.ts,src/weight/y.ts';

            expect(runShardFiles(spec, 1, 2)).toEqual(['src/weight/y.ts']);
            expect(runShardFiles(spec, 2, 2)).toEqual(['src/weight/x.ts']);
        });

        it(`[R1.3] breaks equal weights by path, and equal totals by the lowest shard`, () => {
            const spec = 'src/tie/c.ts,src/tie/a.ts,src/tie/b.ts';

            expect(runShardFiles(spec, 1, 2)).toEqual(['src/tie/a.ts', 'src/tie/c.ts']);
            expect(runShardFiles(spec, 2, 2)).toEqual(['src/tie/b.ts']);
        });

        it(`[R1.17] gives equal-weight files to shards 1, 2, 3 in path order, whatever order they are listed`, () => {
            const spec = 'src/tie/c.ts,src/tie/a.ts,src/tie/b.ts';

            expect([1, 2, 3].map((shard) => runShardFiles(spec, shard, 3))).toEqual([
                ['src/tie/a.ts'],
                ['src/tie/b.ts'],
                ['src/tie/c.ts'],
            ]);
        });

        it(`[R1.4] weighs a file by the sum of its ranges`, () => {
            // R: 3 + 2 = 5 lines; S: 4 lines. R is heavier, so it takes shard 1.
            const spec = 'src/range/S.ts:1-4,src/range/R.ts:2-4,src/range/R.ts:8-9';

            expect(runShardFiles(spec, 1, 2)).toEqual(['src/range/R.ts']);
            expect(runShardFiles(spec, 2, 2)).toEqual(['src/range/S.ts']);
        });

        it(`[R1.5] weighs a whole-file entry by all its lines`, () => {
            // S whole = 10 lines, R:1-3 = 3 lines.
            const spec = 'src/range/R.ts:1-3,src/range/S.ts';

            expect(runShardFiles(spec, 1, 2)).toEqual(['src/range/S.ts']);
            expect(runShardFiles(spec, 2, 2)).toEqual(['src/range/R.ts']);
        });

         it(`[R1.6] gives the same assignment however the input is ordered`, () => {
            const reversed = FIVE.split(',').reverse().join(',');
            function runShardAssignment(spec: string): string[][] {
                return [1, 2, 3].map((shard) => runShardFiles(spec, shard, 3));
            }

            expect(runShardAssignment(reversed)).toEqual(runShardAssignment(FIVE));
            expect(runShardAssignment(FIVE)).toEqual([
                ['src/five/A.ts'],
                ['src/five/B.ts', 'src/five/D.ts'],
                ['src/five/C.ts', 'src/five/E.ts'],
            ]);
        });

        it(`[R1.7] keeps a file whole and every range as the unsharded run has it`, () => {
            const spec = 'src/range/R.ts:2-4,src/range/R.ts:8-9,src/range/S.ts:5-6';
            const entries = [1, 2].flatMap((shard) => {
                const run = runMutationOn(['--mutate', spec, '--shard', `${shard}/2`]);
                return run.specs.flatMap(splitEntries);
            });

            expect(entries.sort()).toEqual(splitEntries(spec));
            expect(runShardFiles(spec, 1, 2)).toEqual(['src/range/R.ts']);
        });
    });

    describe('--shard coverage', () => {
        it.each([1, 2, 3, 4, 5, 7])(
            `[R1.8] n=%i: the shards together hold each file once and nothing else`,
            (count) => {
                const unsharded = listFilesOfSpec(runMutationOn(['--mutate', FIVE]).specs[0]);
                const all = Array.from({ length: count }, (_, index) => runShardFiles(FIVE, index + 1, count)).flat();

                expect(all.sort()).toEqual(unsharded);
            },
        );

        it(`[R1.9] 1/1 runs exactly what the unsharded run runs`, () => {
            const spec = 'src/range/R.ts:2-4,src/range/R.ts:8-9,src/range/S.ts';
            const whole = runMutationOn(['--mutate', spec]);
            const sharded = runMutationOn(['--mutate', spec, '--shard', '1/1']);

            expect(sharded.status).toBe(0);
            expect(splitEntries(sharded.specs[0])).toEqual(splitEntries(whole.specs[0]));
        });

        it(`[R1.10] with more shards than files, the spare shards have nothing and Stryker never runs for them`, () => {
            const spec = 'src/weight/x.ts,src/weight/y.ts';

            expect(runShardFiles(spec, 1, 5)).toEqual(['src/weight/y.ts']);
            expect(runShardFiles(spec, 2, 5)).toEqual(['src/weight/x.ts']);
            [3, 4, 5].forEach((shard) => {
                const run = runMutationOn(['--mutate', spec, '--shard', `${shard}/5`]);

                expect(run.status).toBe(0);
                expect(run.specs).toEqual([]);
                expect(run.logs.join('\n')).toMatch(/nothing to mutate/);
            });
        });

        it(`[R1.11] changed-lines mode shards the diff's files, ranges kept`, () => {
            const branch = new FixtureRepo();
            try {
                ['Committed', 'Dirty', 'Stable'].forEach((tag) => branch.write(`src/${tag}.ts`, 10));
                branch.commitAll('base');
                branch.runGit('checkout', '-q', '-b', 'feature');
                branch.editLine('src/Committed.ts', 3);
                branch.commitAll('feature work');
                branch.editLine('src/Dirty.ts', 5);
                branch.write('src/New.ts', 3);

                // Weights: New 3, Committed 1, Dirty 1.
                const first = runMutationOn(['--base', 'main', '--shard', '1/2'], branch.rendererDir);
                const second = runMutationOn(['--base', 'main', '--shard', '2/2'], branch.rendererDir);

                expect(first.status).toBe(0);
                expect(second.status).toBe(0);
                expect(first.specs).toEqual(['src/New.ts:1-3']);
                expect(second.specs).toEqual(['src/Committed.ts:3-3,src/Dirty.ts:5-5']);
            } finally {
                branch.remove();
            }
        });

        it(`[R1.12] expands a glob into its mutable files before sharding`, () => {
            const glob = 'src/glob/**/*.ts';
            const shardFiles = [1, 2].map((shard) => runShardFiles(glob, shard, 2));

            expect(shardFiles).toEqual([['src/glob/a.ts'], ['src/glob/deep/b.ts']]);
            const run = runMutationOn(['--mutate', glob, '--shard', '1/2']);

            expect(run.specs[0]).not.toMatch(/[*?]/);
        });
    });

    describe('--shard grading', () => {
        it(`[R1.13] grades only the shard's files and exits 0 when they pass`, () => {
            const run = runMutationOn(['--mutate', FIVE, '--shard', '2/2']);

            expect(run.status).toBe(0);
            expect(run.logs.join('\n')).toContain('src/five/B.ts');
            expect(run.logs.join('\n')).not.toContain('src/five/A.ts');
            expect(run.logs).toContain('Shard 2/2: 2 files, 14 lines');
        });

        it(`[R1.14] still applies --min per file and exits 1 for a file below it`, () => {
            const run = runMutationOn(
                ['--mutate', FIVE, '--shard', '2/2', '--min', '100'],
                repo.rendererDir,
                (spec) => Object.fromEntries(listFilesOfSpec(spec).map((file) => [
                    file, file === 'src/five/C.ts' ? ['Killed', 'Survived'] : ['Killed'],
                ])),
            );

            expect(run.status).toBe(1);
        });
    });

    describe('--shard bad values', () => {
        it.each(['0/4', '5/4', 'a/b', '3', '1/0', '0/0', '-1/4', '1/4/4', '1.5/4', ''])(
            `[R1.15] exits 2 on --shard %j without running Stryker`,
            (value) => {
                const run = runMutationOn(['--mutate', FIVE, `--shard=${value}`]);

                expect(run.status).toBe(2);
                expect(run.specs).toEqual([]);
                expect(run.errors.join('\n')).toContain('--shard must be <i>/<n>');
            },
        );

        it(`[R1.18] exits 2 on --shard 0/4 even when --base has no changes to mutate`, () => {
            const unchanged = new FixtureRepo();
            try {
                unchanged.write('src/A.ts', 3);
                unchanged.commitAll('base');
                const run = runMutationOn(['--base', 'main', '--shard', '0/4'], unchanged.rendererDir);

                expect(run.status).toBe(2);
                expect(run.specs).toEqual([]);
                expect(run.errors.join('\n')).toContain('--shard must be <i>/<n>');
            } finally {
                unchanged.remove();
            }
        });

        it(`[R1.16] accepts the first and the last shard`, () => {
            expect(runMutationOn(['--mutate', FIVE, '--shard', '1/4']).status).toBe(0);
            expect(runMutationOn(['--mutate', FIVE, '--shard', '4/4']).status).toBe(0);
        });
    });

    describe('--plan', () => {
        it(`[R2.1] prints one JSON line with shards, files and lines, exits 0, never runs Stryker`, () => {
            const run = runMutationOn(['--mutate', FIVE, '--plan']);

            expect(run.status).toBe(0);
            expect(run.specs).toEqual([]);
            expect(run.logs).toEqual(['{"shards":1,"files":5,"lines":29}']);
        });

        it.each([
            ['one 1-line file', 'src/size/one.ts', { shards: 1, files: 1, lines: 1 }],
            ['300 lines over two files', 'src/size/150a.ts,src/size/150b.ts', { shards: 1, files: 2, lines: 300 }],
            ['301 lines over three files', 'src/size/150a.ts,src/size/150b.ts,src/size/one.ts', { shards: 2, files: 3, lines: 301 }],
            ['4800 lines over sixteen files', 'src/many/*.ts', { shards: 16, files: 16, lines: 4800 }],
            [
                '4801 lines over seventeen files',
                'src/many/*.ts,src/size/one.ts',
                { shards: 16, files: 17, lines: 4801 },
            ],
        ])(
            `[R2.2] plans one shard per 300 lines, at most 16: %s`,
            (_name, spec, expected) => {
                expect(runPlan(spec)).toEqual(expected);
            },
        );

        it.each([
            ['one file of 301 lines', 'src/size/301.ts', { shards: 1, files: 1, lines: 301 }],
            ['one file of 1,187 lines', 'src/size/1187.ts', { shards: 1, files: 1, lines: 1187 }],
            ['one file of 4,801 lines', 'src/size/4801.ts', { shards: 1, files: 1, lines: 4801 }],
            ['two files of 300 and 301 lines', 'src/size/300.ts,src/size/301b.ts', { shards: 2, files: 2, lines: 601 }],
            ['two files of 4,800 and 4,801 lines', 'src/size/4800.ts,src/size/4801.ts', { shards: 2, files: 2, lines: 9601 }],
        ])(
            `[R2.11] never plans more shards than files: %s`,
            (_name, spec, expected) => {
                expect(runPlan(spec)).toEqual(expected);
            },
        );

        it(`[R2.3] L=0: nothing to mutate plans 0 shards, 0 files, 0 lines`, () => {
            const unchanged = new FixtureRepo();
            try {
                unchanged.write('src/A.ts', 3);
                unchanged.commitAll('base');
                const run = runMutationOn(['--base', 'main', '--plan'], unchanged.rendererDir);

                expect(run.status).toBe(0);
                expect(run.specs).toEqual([]);
                expect(run.logs).toEqual(['{"shards":0,"files":0,"lines":0}']);
            } finally {
                unchanged.remove();
            }
        });

        it(`[R2.4] sums lines over files: 300 over two files is one shard, 301 is two`, () => {
            expect(runPlan('src/size/150a.ts,src/size/150b.ts')).toEqual({ shards: 1, files: 2, lines: 300 });
            expect(runPlan('src/size/150a.ts,src/size/150b.ts,src/size/one.ts')).toEqual({ shards: 2, files: 3, lines: 301 });
        });

        it(`[R2.5] counts ranges, not whole files, for a ranged entry`, () => {
            expect(runPlan('src/range/R.ts:2-4,src/range/R.ts:8-9,src/range/S.ts:5-6'))
                .toEqual({ shards: 1, files: 2, lines: 7 });
        });

        it(`[R2.6] plans a changed-lines run from the diff`, () => {
            const branch = new FixtureRepo();
            try {
                branch.write('src/Dirty.ts', 10);
                branch.commitAll('base');
                branch.runGit('checkout', '-q', '-b', 'feature');
                branch.editLine('src/Dirty.ts', 5);
                branch.write('src/New.ts', 3);
                const run = runMutationOn(['--base', 'main', '--plan'], branch.rendererDir);

                expect(run.specs).toEqual([]);
                expect(run.logs).toEqual(['{"shards":1,"files":2,"lines":4}']);
            } finally {
                branch.remove();
            }
        });

        it(`[R2.7] expands a glob and leaves out declaration, plain-JS and other files`, () => {
            expect(runPlan('src/glob/**/*.ts')).toEqual({ shards: 1, files: 2, lines: 8 });
        });

        it(`[R2.8] plans the same work however the entries are ordered`, () => {
            const forward = 'src/range/R.ts:2-4,src/range/R.ts:8-9,src/range/S.ts:5-6';
            const shuffled = 'src/range/S.ts:5-6,src/range/R.ts:8-9,src/range/R.ts:2-4';

            expect(runPlan(shuffled)).toEqual(runPlan(forward));
            expect(runPlan(FIVE.split(',').reverse().join(','))).toEqual(runPlan(FIVE));
        });

        it(`[R2.9] exits 2 when combined with --shard, printing no plan and running no Stryker`, () => {
            const run = runMutationOn(['--mutate', FIVE, '--plan', '--shard', '1/2']);

            expect(run.status).toBe(2);
            expect(run.specs).toEqual([]);
            expect(run.logs.join('\n')).not.toContain('"shards"');
        });

        it(`[R2.10] still exits 2 on a --mutate with no source behind it`, () => {
            const run = runMutationOn(['--mutate', 'src/five/Missing.ts', '--plan']);

            expect(run.status).toBe(2);
            expect(run.specs).toEqual([]);
        });
    });

    describe('column ranges', () => {
        it(`[R2.13] weighs \`F:10:1-20:5\` as lines 10 to 20 of F, not as a file named F:10`, () => {
            expect(runPlan('src/col/F.ts:10:1-20:5')).toEqual({ shards: 1, files: 1, lines: 11 });
        });

        it(`[R1.19] puts F in exactly one shard when it has a plain range and a column range`, () => {
            const spec = 'src/col/F.ts:10-20,src/col/F.ts:100:1-120:3,src/col/G.ts';
            const shards = [1, 2].map((shard) => runShardFiles(spec, shard, 2));

            expect(shards).toEqual([['src/col/F.ts'], ['src/col/G.ts']]);
            const entries = [1, 2].flatMap((shard) => runMutationOn(['--mutate', spec, '--shard', `${shard}/2`]).specs)
                .flatMap(splitEntries);
            expect(entries.sort()).toEqual(splitEntries(spec));
        });
    });

    describe('spec entry forms', () => {
        it(`[R2.14] weighs a file listed whole and then as a range by all its lines, in either order`, () => {
            expect(runPlan('src/range/R.ts,src/range/R.ts:2-4')).toEqual({ shards: 1, files: 1, lines: 10 });
            expect(runPlan('src/range/R.ts:2-4,src/range/R.ts')).toEqual({ shards: 1, files: 1, lines: 10 });
        });

        it(`[R2.15] clips a range that ends past the end of the file`, () => {
            expect(runPlan('src/range/R.ts:8-50')).toEqual({ shards: 1, files: 1, lines: 3 });
        });

        it(`[R2.16] lets a single * stay inside one folder (src/t*/b.ts finds src/tie/b.ts; src/g*/b.ts does not reach src/glob/deep/b.ts)`, () => {
            expect(runPlan('src/glob/*.ts')).toEqual({ shards: 1, files: 1, lines: 5 });
            expect(runPlan('src/t*/b.ts')).toEqual({ shards: 1, files: 1, lines: 4 });
            expect(runPlan('src/g*/b.ts')).toEqual({ shards: 0, files: 0, lines: 0 });
            expect(runPlan('src/glob/*/b.ts')).toEqual({ shards: 1, files: 1, lines: 3 });
        });

        it(`[R2.17] lets a single ? match one character and never a folder separator`, () => {
            expect(runPlan('src/glob/?.ts')).toEqual({ shards: 1, files: 1, lines: 5 });
            expect(runPlan('src/glob?deep/b.ts')).toEqual({ shards: 0, files: 0, lines: 0 });
        });

        it(`[R2.18] treats a leading ./ as no prefix, in paths, ranges and globs`, () => {
            expect(runPlan('./src/range/R.ts:2-4')).toEqual({ shards: 1, files: 1, lines: 3 });
            expect(runPlan('./src/range/R.ts,src/range/R.ts:2-4')).toEqual({ shards: 1, files: 1, lines: 10 });
            expect(runPlan('./src/glob/*.ts')).toEqual({ shards: 1, files: 1, lines: 5 });
            expect(runShardFiles('./src/range/R.ts,src/range/S.ts', 1, 2)).toEqual(['./src/range/R.ts']);
        });

        it.each(['src/glob/[a].ts', 'src/glob/a].ts', 'src/glob/{a}.ts', 'src/glob/!a.ts'])(
            `[R2.19] exits 2 on the unsupported glob entry %j, with --plan and with --shard`,
            (entry) => {
                [['--plan'], ['--shard', '1/2']].forEach((mode) => {
                    const run = runMutationOn(['--mutate', entry, ...mode]);

                    expect(run.status).toBe(2);
                    expect(run.specs).toEqual([]);
                    expect(run.logs.join('\n')).not.toContain('"shards"');
                });
            },
        );
    });
});
