import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { runGate } from '../../scripts/mutation-gate.cjs';

// Rule 1: `--shard <i>/<n>` runs Stryker on one shard of the work, the file
// being the unit. Rule 2: `--plan` prints the shard count and runs nothing.

const RENDERER = 'renderer';
const NOT_IMPLEMENTED = 'not implemented yet';

function readSourceLines(tag: string, count: number): string[] {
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
        fs.writeFileSync(filePath, `${readSourceLines(path.basename(file, '.ts'), lineCount).join('\n')}\n`);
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

    writeReport(files: Record<string, string[]>): void {
        const reportPath = path.join(this.rendererDir, 'reports', 'mutation', 'mutation.json');
        fs.mkdirSync(path.dirname(reportPath), { recursive: true });
        const report = {
            files: Object.fromEntries(Object.entries(files).map(([file, statuses]) => [
                file, { mutants: statuses.map((status, index) => ({ id: String(index), status })) },
            ])),
        };
        fs.writeFileSync(reportPath, JSON.stringify(report));
    }

    remove(): void {
        fs.rmSync(this.root, { recursive: true, force: true });
    }
}

function splitEntries(spec: string): string[] {
    return spec.split(',').sort();
}

function fileOfEntry(entry: string): string {
    return entry.replace(/:\d.*$/, '');
}

function filesOfSpec(spec: string): string[] {
    return [...new Set(splitEntries(spec).map(fileOfEntry))].sort();
}

interface ShardPlan {
    shards: number;
    files: number;
    lines: number;
}

interface GateRun {
    status: number;
    specs: string[];
    logs: string[];
}

describe('mutation gate sharding and planning', () => {
    // One shared fixture holding every source file the cases below name.
    let repo: FixtureRepo;
    let logSpy: jest.SpyInstance;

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
        repo.commitAll('base');
    });

    afterAll(() => repo.remove());

    beforeEach(() => {
        logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => jest.restoreAllMocks());

    function runGateOn(
        args: string[],
        rendererDir = repo.rendererDir,
        reportFiles: (spec: string) => Record<string, string[]> = (spec) => Object.fromEntries(
            filesOfSpec(spec).map((file) => [file, ['Killed']]),
        ),
    ): GateRun {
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
        const status = runGate(args, { rendererDir, runStryker });
        return { status, specs, logs: logSpy.mock.calls.map((call) => String(call[0])) };
    }

    function filesOfShard(spec: string, shard: number, count: number): string[] {
        const run = runGateOn(['--mutate', spec, '--shard', `${shard}/${count}`]);
        return run.specs.length === 0 ? [] : filesOfSpec(run.specs[0]);
    }

    function planOf(spec: string): ShardPlan {
        const run = runGateOn(['--mutate', spec, '--plan']);
        return JSON.parse(run.logs[0]);
    }

    const FIVE = 'src/five/A.ts,src/five/B.ts,src/five/C.ts,src/five/D.ts,src/five/E.ts';

    describe('--shard assignment', () => {
        it.skip(`[R1.1] puts the files heaviest first, each into the lightest shard (${NOT_IMPLEMENTED})`, () => {
            // Weights A10 B7 C7 D3 E2 over 2 shards: A; B; C; D; E.
            expect(filesOfShard(FIVE, 1, 2)).toEqual(['src/five/A.ts', 'src/five/D.ts', 'src/five/E.ts']);
            expect(filesOfShard(FIVE, 2, 2)).toEqual(['src/five/B.ts', 'src/five/C.ts']);
        });

        it.skip(`[R1.2] weighs a file by its lines, not by its path order (${NOT_IMPLEMENTED})`, () => {
            const spec = 'src/weight/x.ts,src/weight/y.ts';

            expect(filesOfShard(spec, 1, 2)).toEqual(['src/weight/y.ts']);
            expect(filesOfShard(spec, 2, 2)).toEqual(['src/weight/x.ts']);
        });

        it.skip(`[R1.3] breaks equal weights by path, and equal totals by the lowest shard (${NOT_IMPLEMENTED})`, () => {
            const spec = 'src/tie/c.ts,src/tie/a.ts,src/tie/b.ts';

            expect(filesOfShard(spec, 1, 2)).toEqual(['src/tie/a.ts', 'src/tie/c.ts']);
            expect(filesOfShard(spec, 2, 2)).toEqual(['src/tie/b.ts']);
        });

        it.skip(`[R1.4] weighs a file by the sum of its ranges (${NOT_IMPLEMENTED})`, () => {
            // R: 3 + 2 = 5 lines; S: 4 lines. R is heavier, so it takes shard 1.
            const spec = 'src/range/S.ts:1-4,src/range/R.ts:2-4,src/range/R.ts:8-9';

            expect(filesOfShard(spec, 1, 2)).toEqual(['src/range/R.ts']);
            expect(filesOfShard(spec, 2, 2)).toEqual(['src/range/S.ts']);
        });

        it.skip(`[R1.5] weighs a whole-file entry by all its lines (${NOT_IMPLEMENTED})`, () => {
            // S whole = 10 lines, R:1-3 = 3 lines.
            const spec = 'src/range/R.ts:1-3,src/range/S.ts';

            expect(filesOfShard(spec, 1, 2)).toEqual(['src/range/S.ts']);
            expect(filesOfShard(spec, 2, 2)).toEqual(['src/range/R.ts']);
        });

        it.skip(`[R1.6] gives the same assignment on every run (${NOT_IMPLEMENTED})`, () => {
            const first = [1, 2, 3].map((shard) => runGateOn(['--mutate', FIVE, '--shard', `${shard}/3`]).specs);
            const second = [1, 2, 3].map((shard) => runGateOn(['--mutate', FIVE, '--shard', `${shard}/3`]).specs);

            expect(second).toEqual(first);
        });

        it.skip(`[R1.7] keeps a file whole and every range as the unsharded run has it (${NOT_IMPLEMENTED})`, () => {
            const spec = 'src/range/R.ts:2-4,src/range/R.ts:8-9,src/range/S.ts:5-6';
            const entries = [1, 2].flatMap((shard) => {
                const run = runGateOn(['--mutate', spec, '--shard', `${shard}/2`]);
                return run.specs.flatMap(splitEntries);
            });

            expect(entries.sort()).toEqual(splitEntries(spec));
            expect(filesOfShard(spec, 1, 2)).toEqual(['src/range/R.ts']);
        });
    });

    describe('--shard coverage', () => {
        it.skip.each([1, 2, 3, 4, 5, 7])(
            `[R1.8] n=%i: the shards together hold each file once and nothing else (${NOT_IMPLEMENTED})`,
            (count) => {
                const unsharded = filesOfSpec(runGateOn(['--mutate', FIVE]).specs[0]);
                const all = Array.from({ length: count }, (_, index) => filesOfShard(FIVE, index + 1, count)).flat();

                expect(all.sort()).toEqual(unsharded);
            },
        );

        it.skip(`[R1.9] 1/1 runs exactly what the unsharded run runs (${NOT_IMPLEMENTED})`, () => {
            const spec = 'src/range/R.ts:2-4,src/range/R.ts:8-9,src/range/S.ts';
            const whole = runGateOn(['--mutate', spec]);
            const sharded = runGateOn(['--mutate', spec, '--shard', '1/1']);

            expect(sharded.status).toBe(0);
            expect(splitEntries(sharded.specs[0])).toEqual(splitEntries(whole.specs[0]));
        });

        it.skip(`[R1.10] with more shards than files, the spare shards have nothing and Stryker never runs for them (${NOT_IMPLEMENTED})`, () => {
            const spec = 'src/weight/x.ts,src/weight/y.ts';

            expect(filesOfShard(spec, 1, 5)).toEqual(['src/weight/y.ts']);
            expect(filesOfShard(spec, 2, 5)).toEqual(['src/weight/x.ts']);
            [3, 4, 5].forEach((shard) => {
                const run = runGateOn(['--mutate', spec, '--shard', `${shard}/5`]);

                expect(run.status).toBe(0);
                expect(run.specs).toEqual([]);
                expect(run.logs.join('\n')).toMatch(/nothing to mutate/);
            });
        });

        it.skip(`[R1.11] changed-lines mode shards the diff's files, ranges kept (${NOT_IMPLEMENTED})`, () => {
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
                const first = runGateOn(['--base', 'main', '--shard', '1/2'], branch.rendererDir);
                const second = runGateOn(['--base', 'main', '--shard', '2/2'], branch.rendererDir);

                expect(first.status).toBe(0);
                expect(second.status).toBe(0);
                expect(first.specs).toEqual(['src/New.ts:1-3']);
                expect(second.specs).toEqual(['src/Committed.ts:3-3,src/Dirty.ts:5-5']);
            } finally {
                branch.remove();
            }
        });

        it.skip(`[R1.12] expands a glob into its mutable files before sharding (${NOT_IMPLEMENTED})`, () => {
            const glob = 'src/glob/**/*.ts';
            const shardFiles = [1, 2].map((shard) => filesOfShard(glob, shard, 2));

            expect(shardFiles).toEqual([['src/glob/a.ts'], ['src/glob/deep/b.ts']]);
            const run = runGateOn(['--mutate', glob, '--shard', '1/2']);

            expect(run.specs[0]).not.toMatch(/[*?]/);
        });
    });

    describe('--shard grading', () => {
        it.skip(`[R1.13] grades only the shard's files and exits 0 when they pass (${NOT_IMPLEMENTED})`, () => {
            const run = runGateOn(['--mutate', FIVE, '--shard', '2/2']);

            expect(run.status).toBe(0);
            expect(run.logs.join('\n')).toContain('src/five/B.ts');
            expect(run.logs.join('\n')).not.toContain('src/five/A.ts');
        });

        it.skip(`[R1.14] still applies --min per file and exits 1 for a file below it (${NOT_IMPLEMENTED})`, () => {
            const run = runGateOn(
                ['--mutate', FIVE, '--shard', '2/2', '--min', '100'],
                repo.rendererDir,
                (spec) => Object.fromEntries(filesOfSpec(spec).map((file) => [
                    file, file === 'src/five/C.ts' ? ['Killed', 'Survived'] : ['Killed'],
                ])),
            );

            expect(run.status).toBe(1);
        });
    });

    describe('--shard bad values', () => {
        it.skip.each(['0/4', '5/4', 'a/b', '3', '1/0', '0/0', '-1/4', '1/4/4', '1.5/4', ''])(
            `[R1.15] exits 2 on --shard %j without running Stryker (${NOT_IMPLEMENTED})`,
            (value) => {
                const run = runGateOn(['--mutate', FIVE, `--shard=${value}`]);

                expect(run.status).toBe(2);
                expect(run.specs).toEqual([]);
            },
        );

        it.skip(`[R1.16] accepts the first and the last shard (${NOT_IMPLEMENTED})`, () => {
            expect(runGateOn(['--mutate', FIVE, '--shard', '1/4']).status).toBe(0);
            expect(runGateOn(['--mutate', FIVE, '--shard', '4/4']).status).toBe(0);
        });
    });

    describe('--plan', () => {
        it.skip(`[R2.1] prints one JSON line with shards, files and lines, exits 0, never runs Stryker (${NOT_IMPLEMENTED})`, () => {
            const run = runGateOn(['--mutate', FIVE, '--plan']);

            expect(run.status).toBe(0);
            expect(run.specs).toEqual([]);
            expect(run.logs).toEqual(['{"shards":1,"files":5,"lines":29}']);
        });

        it.skip.each([
            [1, 1],
            [300, 1],
            [301, 2],
            [4800, 16],
            [4801, 16],
        ])(
            `[R2.2] L=%i lines plan %i shards (${NOT_IMPLEMENTED})`,
            (lines, shards) => {
                const plan = planOf(`src/size/${lines === 1 ? 'one' : lines}.ts`);

                expect(plan).toEqual({ shards, files: 1, lines });
            },
        );

        it.skip(`[R2.3] L=0: nothing to mutate plans 0 shards, 0 files, 0 lines (${NOT_IMPLEMENTED})`, () => {
            const unchanged = new FixtureRepo();
            try {
                unchanged.write('src/A.ts', 3);
                unchanged.commitAll('base');
                const run = runGateOn(['--base', 'main', '--plan'], unchanged.rendererDir);

                expect(run.status).toBe(0);
                expect(run.specs).toEqual([]);
                expect(run.logs).toEqual(['{"shards":0,"files":0,"lines":0}']);
            } finally {
                unchanged.remove();
            }
        });

        it.skip(`[R2.4] sums lines over files: 300 over two files is one shard, 301 is two (${NOT_IMPLEMENTED})`, () => {
            expect(planOf('src/size/150a.ts,src/size/150b.ts')).toEqual({ shards: 1, files: 2, lines: 300 });
            expect(planOf('src/size/150a.ts,src/size/150b.ts,src/size/one.ts')).toEqual({ shards: 2, files: 3, lines: 301 });
        });

        it.skip(`[R2.5] counts ranges, not whole files, for a ranged entry (${NOT_IMPLEMENTED})`, () => {
            expect(planOf('src/range/R.ts:2-4,src/range/R.ts:8-9,src/range/S.ts:5-6'))
                .toEqual({ shards: 1, files: 2, lines: 7 });
        });

        it.skip(`[R2.6] plans a changed-lines run from the diff (${NOT_IMPLEMENTED})`, () => {
            const branch = new FixtureRepo();
            try {
                branch.write('src/Dirty.ts', 10);
                branch.commitAll('base');
                branch.runGit('checkout', '-q', '-b', 'feature');
                branch.editLine('src/Dirty.ts', 5);
                branch.write('src/New.ts', 3);
                const run = runGateOn(['--base', 'main', '--plan'], branch.rendererDir);

                expect(run.specs).toEqual([]);
                expect(run.logs).toEqual(['{"shards":1,"files":2,"lines":4}']);
            } finally {
                branch.remove();
            }
        });

        it.skip(`[R2.7] expands a glob and leaves out declaration, plain-JS and other files (${NOT_IMPLEMENTED})`, () => {
            expect(planOf('src/glob/**/*.ts')).toEqual({ shards: 1, files: 2, lines: 8 });
        });

        it.skip(`[R2.8] plans the same work twice the same (${NOT_IMPLEMENTED})`, () => {
            expect(planOf(FIVE)).toEqual(planOf(FIVE));
        });

        it.skip(`[R2.9] exits 2 when combined with --shard, printing no plan and running no Stryker (${NOT_IMPLEMENTED})`, () => {
            const run = runGateOn(['--mutate', FIVE, '--plan', '--shard', '1/2']);

            expect(run.status).toBe(2);
            expect(run.specs).toEqual([]);
            expect(run.logs.join('\n')).not.toContain('"shards"');
        });

        it.skip(`[R2.10] still exits 2 on a --mutate with no source behind it (${NOT_IMPLEMENTED})`, () => {
            const run = runGateOn(['--mutate', 'src/five/Missing.ts', '--plan']);

            expect(run.status).toBe(2);
            expect(run.specs).toEqual([]);
        });
    });
});
