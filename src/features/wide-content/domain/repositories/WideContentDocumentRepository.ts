import type { Overlayer } from '@foliate/overlayer.js';

import type { WideContentKindEnum } from '../entities/WideContentKindEnum';
import type { WideContentOpenLabelsEntity } from '../entities/WideContentOpenLabelsEntity';
import type { WideContentShrinkEntity } from '../entities/WideContentShrinkEntity';
import type { WideContentSizeEntity } from '../entities/WideContentSizeEntity';
import type { WideContentLayoutListener } from './WideContentLayoutListener';
import type { WideContentTapListener } from './WideContentTapListener';

/**
 * The tables and the drawn formulas of a section document: how long they are,
 * how small they are drawn, the pointers on them and what they hold.
 */
export interface WideContentDocumentRepository {
    /** The tables and drawn formulas of [doc], but for one inside a table: it shrinks with that. */
    findContents(doc: Document): Element[];

    readKind(content: Element): WideContentKindEnum;

    /**
     * Tells [listener] each time [doc] is laid out at another size, and once a
     * frame at most that the reader's text style changed, for as long as a frame
     * shows [doc]. It tells once to start with.
     */
    listenLayout(doc: Document, listener: WideContentLayoutListener): void;

    /**
     * Draws on [overlayer] a badge at the corner of everything in [doc] that a tap
     * opens, in the colour the text around it has now, and takes the others away.
     * The badges follow the layout, and one goes once its content isn't shrunk any more.
     * A screen reader finds each as a button under its name in [labels], and none
     * without them.
     */
    drawBadges(
        doc: Document,
        overlayer: Overlayer,
        labels: WideContentOpenLabelsEntity | null,
    ): void;

    /**
     * The badges drawn in [doc] that a screen reader has a name for, each by the
     * content it opens. A `click` on one opens it.
     */
    findBadges(doc: Document): ReadonlyMap<Element, Element>;

    /**
     * Tells [listener] of the pointers on every table and drawn formula of [doc], of those on
     * a badge or on the blank around one, and of a badge a screen reader presses.
     */
    listenTaps(doc: Document, listener: WideContentTapListener): void;

    /** How long [content] is now and how much of the page there is for it. */
    measure(content: Element): WideContentSizeEntity;

    /** The part of its own size [content] is drawn at; 1 when it isn't shrunk. */
    readRatio(content: Element): number;

    /** Whether [content] is held to the page's width now, shrunk or not. */
    isLimited(content: Element): boolean;

    /**
     * Whether [content] is held to the page from sizes that no longer hold: the text
     * around it has another font size or letter spacing now.
     */
    isOutdated(content: Element): boolean;

    /**
     * How many times as large the text around [content] is now as when the sizes
     * it was shrunk from were read; 1 when it isn't shrunk, as it follows that
     * text by itself.
     */
    readTextScale(content: Element): number;

    /**
     * Counts the ratio of each of [formulas], held to the page, from the size the text around
     * it asks for now. Nothing is drawn at another size. One the book gives
     * a size of its own, or that is at least as large as the text asks for, stays outdated.
     */
    rebaseRatios(formulas: readonly Element[]): void;

    /**
     * Holds each piece of content to the room it has and draws it at its ratio
     * of the book's own size; at 1 it is only held to the page, and its text and
     * white space are the book's.
     */
    applyRatios(shrinks: readonly WideContentShrinkEntity[]): void;

    /** Gives [contents] back the width and size the book has them at. */
    restore(contents: readonly Element[]): void;

    /**
     * [content] as HTML with nothing of the page's layout in it: the elements,
     * what they span, the text's bold, italic, raised and lowered parts, and
     * the pictures as `data:` URLs, and each formula as its drawing. Null when it
     * holds something HTML can't carry to the host, or a formula that couldn't
     * be drawn.
     */
    readMarkupAsync(content: Element): Promise<string | null>;
}
