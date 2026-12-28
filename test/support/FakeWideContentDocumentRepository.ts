import type { WideContentShrinkEntity } from '@src/features/wide-content/domain/entities/WideContentShrinkEntity';
import { WideContentSizeEntity } from '@src/features/wide-content/domain/entities/WideContentSizeEntity';
import type { WideContentDocumentRepository } from '@src/features/wide-content/domain/repositories/WideContentDocumentRepository';
import type { WideContentLayoutListener } from '@src/features/wide-content/domain/repositories/WideContentLayoutListener';

/** A table of a page that is a number: [scaled] px of it shrink with the ratio, [fixed] px don't. */
export class FakeWideTable {
    readonly element = document.createElement('table');

    ratio = 1;

    isOutdated = false;

    constructor(public scaled: number, public fixed: number = 0) {}
}

/** Tables laid out by arithmetic, on a page [available] px long. */
export class FakeWideContentDocumentRepository implements WideContentDocumentRepository {
    available = 100;

    /** The ratios each `applyRatios` call asked for, but for the calls that asked for none. */
    readonly appliedRatios: number[][] = [];

    /** The room each shrink was told of. */
    readonly appliedAvailable: number[] = [];

    readonly layoutListeners: WideContentLayoutListener[] = [];

    readonly listenTaps = jest.fn();

    readonly readMarkupAsync = jest.fn<Promise<string | null>, [Element]>();

    constructor(readonly tables: FakeWideTable[]) {}

    findContents(): Element[] {
        return this.tables.map(({ element }) => element);
    }

    listenLayout(_doc: Document, listener: WideContentLayoutListener): void {
        this.layoutListeners.push(listener);
    }

    measure(content: Element): WideContentSizeEntity {
        const { scaled, fixed, ratio } = this._find(content);
        return new WideContentSizeEntity(scaled * ratio + fixed, this.available);
    }

    readRatio(content: Element): number {
        return this._find(content).ratio;
    }

    isOutdated(content: Element): boolean {
        return this._find(content).isOutdated;
    }

    applyRatios(shrinks: readonly WideContentShrinkEntity[]): void {
        if (shrinks.length === 0) {
            return;
        }
        this.appliedRatios.push(shrinks.map(({ ratio }) => ratio));
        for (const { content, ratio, available } of shrinks) {
            const table = this._find(content);
            table.ratio = ratio;
            table.isOutdated = false;
            this.appliedAvailable.push(available);
        }
    }

    private _find(content: Element): FakeWideTable {
        return this.tables.find(({ element }) => element === content)!;
    }
}
