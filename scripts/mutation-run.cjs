const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

const {
    countLines, formatMutateSpec, isMutableSource, listFilesInMutateSpec, listUnbackedMutateEntries,
    parseChangedLineRanges,
} = require('./mutate-spec.cjs');
const { gradeMutationReport } = require('./mutation-score.cjs');

const DEFAULT_MIN_SCORE = 80;
// A shard's planned size in lines, and the most shards one run is split into.
const LINES_PER_SHARD = 300;
const MAX_SHARDS = 16;
const SHARD_VALUE = /^([1-9]\d*)\/([1-9]\d*)$/;
const GLOB_CHARACTERS = /[*?[\]{}!]/;
const RANGE_ENTRY = /^(.*):(\d+)(?::\d+)?-(\d+)(?::\d+)?$/;
// Matches `jsonReporter.fileName` in stryker.config.mjs.
const REPORT_RELATIVE_PATH = path.join('reports', 'mutation', 'mutation.json');

/**
 * The line count of a renderer-relative file, or `null` when no file is there.
 *
 * @param {string} rendererDir
 * @param {string} file
 * @returns {number | null}
 */
const lineCountOf = (rendererDir, file) => {
    const filePath = path.join(rendererDir, file);
    return fs.statSync(filePath, { throwIfNoEntry: false })?.isFile()
        ? countLines(fs.readFileSync(filePath, 'utf8'))
        : null;
};

/**
 * Changed line ranges of runtime TypeScript under `src/`, relative to the
 * merge base with `baseRef`. The diff runs against the working tree, not
 * HEAD, so one pass covers commits and uncommitted edits alike and its line
 * numbers are those of the files Stryker will read.
 *
 * @param {string} rendererDir the renderer directory inside a git work tree
 * @param {string} baseRef
 * @returns {Map<string, Array<[number, number]>>} keyed by renderer-relative path
 */
const collectChangedRanges = (rendererDir, baseRef) => {
    const runGit = (args) => execFileSync('git', args, {
        cwd: rendererDir,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    const mergeBase = runGit(['merge-base', baseRef, 'HEAD']).trim();
    const diffText = runGit([
        'diff', '-U0', '--no-color', '--no-ext-diff', '--relative',
        '--src-prefix=a/', '--dst-prefix=b/', mergeBase, '--', 'src',
    ]);
    const rangesByFile = new Map(
        [...parseChangedLineRanges(diffText)].filter(([file]) => isMutableSource(file)),
    );

    // Untracked files are invisible to `git diff`; every line of one is new.
    const untrackedFiles = runGit(['ls-files', '--others', '--exclude-standard', '--', 'src'])
        .split('\n')
        .filter((file) => isMutableSource(file));
    for (const file of untrackedFiles) {
        const lineCount = lineCountOf(rendererDir, file);
        if (lineCount !== null && lineCount > 0) {
            rangesByFile.set(file, [[1, lineCount]]);
        }
    }
    return rangesByFile;
};

/**
 * Reads `--shard <i>/<n>`.
 *
 * @param {string | undefined} value
 * @returns {{ index: number, count: number } | null} `null` when not given
 */
function parseShardOption(value) {
    if (value === undefined) {
        return null;
    }
    const match = SHARD_VALUE.exec(value);
    const index = match === null ? 0 : Number(match[1]);
    const count = match === null ? 0 : Number(match[2]);
    if (index < 1 || index > count) {
        throw new Error(`--shard must be <i>/<n> with 1 <= i <= n, got "${value}"`);
    }
    return { index, count };
}

/**
 * The regular expression a glob entry stands for: `**` crosses folders, `*`
 * and `?` stay inside one.
 *
 * @param {string} glob
 * @returns {RegExp}
 */
function globToRegExp(glob) {
    if (/[[\]{}!]/.test(glob)) {
        throw new Error(`Cannot split a glob that uses []{}! : "${glob}"`);
    }
    const pattern = glob
        .replace(/^\.\//, '')
        .split('**/')
        .map((part) => part
            .split('**')
            .map((piece) => piece
                .replace(/[.+^$()|\\]/g, '\\$&')
                .replace(/\*/g, '[^/]*')
                .replace(/\?/g, '[^/]'))
            .join('.*'))
        .join('(?:.*/)?');
    return new RegExp(`^${pattern}$`);
}

/**
 * The mutable files under `src/` of a renderer directory, as renderer-relative
 * paths.
 *
 * @param {string} rendererDir
 * @returns {string[]}
 */
function listMutableFiles(rendererDir) {
    const found = [];
    const walk = (relativeDir) => {
        const entries = fs.readdirSync(path.join(rendererDir, relativeDir), { withFileTypes: true });
        for (const entry of entries) {
            const relativePath = `${relativeDir}/${entry.name}`;
            if (entry.isDirectory()) {
                walk(relativePath);
            } else if (isMutableSource(relativePath)) {
                found.push(relativePath);
            }
        }
    };
    if (fs.statSync(path.join(rendererDir, 'src'), { throwIfNoEntry: false })?.isDirectory()) {
        walk('src');
    }
    return found.sort();
}

/**
 * The spec with every glob entry replaced by the mutable files it matches.
 *
 * @param {string} spec
 * @param {string} rendererDir
 * @returns {string}
 */
function expandGlobs(spec, rendererDir) {
    const entries = spec.split(',').map((entry) => entry.trim()).filter((entry) => entry !== '');
    const allFiles = entries.some((entry) => GLOB_CHARACTERS.test(entry))
        ? listMutableFiles(rendererDir)
        : [];
    return entries
        .flatMap((entry) => {
            if (!GLOB_CHARACTERS.test(entry)) {
                return [entry];
            }
            const matcher = globToRegExp(entry);
            return allFiles.filter((file) => matcher.test(file));
        })
        .join(',');
}

/**
 * The files a spec names, each with the entries that name it and the number of
 * lines those entries cover (all its lines when one entry names it whole).
 *
 * @param {string} spec a spec with no glob entry
 * @param {string} rendererDir
 * @returns {Array<{ file: string, entries: string[], lines: number }>} by path
 */
function weighSpec(spec, rendererDir) {
    const byFile = new Map();
    for (const raw of spec.split(',')) {
        const entry = raw.trim();
        if (entry !== '') {
            const range = RANGE_ENTRY.exec(entry);
            const file = (range === null ? entry : range[1]).replace(/^\.\//, '');
            const fileLines = lineCountOf(rendererDir, file) ?? 0;
            const slot = byFile.get(file) ?? { file, entries: [], lines: 0, isWhole: false };
            slot.entries.push(entry);
            slot.isWhole = slot.isWhole || range === null;
            slot.lines = slot.isWhole
                ? fileLines
                : slot.lines + Math.min(Number(range[3]), fileLines) - Number(range[2]) + 1;
            byFile.set(file, slot);
        }
    }
    return [...byFile.values()]
        .sort((a, b) => (a.file < b.file ? -1 : 1))
        .map(({ file, entries, lines }) => ({ file, entries, lines }));
}

/**
 * Puts the files, heaviest first (path order among equals), each into the
 * shard with the fewest lines so far (the lowest shard among equals).
 *
 * @param {Array<{ file: string, entries: string[], lines: number }>} weighted
 * @param {number} count
 * @returns {Array<Array<{ file: string, entries: string[], lines: number }>>}
 *   the files of each shard, by path
 */
function assignShards(weighted, count) {
    const shards = Array.from({ length: count }, () => ({ total: 0, files: [] }));
    const heaviestFirst = [...weighted]
        .sort((a, b) => b.lines - a.lines || (a.file < b.file ? -1 : 1));
    for (const item of heaviestFirst) {
        const lightest = shards.reduce((best, shard) => (shard.total < best.total ? shard : best));
        lightest.total += item.lines;
        lightest.files.push(item);
    }
    return shards.map(({ files }) => files.sort((a, b) => (a.file < b.file ? -1 : 1)));
}

const printGradeTable =(rows, minScore) => {
    const fileWidth = Math.max('file'.length, ...rows.map((row) => row.file.length));
    console.log(`\nMutation score per file — total: (killed + timeout) / valid; bar: ${minScore}`);
    console.log(`${'file'.padEnd(fileWidth)}  ${'score'.padStart(6)}  ${'detected/valid'.padStart(14)}  result`);
    for (const row of rows) {
        const score = row.score === null ? 'n/a' : row.score.toFixed(2);
        const result = `${row.passed ? 'pass' : 'FAIL'}${row.score === null ? ' (no mutants)' : ''}`;
        console.log(`${row.file.padEnd(fileWidth)}  ${score.padStart(6)}  ${`${row.detected}/${row.valid}`.padStart(14)}  ${result}`);
    }
};

const gradeRun = (argv, rendererDir, runStryker) => {
    const { values: options } = parseArgs({
        args: argv,
        options: {
            base: { type: 'string', default: 'origin/main' },
            mutate: { type: 'string' },
            min: { type: 'string', default: String(DEFAULT_MIN_SCORE) },
            shard: { type: 'string' },
            plan: { type: 'boolean', default: false },
        },
    });
    const shard = parseShardOption(options.shard);
    if (options.plan && shard !== null) {
        throw new Error('--plan and --shard cannot be combined');
    }
    const minScore = Number(options.min);
    if (options.min.trim() === '' || !Number.isFinite(minScore) || minScore < 0 || minScore > 100) {
        throw new Error(`--min must be a number from 0 to 100, got "${options.min}"`);
    }

    let mutateSpec;
    if (options.mutate === undefined) {
        const rangesByFile = collectChangedRanges(rendererDir, options.base);
        if (rangesByFile.size === 0 && !options.plan) {
            console.log(`No changed lines in src/**/*.ts since ${options.base}; nothing to mutate.`);
            return 0;
        }
        mutateSpec = formatMutateSpec(rangesByFile);
    } else {
        const unbacked = listUnbackedMutateEntries(
            options.mutate,
            (file) => lineCountOf(rendererDir, file),
        );
        if (unbacked.length > 0) {
            console.error(`--mutate names no source under ${rendererDir}: ${unbacked.join(', ')}`);
            return 2;
        }
        mutateSpec = options.mutate;
    }

    if (options.plan || shard !== null) {
        const weighted = weighSpec(expandGlobs(mutateSpec, rendererDir), rendererDir);
        if (options.plan) {
            const lines = weighted.reduce((sum, item) => sum + item.lines, 0);
            const shards = Math.min(MAX_SHARDS, Math.ceil(lines / LINES_PER_SHARD));
            console.log(JSON.stringify({ shards, files: weighted.length, lines }));
            return 0;
        }
        const mine = assignShards(weighted, shard.count)[shard.index - 1];
        if (mine.length === 0) {
            console.log(`Shard ${shard.index}/${shard.count} has no files; nothing to mutate.`);
            return 0;
        }
        mutateSpec = mine.flatMap((item) => item.entries).join(',');
        const lines = mine.reduce((sum, item) => sum + item.lines, 0);
        console.log(`Shard ${shard.index}/${shard.count}: ${mine.length} files, ${lines} lines`);
    }
    const requestedFiles = listFilesInMutateSpec(mutateSpec);

    // A run that dies before writing its report must not be graded on the
    // previous run's file.
    const reportPath = path.join(rendererDir, REPORT_RELATIVE_PATH);
    fs.rmSync(reportPath, { force: true });
    console.log(`Mutating: ${mutateSpec}`);
    const strykerStatus = runStryker(mutateSpec);
    if (strykerStatus !== 0) {
        console.error(`Stryker exited with status ${strykerStatus}; no score to grade.`);
        return 2;
    }

    const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    const rows = gradeMutationReport(report, requestedFiles, minScore);
    if (rows.length === 0) {
        console.error(`No file matched ${mutateSpec}; nothing was graded.`);
        return 2;
    }
    printGradeTable(rows, minScore);

    const failing = rows.filter((row) => !row.passed);
    if (failing.length > 0) {
        console.error(`\n${failing.length} file(s) below ${minScore}: ${failing.map((row) => row.file).join(', ')}`);
        return 1;
    }
    return 0;
};

/**
 * Runs the mutation run and maps its outcome to the process exit code.
 *
 * @param {string[]} argv the CLI arguments after the script path
 * @param {{ rendererDir: string, runStryker: (mutateSpec: string) => number }} context
 *   `runStryker` runs Stryker on the spec and returns its exit status
 * @returns {number} 0: every file passes, or nothing changed · 1: a file is
 *   below the bar · 2: nothing was graded
 */
const runMutation = (argv, { rendererDir, runStryker }) => {
    // Any throw (bad flag, unknown ref, unreadable report) means nothing was
    // graded, which must not read as exit 1's "below the bar".
    try {
        return gradeRun(argv, rendererDir, runStryker);
    } catch (error) {
        console.error(error);
        return 2;
    }
};

module.exports = { collectChangedRanges, runMutation };
