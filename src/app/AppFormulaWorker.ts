import { FormulaMathJaxDataSource } from '../features/formula/data/data_sources/FormulaMathJaxDataSource';
import { FormulaDrawReplyDto } from '../features/formula/data/data_transfer_objects/FormulaDrawReplyDto';
import type { FormulaDrawRequestDto } from '../features/formula/data/data_transfer_objects/FormulaDrawRequestDto';
import fontFiles from './formula-font-files.json';
import type { AppFormulaWorkerScope } from './types/AppFormulaWorkerScope';

/** The folder of the font's files, beside the worker's script. */
const FONT_FOLDER = 'fonts';

/**
 * The formula worker: a script of its own, with no part of the page in it.
 * Draws the formulas each request names and replies once with all of them.
 */
export class AppFormulaWorker {
    constructor(private readonly _scope: AppFormulaWorkerScope) {}

    start(): void {
        const formulaMathJaxDataSource = new FormulaMathJaxDataSource(
            (path) => this._scope.importScripts(path),
            FONT_FOLDER,
            new Set(fontFiles),
        );
        Reflect.set(this._scope, 'MathJax', formulaMathJaxDataSource.buildGlobal());
        this._scope.addEventListener('message', (event: MessageEvent<FormulaDrawRequestDto>) => {
            const { id, sources } = event.data;
            this._scope.postMessage(new FormulaDrawReplyDto(
                id,
                sources,
                sources.map((source) => formulaMathJaxDataSource.drawFormula(source)),
            ));
        });
    }
}
