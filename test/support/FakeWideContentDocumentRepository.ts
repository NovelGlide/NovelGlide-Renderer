import type { Overlayer } from '@foliate/overlayer.js';

import { WideContentKindEnum } from '@src/features/wide-content/domain/entities/WideContentKindEnum';
import type { WideContentOpenLabelsEntity } from '@src/features/wide-content/domain/entities/WideContentOpenLabelsEntity';
import type { WideContentShrinkEntity } from '@src/features/wide-content/domain/entities/WideContentShrinkEntity';
import { WideContentSizeEntity } from '@src/features/wide-content/domain/entities/WideContentSizeEntity';
import type { WideContentDocumentRepository } from '@src/features/wide-content/domain/repositories/WideContentDocumentRepository';
import type { WideContentLayoutListener } from '@src/features/wide-content/domain/repositories/WideContentLayoutListener';

/**
 * A table of a page that is a number: [scaled] px of it shrink with the ratio,
 * [fixed] px don't. The book makes it [declared] px wide, which narrowing undoes.
 * At its own size it follows the text around it, unless it has a size of its own
 * in px (not [followsText]); shrunk, it keeps the size worked out from the text then.
 */
export class FakeWideTable {
    readonly element = document.createElement('table');

    kind = WideContentKindEnum.Table;

    ratio = 1;

    isLimited = false;

    isOutdated = false;

    followsText = true;

    /** The size of the text around it now, and when the sizes it's shrunk from were read. */
    textSize = 1;

    readTextSize = 1;

    get textScale(): number {
        return this.ratio === 1 ? 1 : this.textSize / this.readTextSize;
    }

    /** How long it is, but for what the book declares. */
    get contentLength(): number {
        const textSize = this.ratio === 1 ? this.textSize : this.readTextSize;
        return this.scaled * (this.followsText ? textSize : 1) * this.ratio + this.fixed;
    }

    /** The text around it is [size] times as large as when the section was laid out. */
    setTextSize(size: number): void {
        this.textSize = size;
        this.isOutdated = this.isLimited && size !== this.readTextSize;
    }

    constructor(
        public scaled: number,
        public fixed: number = 0,
        public declared: number = 0,
    ) {}
}

/** Tables laid out by arithmetic, on a page [available] px long. */
export class FakeWideContentDocumentRepository implements WideContentDocumentRepository {
    available = 100;

    /** How long a whole line is; as long as the room there is unless a test says otherwise. */
    lineLength: number | null = null;

    /** The formulas each `rebaseRatios` call was given, but for the calls that got none. */
    readonly rebasedFormulas: Element[][] = [];

    /** The ratios each `applyRatios` call asked for, but for the calls that asked for none. */
    readonly appliedRatios: number[][] = [];

    /** The room each shrink was told of. */
    readonly appliedAvailable: number[] = [];

    readonly restoredTables: FakeWideTable[] = [];

    readonly layoutListeners: WideContentLayoutListener[] = [];

    readonly listenTaps = jest.fn();

    readonly drawBadges = jest.fn<void, [Document, Overlayer, WideContentOpenLabelsEntity | null]>();

    readonly readMarkupAsync = jest.fn<Promise<string | null>, [Element]>();

    constructor(readonly tables: FakeWideTable[]) {}

    findContents(): Element[] {
        return this.tables.map(({ element }) => element);
    }

    readKind(content: Element): WideContentKindEnum {
        return this._find(content).kind;
    }

    listenLayout(_doc: Document, listener: WideContentLayoutListener): void {
        this.layoutListeners.push(listener);
    }

    measure(content: Element): WideContentSizeEntity {
        const {
            contentLength, declared, isLimited,
        } = this._find(content);
        const width = isLimited ? Math.min(declared, this.available) : declared;
        return new WideContentSizeEntity(
            Math.max(width, contentLength),
            this.available,
            this.lineLength ?? this.available,
        );
    }

    readRatio(content: Element): number {
        return this._find(content).ratio;
    }

    isLimited(content: Element): boolean {
        return this._find(content).isLimited;
    }

    isOutdated(content: Element): boolean {
        return this._find(content).isOutdated;
    }

    readTextScale(content: Element): number {
        return this._find(content).textScale;
    }

    rebaseRatios(formulas: readonly Element[]): void {
        if (formulas.length > 0) {
            this.rebasedFormulas.push([...formulas]);
        }
        for (const formula of formulas.map((content) => this._find(content))) {
            const isRead = formula.isOutdated && formula.ratio !== 1;
            formula.ratio /= isRead ? formula.textScale : 1;
            formula.readTextSize = formula.textSize;
            formula.isOutdated = false;
        }
    }

    applyRatios(shrinks: readonly WideContentShrinkEntity[]): void {
        if (shrinks.length === 0) {
            return;
        }
        this.appliedRatios.push(shrinks.map(({ ratio }) => ratio));
        for (const { content, ratio, available } of shrinks) {
            const table = this._find(content);
            if (!table.isLimited || (table.ratio === 1 && ratio !== 1)) {
                table.readTextSize = table.textSize;
            }
            table.ratio = ratio;
            table.isLimited = true;
            table.isOutdated = table.textSize !== table.readTextSize;
            this.appliedAvailable.push(available);
        }
    }

    restore(contents: readonly Element[]): void {
        for (const content of contents) {
            const table = this._find(content);
            table.ratio = 1;
            table.isLimited = false;
            table.isOutdated = false;
            this.restoredTables.push(table);
        }
    }

    private _find(content: Element): FakeWideTable {
        return this.tables.find(({ element }) => element === content)!;
    }
}
