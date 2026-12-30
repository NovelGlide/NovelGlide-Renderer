import { Paginator } from '@foliate/paginator.js';

import { FoliatePictureBoxEntity } from '../../domain/entities/FoliatePictureBoxEntity';

/** What foliate itself holds to the page (`setImageSize` in `paginator.js`). */
const PICTURE_SELECTOR = 'img, svg, video';

/** A length in viewport units, which are 0 in a hidden frame. */
const VIEWPORT_LENGTH = /\dv(?:h|w|min|max|b|i)\b/i;

/** Where the margin, border and padding at the start stand in `_listPropertyNames`. */
const MARGIN_INDEX = 3;

/**
 * Keeps the pictures of a section from being cut by the edge of the page
 * (gotcha #53). A page is a CSS column, so what is longer than the page along
 * the side pages follow one another is painted over the next one. On that side
 * foliate caps a picture to `100%` of the box around it, or to the maximum the
 * book gives it, and either may be longer than the page.
 *
 * So before each layout, a picture's maximum becomes the smaller of the
 * book's and the length of the page, which foliate keeps, as it keeps any
 * maximum it finds. A box around a picture is shortened only when the length
 * the book gives it is longer than the page, or a picture centered in it would
 * still stand across the edge. All in px: a percentage would change how a box
 * sized by its content is laid out.
 */
export class FoliatePictureLimitDataSource {
    /** The document each paginator lays out next. */
    private readonly _documents = new WeakMap<Paginator, Document>();

    /** The pictures of each document and the boxes around them. */
    private readonly _boxes = new WeakMap<Document, FoliatePictureBoxEntity[]>();

    /** The boxes shortened once, whose length has to follow the page from then on. */
    private readonly _shortenedElements = new WeakSet<Element>();

    private readonly _columnCounts = new WeakMap<Paginator, number>();
    private _isInstalled: boolean = false;

    /**
     * Wraps `columnCount` of every `Paginator`. foliate sets it at the one
     * moment that suits: the size of the page is settled, and the section is
     * laid out right after. Must run before any book opens.
     */
    install(): void {
        // Idempotence guard: the patch is global.
        if (this._isInstalled) {
            return;
        }
        this._isInstalled = true;

        const columnCounts = this._columnCounts;
        const limitPictures = this._limitPictures.bind(this);
        Object.defineProperty(Paginator.prototype, 'columnCount', {
            configurable: true,
            get(this: Paginator): number | undefined {
                return columnCounts.get(this);
            },
            set(this: Paginator, columnCount: number): void {
                columnCounts.set(this, columnCount);
                limitPictures(this, columnCount);
            },
        });
    }

    /**
     * Reads the pictures of [doc], which [paginator] has loaded and not laid
     * out yet: its frame is still `display: none`, so a computed length is the
     * one the book asks for, not the one it got.
     */
    readPictures(paginator: Paginator, doc: Document): void {
        this._documents.set(paginator, doc);
        // A file that is one `svg` has no `body`.
        const pictures = Array.from(
            doc.body?.querySelectorAll<HTMLElement>(PICTURE_SELECTOR) ?? [],
        ).filter((picture) => !picture.parentElement!.closest('svg'));
        if (pictures.length === 0) {
            return;
        }
        const elements = new Set<HTMLElement>();
        for (const picture of pictures) {
            let element = picture;
            while (element !== doc.body) {
                elements.add(element);
                element = element.parentElement!;
            }
        }
        elements.add(doc.body);

        const frame = doc.defaultView!.frameElement as HTMLElement;
        const { display } = frame.style;
        const isVertical = this._readStyle(doc.body).writingMode.startsWith('vertical');
        const names = this._listPropertyNames(isVertical);
        const lengths = new Map<Element, string[]>();
        for (const element of elements) {
            lengths.set(element, this._readLengths(element, names));
        }
        if (this._hasViewportLength(doc, elements)) {
            frame.style.display = 'block';
            for (const element of elements) {
                const shownLengths = this._readLengths(element, names);
                const [length, ...others] = lengths.get(element)!;
                lengths.set(element, [
                    length === '0px' && shownLengths[0] !== '0px' ? 'Infinity' : length,
                    ...others.map((value, i) => (value === '0px' ? shownLengths[i + 1] : value)),
                ]);
            }
            frame.style.display = display;
        }
        this._boxes.set(doc, Array.from(
            elements,
            (element) => this._buildBox(element, lengths, pictures.includes(element)),
        ));
    }

    /** The properties read of each element; [_buildBox] takes them in this order. */
    private _listPropertyNames(isVertical: boolean): string[] {
        const side = isVertical ? 'height' : 'width';
        const [start, end] = isVertical ? ['top', 'bottom'] : ['left', 'right'];
        return [
            side,
            `max-${side}`,
            `min-${side}`,
            `margin-${start}`,
            `border-${start}-width`,
            `padding-${start}`,
            `border-${end}-width`,
            `padding-${end}`,
        ];
    }

    private _readLengths(element: Element, names: readonly string[]): string[] {
        const style = this._readStyle(element);
        return names.map((name) => style.getPropertyValue(name));
    }

    /**
     * Whether the book gives [elements] a length in viewport units. foliate has
     * turned those of a CSS file to px.
     */
    private _hasViewportLength(doc: Document, elements: Iterable<Element>): boolean {
        return Array.from(doc.querySelectorAll('style'))
            .some((style) => VIEWPORT_LENGTH.test(style.textContent!))
            || Array.from(elements)
                .some((element) => VIEWPORT_LENGTH.test(element.getAttribute('style') ?? ''));
    }

    private _buildBox(
        element: HTMLElement,
        lengths: ReadonlyMap<Element, string[]>,
        isPicture: boolean,
    ): FoliatePictureBoxEntity {
        const [length, maximum, minimum, margin, ...innerEdges] = lengths.get(element)!;
        const startEdges = [margin];
        let box = element;
        while (box !== element.ownerDocument.body) {
            box = box.parentElement!;
            startEdges.push(...lengths.get(box)!.slice(MARGIN_INDEX, MARGIN_INDEX + 3));
        }
        const { boxSizing } = this._readStyle(element);
        return new FoliatePictureBoxEntity(
            element,
            isPicture,
            this._readFixedLength(element, length, maximum),
            maximum,
            minimum,
            startEdges,
            // foliate makes a picture's box `border-box`.
            isPicture || boxSizing === 'border-box' ? [] : innerEdges,
        );
    }

    /**
     * How long [element] is by its [length] and [maximum], or null when the
     * box it stands in, or what is in it, decides. A table is always as wide
     * as its cells need.
     */
    private _readFixedLength(element: Element, length: string, maximum: string): number | null {
        const isFixed = (length.endsWith('px') || length === 'Infinity')
            && (maximum.endsWith('px') || maximum === 'none')
            && !this._readStyle(element).display.startsWith('table');
        return isFixed ? Math.min(parseFloat(length), parseFloat(maximum) || Infinity) : null;
    }

    /** Limits what [paginator] is about to lay out in [columnCount] columns a page. */
    private _limitPictures(paginator: Paginator, columnCount: number): void {
        const doc = this._documents.get(paginator);
        const boxes = doc && this._boxes.get(doc);
        if (!boxes) {
            return;
        }
        const { size, sideProp } = paginator;
        // The column foliate is about to make (`#beforeRender`).
        const top = paginator.shadowRoot!.getElementById('top')!;
        const gapShare = parseFloat(getComputedStyle(top).getPropertyValue('--_gap')) / 100;
        const gap = (gapShare / (1 - gapShare)) * size;
        const pageLength = size / columnCount - gap;
        for (const box of boxes) {
            const room = Math.max(
                0,
                pageLength - this._sumEdges([...box.startEdges, ...box.innerEdges], pageLength),
            );
            if (box.isPicture) {
                this._limitPicture(box, sideProp, room);
            } else {
                this._limitBox(box, sideProp, room);
            }
        }
    }

    private _limitPicture(box: FoliatePictureBoxEntity, side: string, room: number): void {
        this._limitMinimum(box, side, room);
        const { element, maximum } = box;
        // foliate takes a maximum of 0 for none, too.
        const bookMaximum = maximum === 'none' || maximum === '0px' ? '100%' : maximum;
        if (bookMaximum.includes('%')) {
            this._write(element, `max-${side}`, `min(${bookMaximum}, ${room}px)`);
        } else if (bookMaximum.endsWith('px')) {
            this._write(element, `max-${side}`, `${Math.min(parseFloat(bookMaximum), room)}px`);
        }
        // A keyword (`max-content`) stays as the book has it.
    }

    /** Shortens [box] to [room], or gives it back the length the book gave it. */
    private _limitBox(box: FoliatePictureBoxEntity, side: string, room: number): void {
        this._limitMinimum(box, side, room);
        const { element, length, maximum } = box;
        if (length === null || !this._needsLimit(element, length > room)) {
            return;
        }
        if (element.localName === 'body') {
            // foliate takes the maximum off `body`.
            this._write(element, side, `${Math.min(length, room)}px`);
        } else {
            this._write(element, `max-${side}`, length > room ? `${room}px` : maximum);
        }
    }

    private _limitMinimum(box: FoliatePictureBoxEntity, side: string, room: number): void {
        const { element, minimum } = box;
        if (minimum.endsWith('px') && this._needsLimit(element, parseFloat(minimum) > room)) {
            this._write(element, `min-${side}`, `${Math.min(parseFloat(minimum), room)}px`);
        }
    }

    /** Whether [element] is too long for the page, or was once: then its limit has to be undone. */
    private _needsLimit(element: Element, isTooLong: boolean): boolean {
        if (isTooLong) {
            this._shortenedElements.add(element);
        }
        return this._shortenedElements.has(element);
    }

    /** How much [edges] take of a page of [pageLength]; a negative margin takes nothing. */
    private _sumEdges(edges: readonly string[], pageLength: number): number {
        return edges
            // `auto` is not a number, and takes only what is left.
            .map((edge) => (parseFloat(edge) || 0) * (edge.endsWith('%') ? pageLength / 100 : 1))
            .reduce((sum, length) => sum + Math.max(0, length), 0);
    }

    private _write(element: HTMLElement | SVGElement, name: string, value: string): void {
        element.style.setProperty(name, value, 'important');
    }

    private _readStyle(element: Element): CSSStyleDeclaration {
        return element.ownerDocument.defaultView!.getComputedStyle(element);
    }
}
