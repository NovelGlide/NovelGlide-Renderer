import { BOOK_TEXT_DRAWN_FORMULA_SELECTOR } from '../../domain/entities/BookTextDrawnFormulaClass';
import type { BookTextEpubMarkerDataSource } from './BookTextEpubMarkerDataSource';
import { BookTextEpubMarkerKindEnum } from '../../domain/entities/BookTextEpubMarkerKindEnum';
import { BookTextBlockEntity } from '../../domain/entities/BookTextBlockEntity';
import { BookTextGapEntity } from '../../domain/entities/BookTextGapEntity';
import { BOOK_TEXT_INLINE_TAGS } from '../../domain/entities/BookTextInlineTags';
import { BookTextJudgementEntity } from '../../domain/entities/BookTextJudgementEntity';
import { BookTextOpenBlockEntity } from '../../domain/entities/BookTextOpenBlockEntity';
import { BookTextPositionEntity } from '../../domain/entities/BookTextPositionEntity';
import { BookTextReadingEntity } from '../../domain/entities/BookTextReadingEntity';
import { BookTextRubyEntity } from '../../domain/entities/BookTextRubyEntity';
import { BookTextRubyPairEntity } from '../../domain/entities/BookTextRubyPairEntity';
import { BookTextRunEntity } from '../../domain/entities/BookTextRunEntity';
import { BookTextViewportRectEntity } from '../../domain/entities/BookTextViewportRectEntity';

/**
 * How long one slice of measuring holds the thread before it yields: a long
 * chapter is measured without stalling a page turn or a tap.
 */
const MEASURE_SLICE_MS = 5;

/** One code unit of whitespace, as `\s` in `String.prototype.replace` reads it. */
const WHITESPACE = /\s/;

/**
 * One code point of punctuation: `\p{P}`, which includes `%`. Symbols such as
 * `¥` and `+` (`\p{S}`) are not.
 */
const PUNCTUATION = /^\p{P}$/u;

/**
 * Markers whose element is never read aloud, though it shows:
 * a footnote reference, a footnote's or an endnote's content, an endnotes
 * or footnotes container, whose notes need no marker of their own, a print page number,
 * and a pull quote, which repeats the story's own text.
 */
const SKIPPED_MARKERS: readonly BookTextEpubMarkerKindEnum[] = [
    BookTextEpubMarkerKindEnum.Noteref,
    BookTextEpubMarkerKindEnum.Footnote,
    BookTextEpubMarkerKindEnum.Endnote,
    BookTextEpubMarkerKindEnum.EndnoteCollection,
    BookTextEpubMarkerKindEnum.FootnoteCollection,
    BookTextEpubMarkerKindEnum.Pagebreak,
    BookTextEpubMarkerKindEnum.Pullquote,
];

/**
 * Computed `display` values of a box laid out inside its parent's line, so
 * not the block a float beside the text sits in.
 */
const INLINE_DISPLAYS: ReadonlySet<string> = new Set([
    'inline', 'contents', 'ruby', 'ruby-base', 'ruby-text', 'ruby-base-container', 'ruby-text-container',
]);

/** Elements whose text is never shown, whatever their styling. */
const HIDDEN_TAGS: ReadonlySet<string> = new Set(['script', 'style', 'noscript', 'template']);

/** Elements whose text is a reading a book writes over its text: ruby's annotations. */
const RUBY_READING_TAGS: ReadonlySet<string> = new Set(['rt', 'rp', 'rtc']);

/** An inline SVG picture, which draws its own text as a part of the picture. */
const SVG_TAG = 'svg';

/**
 * Elements whose text is never read aloud, whatever their styling, though it
 * may show: ruby readings, and text drawn as a picture or a formula.
 */
const UNREAD_TAGS: ReadonlySet<string> = new Set([...RUBY_READING_TAGS, SVG_TAG, 'math']);

/**
 * Elements that draw a picture, a video, a player or another document, not
 * text: `audio` with controls draws a player. `picture` is none, as what it
 * draws is the `img` inside it; `math` is none here, as it draws text unless
 * it is drawn as a picture ({@link BOOK_TEXT_DRAWN_FORMULA_SELECTOR}).
 */
const PICTURE_TAGS: ReadonlySet<string> = new Set([
    'img', SVG_TAG, 'video', 'audio', 'canvas', 'object', 'embed', 'iframe',
]);

/** Selects every element of {@link PICTURE_TAGS}, and every formula drawn as a picture. */
const PICTURE_SELECTOR = [...PICTURE_TAGS, BOOK_TEXT_DRAWN_FORMULA_SELECTOR].join(', ');

/**
 * Splits a section document into the blocks a reader would read, in reading
 * order, and decides which text nodes are read at all: a node is left out under
 * ruby readings, script-like tags, `hidden`, `aria-hidden="true"`, `inert`,
 * inline `display: none`, a closed `<details>` past its first `<summary>`, and
 * the {@link SKIPPED_MARKERS} read through {@link BookTextEpubMarkerDataSource}. {@link isShown}
 * reads the layout, as a screen reader does, and {@link measureInSlicesAsync}
 * asks it of every node a judgement ({@link buildJudgement}) has left;
 * {@link collect} reads only the markup, and leaves out the nodes its caller
 * says are not shown and the links its caller says lead to a note. Both voices
 * take their text through `BookTextDocumentRepositoryImpl`, which joins the two.
 * {@link isVisibleOnPage} asks only whether text can be seen, read or not.
 */
export class BookTextBlockDataSource {
    constructor(private readonly _bookTextEpubMarkerDataSource: BookTextEpubMarkerDataSource) {}

    /**
     * A judgement of [doc], a laid-out section document, with no node
     * measured yet: its walk passes skipped markup ({@link isSkipped}) by.
     */
    buildJudgement(doc: Document): BookTextJudgementEntity {
        return new BookTextJudgementEntity(doc.createTreeWalker(
            doc.body ?? doc.documentElement,
            NodeFilter.SHOW_TEXT,
            (node) => (this.isSkipped(node)
                ? NodeFilter.FILTER_SKIP
                : NodeFilter.FILTER_ACCEPT),
        ));
    }

    /**
     * Measures every node [judgement] has left in slices, yielding to other
     * tasks between them. A hidden page's timers are throttled, so slicing
     * there would stretch the measuring out, and the screen may lock between
     * two slices: a slice that starts while the top-level page is hidden
     * measures the rest at once.
     */
    async measureInSlicesAsync(judgement: BookTextJudgementEntity): Promise<void> {
        const isLeft = this._measureUntil(judgement, document.hidden
            ? Number.POSITIVE_INFINITY
            : performance.now() + MEASURE_SLICE_MS);
        if (!isLeft) {
            return;
        }
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
        await this.measureInSlicesAsync(judgement);
    }

    /**
     * Measures the nodes [judgement] has left until [deadline], a
     * `performance.now()` time, noting the shown ones. False once every node
     * is measured.
     */
    private _measureUntil(judgement: BookTextJudgementEntity, deadline: number): boolean {
        const walker = judgement.unmeasured;
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
            // SHOW_TEXT hands the walker text nodes only.
            const text = node as Text;
            if (this.isShown(text)) {
                judgement.shown.add(text);
            }
            if (performance.now() >= deadline) {
                return true;
            }
        }
        return false;
    }

    /**
     * The blocks of [doc] that carry readable text, in document order. Blocks
     * are cut by tag whatever [shown] holds; a text node not in [shown] is
     * left out of its block, and a block left with no node is not given.
     * [noteLinks] are links of [doc] that lead to a note though not marked as
     * a footnote reference, which only the documents they lead to can tell:
     * each is left out, and is a footnote marker, as a marked one is.
     */
    collect(
        doc: Document,
        shown: ReadonlySet<Text>,
        noteLinks: ReadonlySet<Element>,
    ): BookTextBlockEntity[] {
        const body = doc.body ?? doc.documentElement;
        const blocks: BookTextBlockEntity[] = [];
        if (this.isSkipped(body)) {
            return blocks;
        }
        // The block being filled, with the gap of the run it takes next: what
        // was seen since its last node. It exists only while there is such a
        // block, and is set afresh, with an empty gap, each time it takes a node.
        let openBlock: BookTextOpenBlockEntity | null = null;
        // The walk rejects a skipped element with its whole subtree, so a text
        // node it returns has no skipped ancestor. The filter is the only place
        // that sees the elements the walk passes, in document order between
        // the text nodes the loop takes, so it also notes the `<br>`s and
        // footnote markers of `openBlock` that sit there.
        const walker = doc.createTreeWalker(
            body,
            NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
            (node) => this._filterNode(node, shown, noteLinks, openBlock),
        );
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
            const text = node as Text;
            const container = this.findContainer(text);
            // The block that takes the node; none for blank text that joins no
            // block, which leaves the noted `<br>`s and markers alone: they
            // still lie between two nodes of `openBlock`.
            let takenBy: BookTextBlockEntity | null = null;
            if (openBlock !== null && openBlock.block.container === container) {
                // Blank text between two runs is the space between words, so it
                // joins the block; a block never starts or ends the section's
                // reading on it.
                openBlock.block.rest.push(new BookTextRunEntity(
                    new BookTextGapEntity(openBlock.hasLineBreak, openBlock.hasMarker),
                    text,
                ));
                takenBy = openBlock.block;
            } else if (text.data.trim().length > 0) {
                takenBy = new BookTextBlockEntity(container, text, []);
                blocks.push(takenBy);
            }
            if (takenBy !== null) {
                openBlock = new BookTextOpenBlockEntity(takenBy);
            }
        }
        return blocks;
    }

    /**
     * Whether [node] is, or sits under, markup whose text is not read: ruby,
     * hidden, aria-hidden, inert, inline display:none, a closed `<details>`
     * past its first `<summary>`, or one of the {@link SKIPPED_MARKERS}.
     */
    isSkipped(node: Node): boolean {
        return this._isUnder(node, (at) => this._isLeftOut(at));
    }

    /**
     * Whether [node] is, or sits under, a reading the book writes over its
     * text (rt, rp, rtc). Narrower than {@link isSkipped}: `aria-hidden`
     * text, footnote markers and `math` are text, not readings, and an `svg`
     * is a picture ({@link isPicture}).
     */
    isUnderRubyReading(node: Node): boolean {
        return this._isUnder(node, (at) => at.nodeType === Node.ELEMENT_NODE
            && RUBY_READING_TAGS.has((at as Element).localName.toLowerCase()));
    }

    /**
     * Whether [node] sits in a `ruby` the book gives a reading, as its text or
     * as the reading. A `ruby` whose readings are all blank shows none.
     */
    isInRubyWithReading(node: Node): boolean {
        return this._isUnder(node, (at) => at.nodeType === Node.ELEMENT_NODE
            && (at as Element).localName.toLowerCase() === 'ruby'
            && Array.from((at as Element).querySelectorAll('rt, rtc'))
                // An element's text content is never null.
                .some((reading) => reading.textContent!.trim() !== ''));
    }

    /**
     * Whether [node] is an element that draws a picture, not text: one of
     * {@link PICTURE_TAGS}, or a formula drawn as one.
     */
    isPicture(node: Node): boolean {
        return node.nodeType === Node.ELEMENT_NODE
            && (PICTURE_TAGS.has((node as Element).localName.toLowerCase())
                || (node as Element).matches(BOOK_TEXT_DRAWN_FORMULA_SELECTOR));
    }

    /** Whether [node] is, or sits under, a formula drawn as a picture. */
    isUnderDrawnFormula(node: Node): boolean {
        return this._isUnder(node, (at) => at.nodeType === Node.ELEMENT_NODE
            && (at as Element).matches(BOOK_TEXT_DRAWN_FORMULA_SELECTOR));
    }

    /**
     * Whether [node] is, or sits under, an `svg`, which draws its own text as
     * a part of the picture; the fallback text any other picture shows is
     * text like any other.
     */
    isUnderSvg(node: Node): boolean {
        return this._isUnder(node, (at) => at.nodeType === Node.ELEMENT_NODE
            && (at as Element).localName.toLowerCase() === SVG_TAG);
    }

    /** The pictures ({@link isPicture}) under [element], in document order. */
    findPicturesUnder(element: Element): Element[] {
        return Array.from(element.querySelectorAll(PICTURE_SELECTOR));
    }

    /**
     * Whether a glyph of [node] can be seen on its laid-out page, read aloud
     * or not: no markup hides it (`hidden`, inline `display: none`,
     * script-like tags, a closed `<details>` past its first `<summary>`),
     * {@link isShown} holds, and it is not transparent, clipped or moved out
     * of view ({@link _isPaintedInView}). Text that shows but is not read —
     * ruby readings, `aria-hidden`, `inert`, footnote markers and bodies,
     * endnotes, page numbers, pull quotes — can be seen.
     */
    isVisibleOnPage(node: Text): boolean {
        return !this._isUnder(node, (at) => this._isHidden(at))
            && this.isShown(node)
            && this._isPaintedInView(node);
    }

    /**
     * Whether a glyph of [node], a text node the layout shows, is painted
     * where the reader can see it: no ancestor is fully transparent
     * (`opacity` is not inherited, and multiplies down), and one of its line
     * boxes, cut to {@link findUncutArea}, is not slim. The layout gives
     * transparent text the same boxes as plain text.
     */
    private _isPaintedInView(node: Text): boolean {
        const doc = node.ownerDocument;
        // A text node the layout shows sits in a document with a window.
        const view = doc.defaultView!;
        // A text node the layout shows has a parent element; the column host
        // is passed over, as in `findUncutArea`.
        for (let at = node.parentElement!; at.parentElement !== null; at = at.parentElement) {
            if (parseFloat(view.getComputedStyle(at).opacity) === 0) {
                return false;
            }
        }
        const range = doc.createRange();
        range.selectNodeContents(node);
        const uncutArea = this.findUncutArea(range);
        return Array.from(range.getClientRects())
            .some((line) => !uncutArea.cutTo(line).isTooSlimToSee);
    }

    /**
     * Whether [range], in a laid-out document a frame shows, has a box a
     * glyph could be seen in, and none of its boxes has a place on any page:
     * each, cut to {@link findUncutArea}, is slim. Text moved out of the
     * layout or clipped to nothing is placed off every page; transparent
     * text is not. A range with no such box, as a collapsed one, is not.
     */
    isPlacedOffEveryPage(range: Range): boolean {
        const boxes = Array.from(range.getClientRects()).filter((box) => (
            !new BookTextViewportRectEntity(
                box.left, box.top, box.right, box.bottom,
            ).isTooSlimToSee
        ));
        if (boxes.length === 0) {
            return false;
        }
        const uncutArea = this.findUncutArea(range);
        return boxes.every((box) => uncutArea.cutTo(box).isTooSlimToSee);
    }

    /**
     * The part of the frame's viewport, which spans every page of the
     * section, that the ancestors of [range] leave to it: cut to the box of
     * each ancestor whose `overflow` clips, and nothing when one is cut away
     * by `clip`. The layout gives text moved out of the layout and clipped
     * text the same boxes as plain text, so only this cut tells them apart.
     * The column host (the document element) clips its columns to one page,
     * which a page check owns, so it is not cut to. `clip-path` is not read.
     */
    findUncutArea(range: Range): BookTextViewportRectEntity {
        const common = range.commonAncestorContainer;
        // A range in a laid-out document sits in an element under the
        // document element, and that document has a window.
        const view = common.ownerDocument!.defaultView!;
        let uncutArea = new BookTextViewportRectEntity(0, 0, view.innerWidth, view.innerHeight);
        // A frame's element is not an `instanceof` the top window's `Element`.
        const first = common.nodeType === Node.ELEMENT_NODE
            ? common as Element
            : common.parentElement!;
        // Only the document element has none above it, so this stops before
        // the column host.
        for (let at = first; at.parentElement !== null; at = at.parentElement) {
            const style = view.getComputedStyle(at);
            if (this._isClippedAway(style)) {
                return new BookTextViewportRectEntity(0, 0, 0, 0);
            }
            if (style.getPropertyValue('overflow') !== 'visible') {
                uncutArea = uncutArea.cutTo(at.getBoundingClientRect());
            }
        }
        return uncutArea;
    }

    /**
     * Whether [style]'s CSS 2 `clip: rect(top, right, bottom, left)` cuts its
     * element down to a slim box. `clip` cuts only an absolutely positioned
     * element; its computed value is `auto` or `rect()` with comma-separated
     * lengths, and an `auto` edge (NaN here) cuts nothing on its side.
     */
    private _isClippedAway(style: CSSStyleDeclaration): boolean {
        if (style.position !== 'absolute' && style.position !== 'fixed') {
            return false;
        }
        const [top, right, bottom, left] = style.getPropertyValue('clip')
            .slice('rect('.length, -1)
            .split(',')
            .map(parseFloat);
        return new BookTextViewportRectEntity(left, top, right, bottom).isTooSlimToSee;
    }

    /** Whether [node] or one of its ancestors passes [test]. */
    private _isUnder(node: Node, test: (at: Node) => boolean): boolean {
        for (let at: Node | null = node; at !== null; at = at.parentElement) {
            if (test(at)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Whether a screen reader reads [node] on its laid-out document: it has
     * boxes, its `visibility` is `visible`, and no ancestor has
     * `content-visibility: hidden`. Opacity, clipping and moving off the page
     * keep the text read, as a screen reader keeps it.
     */
    isShown(node: Text): boolean {
        const range = node.ownerDocument.createRange();
        range.selectNodeContents(node);
        if (range.getClientRects().length === 0) {
            return false;
        }
        // A text node with boxes sits in an element: only an element's
        // content is laid out.
        const parent = node.parentElement!;
        if (getComputedStyle(parent).visibility !== 'visible') {
            return false;
        }
        // `content-visibility: hidden` skips its content's painting but keeps
        // its boxes, so the boxes above do not show it; a WebView without the
        // property gives '' and hides nothing.
        for (let at: Element | null = parent; at !== null; at = at.parentElement) {
            if (getComputedStyle(at).getPropertyValue('content-visibility') === 'hidden') {
                return false;
            }
        }
        return true;
    }

    /** Whether [node] itself, apart from its ancestors, is left out of the read text. */
    private _isLeftOut(node: Node): boolean {
        return this._isHidden(node)
            || (node.nodeType === Node.ELEMENT_NODE
                && this._isUnreadElement(node as Element));
    }

    private _filterNode(
        node: Node,
        shown: ReadonlySet<Text>,
        noteLinks: ReadonlySet<Element>,
        openBlock: BookTextOpenBlockEntity | null,
    ): number {
        if (node.nodeType === Node.TEXT_NODE) {
            return shown.has(node as Text) && !this._isLeftOut(node)
                ? NodeFilter.FILTER_ACCEPT
                : NodeFilter.FILTER_SKIP;
        }
        return this._filterElement(node as Element, noteLinks, openBlock);
    }

    /**
     * Rejects a skipped element with its whole subtree, and notes the `<br>`s
     * and footnote markers of [openBlock] it passes.
     */
    private _filterElement(
        element: Element,
        noteLinks: ReadonlySet<Element>,
        openBlock: BookTextOpenBlockEntity | null,
    ): number {
        if (this._isLeftOut(element) || noteLinks.has(element)) {
            if (openBlock !== null && this._isMarkerHeldBy(
                element,
                openBlock.block.container,
                noteLinks,
            )) {
                openBlock.hasMarker = true;
            }
            return NodeFilter.FILTER_REJECT;
        }
        if (openBlock !== null && element.localName === 'br'
            && this._findContainerFrom(element.parentElement, element)
                === openBlock.block.container) {
            openBlock.hasLineBreak = true;
        }
        return NodeFilter.FILTER_SKIP;
    }

    /** Whether [node] itself, apart from its ancestors, is hidden by markup. */
    private _isHidden(node: Node): boolean {
        return (node.nodeType === Node.ELEMENT_NODE
            && this._isHiddenElement(node as Element))
            || this._isFolded(node);
    }

    /**
     * Whether [node] sits in a closed `<details>` and is not its first
     * `<summary>`: a closed `<details>` shows only that summary (HTML's
     * details element).
     */
    private _isFolded(node: Node): boolean {
        const parent = node.parentElement;
        if (parent?.localName.toLowerCase() !== 'details' || parent.hasAttribute('open')) {
            return false;
        }
        const summary = Array.from(parent.children)
            .find((child) => child.localName.toLowerCase() === 'summary');
        return node !== summary;
    }

    /** Whether [element] itself is hidden by its own tag or attributes. */
    private _isHiddenElement(element: Element): boolean {
        return HIDDEN_TAGS.has(element.localName.toLowerCase())
            || element.hasAttribute('hidden')
            || (element as HTMLElement).style?.display === 'none';
    }

    /** Whether [element] itself is left out of the read text, though it may show. */
    private _isUnreadElement(element: Element): boolean {
        return UNREAD_TAGS.has(element.localName.toLowerCase())
            || element.hasAttribute('inert')
            || element.getAttribute('aria-hidden') === 'true'
            || SKIPPED_MARKERS.some((kind) => (
                this._bookTextEpubMarkerDataSource.has(element, kind)
            ));
    }

    /** The block-level element [node] reads as a part of. */
    findContainer(node: Node): Element {
        const start = node instanceof Element ? node : node.parentElement;
        return this._findContainerFrom(start, node);
    }

    /** The block-level element found walking up from [element], or [node]'s document element. */
    private _findContainerFrom(element: Element | null, node: Node): Element {
        let current = element;
        while (current !== null) {
            const isInline = BOOK_TEXT_INLINE_TAGS.has(current.localName.toLowerCase());
            if (!isInline || current.parentElement === null) {
                return current;
            }
            current = current.parentElement;
        }
        return node.ownerDocument!.documentElement;
    }

    /**
     * [block]'s text with runs of whitespace collapsed to one space and a
     * `<br>` read as `\n`, with the place in the DOM each of its UTF-16 code
     * units was read from: a run of whitespace reads as one
     * space, placed at the run's first code unit, and the leading and trailing
     * runs are dropped (`replace(/\s+/g, ' ').trim()`, one character at a time).
     *
     * A run of `<br>`s between two of the block's text nodes reads as one `\n`,
     * placed at the first code unit after it (in the next text node that has one)
     * and never merged into the
     * whitespace around it: a line break always ends a sentence, as the
     * host's sentence splitter reads it, and a space would join the two
     * lines into one. Only a `<br>` read the way the block's text is counts:
     * one in this block, not in a nested one, and not hidden.
     */
    readBlock(block: BookTextBlockEntity): BookTextReadingEntity {
        const chars: string[] = [];
        const positions: BookTextPositionEntity[] = [];
        // Starts in a run so the leading whitespace is never taken.
        let isInSpace = true;
        function read(node: Text): void {
            const { data } = node;
            for (let offset = 0; offset < data.length; offset += 1) {
                const char = data[offset];
                const isSpace = WHITESPACE.test(char);
                if (!isSpace || !isInSpace) {
                    chars.push(isSpace ? ' ' : char);
                    positions.push(new BookTextPositionEntity(node, offset));
                }
                isInSpace = isSpace;
            }
        }
        read(block.first);
        // `first` is not blank, so every gap below comes after a character.
        block.rest.forEach(({ gapBefore, node }, runIndex) => {
            if (gapBefore.hasMarker) {
                // The blank before a marker goes with it, unless a word
                // follows: the two words would join. With no code unit
                // left in the block, `undefined` is neither, and the
                // trailing blank is dropped at the end anyway.
                const after = this._findNodeReadFrom(block.rest, runIndex).data[0];
                if ((WHITESPACE.test(after) || PUNCTUATION.test(after))
                    && chars[chars.length - 1] === ' ') {
                    chars.pop();
                    positions.pop();
                    isInSpace = false;
                }
            }
            if (gapBefore.hasLineBreak) {
                // The space before a line break would end the line, not join it.
                if (chars[chars.length - 1] === ' ') {
                    chars.pop();
                    positions.pop();
                }
                // Breaks with only whitespace between them end one line.
                if (chars[chars.length - 1] !== '\n') {
                    chars.push('\n');
                    positions.push(new BookTextPositionEntity(
                        this._findNodeReadFrom(block.rest, runIndex),
                        0,
                    ));
                }
                // The whitespace after it starts the next line, so it is dropped.
                isInSpace = true;
            }
            read(node);
        });
        // A trailing run is one space by now.
        const to = chars[chars.length - 1] === ' ' ? chars.length - 1 : chars.length;
        return new BookTextReadingEntity(chars.slice(0, to).join(''), positions.slice(0, to));
    }

    /**
     * The readings the book writes over [reading]'s text from [start] to
     * [end], in order, each over the whole text its `ruby` part holds: one
     * that the two offsets, or text left out of the reading, cut into is not
     * given. They are what the book prints, a reading or not.
     */
    listRubies(reading: BookTextReadingEntity, start: number, end: number): BookTextRubyEntity[] {
        const { positions, text } = reading;
        const rubies: BookTextRubyEntity[] = [];
        let from = start;
        while (from < end) {
            const pair = this._findRubyPair(positions[from].node);
            let to = from + 1;
            while (pair !== null && to < end && this._isUnderAny(pair.base, positions[to].node)) {
                to += 1;
            }
            const base = text.slice(from, to);
            if (pair !== null
                && this._isSameText(base, pair.base.map((each) => each.textContent).join(''))) {
                rubies.push(new BookTextRubyEntity(
                    from + base.length - base.trimStart().length,
                    from + base.trimEnd().length,
                    pair.reading,
                ));
            }
            from = to;
        }
        return rubies;
    }

    private _isUnderAny(nodes: readonly Node[], node: Node): boolean {
        return nodes.some((each) => each.contains(node));
    }

    private _isSameText(one: string, other: string): boolean {
        return one.replace(/\s/g, '') === other.replace(/\s/g, '');
    }

    /** The part of the innermost `ruby` around [node] whose base holds it; null when none does. */
    private _findRubyPair(node: Text): BookTextRubyPairEntity | null {
        const ruby = (node.parentElement as Element).closest('ruby');
        return ruby === null
            ? null
            : this._listRubyPairs(ruby)
                .find(({ base }) => this._isUnderAny(base, node)) ?? null;
    }

    /**
     * [ruby] cut into its bases and the readings that follow each run of them,
     * as HTML pairs them: one by one when there are as many of each
     * (`<rb>東<rb>京<rt>とう<rt>きょう`), else more readings than bases as one over
     * the whole run. An `rtc` is read only where no `rt` comes before it: it is the
     * second reading elsewhere.
     */
    private _listRubyPairs(ruby: Element): BookTextRubyPairEntity[] {
        const pairs: BookTextRubyPairEntity[] = [];
        let bases: Node[][] = [];
        // Null until the bases so far have a reading after them.
        let readings: string[] | null = null;
        // A comment and a processing instruction are no text, and the latter may be named `rt`.
        const children = Array.from(ruby.childNodes).filter(({ nodeType }) => (
            nodeType !== Node.COMMENT_NODE && nodeType !== Node.PROCESSING_INSTRUCTION_NODE
        ));
        for (const child of children) {
            const tag = child.nodeType === Node.ELEMENT_NODE
                ? (child as Element).localName.toLowerCase()
                : child.nodeName;
            if (tag === 'rt' || (tag === 'rtc' && readings === null)) {
                readings = [...(readings ?? []), ...this._listRubyReadings(child as Element)];
            } else if (!RUBY_READING_TAGS.has(tag) && (child.textContent as string).trim()) {
                if (readings !== null) {
                    pairs.push(...this._pairRuby(bases, readings));
                    bases = [];
                    readings = null;
                }
                this._addRubyBase(bases, child, tag);
            }
        }
        return [...pairs, ...this._pairRuby(bases, readings ?? [])];
    }

    /** The readings [element] holds: each `rt` of an `rtc`, or its own text. */
    private _listRubyReadings(element: Element): string[] {
        const inner = Array.from(element.querySelectorAll('rt'));
        return (inner.length === 0 ? [element] : inner)
            .map((reading) => reading.textContent as string);
    }

    /**
     * Adds [child] to [bases]: an `rb` is a base by itself, and anything else
     * goes on with the base before it.
     */
    private _addRubyBase(bases: Node[][], child: Node, tag: string): void {
        if (tag === 'rb' || bases.length === 0) {
            bases.push([child]);
        } else {
            bases[bases.length - 1].push(child);
        }
    }

    private _pairRuby(
        bases: readonly Node[][],
        readings: readonly string[],
    ): BookTextRubyPairEntity[] {
        if (readings.length > bases.length) {
            return [new BookTextRubyPairEntity(bases.flat(), readings.join(' '))];
        }
        // Fewer readings than bases: nothing tells which base is without one.
        return readings.length < bases.length
            ? []
            : bases.map((base, index) => new BookTextRubyPairEntity(base, readings[index]));
    }

    /**
     * The first node of [runs] from [index] on that has a code unit, which is
     * where the code unit after the gap before run [index] is read from; run
     * [index]'s node when none has, as a zero-length text node has none.
     */
    private _findNodeReadFrom(runs: BookTextRunEntity[], index: number): Text {
        for (let at = index; at < runs.length; at += 1) {
            if (runs[at].node.data.length > 0) {
                return runs[at].node;
            }
        }
        return runs[index].node;
    }

    /**
     * The DOM range of a block's text from offset [start] up to, not including,
     * [end] — offsets into {@link readBlock}'s text, whose [positions] the
     * caller passes, so that one block read once serves many ranges. Null when
     * the offsets do not name a non-empty part of it.
     */
    buildRangeBetween(
        positions: BookTextPositionEntity[],
        start: number,
        end: number,
    ): Range | null {
        if (!Number.isInteger(start) || !Number.isInteger(end)
            || start < 0 || end > positions.length || start >= end) {
            return null;
        }
        const first = positions[start];
        const last = positions[end - 1];
        const range = first.node.ownerDocument.createRange();
        range.setStart(first.node, first.offset);
        // Never past the node's end, whatever the positions say.
        range.setEnd(last.node, Math.min(last.offset + 1, last.node.data.length));
        return range;
    }

    /**
     * Whether [element], or an element under it, is a footnote marker that
     * has text that reads as a part of [container] (see
     * {@link _isTextCarriedBy}): marked as a footnote reference, or one of
     * [noteLinks]. A marker counts inside another skipped element too, as in
     * `<span aria-hidden="true"><a epub:type="noteref">1</a></span>`.
     */
    private _isMarkerHeldBy(
        element: Element,
        container: Element,
        noteLinks: ReadonlySet<Element>,
    ): boolean {
        // A walk never filters its root, so a marker root is checked here and
        // its subtree is walked once, by `_isTextCarriedBy`.
        if (this._isMarker(element, noteLinks)) {
            return this._isTextCarriedBy(element, container);
        }
        let hasMarker = false;
        // The filter rejects each marker after checking it, so a marker's
        // subtree is walked once, by `_isTextCarriedBy`, and never again here.
        const walker = element.ownerDocument.createTreeWalker(
            element,
            NodeFilter.SHOW_ELEMENT,
            (node) => {
                if (!this._isMarker(node as Element, noteLinks)) {
                    return NodeFilter.FILTER_SKIP;
                }
                if (this._isTextCarriedBy(node as Element, container)) {
                    hasMarker = true;
                }
                return NodeFilter.FILTER_REJECT;
            },
        );
        // Every element is skipped or rejected, so this returns null; the
        // walk runs for what its filter notes.
        walker.nextNode();
        return hasMarker;
    }

    /**
     * The block [node], a text node with boxes, is laid out in: its nearest
     * ancestor whose computed `display` lays it out in a box of its own, not in
     * its parent's line. Read from the layout, not from the tag, as a book may
     * lay a `div` out inline.
     */
    findLaidOutBlock(node: Text): Element {
        // A text node with boxes sits in an element of a document a frame shows.
        const view = node.ownerDocument.defaultView!;
        let block = node.parentElement!;
        while (block.parentElement !== null
            && INLINE_DISPLAYS.has(view.getComputedStyle(block).display)) {
            block = block.parentElement;
        }
        return block;
    }

    /** Whether [element] is a footnote marker: marked as a reference, or one of [noteLinks]. */
    private _isMarker(element: Element, noteLinks: ReadonlySet<Element>): boolean {
        return this._bookTextEpubMarkerDataSource.has(element, BookTextEpubMarkerKindEnum.Noteref)
            || noteLinks.has(element);
    }

    /**
     * Whether some text under [marker] that is not blank reads as a part of
     * [container]: text in a block of its own inside the marker is not in
     * [container]'s line.
     */
    private _isTextCarriedBy(marker: Element, container: Element): boolean {
        const walker = marker.ownerDocument.createTreeWalker(marker, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
            if ((node as Text).data.trim().length > 0
                && this.findContainer(node) === container) {
                return true;
            }
        }
        return false;
    }
}
