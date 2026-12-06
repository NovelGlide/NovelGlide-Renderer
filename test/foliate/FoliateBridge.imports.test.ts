import * as fs from 'fs';
import * as path from 'path';

const BRIDGE_SOURCE_PATH = path.join(__dirname, '..', '..', 'src', 'foliate', 'FoliateBridge.ts');

// The bridge only knows the foliate view and the two loaders in src/foliate/runners/
// (FoliatePreloadCoordinator, FoliateBookEntryLoader); every feature service and shared
// helper reaches it through the core, never the reverse.
const FORBIDDEN_MODULES = [
    'FlutterChannel',
    'ImageTapService',
    'BookTextReadableFinder',
    'ReadingAidLanguageResolver',
    'ReadAloudService',
    'TextMarkService',
    'ReadingAidService',
    'HighlightService',
    'LookupService',
    'FootnoteService',
    'SearchService',
    'ReadAloudSentenceFinder',
    'ReadAloudHighlightPainter',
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

describe('FoliateBridge source imports', () => {
    it('imports no feature service, FlutterChannel, ImageTapService, '
        + 'BookTextReadableFinder or ReadingAidLanguageResolver', () => {
        const source = fs.readFileSync(BRIDGE_SOURCE_PATH, 'utf8');
        const imported = listImportedModuleNames(source);

        const forbiddenFound = imported.filter((name) => FORBIDDEN_MODULES.includes(name));
        expect(forbiddenFound).toEqual([]);
    });
});
