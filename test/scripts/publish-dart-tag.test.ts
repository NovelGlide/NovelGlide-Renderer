import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { resolveRepoPath } from '../support/RepoPath';

const PUBLISH = resolveRepoPath('scripts/publish-dart-tag.sh');
const STAGE = resolveRepoPath('scripts/stage-dart-package.sh');
const VERSION = '1.2.3';
const TAG = `dart-v${VERSION}`;

// A package manifest in the shape of dart/pubspec.yaml: a placeholder
// version and every directory the fixture's dist/ holds.
const PUBSPEC = [
    'name: novel_glide_renderer',
    'version: 0.0.0',
    'publish_to: none',
    '',
    'flutter:',
    '  assets:',
    '    - renderer/',
    '    - renderer/dict/',
    '    - renderer/dict/a/',
    '    - renderer/dict/a/b/',
    '',
].join('\n');

class RunResult {
    constructor(readonly status: number | null, readonly stdout: string, readonly stderr: string) {}
}

class Identity {
    constructor(readonly name: string, readonly email: string) {}

    toEnv(): Record<string, string> {
        return {
            GIT_AUTHOR_NAME: this.name,
            GIT_AUTHOR_EMAIL: this.email,
            GIT_COMMITTER_NAME: this.name,
            GIT_COMMITTER_EMAIL: this.email,
        };
    }
}

const BOT = new Identity('release-bot', 'release-bot@example.invalid');

// Runs a command with an environment built from nothing: the machine's git
// configuration and any GIT_* variable of the test run must not reach it.
function run(cwd: string, command: string, args: string[], extraEnv: Record<string, string> = {}): RunResult {
    const result = spawnSync(command, args, {
        cwd,
        encoding: 'utf8',
        env: {
            PATH: process.env.PATH ?? '',
            HOME: cwd,
            GIT_CONFIG_GLOBAL: '/dev/null',
            GIT_CONFIG_NOSYSTEM: '1',
            ...extraEnv,
        },
    });
    return new RunResult(result.status, result.stdout, result.stderr);
}

function write(root: string, file: string, content: string): void {
    const filePath = path.join(root, file);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content);
}

// A source repository with a bare origin, holding what the scripts read:
// `dart/` (committed, with a test and an untracked build file that must not
// ship, and generated files git ignores, one of them left from an older build),
// `LICENSE`, `dist/` and `test/fixtures/`.
class SourceRepo {
    readonly base = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-dart-tag-'));

    readonly root = path.join(this.base, 'source');

    readonly origin = path.join(this.base, 'origin.git');

    constructor() {
        fs.mkdirSync(this.root);
        fs.mkdirSync(this.origin);
        this.runGit(this.origin, 'init', '-q', '--bare');
        this.runGit(this.root, 'init', '-q', '-b', 'main');
        this.runGit(this.root, 'remote', 'add', 'origin', this.origin);
        write(this.root, 'README.md', 'source\n');
        write(this.root, 'LICENSE', 'licence\n');
        write(this.root, 'dart/pubspec.yaml', PUBSPEC);
        write(this.root, 'dart/README.md', 'package\n');
        write(this.root, 'dart/lib/novel_glide_renderer.dart', 'library;\n');
        write(this.root, 'dart/.gitignore', '*.freezed.dart\n*.g.dart\n');
        write(
            this.root,
            'dart/lib/src/word_dto.dart',
            "part 'word_dto.freezed.dart';\npart 'word_dto.g.dart';\n",
        );
        write(this.root, 'dart/android/build.gradle', '// gradle\n');
        write(this.root, 'dart/ios/novel_glide_renderer/Package.swift', '// swift\n');
        write(this.root, 'dart/test/bridge_test.dart', 'void main() {}\n');
        this.runGit(this.root, 'add', '.');
        this.runGit(
            this.root,
            '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
            '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'first',
        );
        write(this.root, 'dart/lib/src/word_dto.freezed.dart', '// freezed\n');
        write(this.root, 'dart/lib/src/word_dto.g.dart', '// json\n');
        write(this.root, 'dart/lib/src/removed_dto.g.dart', '// stale\n');
        write(this.root, 'dist/index.html', '<html>v1</html>\n');
        write(this.root, 'dist/index.js', 'one\n');
        write(this.root, 'dist/dict/a/b/deep.dat', 'deep\n');
        write(this.root, 'test/fixtures/codes/codes.json', '{"codes":[1]}\n');
        write(this.root, 'dart/android/.gradle/cache.bin', 'cache\n');
        write(this.root, 'dart/ios/novel_glide_renderer/.build/cache.bin', 'cache\n');
    }

    runGit(cwd: string, ...args: string[]): string {
        const result = run(cwd, 'git', args);
        if (result.status !== 0) {
            throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`);
        }
        return result.stdout.trim();
    }

    publish(env: Record<string, string> = BOT.toEnv(), version = VERSION): RunResult {
        return run(this.root, PUBLISH, [version], env);
    }

    stage(...args: string[]): RunResult {
        return run(this.root, STAGE, args);
    }

    originTag(): string {
        return this.runGit(this.origin, 'for-each-ref', '--format=%(objectname)', `refs/tags/${TAG}`);
    }

    localTag(): string {
        return this.runGit(this.root, 'for-each-ref', '--format=%(objectname)', `refs/tags/${TAG}`);
    }

    // Everything the script must leave alone: branch, index, work tree status.
    snapshot(): string[] {
        return [
            this.runGit(this.root, 'symbolic-ref', 'HEAD'),
            this.runGit(this.root, 'rev-parse', 'HEAD'),
            this.runGit(this.root, 'ls-files', '-s'),
            this.runGit(this.root, 'status', '--porcelain', '--ignored'),
            this.runGit(this.root, 'for-each-ref', '--format=%(refname)', 'refs/heads'),
        ];
    }

    remove(): void {
        fs.rmSync(this.base, { recursive: true, force: true });
    }
}

describe('publish-dart-tag.sh', () => {
    let repo: SourceRepo;

    beforeEach(() => {
        repo = new SourceRepo();
    });

    afterEach(() => {
        repo.remove();
    });

    it('pushes the tag as a commit with no parent that holds only the package and the page', () => {
        const result = repo.publish();

        expect(result.status).toBe(0);
        const sha = repo.originTag();
        expect(sha).toMatch(/^[0-9a-f]{40}$/);
        expect(repo.runGit(repo.origin, 'rev-list', '--parents', '-n', '1', TAG)).toBe(sha);
        const files = repo.runGit(repo.origin, 'ls-tree', '-r', '--name-only', TAG).split('\n');
        expect(files).toEqual([
            'LICENSE',
            'README.md',
            'android/build.gradle',
            'corpora/codes/codes.json',
            'ios/novel_glide_renderer/Package.swift',
            'lib/novel_glide_renderer.dart',
            'lib/src/word_dto.dart',
            'lib/src/word_dto.freezed.dart',
            'lib/src/word_dto.g.dart',
            'pubspec.yaml',
            'renderer/dict/a/b/deep.dat',
            'renderer/index.html',
            'renderer/index.js',
        ]);
        expect(repo.runGit(repo.origin, 'for-each-ref', 'refs/heads')).toBe('');
    });

    it('leaves the source work tree, index and branch as they were', () => {
        write(repo.root, 'README.md', 'edited\n');
        write(repo.root, 'untracked.txt', 'x\n');
        const before = repo.snapshot();

        expect(repo.publish().status).toBe(0);

        expect(repo.snapshot()).toEqual(before);
        expect(fs.readFileSync(path.join(repo.root, 'README.md'), 'utf8')).toBe('edited\n');
    });

    it('writes the version into pubspec.yaml and keeps the rest as committed', () => {
        expect(repo.publish().status).toBe(0);

        const pubspec = repo.runGit(repo.origin, 'show', `${TAG}:pubspec.yaml`);
        expect(pubspec).toBe(PUBSPEC.replace('version: 0.0.0', `version: ${VERSION}`).trim());
    });

    it('exits 1 and publishes nothing when a directory under dist/ is not in the asset list', () => {
        write(repo.root, 'dist/fonts/a.woff2', 'font\n');

        const result = repo.publish();

        expect(result.status).toBe(1);
        expect(result.stderr).toContain('> renderer/fonts/');
        expect(repo.originTag()).toBe('');
        expect(repo.localTag()).toBe('');
    });

    it('takes author and committer from the environment', () => {
        const result = repo.publish({
            GIT_AUTHOR_NAME: 'Author A',
            GIT_AUTHOR_EMAIL: 'author@example.invalid',
            GIT_COMMITTER_NAME: 'Committer C',
            GIT_COMMITTER_EMAIL: 'committer@example.invalid',
        });

        expect(result.status).toBe(0);
        expect(repo.runGit(repo.origin, 'log', '-1', '--format=%an|%ae|%cn|%ce', TAG))
            .toBe('Author A|author@example.invalid|Committer C|committer@example.invalid');
    });

    it('fails with no identity at all, and pushes nothing', () => {
        const result = repo.publish({});

        expect(result.status).not.toBe(0);
        expect(result.stderr).toContain('auto-detection is disabled');
        expect(repo.originTag()).toBe('');
        expect(repo.localTag()).toBe('');
    });

    it('exits 0 and pushes nothing when the tag is on origin and here with the same tree', () => {
        expect(repo.publish().status).toBe(0);
        const sha = repo.originTag();

        const result = repo.publish();

        expect(result.status).toBe(0);
        expect(result.stdout).toContain('already published');
        expect(repo.originTag()).toBe(sha);
        expect(repo.localTag()).toBe(sha);
    });

    it('exits 1 and moves nothing when the tag exists and the tree differs', () => {
        expect(repo.publish().status).toBe(0);
        const sha = repo.originTag();
        write(repo.root, 'dist/index.js', 'two\n');

        const result = repo.publish();

        expect(result.status).toBe(1);
        expect(result.stderr).toContain('never overwritten');
        expect(repo.originTag()).toBe(sha);
        expect(repo.localTag()).toBe(sha);
    });

    it('exits 0 when the tag is only on origin and the tree is the same', () => {
        expect(repo.publish().status).toBe(0);
        const sha = repo.originTag();
        repo.runGit(repo.root, 'tag', '-d', TAG);

        const result = repo.publish();

        expect(result.status).toBe(0);
        expect(repo.originTag()).toBe(sha);
    });

    it('keeps unchanged files at the same blob id across two tags', () => {
        const deep = 'renderer/dict/a/b/deep.dat';
        expect(repo.publish().status).toBe(0);
        write(repo.root, 'dist/index.js', 'two\n');

        expect(repo.publish(BOT.toEnv(), '1.2.4').status).toBe(0);

        expect(repo.runGit(repo.origin, 'rev-parse', `${TAG}:${deep}`))
            .toBe(repo.runGit(repo.origin, 'rev-parse', `dart-v1.2.4:${deep}`));
        expect(repo.runGit(repo.origin, 'rev-parse', `${TAG}:renderer/index.js`))
            .not.toBe(repo.runGit(repo.origin, 'rev-parse', 'dart-v1.2.4:renderer/index.js'));
    });

    it('exits 1 and moves nothing when the tag points at different commits here and on origin', () => {
        expect(repo.publish().status).toBe(0);
        const sha = repo.originTag();
        const other = repo.runGit(
            repo.root,
            '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
            'commit-tree', `${sha}^{tree}`, '-m', 'same tree again',
        );
        repo.runGit(repo.root, 'tag', '-f', TAG, other);

        const result = repo.publish();

        expect(result.status).toBe(1);
        expect(result.stderr).toContain('different commits');
        expect(repo.originTag()).toBe(sha);
        expect(repo.localTag()).toBe(other);
    });

    it('exits 1 when the tag is only on origin and the tree differs', () => {
        expect(repo.publish().status).toBe(0);
        const sha = repo.originTag();
        repo.runGit(repo.root, 'tag', '-d', TAG);
        write(repo.root, 'test/fixtures/codes/codes.json', '{"codes":[2]}\n');

        const result = repo.publish();

        expect(result.status).toBe(1);
        expect(repo.originTag()).toBe(sha);
    });

    it('pushes a local tag of the same tree that never reached origin, and keeps it', () => {
        expect(repo.publish().status).toBe(0);
        const sha = repo.originTag();
        repo.runGit(repo.origin, 'tag', '-d', TAG);

        const result = repo.publish();

        expect(result.status).toBe(0);
        expect(repo.originTag()).toBe(sha);
    });

    it('leaves no local tag behind when the push fails', () => {
        const hook = path.join(repo.origin, 'hooks', 'pre-receive');
        fs.writeFileSync(hook, '#!/bin/sh\nexit 1\n', { mode: 0o755 });

        const result = repo.publish();

        expect(result.status).toBe(1);
        expect(repo.localTag()).toBe('');
        expect(repo.originTag()).toBe('');
    });

    it('does not remove a local tag it did not create when the push fails', () => {
        expect(repo.publish().status).toBe(0);
        const sha = repo.originTag();
        repo.runGit(repo.origin, 'tag', '-d', TAG);
        fs.writeFileSync(path.join(repo.origin, 'hooks', 'pre-receive'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });

        const result = repo.publish();

        expect(result.status).toBe(1);
        expect(repo.localTag()).toBe(sha);
    });

    it.each(['1.0', 'v1.0.0', '1.0.0; touch x', ''])('exits 2 on the bad semver "%s"', (version) => {
        const result = repo.publish(BOT.toEnv(), version);

        expect(result.status).toBe(2);
        expect(repo.originTag()).toBe('');
    });

    it('exits 2 when dist/ is missing', () => {
        fs.rmSync(path.join(repo.root, 'dist'), { recursive: true });

        expect(repo.publish().status).toBe(2);
        expect(repo.localTag()).toBe('');
    });

    it('exits 2 when test/fixtures/ is missing', () => {
        fs.rmSync(path.join(repo.root, 'test'), { recursive: true });

        expect(repo.publish().status).toBe(2);
        expect(repo.localTag()).toBe('');
    });

    it('exits 2 when dart/ is missing', () => {
        fs.rmSync(path.join(repo.root, 'dart'), { recursive: true });

        expect(repo.publish().status).toBe(2);
        expect(repo.localTag()).toBe('');
    });

    it('exits 2 with no version argument', () => {
        expect(run(repo.root, PUBLISH, [], BOT.toEnv()).status).toBe(2);
    });
});

describe('stage-dart-package.sh', () => {
    let repo: SourceRepo;

    beforeEach(() => {
        repo = new SourceRepo();
    });

    afterEach(() => {
        repo.remove();
    });

    it('lays out the package, the page and the corpora, leaving out the tests and untracked files', () => {
        const out = path.join(repo.base, 'out');

        const result = repo.stage(out, VERSION);

        expect(result.status).toBe(0);
        expect(fs.readdirSync(out).sort())
            .toEqual(['LICENSE', 'README.md', 'android', 'corpora', 'ios', 'lib', 'pubspec.yaml', 'renderer']);
        expect(fs.existsSync(path.join(out, 'renderer/dict/a/b/deep.dat'))).toBe(true);
        expect(fs.existsSync(path.join(out, 'android/.gradle'))).toBe(false);
        expect(fs.existsSync(path.join(out, 'ios/novel_glide_renderer/.build'))).toBe(false);
        expect(fs.readFileSync(path.join(out, 'pubspec.yaml'), 'utf8')).toContain(`version: ${VERSION}\n`);
    });

    it('exits 1 and stages nothing when a generated file is missing', () => {
        fs.rmSync(path.join(repo.root, 'dart/lib/src/word_dto.g.dart'));
        const out = path.join(repo.base, 'out');

        const result = repo.stage(out, VERSION);

        expect(result.status).toBe(1);
        expect(result.stderr).toContain("'dart/lib/src/word_dto.g.dart' not found");
        expect(fs.existsSync(out)).toBe(false);
    });

    it('exits 1 when the asset list names a directory dist/ does not have', () => {
        fs.rmSync(path.join(repo.root, 'dist/dict'), { recursive: true });
        const out = path.join(repo.base, 'out');

        const result = repo.stage(out, VERSION);

        expect(result.status).toBe(1);
        expect(result.stderr).toContain('< renderer/dict/');
        expect(fs.existsSync(out)).toBe(false);
    });

    it('exits 2 on a missing input, a bad semver or an out dir that is not empty', () => {
        const out = path.join(repo.base, 'out');
        write(repo.base, 'taken/file', 'x\n');

        expect(repo.stage(out, 'one').status).toBe(2);
        expect(repo.stage(path.join(repo.base, 'taken'), VERSION).status).toBe(2);
        expect(repo.stage(out).status).toBe(2);
        fs.rmSync(path.join(repo.root, 'LICENSE'));
        expect(repo.stage(out, VERSION).status).toBe(2);
        expect(fs.existsSync(out)).toBe(false);
    });

    it('exits 2 when dart/pubspec.yaml has no version line', () => {
        write(repo.root, 'dart/pubspec.yaml', PUBSPEC.replace('version: 0.0.0\n', ''));

        expect(repo.stage(path.join(repo.base, 'out'), VERSION).status).toBe(2);
    });
});
