import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { FoliateSectionLaidOutListener } from '../../../../core/foliate/domain/repositories/FoliateSectionLaidOutListener';
import { WideContentKindEnum } from '../entities/WideContentKindEnum';
import { WideContentMeasureEntity } from '../entities/WideContentMeasureEntity';
import type { WideContentOpenLabelsEntity } from '../entities/WideContentOpenLabelsEntity';
import { WideContentShrinkEntity } from '../entities/WideContentShrinkEntity';
import type { WideContentSizeEntity } from '../entities/WideContentSizeEntity';
import type { WideContentDocumentRepository } from '../repositories/WideContentDocumentRepository';
import type { WideContentHostRepository } from '../repositories/WideContentHostRepository';
import type { WideContentLayoutListener } from '../repositories/WideContentLayoutListener';

// How far over the page counts as fitting, in px: layouts round.
const OVERFLOW_TOLERANCE_PX = 0.5;

// What shrinks aims this far short of the page, so rounding doesn't leave it over.
const TARGET_FILL = 0.995;

// Shrunk content that fills less of the page than this could be larger.
const LOOSE_FILL = 0.98;

// The first pass narrows. Borders and pictures of a fixed size don't shrink, so
// one more can fall short.
const MAX_PASSES = 5;

// Content still this much longer than the page after every pass is not helped by shrinking.
const HOPELESS_OVERFLOW = 1.05;

/**
 * Brings the tables and formulas too wide for the page to the page's width: a
 * page is a CSS column, and what is wider than its column would be drawn over
 * the next page. One that fits is left as the book has it. A table that the book
 * makes wider than its text needs is only held to the page; what is still too wide then is
 * drawn smaller.
 *
 * A section is shrunk as soon as it's laid out, before the page the reader
 * goes to is worked out, and again whenever its size changes (a new font size,
 * a turned device, a font that came in late). What is shrunk already keeps its
 * size and is only corrected, as setting every one back first would lay the
 * section out twice each time. Only another text style around it, or another
 * room for it, starts it over from the size the book has. A formula that fills a
 * whole line and would be longer at that size goes on from the one it's drawn at even
 * then, as all of it shrinks by one ratio. What measures as it did after the last time
 * is left alone, or a table that no size makes fit would be worked on forever.
 *
 * All that lays the section out several times, too slow for a slider that is
 * dragged. Until the layout settles, what is shrunk or too wide only gets the
 * size its last measures ask for, each time the style or the size changes.
 *
 * What is shrunk opens on a tap (`WideContentTapService`), and gets a badge at its
 * corner that says so.
 */
export class WideContentShrinkService
implements FoliateSectionLaidOutListener, WideContentLayoutListener {
    /** How long each piece of content was, and its room, once it was dealt with. */
    private readonly _settledSizes = new WeakMap<Element, WideContentSizeEntity>();

    /** What each piece of content was measured at before its last shrink. */
    private readonly _previousMeasures = new WeakMap<Element, WideContentMeasureEntity>();

    /** What a screen reader calls the badges. The host sends it before it opens the book. */
    private _openLabels: WideContentOpenLabelsEntity | null = null;

    constructor(
        private readonly _wideContentDocumentRepository: WideContentDocumentRepository,
        private readonly _wideContentHostRepository: WideContentHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
    ) {
        this._wideContentHostRepository.listenOpenLabels((labels) => {
            this._openLabels = labels;
        });
    }

    onSectionLaidOut(doc: Document): void {
        // A fixed-layout page is drawn at the size the book gave it.
        if (this._foliateReaderRepository.isFixedLayoutDocument(doc)) {
            return;
        }
        this._fitDocument(doc);
        this._wideContentDocumentRepository.listenLayout(doc, this);
    }

    onDocumentLayoutChanged(doc: Document): void {
        this._fitDocument(doc);
    }

    /** The layout settled: what was only adjusted meanwhile is shrunk from the book's sizes. */
    handleLayoutSettled(): void {
        for (const { doc } of this._foliateReaderRepository.getAllLoadedContents()) {
            if (!this._foliateReaderRepository.isFixedLayoutDocument(doc)) {
                this._fitDocument(doc);
            }
        }
    }

    /**
     * Shrinks what is too wide in [doc], and has its pages counted again when that
     * changed it. Until the layout settles, the badges only move with it.
     */
    private _fitDocument(doc: Document): void {
        const { isLayoutSettling } = this._foliateReaderRepository;
        const isChanged = isLayoutSettling
            ? this._adjustContents(doc)
            : this._shrinkContents(doc);
        if (isChanged) {
            this._foliateReaderRepository.relayoutDocument(doc);
        }
        if (!isLayoutSettling) {
            this._drawBadges(doc);
        }
    }

    /** Marks what a tap opens in [doc]. */
    private _drawBadges(doc: Document): void {
        const overlayer = this._foliateReaderRepository.getAllLoadedContents()
            .find((loaded) => loaded.doc === doc)?.overlayer;
        // A section just laid out gets its overlayer only after this; `listenLayout`
        // tells of its layout once more then.
        if (overlayer !== undefined) {
            this._wideContentDocumentRepository.drawBadges(doc, overlayer, this._openLabels);
        }
    }

    /**
     * Brings the content of [doc] near the size it has room for: what is held to the
     * page anew comes first, then every piece is measured and those that need it
     * are shrunk. Whether any changed.
     */
    private _adjustContents(doc: Document): boolean {
        const repository = this._wideContentDocumentRepository;
        const contents = repository.findContents(doc)
            .filter((content) => !this._isDealtWith(content) && !this._isHopeless(content));
        const holds = contents
            .filter((content) => this._needsOwnSize(content))
            .map((content) => (
                new WideContentShrinkEntity(content, 1, repository.measure(content).available)
            ));
        repository.applyRatios(holds);
        const shrinks = contents.flatMap((content) => {
            const ratio = repository.readRatio(content);
            const size = repository.measure(content);
            // Any smaller would do no good: what is left of it doesn't shrink.
            const next = this._computeRatio(content, size, true) ?? ratio;
            return next === ratio
                ? []
                : [new WideContentShrinkEntity(content, next, size.available)];
        });
        this._shrink(shrinks);
        // None of them is dealt with until the layout settles.
        const changes = [...holds, ...shrinks];
        changes.forEach(({ content }) => this._settledSizes.delete(content));
        return changes.length > 0;
    }

    /**
     * Whether [content] is to be drawn at the book's size, held to the page: a table that
     * just got too long, or what was shrunk and is as large as the text around
     * it now asks for. From there it follows that text by itself.
     */
    private _needsOwnSize(content: Element): boolean {
        const repository = this._wideContentDocumentRepository;
        const ratio = repository.readRatio(content);
        return repository.isLimited(content)
            ? ratio !== 1 && repository.readTextScale(content) <= ratio
            : repository.readKind(content) === WideContentKindEnum.Table
                && this._isTooLong(repository.measure(content));
    }

    /**
     * Whether [content] is as it was left once the layout settled, even if that is a
     * little too long. Adjusting it would undo that, and the next settle would
     * bring it back, over and over.
     */
    private _isDealtWith(content: Element): boolean {
        return this._isSettled(content)
            && !this._wideContentDocumentRepository.isOutdated(content);
    }

    /** Whether no size made [content] fit when it was last dealt with. */
    private _isHopeless(content: Element): boolean {
        const settled = this._settledSizes.get(content);
        return settled !== undefined
            && this._isTooLong(settled)
            && !this._wideContentDocumentRepository.isLimited(content);
    }

    /** Brings each piece of content of [doc] to the size it has room for; whether any changed. */
    private _shrinkContents(doc: Document): boolean {
        const repository = this._wideContentDocumentRepository;
        const contents = repository.findContents(doc);
        const longFormulas = new Set(contents.filter((content) => this._isLongFormula(content)));
        repository.rebaseRatios([...longFormulas]);
        const outdated = contents.filter((content) => (
            repository.isLimited(content)
            && (repository.isOutdated(content)
                || (!longFormulas.has(content) && this._hasOtherRoom(content)))
        ));
        this._restore(outdated);

        const unsettled = contents.filter((content) => !this._isSettled(content));
        const ratios = unsettled.map((content) => repository.readRatio(content));
        const limited = new Set(unsettled.filter((content) => repository.isLimited(content)));
        this._fitContents(unsettled);
        unsettled.forEach((content) => {
            this._settledSizes.set(content, repository.measure(content));
        });
        return outdated.length > 0
            || unsettled.some((content, index) => (
                repository.readRatio(content) !== ratios[index]
                || repository.isLimited(content) !== limited.has(content)
            ));
    }

    /**
     * Whether the page has more or less room for [content] than when it was last
     * dealt with, or it was only adjusted since.
     */
    private _hasOtherRoom(content: Element): boolean {
        const settled = this._settledSizes.get(content);
        if (settled === undefined) {
            return true;
        }
        const { length, available } = this._wideContentDocumentRepository.measure(content);
        // What is hidden for now has no room to speak of.
        return length > 0 && Math.abs(settled.available - available) > OVERFLOW_TOLERANCE_PX;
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
            this._shrink(shrinks);
            remaining = shrinks.map(({ content }) => content);
        }
        this._restoreHopeless(remaining);
    }

    /**
     * What has to change for each of [contents] to fit, measured all before any
     * changes: first a table is held to the page at its own size (a ratio of 1), and
     * drawn smaller only once that is not enough. The last pass makes nothing
     * larger (not [canGrow]), as nothing after it would see that it fits.
     */
    private _findShrinks(
        contents: readonly Element[],
        canGrow: boolean,
    ): WideContentShrinkEntity[] {
        return contents.flatMap((content) => {
            const ratio = this._wideContentDocumentRepository.readRatio(content);
            const size = this._wideContentDocumentRepository.measure(content);
            const isLimited = this._wideContentDocumentRepository.isLimited(content);
            const kind = this._wideContentDocumentRepository.readKind(content);
            const isHeldFirst = !isLimited && kind === WideContentKindEnum.Table;
            const next = isHeldFirst
                ? 1
                : this._computeRatio(content, size, canGrow) ?? this._scaleToRoom(ratio, size);
            return next === ratio && (isLimited || !this._isTooLong(size))
                ? []
                : [new WideContentShrinkEntity(content, next, size.available)];
        });
    }

    /** Applies [shrinks], and keeps what each piece was measured at before. */
    private _shrink(shrinks: readonly WideContentShrinkEntity[]): void {
        const repository = this._wideContentDocumentRepository;
        shrinks.forEach(({ content }) => {
            this._previousMeasures.set(content, new WideContentMeasureEntity(
                repository.readRatio(content),
                repository.measure(content).length,
                repository.readTextScale(content),
            ));
        });
        repository.applyRatios(shrinks);
    }

    /**
     * The ratio that brings [content] of [size] to the page's width, or its own
     * size when that fits. Null when a part of it that doesn't shrink is too
     * long by itself.
     */
    private _computeRatio(
        content: Element,
        size: WideContentSizeEntity,
        canGrow: boolean,
    ): number | null {
        const ratio = this._wideContentDocumentRepository.readRatio(content);
        const { length, available } = size;
        if (length <= 0) {
            return ratio;
        }
        if (this._isTooLong(size)) {
            return this._solveRatio(content, ratio, size);
        }
        const ownRatio = Math.min(1, this._wideContentDocumentRepository.readTextScale(content));
        return canGrow && length < available * LOOSE_FILL
            ? Math.min(ownRatio, this._scaleToRoom(ratio, size))
            : ratio;
    }

    /**
     * The ratio at which [content], too long at [ratio], fits. The first time all of
     * it is taken to shrink. After that its last two lengths tell how much of it
     * doesn't (a box or a picture of a fixed width), unless the text around it, which may
     * have a part in its length, changed between them. Null when shrinking does no good.
     */
    private _solveRatio(
        content: Element,
        ratio: number,
        size: WideContentSizeEntity,
    ): number | null {
        const previous = this._previousMeasures.get(content);
        // At its own size it has no earlier length to compare with, and all of a formula shrinks.
        if (previous === undefined || previous.ratio <= ratio || this._isFormula(content)) {
            return this._scaleToRoom(ratio, size);
        }
        const gain = previous.length - size.length;
        if (Math.abs(gain) <= OVERFLOW_TOLERANCE_PX) {
            return null;
        }
        const textScale = this._wideContentDocumentRepository.readTextScale(content);
        if (Math.sign(gain) === -1 || previous.textScale !== textScale) {
            return this._scaleToRoom(ratio, size);
        }
        const shrinkingLength = (gain * ratio) / (previous.ratio - ratio);
        const roomToShrink = size.available * TARGET_FILL - (size.length - shrinkingLength);
        return Math.sign(roomToShrink) === 1 ? (ratio * roomToShrink) / shrinkingLength : null;
    }

    /** The ratio at which content of [size], at [ratio] now, fills the page if all of it scales. */
    private _scaleToRoom(ratio: number, { length, available }: WideContentSizeEntity): number {
        return (ratio * available * TARGET_FILL) / length;
    }

    /**
     * Whether [content] is a formula that fills a whole line, and is too long for it at the
     * size the text around it asks for. Any other may stand elsewhere at that size, with more
     * room, which only shows once it has it: on a line of its own, or further to the left
     * when it's centred.
     */
    private _isLongFormula(content: Element): boolean {
        const repository = this._wideContentDocumentRepository;
        if (!this._isFormula(content) || !repository.isLimited(content)) {
            return false;
        }
        const { length, lineLength } = repository.measure(content);
        const scale = repository.readTextScale(content) / repository.readRatio(content);
        return length >= lineLength * LOOSE_FILL
            && length * scale > lineLength + OVERFLOW_TOLERANCE_PX;
    }

    private _isFormula(content: Element): boolean {
        return this._wideContentDocumentRepository.readKind(content)
            === WideContentKindEnum.Formula;
    }

    private _isTooLong({ length, available }: WideContentSizeEntity): boolean {
        return available > 0 && length > available + OVERFLOW_TOLERANCE_PX;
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
        this._restore(hopeless);
    }

    /** Gives [contents] the book's own size back: none of them is dealt with any more. */
    private _restore(contents: readonly Element[]): void {
        this._wideContentDocumentRepository.restore(contents);
        contents.forEach((content) => this._settledSizes.delete(content));
    }
}
