import * as fs from 'fs';
import * as path from 'path';

const READ_ALOUD_SOURCE_DIRECTORY = path.join(__dirname, '..', '..', 'src', 'read-aloud');

/** The runners that return what `ReadAloudService` sends, and send nothing themselves. */
const RUNNER_NAMES = [
    'ReadAloudSentenceFinder',
    'ReadAloudHighlightPainter',
    'ReadAloudBookReporter',
    'ReadAloudPageFollower',
];

const IMPORT_SPECIFIER_PATTERN =
    /(?:\bfrom\s+|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;

function listImportedModuleNames(source: string): string[] {
    const names: string[] = [];
    for (const match of source.matchAll(IMPORT_SPECIFIER_PATTERN)) {
        names.push(path.basename(match[1]).replace(/\.[jt]s$/, ''));
    }
    return names;
}

function readRunnerSource(name: string): string {
    return fs.readFileSync(path.join(READ_ALOUD_SOURCE_DIRECTORY, 'runners', `${name}.ts`), 'utf8');
}

describe('read-aloud runners source imports', () => {
    it.each(RUNNER_NAMES)('%s is given no FlutterChannel: it registers no route and sends no message', (name) => {
        const source = readRunnerSource(name);

        expect(listImportedModuleNames(source)).not.toContain('FlutterChannel');
        expect(source).not.toMatch(/\.register\(/);
        expect(source).not.toMatch(/\.send\(/);
    });

    it.each(RUNNER_NAMES)('%s does not import ReadAloudService, which calls it', (name) => {
        expect(listImportedModuleNames(readRunnerSource(name))).not.toContain('ReadAloudService');
    });

    it('ReadAloudService is the one file of read-aloud/ that imports FlutterChannel', () => {
        const importing: string[] = [];
        const directories = [READ_ALOUD_SOURCE_DIRECTORY, ...['dto', 'entities', 'runners'].map(
            (directory) => path.join(READ_ALOUD_SOURCE_DIRECTORY, directory),
        )];
        for (const directory of directories) {
            for (const file of fs.readdirSync(directory).filter((entry) => entry.endsWith('.ts'))) {
                const source = fs.readFileSync(path.join(directory, file), 'utf8');
                if (listImportedModuleNames(source).includes('FlutterChannel')) {
                    importing.push(file);
                }
            }
        }

        expect(importing).toEqual(['ReadAloudService.ts']);
    });
});
