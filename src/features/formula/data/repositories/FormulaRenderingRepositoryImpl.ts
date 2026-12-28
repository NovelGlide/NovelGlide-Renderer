import type { FormulaDrawingEntity } from '../../domain/entities/FormulaDrawingEntity';
import { FormulaPendingDrawEntity } from '../../domain/entities/FormulaPendingDrawEntity';
import type { FormulaRenderingRepository } from '../../domain/repositories/FormulaRenderingRepository';
import type { FormulaDrawReplyDto } from '../data_transfer_objects/FormulaDrawReplyDto';
import { FormulaDrawRequestDto } from '../data_transfer_objects/FormulaDrawRequestDto';

/** The worker's script, beside `index.html` on the reader server. */
const WORKER_PATH = 'formula/worker.js';

/** How many formulas the worker answers at once, so a slow chapter keeps what is drawn. */
const BATCH_SIZE = 25;

/** How long a chapter waits, in milliseconds. The host gives a book 20 seconds to open. */
const DRAW_TIMEOUT = 10000;

/**
 * Has MathJax draw in a worker, so a chapter full of formulas preloads while
 * the reader keeps turning pages. The worker starts with the first formula,
 * so a book without any never loads MathJax.
 */
export class FormulaRenderingRepositoryImpl implements FormulaRenderingRepository {
    private _worker: Worker | null = null;
    private _lastRequestId: number = 0;

    /** The draw each request without an answer belongs to. */
    private readonly _pendingDrawsById: Map<number, FormulaPendingDrawEntity> = new Map();

    async drawAsync(
        sources: readonly string[],
    ): Promise<ReadonlyMap<string, FormulaDrawingEntity | null>> {
        const worker = this._worker ?? this._startWorker();
        this._worker = worker;
        let timer: number | undefined;
        const drawings = await new Promise<ReadonlyMap<string, FormulaDrawingEntity | null>>(
            (resolve) => {
                timer = window.setTimeout(() => this._stopWorker('it took too long'), DRAW_TIMEOUT);
                const draw = new FormulaPendingDrawEntity(sources, resolve);
                for (let start = 0; start < sources.length; start += BATCH_SIZE) {
                    this._lastRequestId += 1;
                    this._pendingDrawsById.set(this._lastRequestId, draw);
                    worker.postMessage(new FormulaDrawRequestDto(
                        this._lastRequestId, sources.slice(start, start + BATCH_SIZE),
                    ));
                }
            },
        );
        window.clearTimeout(timer);
        return drawings;
    }

    private _startWorker(): Worker {
        const worker = new Worker(WORKER_PATH);
        worker.addEventListener('message', (event: MessageEvent<FormulaDrawReplyDto>) => this._takeReply(event.data));
        worker.addEventListener('error', (event: ErrorEvent) => this._stopWorker(event.message));
        return worker;
    }

    private _takeReply({ id, sources, drawings }: FormulaDrawReplyDto): void {
        const draw = this._pendingDrawsById.get(id);
        if (draw === undefined) {
            return;
        }
        this._pendingDrawsById.delete(id);
        sources.forEach((source, index) => draw.drawingsBySource.set(source, drawings[index]));
        if (draw.drawingsBySource.size === draw.sources.length) {
            draw.finish(draw.drawingsBySource);
        }
    }

    /** Ends every draw with what it has so far. The next one starts a new worker. */
    private _stopWorker(reason: string): void {
        console.error(`[Formula] the worker stopped: ${reason}`);
        this._worker?.terminate();
        this._worker = null;
        const draws = new Set(this._pendingDrawsById.values());
        this._pendingDrawsById.clear();
        draws.forEach((draw) => draw.finish(draw.drawingsBySource));
    }
}
