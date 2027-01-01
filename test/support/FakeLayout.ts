import { findChildRealmWindow, SectionWindowProxyHandler } from './ChildRealm';

/**
 * A stand-in for the layout a WebView gives a laid-out section, for jsdom,
 * which lays nothing out: `getComputedStyle` and the client rects of elements
 * and ranges are answered from a hand-written style sheet, never from jsdom.
 *
 * What a browser gives for each style follows the measurements in
 * a recorded run (headless Chrome 157 against the accessibility tree):
 * `display: none` leaves an element and everything under it without boxes,
 * `display: contents` leaves the element itself without a box but not its
 * text, `visibility` inherits and a child may set it back to `visible`, and
 * opacity, moving off the page, clipping and `content-visibility: hidden` all
 * keep the text's boxes.
 */

/** The declarations of one class in the fake style sheet. */
export class FakeStyle {
    display?: string;
    visibility?: string;
    contentVisibility?: string;
    opacity?: string;
    /** Moves the element's boxes far to the left of the page. */
    offPage?: boolean;
    /** The computed `clip`, as a browser serializes it: `rect(0px, 0px, 0px, 0px)`. */
    clip?: string;
    /** The computed `position`; `absolute` for an off-page element, else `static`. */
    position?: string;
    /** The computed `overflow`; `visible` when not given. */
    overflow?: string;
    /** The element's own box; its text keeps its 10 × 10 line box whatever this is. */
    box?: FakeBox;
    /** How many 10 × 10 line boxes the element's own text wraps into, stacked downward; 1 when not given. */
    lines?: number;
    /** The computed `letter-spacing`, inherited as CSS inherits it; `normal` when no ancestor gives one. */
    letterSpacing?: string;
    /** The computed `writing-mode`, inherited as CSS inherits it; `horizontal-tb` when no ancestor gives one. */
    writingMode?: string;
    /**
     * The computed `color`, inherited as CSS inherits it; `rgb(0, 0, 0)` when no
     * ancestor gives one. A browser gives `transparent` as `rgba(0, 0, 0, 0)`.
     */
    color?: string;
    /** The computed `background-color`, not inherited; `rgba(0, 0, 0, 0)` when not given. */
    backgroundColor?: string;
    /** The computed `background-image`, not inherited; `none` when not given. */
    backgroundImage?: string;
    /** The computed `float`, not inherited; `none` when not given. */
    float?: string;

    constructor(declared: Partial<FakeStyle> = {}) {
        Object.assign(this, Object.fromEntries(Object.entries(declared).filter(([, value]) => value !== undefined)));
    }
}

/** An element's own box, [top] px down the page (0 when not given). */
export class FakeBox {
    constructor(readonly width: number, readonly height: number, readonly top: number = 0) {}
}

/** Class name → its declarations. Edits apply to the next measurement. */
export type FakeSheet = Record<string, FakeStyle>;

/** How {@link layOut} lays a section out: fonts loaded and boxes per line unless a factory says otherwise. */
export class FakeLayoutOptions {
    private constructor(
        /** Whether `doc.fonts.ready` is settled from the start. */
        readonly fontsLoaded: boolean,
        /** Whether a range's boxes follow its characters. */
        readonly flowsText: boolean,
    ) {}

    /** Fonts loaded, a range's boxes the line boxes of its start container. */
    static buildDefault(): FakeLayoutOptions {
        return new FakeLayoutOptions(true, false);
    }

    /** Fonts loaded, a range's boxes following its characters. */
    static buildFlowingText(): FakeLayoutOptions {
        return new FakeLayoutOptions(true, true);
    }

    /** Fonts not loaded until the section's `settleFonts` is called. */
    static buildPendingFonts(): FakeLayoutOptions {
        return new FakeLayoutOptions(false, false);
    }
}

/** A box on a laid-out page, as a client rect or a shape drawn over the page gives one. */
export class FakePageBox {
    constructor(
        readonly left: number,
        readonly top: number,
        readonly right: number,
        readonly bottom: number,
    ) {}
}

/** A section laid out in the fake layout. */
export class FakeLaidOutSection {
    /** How many style or rect reads the layout has answered for [doc]. */
    measured: number = 0;
    /** Called after each style or rect read for [doc]. */
    onMeasure: (() => void) | null = null;
    /**
     * Whether text flows character by character (see {@link layOut}'s
     * `flowsText`); a test may turn it on or off between measurements.
     */
    flowsText: boolean;
    /**
     * Text nodes laid out one page further right, [FLOWED_PAGE_WIDTH] px, when
     * text flows: the part of a sentence a column break carries to the next page.
     */
    readonly nodesOnNextPage: Set<Text> = new Set<Text>();
    /**
     * Boxes a test places a node at by hand, whatever its styles and whether
     * text flows: an element's client rects (its bounding rect is their
     * union), or a text node's, given for any range holding a character of
     * it. A layout the flowing lines cannot give, such as an `rtc` laid out
     * inline between two characters or a picture right after a sentence.
     */
    readonly placedBoxes: Map<Node, FakePageBox[]> = new Map<Node, FakePageBox[]>();
    /** Every element whose own client rects or bounding rect the layout has answered for. */
    readonly elementsWithBoxesRead: Set<Element> = new Set<Element>();

    constructor(
        readonly doc: Document,
        readonly sheet: FakeSheet,
        flowsText: boolean,
        /** Settles `doc.fonts.ready`. */
        readonly settleFonts: () => void,
    ) {
        this.flowsText = flowsText;
    }
}

/**
 * How wide a page is when text flows: a text node on the next page sits this
 * much further right, still inside the frame's viewport (jsdom's is 1024 px
 * wide), as foliate lays every page of a section side by side in one frame.
 */
export const FLOWED_PAGE_WIDTH = 500;

/** How wide and high one character is when text flows, before its letter spacing. */
export const FLOWED_CHARACTER_SIZE = 10;

type LayoutWindow = Window & typeof globalThis;

const sections = new Map<Document, FakeLaidOutSection>();
const restorers: Array<() => void> = [];
/** Windows the fake layout answers for. */
const installed = new Set<LayoutWindow>();

function findSectionOf(node: Node): FakeLaidOutSection {
    const doc = node.ownerDocument ?? node;
    const section = sections.get(doc as Document);
    if (section === undefined) {
        throw new Error('measured a node outside every fake laid-out section');
    }
    return section;
}

function measure(node: Node): FakeLaidOutSection {
    const section = findSectionOf(node);
    section.measured += 1;
    section.onMeasure?.();
    return section;
}

function readDeclaredStyle(section: FakeLaidOutSection, element: Element): FakeStyle {
    const style = new FakeStyle();
    element.classList.forEach((name) => Object.assign(style, section.sheet[name]));
    return style;
}

function readVisibilityOf(section: FakeLaidOutSection, element: Element): string {
    const own = readDeclaredStyle(section, element).visibility;
    if (own !== undefined) {
        return own;
    }
    return element.parentElement === null ? 'visible' : readVisibilityOf(section, element.parentElement);
}

/** Whether [element] or one of its ancestors declares [test]. */
function hasAnyUp(
    section: FakeLaidOutSection,
    element: Element | null,
    test: (style: FakeStyle) => boolean,
): boolean {
    for (let at = element; at !== null; at = at.parentElement) {
        if (test(readDeclaredStyle(section, at))) {
            return true;
        }
    }
    return false;
}

export function buildRect(left: number, size: number, height: number = size, top: number = 0): DOMRect {
    return new DOMRect(left, top, size, height);
}

function convertToDomRect(box: FakePageBox): DOMRect {
    return buildRect(box.left, box.right - box.left, box.bottom - box.top, box.top);
}

/** The smallest box around [boxes]; null for none. */
function findUnionBox(boxes: readonly FakePageBox[]): DOMRect | null {
    if (boxes.length === 0) {
        return null;
    }
    const left = Math.min(...boxes.map((box) => box.left));
    const top = Math.min(...boxes.map((box) => box.top));
    const right = Math.max(...boxes.map((box) => box.right));
    const bottom = Math.max(...boxes.map((box) => box.bottom));
    return buildRect(left, right - left, bottom - top, top);
}

export function buildRectList(rects: DOMRect[]): DOMRectList {
    return Object.assign([...rects], { item: (i: number) => rects[i] ?? null });
}

/** The value [read] finds on [element] or its nearest ancestor that declares one; null when none does. */
function findInherited(
    section: FakeLaidOutSection,
    element: Element | null,
    read: (style: FakeStyle) => string | undefined,
): string | null {
    for (let at = element; at !== null; at = at.parentElement) {
        const value = read(readDeclaredStyle(section, at));
        if (value !== undefined) {
            return value;
        }
    }
    return null;
}

/** The letter spacing in px the text of [element] is laid out with; 0 for `normal`. */
function readLetterSpacing(section: FakeLaidOutSection, element: Element | null): number {
    const value = parseFloat(findInherited(section, element, (style) => style.letterSpacing) ?? '');
    return Number.isNaN(value) ? 0 : value;
}

/**
 * Code units a browser lays out with no width and no letter spacing: a zero
 * width space, a soft hyphen where the line does not break, and a newline of
 * the source, which white space collapsing takes away (in macOS
 * WKWebView each has a client rect 0 wide).
 */
const ZERO_WIDTH_UNITS = new Set(['​', '­', '\n']);

/** The white space a newline of the source takes away with it when it collapses: the indent after it. */
const COLLAPSED_INDENT_UNITS = new Set([' ', '\t']);

/**
 * Whether the code unit at [index] of [data] is laid out 0 wide: one of
 * {@link ZERO_WIDTH_UNITS}, or a space or tab of the indent after a newline.
 */
function isZeroWidthUnit(data: string, index: number): boolean {
    if (ZERO_WIDTH_UNITS.has(data[index])) {
        return true;
    }
    let at = index;
    while (at >= 0 && COLLAPSED_INDENT_UNITS.has(data[at])) {
        at -= 1;
    }
    return at < index && at >= 0 && data[at] === '\n';
}

/** Where the characters of a text node sit when text flows: its page's left, its line's top, and each one's width. */
class FlowedLine {
    constructor(
        readonly left: number,
        readonly top: number,
        readonly characterWidth: number,
        readonly data: string,
    ) {}

    /** How wide the code unit at [index] is laid out: 0 for a zero-width one, else [characterWidth]. */
    measureUnitWidth(index: number): number {
        return isZeroWidthUnit(this.data, index) ? 0 : this.characterWidth;
    }

    /** Where the code unit at [offset] starts, from the left of the frame. */
    measureOffsetLeft(offset: number): number {
        let left = this.left;
        for (let index = 0; index < offset; index += 1) {
            left += this.measureUnitWidth(index);
        }
        return left;
    }
}

/**
 * Where the characters of [node] sit when text flows: the [n]th text node of
 * the body on line [n] (top 10 n), each code unit
 * [FLOWED_CHARACTER_SIZE] wide plus its letter spacing, from the left of its
 * page, except a zero-width one, which takes no room; null when the node has
 * no box.
 */
function findFlowedLine(section: FakeLaidOutSection, node: Text): FlowedLine | null {
    const element = node.parentElement;
    if (hasAnyUp(section, element, (style) => style.display === 'none')) {
        return null;
    }
    const lineIndex = listTextNodesOf(section.doc).indexOf(node);
    if (lineIndex < 0) {
        return null;
    }
    const offPage = hasAnyUp(section, element, (style) => style.offPage === true);
    const pageLeft = (offPage ? -10000 : 0) + (section.nodesOnNextPage.has(node) ? FLOWED_PAGE_WIDTH : 0);
    return new FlowedLine(
        pageLeft,
        lineIndex * FLOWED_CHARACTER_SIZE,
        FLOWED_CHARACTER_SIZE + readLetterSpacing(section, element),
        node.data,
    );
}

/** The box of characters [start] to [end] of [node] when text flows; null when the node has no box. */
function findFlowedBox(section: FakeLaidOutSection, node: Text, start: number, end: number): DOMRect | null {
    const line = findFlowedLine(section, node);
    if (line === null) {
        return null;
    }
    const left = line.measureOffsetLeft(start);
    return buildRect(left, line.measureOffsetLeft(end) - left, FLOWED_CHARACTER_SIZE, line.top);
}

/**
 * The boxes of [range] when text flows: one per text node it holds a
 * character of, over those characters only; a collapsed range in a text
 * node gives one box 0 wide at its place, as a caret.
 */
function findFlowedRangeRects(section: FakeLaidOutSection, range: Range): DOMRect[] {
    if (range.collapsed) {
        const container = range.startContainer;
        if (container.nodeType !== Node.TEXT_NODE) {
            return [];
        }
        const caret = findFlowedBox(section, container as Text, range.startOffset, range.startOffset);
        return caret === null ? [] : [caret];
    }
    const boxes: DOMRect[] = [];
    for (const node of listTextNodesOf(section.doc)) {
        if (range.intersectsNode(node)) {
            const start = node === range.startContainer ? range.startOffset : 0;
            const end = node === range.endContainer ? range.endOffset : node.length;
            const placed = section.placedBoxes.get(node);
            if (placed !== undefined) {
                if (end > start) {
                    boxes.push(...placed.map(convertToDomRect));
                }
                continue;
            }
            const box = end > start ? findFlowedBox(section, node, start, end) : null;
            if (box !== null) {
                boxes.push(box);
            }
        }
    }
    return boxes;
}

/** The boxes of [range]: when text flows, one per text node it holds a character of (see [findFlowedRangeRects]); else the line boxes of its start container. */
function findRangeRects(section: FakeLaidOutSection, range: Range): DOMRect[] {
    if (section.flowsText) {
        return findFlowedRangeRects(section, range);
    }
    return listRectsOf(section, range.startContainer);
}

/** The rects of [node]: a text node's line box, or an element's own box. */
function listRectsOf(section: FakeLaidOutSection, node: Node): DOMRect[] {
    const placed = section.placedBoxes.get(node);
    if (placed !== undefined) {
        return placed.map(convertToDomRect);
    }
    if (section.flowsText && node.nodeType === Node.TEXT_NODE) {
        const box = findFlowedBox(section, node as Text, 0, (node as Text).length);
        return box === null ? [] : [box];
    }
    const element = node instanceof Element ? node : node.parentElement;
    if (hasAnyUp(section, element, (style) => style.display === 'none')) {
        return [];
    }
    if (node instanceof Element && readDeclaredStyle(section, node).display === 'contents') {
        return [];
    }
    const offPage = hasAnyUp(section, element, (style) => style.offPage === true);
    // A frame's element is not an `instanceof` the top window's `Element`.
    const box = node.nodeType === Node.ELEMENT_NODE
        ? readDeclaredStyle(section, node as Element).box ?? null
        : null;
    const left = offPage ? -10000 : 0;
    if (box !== null) {
        return [buildRect(left, box.width, box.height, box.top ?? 0)];
    }
    const lines = element === null ? 1 : readDeclaredStyle(section, element).lines ?? 1;
    return Array.from({ length: lines }, (_, line) => buildRect(left, 10, 10, line * 10));
}

function readComputedStyleOf(section: FakeLaidOutSection, element: Element): CSSStyleDeclaration {
    const own = readDeclaredStyle(section, element);
    const values: Record<string, string> = {
        display: own.display ?? 'block',
        visibility: readVisibilityOf(section, element),
        'content-visibility': own.contentVisibility ?? 'visible',
        opacity: own.opacity ?? '1',
        position: own.position ?? (own.offPage === true ? 'absolute' : 'static'),
        left: own.offPage === true ? '-10000px' : 'auto',
        clip: own.clip ?? 'auto',
        overflow: own.overflow ?? 'visible',
        'letter-spacing': findInherited(section, element, (style) => style.letterSpacing) ?? 'normal',
        'writing-mode': findInherited(section, element, (style) => style.writingMode) ?? 'horizontal-tb',
        color: findInherited(section, element, (style) => style.color) ?? 'rgb(0, 0, 0)',
        float: own.float ?? 'none',
        'background-color': own.backgroundColor ?? 'rgba(0, 0, 0, 0)',
        'background-image': own.backgroundImage ?? 'none',
        'background-position': '0% 0%',
        'background-size': 'auto',
        'background-repeat': 'repeat',
        'background-origin': 'padding-box',
        'background-clip': 'border-box',
        // A variable the reader writes on the root, which every element inherits.
        '--reader-page-color': element.ownerDocument.documentElement.style.getPropertyValue('--reader-page-color'),
        // A flowed character is FLOWED_CHARACTER_SIZE high: the font it is set in.
        'font-size': `${FLOWED_CHARACTER_SIZE}px`,
    };
    return buildComputedStyle(values);
}

/** Replaces [owner]'s own [name] with [value] until {@link tearDownLayout}. */
function patch(owner: object, name: string, value: unknown): void {
    const original = Object.getOwnPropertyDescriptor(owner, name);
    Object.defineProperty(owner, name, { configurable: true, writable: true, value });
    restorers.push(() => {
        if (original === undefined) {
            Reflect.deleteProperty(owner, name);
        } else {
            Object.defineProperty(owner, name, original);
        }
    });
}

function install(win: LayoutWindow): void {
    if (installed.has(win)) {
        return;
    }
    installed.add(win);
    patch(win, 'getComputedStyle', (element: Element) => readComputedStyleOf(measure(element), element));
    patch(win.Range.prototype, 'getClientRects', function rangeRects(this: Range): DOMRectList {
        return buildRectList(findRangeRects(measure(this.startContainer), this));
    });
    patch(win.Range.prototype, 'getBoundingClientRect', function rangeBox(this: Range): DOMRect {
        const boxes = findRangeRects(measure(this.startContainer), this);
        return findUnionBox(boxes) ?? buildRect(0, 0);
    });
    patch(win.Element.prototype, 'getClientRects', function elementRects(this: Element): DOMRectList {
        const section = measure(this);
        section.elementsWithBoxesRead.add(this);
        return buildRectList(listRectsOf(section, this));
    });
    patch(win.Element.prototype, 'getBoundingClientRect', function elementBox(this: Element): DOMRect {
        const section = measure(this);
        section.elementsWithBoxesRead.add(this);
        const placed = section.placedBoxes.get(this);
        if (placed !== undefined) {
            return findUnionBox(placed) ?? buildRect(0, 0);
        }
        return listRectsOf(section, this)[0] ?? buildRect(0, 0);
    });
}

/**
 * Lays [bodyHtml] out in a new document of the shared child window
 * ({@link findChildRealmWindow}), styled by [sheet]: the document a WebView
 * shows a section in. Its `fonts.ready` waits for `settleFonts` when
 * [fontsLoaded] is false. Both the child window and the top window answer
 * with the fake layout, whichever one the code under test asks.
 *
 * With [flowsText], a range's boxes follow its characters: the [n]th text
 * node of the body is line [n], 10 px high at top 10 n; each of its UTF-16
 * code units is [FLOWED_CHARACTER_SIZE] px wide plus its element's letter
 * spacing, from the left of its page, but a zero-width one (a zero width
 * space, a soft hyphen, a newline and the indent after it) takes no room; a
 * range gets one box per text node it holds a character of, over those
 * characters only, and a collapsed one a box 0 wide. Without it, as before,
 * every range has the line boxes of its start container. Either way a node
 * the test puts in the section's `placedBoxes` has the boxes placed there.
 */
export function layOut(
    bodyHtml: string,
    sheet: FakeSheet = {},
    { fontsLoaded, flowsText }: FakeLayoutOptions = FakeLayoutOptions.buildDefault(),
): FakeLaidOutSection {
    // The frame is a stand-in element, not an iframe: every iframe keeps its jsdom Window alive until the test file ends.
    const frame = document.createElement('div');
    document.body.appendChild(frame);
    const childWindow = findChildRealmWindow();
    const doc = childWindow.document.implementation.createHTMLDocument('');
    Object.defineProperty(doc, 'defaultView', {
        configurable: true,
        value: new Proxy(childWindow, new SectionWindowProxyHandler({ frameElement: frame })),
    });
    // Test fixtures written in this file, never book text.
    doc.body.innerHTML = bodyHtml;
    let settle = (): void => {};
    const ready = fontsLoaded
        ? Promise.resolve()
        : new Promise<void>((resolve) => { settle = resolve; });
    Object.defineProperty(doc, 'fonts', { configurable: true, value: { ready } });
    const section = new FakeLaidOutSection(doc, sheet, flowsText, () => settle());
    sections.set(doc, section);
    install(window as LayoutWindow);
    install(childWindow);
    return section;
}

/**
 * Runs [read] over [doc] with text flowing, as {@link layOut}'s `flowsText`
 * lays it out, and puts the section back as it was after.
 */
export function readWithTextFlowing<T>(doc: Document, read: () => T): T {
    const section = findSectionOf(doc);
    const flowedBefore = section.flowsText;
    section.flowsText = true;
    try {
        return read();
    } finally {
        section.flowsText = flowedBefore;
    }
}

/**
 * The characters of [doc] that [box] covers when text flows: the text of
 * the line its top is on, from the character its left edge is in to the
 * last one its right edge reaches into. Empty for a box on no line, 0 wide
 * or 0 high.
 */
export function readFlowedTextUnder(doc: Document, box: FakePageBox): string {
    const section = findSectionOf(doc);
    const node = listTextNodesOf(doc)[Math.round(box.top / FLOWED_CHARACTER_SIZE)];
    const line = node === undefined ? null : findFlowedLine(section, node);
    if (line === null || box.right <= box.left || box.bottom <= box.top) {
        return '';
    }
    // A small allowance, so a box whose right edge stops short of the
    // character's letter spacing still reaches into that character.
    const covered: number[] = [];
    for (let index = 0; index < node.length; index += 1) {
        const left = line.measureOffsetLeft(index);
        const right = left + line.measureUnitWidth(index);
        if (right > left && right > box.left + 1e-6 && left < box.right - 1e-6) {
            covered.push(index);
        }
    }
    return covered.length === 0 ? '' : node.data.slice(covered[0], covered[covered.length - 1] + 1);
}

/** Sets `document.hidden` of the top page and of [doc], as a locked screen does. */
export function setPageHidden(doc: Document, hidden: boolean): void {
    for (const target of [document, doc]) {
        patch(target, 'hidden', hidden);
    }
}

/** Undoes every {@link layOut} and {@link setPageHidden}; call from `afterEach`. */
export function tearDownLayout(): void {
    restorers.splice(0).reverse().forEach((restore) => restore());
    installed.clear();
    sections.clear();
    document.body.innerHTML = '';
}

/** Every text node of [doc]'s body, in document order. */
export function listTextNodesOf(doc: Document): Text[] {
    const nodes: Text[] = [];
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        nodes.push(node as Text);
    }
    return nodes;
}

/** The first text node of [doc] whose data is [data]. */
export function buildTextNode(doc: Document, data: string): Text {
    const found = listTextNodesOf(doc).find((node) => node.data === data);
    if (found === undefined) {
        throw new Error(`no text node "${data}"`);
    }
    return found;
}

/**
 * What `getComputedStyle` gives back for the values [valueByName] names by their
 * CSS names: jsdom's own declaration, so a property reads the same by
 * `getPropertyValue` and by its camelCased name.
 */
export function buildComputedStyle(valueByName: Readonly<Record<string, string>>): CSSStyleDeclaration {
    const style = document.createElement('div').style;
    Object.entries(valueByName).forEach(([name, value]) => style.setProperty(name, value));
    return style;
}
