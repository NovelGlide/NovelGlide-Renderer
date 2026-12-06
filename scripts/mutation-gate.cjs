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

const printGradeTable = (rows, minScore) => {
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
        },
    });
    const minScore = Number(options.min);
    if (options.min.trim() === '' || !Number.isFinite(minScore) || minScore < 0 || minScore > 100) {
        throw new Error(`--min must be a number from 0 to 100, got "${options.min}"`);
    }

    let mutateSpec;
    let requestedFiles;
    if (options.mutate === undefined) {
        const rangesByFile = collectChangedRanges(rendererDir, options.base);
        if (rangesByFile.size === 0) {
            console.log(`No changed lines in src/**/*.ts since ${options.base}; nothing to mutate.`);
            return 0;
        }
        mutateSpec = formatMutateSpec(rangesByFile);
        requestedFiles = [...rangesByFile.keys()];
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
        requestedFiles = listFilesInMutateSpec(mutateSpec);
    }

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
 * Runs the gate and maps its outcome to the process exit code.
 *
 * @param {string[]} argv the CLI arguments after the script path
 * @param {{ rendererDir: string, runStryker: (mutateSpec: string) => number }} context
 *   `runStryker` runs Stryker on the spec and returns its exit status
 * @returns {number} 0: every file passes, or nothing changed · 1: a file is
 *   below the bar · 2: nothing was graded
 */
const runGate = (argv, { rendererDir, runStryker }) => {
    // Any throw (bad flag, unknown ref, unreadable report) means nothing was
    // graded, which must not read as exit 1's "below the bar".
    try {
        return gradeRun(argv, rendererDir, runStryker);
    } catch (error) {
        console.error(error);
        return 2;
    }
};

module.exports = { collectChangedRanges, runGate };
