import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { FoliateSectionLaidOutListener } from '../../../../core/foliate/domain/repositories/FoliateSectionLaidOutListener';
import { WideContentShrinkEntity } from '../entities/WideContentShrinkEntity';
import type { WideContentSizeEntity } from '../entities/WideContentSizeEntity';
import type { WideContentDocumentRepository } from '../repositories/WideContentDocumentRepository';
import type { WideContentLayoutListener } from '../repositories/WideContentLayoutListener';

// How far over the page counts as fitting, in px: layouts round.
const OVERFLOW_TOLERANCE_PX = 0.5;

// What shrinks aims this far short of the page, so rounding doesn't leave it over.
const TARGET_FILL = 0.995;

// Shrunk content that fills less of the page than this could be larger.
const LOOSE_FILL = 0.98;

// Borders and pictures of a fixed size don't shrink, so one pass can fall short.
const MAX_PASSES = 4;

// Content still this much longer than the page after every pass is not helped by shrinking.
const HOPELESS_OVERFLOW = 1.05;

/**
 * Shrinks the tables too wide for the page to the page's width: a page is a
 * CSS column, and a table wider than its column would be drawn over the next
 * page. One that fits is left as the book has it.
 *
 * A section is shrunk as soon as it's laid out, before the page the reader
 * goes to is worked out, and again whenever its size changes (a new font size,
 * a turned device, a font that came in late). What is shrunk already keeps its
 * size and is only corrected, as setting every one back first would lay the
 * section out twice each time. What measures as it did after the last time is
 * left alone, or a table that no size makes fit would be worked on forever.
 */
export class WideContentShrinkService
implements FoliateSectionLaidOutListener, WideContentLayoutListener {
    /** How long each piece of content was, and its room, once it was dealt with. */
    private readonly _settledSizes = new WeakMap<Element, WideContentSizeEntity>();

    constructor(
        private readonly _wideContentDocumentRepository: WideContentDocumentRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
    ) {}

    onSectionLaidOut(doc: Document): void {
        // A fixed-layout page is drawn at the size the book gave it.
        if (this._foliateReaderRepository.isFixedLayoutDocument(doc)) {
            return;
        }
        this.onDocumentLayoutChanged(doc);
        this._wideContentDocumentRepository.listenLayout(doc, this);
    }

    /** Shrinks what is too wide in [doc], and has its pages counted again when that changed it. */
    onDocumentLayoutChanged(doc: Document): void {
        if (this._shrinkContents(doc)) {
            this._foliateReaderRepository.relayoutDocument(doc);
        }
    }

    /** Brings every table of [doc] to the size the page has room for; whether any changed. */
    private _shrinkContents(doc: Document): boolean {
        const repository = this._wideContentDocumentRepository;
        const contents = repository.findContents(doc);
        const outdated = contents.filter((content) => repository.isOutdated(content));
        repository.applyRatios(outdated.map((content) => this._buildRestore(content)));

        const unsettled = contents.filter((content) => !this._isSettled(content));
        const ratios = unsettled.map((content) => repository.readRatio(content));
        this._fitContents(unsettled);
        unsettled.forEach((content) => {
            this._settledSizes.set(content, repository.measure(content));
        });
        return outdated.length > 0
            || unsettled.some((content, index) => repository.readRatio(content) !== ratios[index]);
    }

    /** Whether [content] and its room are as long as when it was last dealt with. */
    private _isSettled(content: Element): boolean {
        const settled = this._settledSizes.get(content);
        const { length, available } = this._wideContentDocumentRepository.measure(content);
        return settled !== undefined
            && Math.abs(settled.length - length) <= OVERFLOW_TOLERANCE_PX
            && Math.abs(settled.available - available) <= OVERFLOW_TOLERANCE_PX;
    }

    private _fitContents(contents: readonly Element[]): void {
        let remaining = contents;
        for (let pass = 1; pass <= MAX_PASSES; pass += 1) {
            const shrinks = this._findShrinks(remaining, pass < MAX_PASSES);
            this._wideContentDocumentRepository.applyRatios(shrinks);
            remaining = shrinks.map(({ content }) => content);
        }
        this._restoreHopeless(remaining);
    }

    /** What gives [content] back the size the book has it at. */
    private _buildRestore(content: Element): WideContentShrinkEntity {
        return new WideContentShrinkEntity(content, 1, 0);
    }

    /**
     * What has to change for each of [contents] to fit, measured all before any
     * changes. The last pass makes nothing larger (not [canGrow]), as nothing
     * after it would see that it fits.
     */
    private _findShrinks(
        contents: readonly Element[],
        canGrow: boolean,
    ): WideContentShrinkEntity[] {
        return contents.flatMap((content) => {
            const ratio = this._wideContentDocumentRepository.readRatio(content);
            const size = this._wideContentDocumentRepository.measure(content);
            const next = this._computeRatio(ratio, size, canGrow);
            return next === ratio
                ? []
                : [new WideContentShrinkEntity(content, next, size.available)];
        });
    }

    /** The ratio that brings content of [size], drawn at [ratio] now, to the page's width. */
    private _computeRatio(ratio: number, size: WideContentSizeEntity, canGrow: boolean): number {
        const { length, available } = size;
        if (length <= 0 || available <= 0) {
            return ratio;
        }
        const isTooLong = length > available + OVERFLOW_TOLERANCE_PX;
        const isLoose = canGrow && length < available * LOOSE_FILL;
        return isTooLong || isLoose
            ? Math.min(1, (ratio * available * TARGET_FILL) / length)
            : ratio;
    }

    /**
     * Gives what is still far too wide after every pass (a table of columns of
     * a fixed width, say) its own size back: made small, it would be both
     * unreadable and cut off.
     */
    private _restoreHopeless(contents: readonly Element[]): void {
        const repository = this._wideContentDocumentRepository;
        const hopeless = contents.filter((content) => {
            const { length, available } = repository.measure(content);
            return length > available * HOPELESS_OVERFLOW;
        });
        repository.applyRatios(hopeless.map((content) => this._buildRestore(content)));
    }
}
