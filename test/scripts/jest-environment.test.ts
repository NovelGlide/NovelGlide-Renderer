import * as fs from 'fs';
import * as path from 'path';

// jest.config.js gives every suite jsdom. A suite that picks its own
// environment through a leading `@jest-environment` docblock escapes the
// wrapper Stryker puts around the configured one, reports no per-test
// coverage, and aborts the mutation dry run (stryker.config.mjs,
// `coverageAnalysis: 'perTest'`).

const TEST_ROOT = path.join(__dirname, '..');

function listTestFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                return listTestFiles(full);
            }
            return entry.name.endsWith('.test.ts') ? [full] : [];
        });
}

function readLeadingDocblockOf(source: string): string {
    return /^\s*\/\*\*[\s\S]*?\*\//.exec(source)?.[0] ?? '';
}

describe('test environment', () => {
    it('is set by jest.config.js alone: no suite names one in a docblock', () => {
        const files = listTestFiles(TEST_ROOT);
        expect(files.length).toBeGreaterThan(0);

        const offenders = files
            .filter((file) => /@jest-environment\b/.test(readLeadingDocblockOf(fs.readFileSync(file, 'utf8'))))
            .map((file) => path.relative(TEST_ROOT, file));

        expect(offenders).toEqual([]);
    });
});
