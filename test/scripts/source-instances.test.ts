import * as fs from 'fs';
import * as path from 'path';

// The page builds its parts in one place, `src/app/AppContainer.ts`, and hands
// each the others it needs. A class reaching another through `getInstance`, a
// `_instance` field or an instance built when its module loads is a second,
// hidden way to share one.

const SRC_ROOT = path.join(__dirname, '..', '..', 'src');

/** Built-in collections a module may hold as a constant; they are not one of our classes. */
const BUILT_IN_CONSTRUCTORS: readonly string[] = ['Set', 'Map', 'WeakSet', 'WeakMap', 'RegExp'];

/** A module-level `const x = new Class(...)`, which makes the class's one instance at import. */
const MODULE_LEVEL_INSTANCE_PATTERN = /^(?:export\s+)?(?:const|let)\s+\w+\s*(?::[^=\n]+)?=\s*new\s+([A-Z]\w*)/gm;

function listSourceFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            return listSourceFiles(full);
        }
        return /\.(ts|js)$/.test(entry.name) ? [full] : [];
    });
}

function readSources(): Map<string, string> {
    return new Map(listSourceFiles(SRC_ROOT).map((file) => [path.relative(SRC_ROOT, file), fs.readFileSync(file, 'utf8')]));
}

describe('renderer source', () => {
    it('has no getInstance and no _instance', () => {
        const sources = readSources();
        expect(sources.size).toBeGreaterThan(0);

        const offenders = [...sources]
            .filter(([, source]) => /\bgetInstance\b|\b_instance\b/.test(source))
            .map(([file]) => file);

        expect(offenders).toEqual([]);
    });

    it('makes no instance of its own class when a module loads', () => {
        const offenders = [...readSources()].flatMap(([file, source]) => (
            [...source.matchAll(MODULE_LEVEL_INSTANCE_PATTERN)]
                .filter((match) => !BUILT_IN_CONSTRUCTORS.includes(match[1]))
                .map((match) => `${file}: ${match[0]}`)
        ));

        expect(offenders).toEqual([]);
    });

    it('never switches a lint rule off', () => {
        const offenders = [...readSources()]
            .filter(([, source]) => /eslint-disable/.test(source))
            .map(([file]) => file);

        expect(offenders).toEqual([]);
    });
});
