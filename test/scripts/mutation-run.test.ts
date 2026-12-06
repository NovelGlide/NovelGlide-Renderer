import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { collectChangedRanges, runMutation } from '../../scripts/mutation-run.cjs';

// Each fixture repo nests the package one level down, as a monorepo checkout
// would, so a path git reports from the repository root instead of from the
// package directory shows.
const RENDERER = 'renderer';

function buildSourceLines(tag: string, count: number): string[] {
    return Array.from(
        { length: count },
        (_, index) => `export const ${tag}${index + 1} = ${index + 1};`,
    );
}

class FixtureRepo {
    readonly root = fs.mkdtempSync(path.join(os.tmpdir(), 'mutation-run-'));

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

    write(file: string, lines: string[]): void {
        const filePath = path.join(this.rendererDir, file);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, `${lines.join('\n')}\n`);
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

/**
 * A branch `feature` off `main` carrying one change of each kind the mutation run
 * must see or ignore, with `main` moved on after the branch point.
 */
function createBranchedRepo(): FixtureRepo {
    const repo = new FixtureRepo();
    for (const tag of ['Committed', 'Dirty', 'Stable']) {
        repo.write(`src/${tag}.ts`, buildSourceLines(tag, 10));
    }
    repo.write('src/Plain.js', buildSourceLines('plain', 5));
    repo.write('test/Spec.ts', buildSourceLines('spec', 5));
    repo.commitAll('base');

    repo.runGit('checkout', '-q', '-b', 'feature');
    repo.editLine('src/Committed.ts', 3);
    repo.editLine('src/Plain.js', 2);
    repo.editLine('test/Spec.ts', 2);
    repo.commitAll('feature work');

    // A change on main after the branch point is not the branch's to measure.
    repo.runGit('checkout', '-q', 'main');
    repo.editLine('src/Stable.ts', 7);
    repo.commitAll('main moves on');
    repo.runGit('checkout', '-q', 'feature');

    repo.editLine('src/Dirty.ts', 5);
    repo.write('src/New.ts', buildSourceLines('fresh', 3));
    repo.write('src/Extra.d.ts', ['export declare const extra: number;']);
    repo.write('src/extra.js', buildSourceLines('extra', 2));
    return repo;
}

describe('collectChangedRanges', () => {
    let repo: FixtureRepo;
    let ranges: Map<string, Array<[number, number]>>;

    beforeAll(() => {
        repo = createBranchedRepo();
        ranges = collectChangedRanges(repo.rendererDir, 'main');
    });

    afterAll(() => repo.remove());

    it('measures a committed change, in renderer-relative terms', () => {
        expect(ranges.get('src/Committed.ts')).toEqual([[3, 3]]);
    });

    it('measures an uncommitted change', () => {
        expect(ranges.get('src/Dirty.ts')).toEqual([[5, 5]]);
    });

    it('measures every line of an untracked new file', () => {
        expect(ranges.get('src/New.ts')).toEqual([[1, 3]]);
    });

    it('measures nothing else: not main\'s own changes, nor files outside src/**/*.ts', () => {
        expect([...ranges.keys()].sort()).toEqual(['src/Committed.ts', 'src/Dirty.ts', 'src/New.ts']);
    });
});

describe('runMutation', () => {
    let repo: FixtureRepo;

    // One shared fixture: building a branched git repo per test is slow.
    beforeAll(() => {
        repo = createBranchedRepo();
    });

    afterAll(() => repo.remove());

    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => jest.restoreAllMocks());

    it('hands Stryker the changed ranges and exits 0 when every file passes', () => {
        const runStryker = jest.fn(() => {
            repo.writeReport({ 'src/Committed.ts': ['Killed'], 'src/New.ts': ['Killed', 'Timeout'] });
            return 0;
        });

        expect(runMutation(['--base', 'main'], { rendererDir: repo.rendererDir, runStryker })).toBe(0);
        expect(runStryker).toHaveBeenCalledWith('src/Committed.ts:3-3,src/Dirty.ts:5-5,src/New.ts:1-3');
    });

    it('exits 1 when a file is below the bar', () => {
        const runStryker = jest.fn(() => {
            repo.writeReport({ 'src/Committed.ts': ['Killed', 'Survived'] });
            return 0;
        });

        expect(runMutation(['--mutate', 'src/Committed.ts'], { rendererDir: repo.rendererDir, runStryker })).toBe(1);
    });

    it('grades against --min: one survivor in five passes the default bar but not --min 100', () => {
        const runStryker = jest.fn(() => {
            repo.writeReport({ 'src/Committed.ts': ['Killed', 'Killed', 'Killed', 'Killed', 'Survived'] });
            return 0;
        });
        const context = { rendererDir: repo.rendererDir, runStryker };

        expect(runMutation(['--mutate', 'src/Committed.ts'], context)).toBe(0);
        expect(runMutation(['--mutate', 'src/Committed.ts', '--min', '100'], context)).toBe(1);
    });

    it.each(['abc', '101', '-1', ''])('exits 2 on --min %j, without running Stryker', (min) => {
        const runStryker = jest.fn(() => 0);

        expect(runMutation(['--mutate', 'src/Committed.ts', `--min=${min}`], { rendererDir: repo.rendererDir, runStryker })).toBe(2);
        expect(runStryker).not.toHaveBeenCalled();
    });

    it('exits 0 without running Stryker when nothing under src/**/*.ts changed', () => {
        const unchanged = new FixtureRepo();
        unchanged.write('src/A.ts', buildSourceLines('a', 3));
        unchanged.commitAll('base');
        unchanged.write('src/b.js', buildSourceLines('b', 3));
        const runStryker = jest.fn(() => 0);

        try {
            expect(runMutation(['--base', 'main'], { rendererDir: unchanged.rendererDir, runStryker })).toBe(0);
            expect(runStryker).not.toHaveBeenCalled();
        } finally {
            unchanged.remove();
        }
    });

    it('exits 2 on a base git does not know, without running Stryker', () => {
        const runStryker = jest.fn(() => 0);

        expect(runMutation(['--base', 'no-such-ref'], { rendererDir: repo.rendererDir, runStryker })).toBe(2);
        expect(runStryker).not.toHaveBeenCalled();
    });

    it.each([
        ['a path with no file behind it', 'src/Commited.ts'],
        ['a directory', 'src'],
        ['a range past the last line', 'src/Committed.ts:11-12'],
    ])('exits 2 on --mutate naming %s, without running Stryker', (_, spec) => {
        const runStryker = jest.fn(() => 0);

        expect(runMutation(['--mutate', spec], { rendererDir: repo.rendererDir, runStryker })).toBe(2);
        expect(runStryker).not.toHaveBeenCalled();
    });

    it('exits 2 when Stryker fails', () => {
        expect(runMutation(['--mutate', 'src/Committed.ts'], {
            rendererDir: repo.rendererDir, runStryker: () => 1,
        })).toBe(2);
    });

    it('exits 2 rather than grade a report an earlier run left behind', () => {
        repo.writeReport({ 'src/Committed.ts': ['Killed'] });

        expect(runMutation(['--mutate', 'src/Committed.ts'], {
            rendererDir: repo.rendererDir, runStryker: () => 0,
        })).toBe(2);
    });

    it('exits 2 when a glob matches no file', () => {
        const runStryker = jest.fn(() => {
            repo.writeReport({});
            return 0;
        });

        expect(runMutation(['--mutate', 'src/**/*.tsx'], { rendererDir: repo.rendererDir, runStryker })).toBe(2);
    });

    it('exits 2 on an argument it does not take', () => {
        expect(runMutation(['stray'], { rendererDir: repo.rendererDir, runStryker: () => 0 })).toBe(2);
    });
});
