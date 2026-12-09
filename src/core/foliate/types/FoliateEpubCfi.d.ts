declare module '@foliate/epubcfi.js' {
    export const isCFI: RegExp;
    export function joinIndir(...cfis: string[]): string;
    export function fromRange(range: Range): string;
    export function toRange(doc: Document, parts: unknown): Range;
    export function parse(cfi: string): unknown;

    export namespace fake {
        function fromIndex(index: number): string;
        function toIndex(part: unknown): number;
    }
}
