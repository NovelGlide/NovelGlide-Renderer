declare module '@foliate/progress.js' {
    export class TOCProgress {
        init(opts: import('./FoliateTocProgressOptions').FoliateTocProgressOptions): Promise<void>;

        getProgress(index: number, range?: Range): import('./FoliateBook').FoliateTocItem | null;

        ids: string[];

        map: Map<string, unknown>;
    }
}
