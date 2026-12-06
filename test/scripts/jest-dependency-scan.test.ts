import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { resolveRepoPath } from '../support/RepoPath';

// `jest --findRelatedTests` finds a file's dependencies with a regex that
// skips a `require(` or `import(` with a `.` (spaces allowed) before it, to
// rule out `obj.require(` (jest-haste-map `worker.js`: `NOT_A_DOT` and
// `REQUIRE_OR_DYNAMIC_IMPORT_RE`). A test file that loads its subject that
// way, such as `...require('@src/x')`, counts as unrelated to the source, and
// Stryker, which runs only the related test files for each mutant, never runs
// it.

const BLOCK_COMMENT_RE = /\/\*[^]*?\*\//g;
const LINE_COMMENT_RE = /\/\/.*/g;
const DOT_BEFORE_LOAD_RE = /\.\s*\b(?:require|import)\s*\(\s*(['"`])[^'"`]*?\1\s*(?:,\s*)?\)/g;

function listLoadedFiles(dir: string, extensions: string[]): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                return listLoadedFiles(full, extensions);
            }
            return extensions.some((extension) => entry.name.endsWith(`.${extension}`)) ? [full] : [];
        });
}

/** The part of `jest.config.js` the scan reads; its shape comes from jest. */
interface JestConfigShape {
    moduleFileExtensions: string[];
}

// Jest loads every file whose extension is in `moduleFileExtensions` (a test or
// a source file alike), so the scan takes its extensions from the config.
function readLoadedExtensions(): string[] {
    const config: JestConfigShape = jest.requireActual(resolveRepoPath('jest.config.js'));
    return config.moduleFileExtensions;
}

function findDotBeforeLoadsIn(source: string): string[] {
    const code = source.replace(BLOCK_COMMENT_RE, '').replace(LINE_COMMENT_RE, '');
    return code.match(DOT_BEFORE_LOAD_RE) ?? [];
}

// The samples are built around DOT so this file does not hold the pattern itself.
const DOT = '.';

describe('jest dependency scan', () => {
    it('sees every load: no file under src or test has a `.` before require( or import(', () => {
        const roots = [resolveRepoPath('src'), resolveRepoPath('test')];
        const files = roots.flatMap((root) => listLoadedFiles(root, readLoadedExtensions()));
        expect(files.length).toBeGreaterThan(0);

        const offenders = files
            .filter((file) => findDotBeforeLoadsIn(fs.readFileSync(file, 'utf8')).length > 0)
            .map((file) => path.relative(resolveRepoPath('.'), file));

        expect(offenders).toEqual([]);
    });

    it('scans the `.js` files too, which jest loads as well', () => {
        expect(readLoadedExtensions()).toEqual(expect.arrayContaining(['ts', 'js']));
        const files = listLoadedFiles(resolveRepoPath('src'), readLoadedExtensions());

        expect(files.some((file) => file.endsWith('index.js'))).toBe(true);
    });

    it('flags a `.js` file that has a spread require, in a folder built for the check', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jest-scan-'));
        try {
            fs.writeFileSync(path.join(dir, 'loader.js'), `module.exports = { ${DOT}${DOT}${DOT}require('x') };`);

            const offenders = listLoadedFiles(dir, readLoadedExtensions())
                .filter((file) => findDotBeforeLoadsIn(fs.readFileSync(file, 'utf8')).length > 0)
                .map((file) => path.basename(file));

            expect(offenders).toEqual(['loader.js']);
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('matches a spread require and a spaced dot, not a plain require or an import statement', () => {
        expect(findDotBeforeLoadsIn(`{ ${DOT}${DOT}${DOT}require('@src/a') }`)).toHaveLength(1);
        expect(findDotBeforeLoadsIn(`x${DOT} require ( '${DOT}/a' )`)).toHaveLength(1);
        expect(findDotBeforeLoadsIn("const a = require('@src/a');")).toEqual([]);
        expect(findDotBeforeLoadsIn("import { a } from '@src/a';")).toEqual([]);
        expect(findDotBeforeLoadsIn(`// ${DOT}${DOT}${DOT}require('@src/a')`)).toEqual([]);
    });
});
