import type { FormulaDrawingEntity } from '../../domain/entities/FormulaDrawingEntity';
import type { FormulaRenderingRepository } from '../../domain/repositories/FormulaRenderingRepository';
import type { FormulaDrawReplyDto } from '../data_transfer_objects/FormulaDrawReplyDto';
import { FormulaDrawRequestDto } from '../data_transfer_objects/FormulaDrawRequestDto';
import type { FormulaPendingDraw } from '../../types/FormulaPendingDraw';

/** The worker's script, beside `index.html` on the reader server. */
const WORKER_PATH = 'formula/worker.js';

/**
 * Has MathJax draw in a worker, so a chapter full of formulas preloads while
 * the reader keeps turning pages. The worker starts with the first formula,
 * so a book without any never loads MathJax.
 */
export class FormulaRenderingRepositoryImpl implements FormulaRenderingRepository {
    private _worker: Worker | null = null;
    private _lastRequestId: number = 0;
    private readonly _pendingDraws: Map<number, FormulaPendingDraw> = new Map();

    drawAsync(sources: readonly string[]): Promise<(FormulaDrawingEntity | null)[]> {
        return new Promise((resolve, reject) => {
            this._worker ??= this._startWorker();
            this._lastRequestId += 1;
            this._pendingDraws.set(this._lastRequestId, { resolve, reject });
            this._worker.postMessage(new FormulaDrawRequestDto(this._lastRequestId, sources));
        });
    }

    private _startWorker(): Worker {
        const worker = new Worker(WORKER_PATH);
        worker.addEventListener('message', (event: MessageEvent<FormulaDrawReplyDto>) => {
            const { id, drawings } = event.data;
            this._pendingDraws.get(id)?.resolve([...drawings]);
            this._pendingDraws.delete(id);
        });
        worker.addEventListener('error', (event: ErrorEvent) => this._stopWorker(event.message));
        return worker;
    }

    /** Fails every request the worker has left. The next one starts a new worker. */
    private _stopWorker(message: string): void {
        this._worker?.terminate();
        this._worker = null;
        const draws = [...this._pendingDraws.values()];
        this._pendingDraws.clear();
        for (const { reject } of draws) {
            reject(new Error(`The formula worker failed: ${message}`));
        }
    }
}
