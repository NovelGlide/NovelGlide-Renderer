import * as fs from 'fs';

import { resolveRepoPath } from './RepoPath';

interface BridgeEnumFixture {
    codes: string[];
    neverSent: string[];
}

interface BridgeCodesFixture {
    enums: Record<string, BridgeEnumFixture>;
}

export interface BridgeEnumCodes {
    /** The codes the host puts on the bridge for this enum. */
    sent: string[];
    /** Codes the host's converter owns but it never sends. */
    neverSent: string[];
}

// The shared list of the enum codes that cross the bridge. The consumer's suite
// pins its converters to the same file, so a code the renderer does
// not handle, or a typo on either side, fails one of the two suites.
const fixturePath = resolveRepoPath('test/fixtures/reader_bridge_codes/codes.json');
const fixture: BridgeCodesFixture = JSON.parse(fs.readFileSync(fixturePath, 'utf-8'));

/**
 * The bridge codes of the Dart enum named [enumName]. Throws when the fixture
 * does not list it, so a renamed key fails the suite instead of running it
 * over no codes.
 */
export function readBridgeCodesOf(enumName: string): BridgeEnumCodes {
    const entry = fixture.enums[enumName];
    if (!entry) {
        throw new Error(`${fixturePath} lists no enum named ${enumName}`);
    }

    const sent = entry.codes.filter((code) => !entry.neverSent.includes(code));
    if (sent.length === 0) {
        throw new Error(`${fixturePath} lists no code the app sends for ${enumName}`);
    }
    return { sent, neverSent: entry.neverSent };
}
