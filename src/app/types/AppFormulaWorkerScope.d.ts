/**
 * What the formula worker uses of its global scope. TypeScript's own worker
 * types can't be loaded beside those of a page.
 */
export interface AppFormulaWorkerScope {
    importScripts(path: string): void;
    postMessage(message: unknown): void;
    addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
}
