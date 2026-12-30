/** What foliate itself holds to the page (`setImageSize` in `paginator.js`). */
const PICTURE_SELECTOR = 'img, svg, video';

/** Displays that size a box by what is in it, or hand their items that size. */
const CONTENT_SIZED_DISPLAYS = ['inline-block', 'flex', 'inline-flex', 'grid', 'inline-grid'];

/**
 * Keeps the pictures of a section from being cut by the edge of the page
 * (gotcha #53). A page is a CSS column, so what is longer than the page along
 * the side pages follow one another (the height in vertical text, else the
 * width) is painted over the next one. foliate caps a picture on that side to
 * `100%` of the box around it, or to the maximum the book gives it, and either
 * may be longer than the page.
 *
 * So the picture's maximum, and that of each box around it with a length of
 * its own, becomes the smaller of the book's and 100% of what it stands in.
 * foliate keeps a maximum that is already set, and a percentage follows a
 * resized window with nothing to work out again.
 */
export class FoliatePictureLimitDataSource {
    /**
     * Limits the pictures of [doc], a section foliate has loaded and not laid
     * out yet: its frame is still `display: none`, so a computed length is the
     * one the book asks for, not the one it got.
     */
    limitPictures(doc: Document): void {
        // A file that is one `svg` has no `body`.
        const pictures = Array.from(doc.body?.querySelectorAll(PICTURE_SELECTOR) ?? [])
            .filter((picture) => !picture.parentElement!.closest('svg'));
        if (pictures.length === 0) {
            return;
        }
        const isVertical = this._isVertical(doc.body);
        const side = isVertical ? 'height' : 'width';
        const roomByElement = new Map<Element, string>();
        for (const picture of pictures) {
            this._addRoom(picture, isVertical, roomByElement);
            for (const box of this._listBoxesAround(picture)) {
                const style = this._readStyle(box);
                const hasLength = style.getPropertyValue(side) !== 'auto'
                    || this._isLength(style.getPropertyValue(`min-${side}`));
                if (hasLength && !style.display.startsWith('table')) {
                    this._addRoom(box, isVertical, roomByElement);
                }
            }
        }
        this._writeLimits(doc, side, roomByElement);
    }

    /**
     * Adds to [roomByElement] the length [element] has room for in the box it
     * stands in, less its own margins and what its padding and borders add. Not
     * when that box runs the other way: a percentage of its length may stand
     * for nothing there, and would drop the book's own maximum.
     */
    private _addRoom(
        element: Element,
        isVertical: boolean,
        roomByElement: Map<Element, string>,
    ): void {
        if (this._isVertical(element.parentElement!) !== isVertical) {
            return;
        }
        const style = this._readStyle(element);
        const [start, end] = isVertical ? ['top', 'bottom'] : ['left', 'right'];
        const properties = [`margin-${start}`, `margin-${end}`];
        // foliate makes a picture's box `border-box`.
        if (style.boxSizing !== 'border-box' && !element.matches(PICTURE_SELECTOR)) {
            properties.push(
                `padding-${start}`,
                `padding-${end}`,
                `border-${start}-width`,
                `border-${end}-width`,
            );
        }
        const lengths = properties.map((property) => style.getPropertyValue(property))
            .filter(this._isLength);
        roomByElement.set(element, ['100%', ...lengths].join(' - '));
    }

    /**
     * Writes the limits. The book's own are read with the section's frame
     * shown for a moment, since `vh` and `vw` are 0 in a hidden one.
     */
    private _writeLimits(doc: Document, side: string, roomByElement: Map<Element, string>): void {
        const frame = doc.defaultView!.frameElement as HTMLElement;
        const { display } = frame.style;
        frame.style.display = 'block';
        const limits = Array.from(roomByElement, ([element, room]) => {
            const style = this._readStyle(element);
            return {
                element,
                room,
                maximum: style.getPropertyValue(`max-${side}`),
                minimum: style.getPropertyValue(`min-${side}`),
            };
        });
        frame.style.display = display;

        for (const {
            element, room, maximum, minimum,
        } of limits) {
            const { style } = element as HTMLElement;
            if (!this._isLength(maximum)) {
                style.setProperty(`max-${side}`, `calc(${room})`, 'important');
            } else if (maximum.includes('%') || !this._isSizedByContent(element)) {
                style.setProperty(`max-${side}`, `min(${room}, ${maximum})`, 'important');
            }
            if (this._isLength(minimum)) {
                style.setProperty(`min-${side}`, `min(${room}, ${minimum})`, 'important');
            }
        }
    }

    /**
     * Whether a box around [element] takes its length from what is in it. Such
     * a box ignores a maximum with a percentage in it and would grow past the
     * one the book gives in px, so that one stays as it is.
     */
    private _isSizedByContent(element: Element): boolean {
        return this._listBoxesAround(element).some((box) => {
            const { display, cssFloat, position } = this._readStyle(box);
            return CONTENT_SIZED_DISPLAYS.includes(display)
                || display.startsWith('table')
                || cssFloat !== 'none'
                || position === 'absolute'
                || position === 'fixed';
        });
    }

    /** The elements around [element], from its parent out, `body` left out. */
    private _listBoxesAround(element: Element): Element[] {
        const boxes: Element[] = [];
        let box = element.parentElement!;
        while (box !== element.ownerDocument.body) {
            boxes.push(box);
            box = box.parentElement!;
        }
        return boxes;
    }

    private _isVertical(element: Element): boolean {
        return this._readStyle(element).writingMode.startsWith('vertical');
    }

    /** Whether a computed [value] is a length that isn't 0; `none` and `auto` are not. */
    private _isLength(value: string): boolean {
        return /[1-9]/.test(value);
    }

    private _readStyle(element: Element): CSSStyleDeclaration {
        return element.ownerDocument.defaultView!.getComputedStyle(element);
    }
}
