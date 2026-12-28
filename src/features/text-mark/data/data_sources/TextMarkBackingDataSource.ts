import type { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';
import { BookTextViewportRectEntity } from '../../../../core/book-text/domain/entities/BookTextViewportRectEntity';
import { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import { TextMarkBackingColorEntity } from '../../domain/entities/TextMarkBackingColorEntity';
import { TextMarkBackingLayerEntity } from '../../domain/entities/TextMarkBackingLayerEntity';
import { TextMarkMarginEntity } from '../../domain/entities/TextMarkMarginEntity';
import { TextMarkInlineStyleEntity } from '../../domain/entities/TextMarkInlineStyleEntity';
import type { TextMarkNodeBoxesEntity } from '../../domain/entities/TextMarkNodeBoxesEntity';

/** The contrast WCAG AAA asks of body text. */
const ENOUGH_CONTRAST = 7;

/**
 * How far a background may be painted from where it's placed: a browser moves
 * it to whole device pixels. It's placed this far inside the negative's box, or
 * a line of it could stick out, not inverted.
 */
const EDGE_GAP_PX = 1;

/**
 * How far inside its block a background may end, for the same reason. Less than
 * {@link EDGE_GAP_PX}, as a line's first letter starts at the block's edge.
 */
const BLOCK_EDGE_GAP_PX = 0.5;

/** What of a `style` attribute the layers write over. */
const LAYER_PROPERTIES = [
    'background-image', 'background-position', 'background-size',
    'background-repeat', 'background-origin', 'background-clip',
];

/**
 * Where a `style` attribute can say them. The shorthand comes first: one written
 * with a variable has no longhands to read.
 */
const OWN_PROPERTIES = ['background', ...LAYER_PROPERTIES];

/** The variable on a section document's root that holds the page colour. */
const PAGE_COLOR_VARIABLE = '--reader-page-color';

/**
 * The solid colour behind the text a mark inverts, so the inverted text
 * stands out whatever the book paints under it.
 *
 * It has to be under the glyphs, and no node may be added to the document, so
 * it's painted as extra background layers of the block the text sits in, on
 * top of the block's own. Nothing outside the marked boxes changes. The layers
 * are inline styles, not a rule of `book-content.sass`: that sheet doesn't
 * reach a fixed-layout page, where text over a picture is most common. The
 * background of the block's own `style` attribute is kept and put back when the
 * mark goes, and no more of it: other code may change the rest meanwhile.
 *
 * The colour is the one the text already sits on (the nearest opaque
 * background colour above it, else the page colour) as long as the inverted
 * text stands out from it, so on a plain page the mark is just the negative.
 * Otherwise it's black or white, whichever the text stands out from more.
 *
 * A background ends at its block's edge and is moved to whole device pixels,
 * so along the edges of the mark a picture could show through, inverted, as a
 * line. {@link paint} answers those margins, for the drawing to fill.
 *
 * Text straight under the `body` gets none: the browser paints the body's
 * background over the whole page, and foliate copies it round the page. Nor
 * does fully transparent text, such as the text layer over a scanned page: a
 * solid colour would hide the scan.
 */
export class TextMarkBackingDataSource {
    private readonly _white = new SharedCssColorEntity('rgb(255, 255, 255)');

    private readonly _black = new SharedCssColorEntity('rgb(0, 0, 0)');

    /** What each mark key painted in a document: the layers on each block. */
    private readonly _layersByKeyMap = new WeakMap<
        Document,
        Map<string, Map<HTMLElement, TextMarkBackingLayerEntity[]>>
    >();

    /** The background each painted block's own `style` attribute gives it. */
    private readonly _ownStylesMap = new WeakMap<HTMLElement, TextMarkInlineStyleEntity[]>();

    constructor(private readonly _bookTextBlockDataSource: BookTextBlockDataSource) {}

    /**
     * Paints the colour behind [nodeBoxesList], marked in [doc] under [key],
     * in place of what [key] painted. Answers the margins of those boxes it
     * leaves unfilled where what is under them would show.
     */
    paint(
        doc: Document,
        key: string,
        nodeBoxesList: readonly TextMarkNodeBoxesEntity[],
    ): TextMarkMarginEntity[] {
        this.erase(doc, key);
        const boxesByBlock = new Map<HTMLElement, TextMarkNodeBoxesEntity[]>();
        for (const nodeBoxes of nodeBoxesList) {
            const block = this._bookTextBlockDataSource
                .findLaidOutBlock(nodeBoxes.node) as HTMLElement;
            if (block !== doc.body && block !== doc.documentElement) {
                boxesByBlock.set(block, [...boxesByBlock.get(block) ?? [], nodeBoxes]);
            }
        }
        // Every read comes before the first write, which would make the
        // browser work the styles out again.
        const layersByBlock = new Map<HTMLElement, TextMarkBackingLayerEntity[]>();
        boxesByBlock.forEach((blockBoxes, block) => {
            layersByBlock.set(block, this._buildLayers(block, blockBoxes));
        });
        const layersByKey = this._findLayersByKey(doc).set(key, layersByBlock);
        layersByBlock.forEach((_, block) => this._writeLayers(block, layersByKey));
        return this._buildMargins(
            nodeBoxesList.flatMap(({ boxes }) => boxes),
            [...layersByBlock.values()].flat(),
        );
    }

    /** Takes what [key] painted off [doc]. */
    erase(doc: Document, key: string): void {
        const layersByKey = this._findLayersByKey(doc);
        const layersByBlock = layersByKey.get(key);
        layersByKey.delete(key);
        layersByBlock?.forEach((_, block) => this._writeLayers(block, layersByKey));
    }

    private _findLayersByKey(
        doc: Document,
    ): Map<string, Map<HTMLElement, TextMarkBackingLayerEntity[]>> {
        const found = this._layersByKeyMap.get(doc);
        if (found !== undefined) {
            return found;
        }
        const layersByKey = new Map<string, Map<HTMLElement, TextMarkBackingLayerEntity[]>>();
        this._layersByKeyMap.set(doc, layersByKey);
        return layersByKey;
    }

    /**
     * Puts the background of [block]'s own `style` attribute back, then the layers
     * every key of [layersByKey] has on it, if any, over its own background.
     */
    private _writeLayers(
        block: HTMLElement,
        layersByKey: ReadonlyMap<string, ReadonlyMap<HTMLElement, TextMarkBackingLayerEntity[]>>,
    ): void {
        const ownStyles = this._ownStylesMap.get(block);
        if (ownStyles === undefined) {
            this._ownStylesMap.set(block, this._readOwnStyles(block));
        } else {
            this._restoreOwnStyles(block, ownStyles);
        }
        const layers = [...layersByKey.values()]
            .flatMap((layersByBlock) => layersByBlock.get(block) ?? []);
        if (layers.length === 0) {
            this._ownStylesMap.delete(block);
            return;
        }
        // A block with boxes sits in a document a frame shows.
        const computed = block.ownerDocument.defaultView!.getComputedStyle(block);
        const layerValuesMap = new Map<string, string[]>([
            ['background-image', layers.map(({ backingColor: { color: { value } } }) => (
                `linear-gradient(${value}, ${value})`
            ))],
            ['background-position', layers.map(({ left, top }) => `${left}px ${top}px`)],
            ['background-size', layers.map(({ width, height }) => `${width}px ${height}px`)],
            ['background-repeat', layers.map(() => 'no-repeat')],
            ['background-origin', layers.map(() => 'border-box')],
            ['background-clip', layers.map(() => 'border-box')],
        ]);
        // Read whole before the first is written: the computed style is live.
        const values = [...layerValuesMap].map(([property, layerValues]) => (
            [property, [...layerValues, computed.getPropertyValue(property)].join(', ')]
        ));
        values.forEach(([property, value]) => {
            block.style.setProperty(property, value, 'important');
        });
    }

    private _readOwnStyles({ style }: HTMLElement): TextMarkInlineStyleEntity[] {
        return OWN_PROPERTIES
            .map((property) => new TextMarkInlineStyleEntity(
                property,
                style.getPropertyValue(property),
                style.getPropertyPriority(property),
            ))
            .filter(({ value }) => value !== '');
    }

    private _restoreOwnStyles(
        block: HTMLElement,
        ownStyles: readonly TextMarkInlineStyleEntity[],
    ): void {
        // Not the shorthand: it would take the block's background colour along.
        LAYER_PROPERTIES.forEach((property) => block.style.removeProperty(property));
        ownStyles.forEach(({ property, value, priority }) => {
            block.style.setProperty(property, value, priority);
        });
        if (block.style.length === 0) {
            block.removeAttribute('style');
        }
    }

    /** The layers behind [nodeBoxesList], text of [block]. */
    private _buildLayers(
        block: HTMLElement,
        nodeBoxesList: readonly TextMarkNodeBoxesEntity[],
    ): TextMarkBackingLayerEntity[] {
        const fragments = Array.from(block.getClientRects());
        // A block with boxes sits in a document a frame shows.
        const isVertical = block.ownerDocument.defaultView!
            .getComputedStyle(block).writingMode === 'vertical-rl';
        const pictures = this._bookTextBlockDataSource
            .findPicturesUnder(block.ownerDocument.documentElement)
            .map((picture) => picture.getBoundingClientRect());
        return nodeBoxesList.flatMap(({ node, boxes }) => {
            const isOverPicture = boxes.some((box) => (
                pictures.some((picture) => box.hasOverlapWith(picture))
            ));
            const color = this._chooseColor(node, isOverPicture);
            return color === null
                ? []
                : boxes.flatMap((box) => (
                    this._buildLayer(block, fragments, isVertical, box, color) ?? []
                ));
        });
    }

    /**
     * The layer of [color] over [box], a box of the viewport; null when it's
     * outside [block], where a background doesn't reach.
     *
     * Columns split a block into [fragments], one box per column, but place its
     * background as if they were still in one piece: down the page one after
     * the other, or in a vertical document ([isVertical]) from right to left.
     */
    private _buildLayer(
        block: HTMLElement,
        fragments: readonly DOMRect[],
        isVertical: boolean,
        box: BookTextViewportRectEntity,
        color: TextMarkBackingColorEntity,
    ): TextMarkBackingLayerEntity | null {
        const index = fragments.findIndex((rect) => box.hasOverlapWith(rect));
        if (index < 0) {
            return null;
        }
        const fragment = fragments[index];
        const before = fragments.slice(0, index);
        const after = fragments.slice(index + 1);
        const offsetX = isVertical ? after.reduce((sum, rect) => sum + rect.width, 0) : 0;
        const offsetY = isVertical ? 0 : before.reduce((sum, rect) => sum + rect.height, 0);
        const scaleX = this._measureScale(fragments, fragment.width, block.offsetWidth);
        const scaleY = this._measureScale(fragments, fragment.height, block.offsetHeight);
        const placedBox = this._buildInsetBox(box);
        return new TextMarkBackingLayerEntity(
            color,
            (offsetX + placedBox.left - fragment.left) / scaleX,
            (offsetY + placedBox.top - fragment.top) / scaleY,
            (placedBox.right - placedBox.left) / scaleX,
            (placedBox.bottom - placedBox.top) / scaleY,
            box,
            this._buildInsetBox(placedBox).cutTo(new DOMRect(
                fragment.left + BLOCK_EDGE_GAP_PX,
                fragment.top + BLOCK_EDGE_GAP_PX,
                fragment.width - 2 * BLOCK_EDGE_GAP_PX,
                fragment.height - 2 * BLOCK_EDGE_GAP_PX,
            )),
        );
    }

    /** [box] without {@link EDGE_GAP_PX} along each edge. */
    private _buildInsetBox(box: BookTextViewportRectEntity): BookTextViewportRectEntity {
        return new BookTextViewportRectEntity(
            box.left + EDGE_GAP_PX,
            box.top + EDGE_GAP_PX,
            box.right - EDGE_GAP_PX,
            box.bottom - EDGE_GAP_PX,
        );
    }

    /**
     * What is left of the box of each of [layers] once every layer's filled
     * part and every one of [boxes] with no layer is taken out of it. None for
     * a layer of the colour already there: nothing else shows round it.
     */
    private _buildMargins(
        boxes: readonly BookTextViewportRectEntity[],
        layers: readonly TextMarkBackingLayerEntity[],
    ): TextMarkMarginEntity[] {
        const visibleLayers = layers.filter(({ backingColor }) => !backingColor.isAlreadyBehind);
        const layeredBoxes = new Set(layers.map(({ box }) => box));
        const filledRects = [
            ...layers.map(({ filledBox }) => filledBox),
            ...boxes.filter((box) => !layeredBoxes.has(box)),
        ].map(({
            left, top, right, bottom,
        }) => (
            new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top))
        ));
        return visibleLayers.map(({ backingColor: { color }, box }) => {
            // Only a colour a contrast could be measured with is painted.
            const negative = color.buildNegative()!;
            return new TextMarkMarginEntity(negative, filledRects.reduce(
                (pieces, rect) => pieces.flatMap((piece) => piece.splitAroundInRows(rect)),
                [box],
            ));
        });
    }

    /**
     * How much a transform scales a block shown [shownSize] px long and laid
     * out [laidOutSize] px long, as fixed-layout books do to fit their text:
     * a background is placed before the transform. 1 when the two differ only
     * by the rounding of `offsetWidth`, or when columns split the block.
     */
    private _measureScale(
        fragments: readonly DOMRect[],
        shownSize: number,
        laidOutSize: number,
    ): number {
        return fragments.length > 1
            || !(laidOutSize > 0)
            || Math.abs(shownSize - laidOutSize) < 1
            ? 1
            : shownSize / laidOutSize;
    }

    /**
     * The colour to paint behind [node]; null for none. [isOverPicture] says
     * whether a picture of the page lies under its text.
     */
    private _chooseColor(node: Text, isOverPicture: boolean): TextMarkBackingColorEntity | null {
        // A text node with boxes sits in an element of a document a frame shows.
        const parent = node.parentElement!;
        const textColor = new SharedCssColorEntity(
            node.ownerDocument.defaultView!.getComputedStyle(parent).color,
        );
        // A colour written another way can't be compared: the plain negative.
        if (textColor.isFullyTransparent || this._measureContrast(textColor, this._white) === 0) {
            return null;
        }
        const { color, isAlreadyBehind } = this._findColorBehind(parent);
        if (Math.floor(this._measureContrast(textColor, color)) >= ENOUGH_CONTRAST) {
            return new TextMarkBackingColorEntity(color, isAlreadyBehind && !isOverPicture);
        }
        const [clearest] = [this._white, this._black].sort((a, b) => (
            this._measureContrast(textColor, b) - this._measureContrast(textColor, a)
        ));
        return new TextMarkBackingColorEntity(clearest, false);
    }

    /** The contrast of the two colours once inverted; 0 when it can't be told. */
    private _measureContrast(textColor: SharedCssColorEntity, color: SharedCssColorEntity): number {
        return textColor.measureInvertedContrastWith(color) ?? 0;
    }

    /** The nearest opaque background colour of [element] or an ancestor, else the page colour. */
    private _findColorBehind(element: Element): TextMarkBackingColorEntity {
        const view = element.ownerDocument.defaultView!;
        let hasPicture = false;
        for (let at: Element | null = element; at !== null; at = at.parentElement) {
            const style = view.getComputedStyle(at);
            hasPicture ||= style.backgroundImage !== 'none';
            const color = new SharedCssColorEntity(style.backgroundColor);
            if (color.isOpaque) {
                return new TextMarkBackingColorEntity(color, !hasPicture);
            }
        }
        const pageColor = new SharedCssColorEntity(
            view.getComputedStyle(element.ownerDocument.documentElement)
                .getPropertyValue(PAGE_COLOR_VARIABLE),
        );
        return new TextMarkBackingColorEntity(pageColor, !hasPicture);
    }
}
