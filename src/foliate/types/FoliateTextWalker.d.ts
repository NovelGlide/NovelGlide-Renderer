declare module '@foliate/text-walker.js' {
    export function textWalker(
        doc: Document,
        callback: (
            strs: string[],
            makeRange: (si: number, so: number, ei: number, eo: number) => Range,
        ) => Generator,
        acceptNode?: (node: Node) => number,
    ): Generator;
}
