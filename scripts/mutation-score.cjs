/**
 * @typedef {object} FileGrade
 * @property {string} file renderer-relative path
 * @property {number} detected killed + timeout
 * @property {number} valid detected + survived + no coverage
 * @property {number | null} score 0–100, or `null` when there is no valid mutant
 * @property {boolean} passed
 */

/**
 * Each file's total mutation score from a Stryker `mutation.json` report,
 * graded against a threshold.
 *
 * The score is Stryker's "total", not "covered": detected (killed + timeout)
 * over valid mutants, where valid also counts survivors and mutants no test
 * reached. Compile errors, runtime errors and ignored mutants are not valid.
 *
 * The report cannot tell a file whose ranges hold no mutable code from a path
 * with no file behind it: both are absent. Callers pass only files confirmed
 * to exist, so an absent requested file is the former; it is listed with a
 * `null` score and passes.
 *
 * @param {{ files: Record<string, { mutants: Array<{ status: string }> }> }} report
 * @param {string[]} requestedFiles renderer-relative paths the run was asked to
 *   mutate, each confirmed to exist
 * @param {number} threshold minimum passing score, 0–100
 * @returns {FileGrade[]}
 */
function gradeMutationReport(report, requestedFiles, threshold) {
    const files = new Set([...Object.keys(report.files), ...requestedFiles]);
    return [...files].sort().map((file) => {
        let detected = 0;
        let valid = 0;
        for (const mutant of report.files[file]?.mutants ?? []) {
            switch (mutant.status) {
            case 'Killed':
            case 'Timeout':
                detected += 1;
                valid += 1;
                break;
            case 'Survived':
            case 'NoCoverage':
                valid += 1;
                break;
            case 'CompileError':
            case 'RuntimeError':
            case 'Ignored':
                break;
            case 'Pending':
                throw new Error(`${file}: mutant ${mutant.id} is still Pending — the report is from an unfinished run`);
            default:
                throw new Error(`${file}: unknown mutant status "${mutant.status}"`);
            }
        }
        // Integer comparison, so a score of exactly the threshold never loses
        // to floating-point rounding.
        const passed = valid === 0 || detected * 100 >= threshold * valid;
        return {
            file, detected, valid, score: valid === 0 ? null : (detected / valid) * 100, passed,
        };
    });
}

module.exports = { gradeMutationReport };
