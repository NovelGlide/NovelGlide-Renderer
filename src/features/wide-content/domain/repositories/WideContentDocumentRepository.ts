import type { WideContentShrinkEntity } from '../entities/WideContentShrinkEntity';
import type { WideContentSizeEntity } from '../entities/WideContentSizeEntity';
import type { WideContentLayoutListener } from './WideContentLayoutListener';
import type { WideContentTapListener } from './WideContentTapListener';

/**
 * The tables of a section document: how long they are, how small they are
 * drawn, the pointers on them and what they hold.
 */
export interface WideContentDocumentRepository {
    /** The tables of [doc], but for one inside another: it shrinks with that one. */
    findContents(doc: Document): Element[];

    /**
     * Tells [listener] each time [doc] is laid out at another size or the
     * reader's text style changes, and once to start with, for as long as a
     * frame shows it.
     */
    listenLayout(doc: Document, listener: WideContentLayoutListener): void;

    /** Tells [listener] of the pointers on every table of [doc]. */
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
     * Holds each piece of content to the room it has and draws it at its ratio
     * of the book's own size; at 1 it is only held to the page.
     */
    applyRatios(shrinks: readonly WideContentShrinkEntity[]): void;

    /** Gives [contents] back the width and size the book has them at. */
    restore(contents: readonly Element[]): void;

    /**
     * [content] as HTML with nothing of the page's layout in it: the elements,
     * what they span, the text's bold, italic, raised and lowered parts, and
     * the pictures as `data:` URLs. Null when it holds something HTML can't
     * carry to the host.
     */
    readMarkupAsync(content: Element): Promise<string | null>;
}
