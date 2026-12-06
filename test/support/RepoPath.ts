import * as fs from 'fs';
import * as path from 'path';

// The repository root is the first directory above this file that holds the
// package manifest.
const REPO_ROOT_MARKER = 'package.json';

/**
 * Absolute path of a file under the repository root, found by walking up from
 * this file instead of counting `../` hops. StrykerJS runs the suite from a
 * copy of this repository nested two levels deeper (`.stryker-tmp/sandbox-*`),
 * where a fixed hop count resolves inside the sandbox.
 *
 * Throws when the root or the file is missing, so a test that depends on a
 * repository file fails instead of skipping.
 */
export function resolveRepoPath(relativePath: string): string {
    let dir = __dirname;
    while (!fs.existsSync(path.join(dir, REPO_ROOT_MARKER))) {
        const parent = path.dirname(dir);
        if (parent === dir) {
            throw new Error(`No ${REPO_ROOT_MARKER} above ${__dirname}; cannot locate the repository root`);
        }
        dir = parent;
    }

    const resolved = path.join(dir, relativePath);
    if (!fs.existsSync(resolved)) {
        throw new Error(`Repository file not found: ${resolved}`);
    }
    return resolved;
}
