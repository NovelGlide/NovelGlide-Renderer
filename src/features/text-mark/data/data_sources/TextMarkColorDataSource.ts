import type { BookTextBackdropDataSource } from '../../../../core/book-text/data/data_sources/BookTextBackdropDataSource';
import { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import { SHARED_SVG_NAMESPACE } from '../../../../core/shared/domain/entities/SharedSvgNamespace';
import { TextMarkBackdropEntity } from '../../domain/entities/TextMarkBackdropEntity';
import { TextMarkColoredShapeEntity } from '../../domain/entities/TextMarkColoredShapeEntity';

/** The variable on the outer page's root that holds the reader's page colour. */
const PAGE_COLOR_VARIABLE = '--reader-page-color';

/** What a shape coloured here has, so that it's found again. */
const COLORED_SHAPE_ATTRIBUTE = 'data-reader-mark';

/**
 * The colours of the shapes marks are made of on foliate's overlay: draws one shape
 * for each stretch of a range the book paints another background behind, and colours
 * it by that background and by the text (`TextMarkBackdropEntity`).
 */
export class TextMarkColorDataSource {
    private readonly _coloredShapes = new WeakMap<SVGElement, TextMarkColoredShapeEntity>();

    constructor(private readonly _bookTextBackdropDataSource: BookTextBackdropDataSource) {}

    /** What [drawShape] fills under each stretch of [range], in the colour [readColor] gives. */
    drawFills(
        range: Range,
        readColor: () => string,
        drawShape: (stretch: Range) => SVGElement,
    ): SVGElement {
        return this._drawStretches(range, readColor, drawShape, true);
    }

    /** The lines [drawShape] draws along each stretch of [range], in that of [readColor]. */
    drawLines(
        range: Range,
        readColor: () => string,
        drawShape: (stretch: Range) => SVGElement,
    ): SVGElement {
        return this._drawStretches(range, readColor, drawShape, false);
    }

    /** Colours the line [shape] by what is behind the text of [doc] in [boxes]; answers it. */
    colorLineAt(
        shape: SVGElement,
        doc: Document,
        boxes: readonly DOMRect[],
        readColor: () => string,
    ): SVGElement {
        const box = this._findDrawnBox(boxes);
        const element = (box === undefined
            ? null
            : doc.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
            ?? doc.body;
        this._register(shape, new TextMarkColoredShapeEntity(
            [element],
            this._bookTextBackdropDataSource.findBackdropAt(element, () => box),
            readColor,
            false,
        ));
        return shape;
    }

    /** Colours the shapes in [overlays] again, by the text and the page as they are now. */
    recolorShapes(overlays: readonly Element[]): void {
        const shapes = overlays.flatMap((overlay) => (
            Array.from(overlay.querySelectorAll<SVGElement>(`[${COLORED_SHAPE_ATTRIBUTE}]`))
        ));
        for (const shape of shapes) {
            this._color(shape, this._coloredShapes.get(shape)!);
        }
    }

    private _drawStretches(
        range: Range,
        readColor: () => string,
        drawShape: (stretch: Range) => SVGElement,
        isFill: boolean,
    ): SVGElement {
        const stretches = this._splitAtBackdrops(range);
        const shapes = stretches.map((stretch) => {
            const shape = drawShape(stretch);
            const textElements = this._findTextElements(stretch);
            this._register(shape, new TextMarkColoredShapeEntity(
                textElements,
                this._findBackdropIn(stretch, textElements[0]),
                readColor,
                isFill,
            ));
            return shape;
        });
        if (shapes.length === 1) {
            return shapes[0];
        }
        const group = document.createElementNS(SHARED_SVG_NAMESPACE, 'g');
        group.append(...shapes);
        return group;
    }

    private _register(shape: SVGElement, coloredShape: TextMarkColoredShapeEntity): void {
        shape.toggleAttribute(COLORED_SHAPE_ATTRIBUTE, true);
        this._coloredShapes.set(shape, coloredShape);
        this._color(shape, coloredShape);
    }

    private _color(
        shape: SVGElement,
        {
            textElements, bookColor, readColor, isFill,
        }: TextMarkColoredShapeEntity,
    ): void {
        const color = new SharedCssColorEntity(readColor());
        // A colour written another way can't be judged, and one that shows nothing needn't be.
        if (color.rgb === null || color.isFullyTransparent) {
            return;
        }
        const backdrop = this._readBackdrop(textElements, bookColor);
        if (isFill) {
            const fill = backdrop.chooseFill(color);
            shape.setAttribute('fill', fill.color.value);
            shape.style.setProperty('opacity', '1');
            shape.style.setProperty('mix-blend-mode', fill.blendMode);
        } else {
            const isStroke = shape.getAttribute('fill') === 'none';
            shape.setAttribute(isStroke ? 'stroke' : 'fill', backdrop.chooseLineColor(color).value);
        }
    }

    private _readBackdrop(
        textElements: readonly Element[],
        bookColor: SharedCssColorEntity,
    ): TextMarkBackdropEntity {
        const pageValue = document.documentElement.style.getPropertyValue(PAGE_COLOR_VARIABLE);
        const pageColor = pageValue === '' ? null : new SharedCssColorEntity(pageValue);
        // foliate may still draw in a document whose frame is gone: its texts have no colour.
        const view = textElements[0].ownerDocument.defaultView ?? window;
        const textColors = new Set(textElements
            .map((element) => view.getComputedStyle(element).color));
        // While a negative is drawn, the frame paints the reader's page under the book's.
        const frame = view.frameElement as HTMLElement | null;
        const framePageColor = frame !== null && frame.style.backgroundColor !== ''
            ? pageColor
            : null;
        return new TextMarkBackdropEntity(
            framePageColor === null ? bookColor : bookColor.buildOver(framePageColor),
            pageColor,
            [...textColors].map((value) => new SharedCssColorEntity(value))
                // One written another way can't be judged.
                .filter(({ rgb, isFullyTransparent }) => rgb !== null && !isFullyTransparent),
        );
    }

    /**
     * [range] in stretches that each have one background behind all their text, in
     * document order; [range] itself when that is one.
     */
    private _splitAtBackdrops(range: Range): Range[] {
        const stretches: Range[] = [];
        let backdrop: string | null = null;
        for (const node of this._listTextNodes(range)) {
            const nodeRange = node.ownerDocument.createRange();
            nodeRange.selectNodeContents(node);
            const nodeBackdrop = this._findBackdropIn(nodeRange, node.parentElement!).value;
            if (backdrop !== null && nodeBackdrop !== backdrop) {
                const rest = (stretches.pop() ?? range).cloneRange();
                const stretch = rest.cloneRange();
                stretch.setEndBefore(node);
                rest.setStart(node, 0);
                stretches.push(stretch, rest);
            }
            backdrop = nodeBackdrop;
        }
        return stretches.length === 0 ? [range] : stretches;
    }

    /** What the book paints behind the text of [range], which starts in [element]. */
    private _findBackdropIn(range: Range, element: Element): SharedCssColorEntity {
        return this._bookTextBackdropDataSource.findBackdropAt(
            element,
            () => this._findDrawnBox(Array.from(range.getClientRects())),
        );
    }

    /** The first of [boxes] that isn't empty. */
    private _findDrawnBox(boxes: readonly DOMRect[]): DOMRect | undefined {
        return boxes.find(({ width, height }) => width > 0 && height > 0);
    }

    /** The elements the text of [range] is in, each once; with none, the one it starts in. */
    private _findTextElements(range: Range): Element[] {
        const elements = new Set<Element>();
        for (const { parentElement } of this._listTextNodes(range)) {
            elements.add(parentElement!);
        }
        if (elements.size > 0) {
            return [...elements];
        }
        const { startContainer } = range;
        return [startContainer.nodeType === Node.ELEMENT_NODE
            ? startContainer as Element
            : startContainer.parentElement!];
    }

    /** The text nodes with text in [range], in document order. */
    private _listTextNodes(range: Range): Text[] {
        const root = range.commonAncestorContainer;
        const walker = root.ownerDocument!.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        // From the start of the range, not of the root, which may be a whole chapter.
        walker.currentNode = range.startContainer;
        const nodes: Text[] = [];
        let node: Node | null = range.startContainer.nodeType === Node.TEXT_NODE
            ? range.startContainer
            : walker.nextNode();
        while (node !== null && range.comparePoint(node, 0) <= 0) {
            if (range.intersectsNode(node) && (node as Text).data.trim() !== '') {
                nodes.push(node as Text);
            }
            node = walker.nextNode();
        }
        return nodes;
    }
}
