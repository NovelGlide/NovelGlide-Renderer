// `git diff -U0` hunk header: `@@ -<old>[,<count>] +<new>[,<count>] @@`. An
// omitted count means one line.
const HUNK_HEADER = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/;

// Characters that make a Stryker `--mutate` entry a glob rather than a path.
const GLOB_CHARACTERS = /[*?[\]{}!]/;

// Stryker's range suffix on a `--mutate` entry: `:<line>-<line>`, optionally
// with columns (`:<line>:<col>-<line>:<col>`). Captures the start and end line.
const RANGE_SUFFIX = /:(\d+)(?::\d+)?-(\d+)(?::\d+)?$/;

/**
 * The new-side line range a hunk header covers, or `null` for a pure deletion
 * (new-side count 0), which leaves no line in the current file.
 *
 * @param {string} header
 * @returns {[number, number] | null}
 */
function parseHunkNewRange(header) {
    const hunk = HUNK_HEADER.exec(header);
    if (hunk === null) {
        throw new Error(`Malformed hunk header: ${header}`);
    }
    const start = Number(hunk[1]);
    const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
    return count === 0 ? null : [start, start + count - 1];
}

/**
 * Line ranges each file gained or changed, from `git diff -U0` output run
 * with `--dst-prefix=b/`. Keyed by the post-image path; each range is an
 * inclusive `[start, end]` in that file's current line numbers.
 *
 * @param {string} diffText
 * @returns {Map<string, Array<[number, number]>>}
 */
function parseChangedLineRanges(diffText) {
    const rangesByFile = new Map();
    let currentFile = null;
    let inFileHeader = false;

    for (const line of diffText.split('\n')) {
        if (line.startsWith('diff --git ')) {
            inFileHeader = true;
            currentFile = null;
        } else if (inFileHeader && line.startsWith('+++ ')) {
            // `+++ /dev/null` is a deleted file: it has no lines left to mutate.
            currentFile = line.startsWith('+++ b/') ? line.slice('+++ b/'.length) : null;
        } else if (line.startsWith('@@ ')) {
            inFileHeader = false;
            const range = currentFile === null ? null : parseHunkNewRange(line);
            if (range !== null) {
                rangesByFile.set(currentFile, [...(rangesByFile.get(currentFile) ?? []), range]);
            }
        }
    }
    return rangesByFile;
}

/**
 * Whether a renderer-relative path is runtime TypeScript under `src/`.
 * Declaration files carry no runtime code, so they yield no mutants.
 *
 * @param {string} filePath
 * @returns {boolean}
 */
function isMutableSource(filePath) {
    return filePath.startsWith('src/') && filePath.endsWith('.ts') && !filePath.endsWith('.d.ts');
}

/**
 * One Stryker `--mutate` argument naming every range, as
 * `file:start-end,file:start-end,…`, ordered by file then start line.
 *
 * @param {Map<string, Array<[number, number]>>} rangesByFile
 * @returns {string}
 */
function formatMutateSpec(rangesByFile) {
    return [...rangesByFile.keys()]
        .sort()
        .flatMap((file) => [...rangesByFile.get(file)]
            .sort((a, b) => a[0] - b[0])
            .map(([start, end]) => `${file}:${start}-${end}`))
        .join(',');
}

/**
 * The number of lines in a file's text; a final newline ends the last line
 * rather than starting another.
 *
 * @param {string} text
 * @returns {number}
 */
function countLines(text) {
    if (text === '') {
        return 0;
    }
    return text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
}

/**
 * Whether a `--mutate` entry is a glob rather than a path.
 *
 * @param {string} entry
 * @returns {boolean}
 */
function isGlobEntry(entry) {
    return GLOB_CHARACTERS.test(entry);
}

/**
 * The entries of a `--mutate` argument: comma-separated, trimmed, empty ones
 * dropped.
 *
 * @param {string} spec
 * @returns {string[]}
 */
function splitMutateSpec(spec) {
    return spec
        .split(',')
        .map((entry) => entry.trim())
        .filter((entry) => entry !== '');
}

/**
 * The plain-path entries of a `--mutate` argument, each split into its file
 * (leading `./` dropped) and the first and last line of its range, if it has
 * one. Glob entries are left out: which files they match is for the caller to
 * resolve.
 *
 * @param {string} spec
 * @returns {Array<{ entry: string, file: string, startLine: number | null, endLine: number | null }>}
 */
function parseMutateEntries(spec) {
    return splitMutateSpec(spec)
        .filter((entry) => !isGlobEntry(entry))
        .map((entry) => {
            const range = RANGE_SUFFIX.exec(entry);
            return {
                entry,
                file: (range === null ? entry : entry.slice(0, range.index)).replace(/^\.\//, ''),
                startLine: range === null ? null : Number(range[1]),
                endLine: range === null ? null : Number(range[2]),
            };
        });
}

/**
 * The plain file paths a `--mutate` argument names, ranges stripped and
 * globs left out.
 *
 * @param {string} spec
 * @returns {string[]}
 */
function listFilesInMutateSpec(spec) {
    return [...new Set(parseMutateEntries(spec).map(({ file }) => file))].sort();
}

/**
 * The plain-path entries of a `--mutate` argument with no source behind them:
 * the path names no file, or the range starts past the file's last line.
 *
 * @param {string} spec
 * @param {(file: string) => number | null} lineCountOf line count of a
 *   renderer-relative file, or `null` when no file is there
 * @returns {string[]} the offending entries, as written
 */
function listUnbackedMutateEntries(spec, lineCountOf) {
    return parseMutateEntries(spec)
        .filter(({ file, startLine }) => {
            const lineCount = lineCountOf(file);
            return lineCount === null || (startLine !== null && startLine > lineCount);
        })
        .map(({ entry }) => entry);
}

module.exports = {
    parseChangedLineRanges,
    isMutableSource,
    formatMutateSpec,
    countLines,
    listFilesInMutateSpec,
    listUnbackedMutateEntries,
    isGlobEntry,
    parseMutateEntries,
    splitMutateSpec,
};
