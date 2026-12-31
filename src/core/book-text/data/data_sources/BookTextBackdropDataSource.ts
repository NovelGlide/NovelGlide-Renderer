import { BookTextBackgroundEntity } from '../../domain/entities/BookTextBackgroundEntity';
import { BookTextBackgroundLayerEntity } from '../../domain/entities/BookTextBackgroundLayerEntity';
import { BookTextPictureEntity } from '../../domain/entities/BookTextPictureEntity';
import { SharedCssColorEntity } from '../../../shared/domain/entities/SharedCssColorEntity';

/**
 * One layer of a computed `background-image`: all up to a comma outside its parentheses,
 * which a colour or a `calc()` in a gradient nests twice more.
 */
const IMAGE_LAYER = /(?:[^,()]|\((?:"(?:[^"\\]|\\.)*"|[^()"]|\((?:[^()]|\([^()]*\))*\))*\))+/g;

/** How the layer of a picture starts, before the URL; `")` ends it. */
const PICTURE_START = 'url("';

const COLOR = /rgba?\([^)]*\)/g;

/** The pictures with pixels to read. A drawing in the markup (`svg`) has none. */
const BITMAP_SELECTOR = 'img, image';

/** A picture is averaged from this many pixels each way. */
const SAMPLE_SIZE_PX = 8;

/**
 * What a book paints behind an element's text in a section document: every
 * background from the element up to the root, one over another, the
 * translucent ones too. A picture counts as its average colour, and a gradient
 * as that of its stops. {@link findBackdrop} goes by the elements the text is
 * in; {@link findBackdropAt} also sees a picture the text is placed over, as on
 * most pages of a fixed layout.
 */
export class BookTextBackdropDataSource {
    private readonly _transparent = new SharedCssColorEntity('rgba(0, 0, 0, 0)');

    /**
     * The background of each element met, read once: the read-aloud mark paints on some
     * of them later.
     */
    private readonly _backgroundsByElement = new WeakMap<Element, BookTextBackgroundEntity>();

    /** What is behind each element met; empty again once there is more to know. */
    private _backdropsByElement = new WeakMap<Element, SharedCssColorEntity>();

    /** Each background picture that has been read, by its URL; null for one that can't be. */
    private readonly _picturesByUrl = new Map<string, BookTextPictureEntity | null>();

    /** The background pictures met that haven't been read yet, by URL. */
    private readonly _pendingReadsByUrl = new Map<string, Promise<void>>();

    /**
     * Whether an image was left out because the box it is in had no size yet: foliate
     * tells of a load before it shows the frame.
     */
    private _hasUnmeasured = false;

    /** The average colour of each picture of a page found under text; null if it can't be read. */
    private readonly _colorsByBitmap = new WeakMap<Element, SharedCssColorEntity | null>();

    private readonly _hasBitmapsByDoc = new WeakMap<Document, boolean>();

    /**
     * The colour the book paints behind the text of [element], an element of a
     * document a frame shows. Fully transparent where only the reader's page
     * is, and translucent where that shows through. A picture that hasn't been read
     * yet is left out, and so is an image that may be an ornament while the page isn't
     * laid out: {@link finishBackdropsAsync} says when there are new answers.
     */
    findBackdrop(element: Element): SharedCssColorEntity {
        const unread: Element[] = [];
        let at: Element | null = element;
        while (at !== null && !this._backdropsByElement.has(at)) {
            unread.push(at);
            at = at.parentElement;
        }
        let backdrop = at === null ? this._transparent : this._backdropsByElement.get(at)!;
        for (const next of unread.reverse()) {
            backdrop = this._paintBackground(next, backdrop);
            this._backdropsByElement.set(next, backdrop);
        }
        return backdrop;
    }

    /**
     * The same for the text of [element] in the box [findBox] gives, on a page that
     * is laid out. Only a document with pictures asks for the box.
     */
    findBackdropAt(element: Element, findBox: () => DOMRect | undefined): SharedCssColorEntity {
        const box = this._hasBitmaps(element.ownerDocument) ? findBox() : undefined;
        if (box === undefined) {
            return this.findBackdrop(element);
        }
        const stack = element.ownerDocument
            .elementsFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        const index = stack.findIndex((at) => at.matches(BITMAP_SELECTOR));
        const color = index < 0
            ? null
            : this._findBitmapColor(stack[index] as HTMLImageElement | SVGImageElement);
        if (color === null) {
            return this.findBackdrop(element);
        }
        // From the picture up: what it is in, itself, then what the text is in over it.
        return stack.slice(0, index)
            .filter((at) => at.contains(element))
            .reduceRight(
                (under, at) => this._paintBackground(at, under),
                color.buildOver(this.findBackdrop(stack[index])),
            );
    }

    /**
     * Reads the pictures {@link findBackdrop} has left out so far. Completes with
     * whether it left out anything, so that what was asked before has to be asked again.
     * Called as a document loads, it completes after foliate has laid the document out,
     * which it does in the same task.
     */
    async finishBackdropsAsync(): Promise<boolean> {
        const reads = [...this._pendingReadsByUrl.values()];
        const hadUnmeasured = this._hasUnmeasured;
        this._hasUnmeasured = false;
        await Promise.all(reads);
        if (hadUnmeasured) {
            this._backdropsByElement = new WeakMap();
        }
        return hadUnmeasured || reads.length > 0;
    }

    /** What shows once [element] paints its own background over [under]. */
    private _paintBackground(
        element: Element,
        under: SharedCssColorEntity,
    ): SharedCssColorEntity {
        const background = this._backgroundsByElement.get(element) ?? this._readBackground(element);
        this._backgroundsByElement.set(element, background);
        return background.layers.reduceRight(
            (below, layer) => this._findLayerColor(element, layer)?.buildOver(below) ?? below,
            background.color.buildOver(under),
        );
    }

    private _readBackground(element: Element): BookTextBackgroundEntity {
        // foliate may still draw in a document whose frame is gone: nothing is painted there.
        const view = element.ownerDocument.defaultView ?? window;
        const {
            backgroundColor, backgroundImage, backgroundRepeat, backgroundSize,
        } = view.getComputedStyle(element);
        const color = new SharedCssColorEntity(backgroundColor);
        if (backgroundImage === 'none') {
            return new BookTextBackgroundEntity(color, []);
        }
        const repeats = backgroundRepeat.split(', ');
        const sizes = backgroundSize.split(', ');
        return new BookTextBackgroundEntity(
            color,
            Array.from(backgroundImage.matchAll(IMAGE_LAYER), ([image], i) => (
                new BookTextBackgroundLayerEntity(
                    image.trim(),
                    // A list shorter than that of the images starts again.
                    repeats[i % repeats.length],
                    sizes[i % sizes.length],
                )
            )),
        );
    }

    /** The colour of [layer] on [element]; null for one that isn't known or behind the text. */
    private _findLayerColor(
        element: Element,
        layer: BookTextBackgroundLayerEntity,
    ): SharedCssColorEntity | null {
        if (!layer.image.startsWith(PICTURE_START)) {
            const stops = this._listColors(layer.image);
            return stops.length > 0 && this._isBehindText(element, layer, null)
                ? this._average(stops)
                : null;
        }
        const url = layer.image.slice(PICTURE_START.length, -2);
        const picture = this._picturesByUrl.get(url);
        if (picture === undefined && !this._pendingReadsByUrl.has(url)) {
            this._pendingReadsByUrl.set(url, this._readPictureAsync(url));
        }
        return picture && this._isBehindText(element, layer, picture)
            ? picture.color
            : null;
    }

    /** Lays the page out only for an image that may leave a part of its box free. */
    private _isBehindText(
        element: Element,
        layer: BookTextBackgroundLayerEntity,
        picture: BookTextPictureEntity | null,
    ): boolean {
        if (layer.isOverWholeBox) {
            return true;
        }
        const [width, height] = this._measureBox(element);
        if (width === 0 || height === 0) {
            this._hasUnmeasured = true;
            return false;
        }
        return layer.isBehindText(width, height, picture);
    }

    /** The width and height a background of [element] is painted on, in px. */
    private _measureBox(element: Element): [number, number] {
        const { body, documentElement } = element.ownerDocument;
        // That of the body or the root goes over the whole page.
        if (element === body || element === documentElement) {
            return [window.innerWidth, window.innerHeight];
        }
        const { offsetWidth, offsetHeight } = element as HTMLElement;
        return [offsetWidth, offsetHeight];
    }

    private async _readPictureAsync(url: string): Promise<void> {
        const image = new Image();
        image.src = url;
        try {
            await image.decode();
            this._picturesByUrl.set(url, new BookTextPictureEntity(
                this._averagePicture(image),
                image.naturalWidth,
                image.naturalHeight,
            ));
        } catch (error) {
            // A picture that can't be shown is behind nothing.
            console.warn('[BookTextBackdrop] a background picture was not read:', error);
            this._picturesByUrl.set(url, null);
        }
        this._pendingReadsByUrl.delete(url);
        this._backdropsByElement = new WeakMap();
    }

    private _hasBitmaps(doc: Document): boolean {
        const hasBitmaps = this._hasBitmapsByDoc.get(doc)
            ?? doc.querySelector(BITMAP_SELECTOR) !== null;
        this._hasBitmapsByDoc.set(doc, hasBitmaps);
        return hasBitmaps;
    }

    /** The average colour of [bitmap], a picture of the page; null when it can't be read. */
    private _findBitmapColor(
        bitmap: HTMLImageElement | SVGImageElement,
    ): SharedCssColorEntity | null {
        const known = this._colorsByBitmap.get(bitmap);
        if (known !== undefined) {
            return known;
        }
        let color: SharedCssColorEntity | null = null;
        try {
            color = this._averagePicture(bitmap);
        } catch (error) {
            console.warn('[BookTextBackdrop] a picture under the text was not read:', error);
        }
        this._colorsByBitmap.set(bitmap, color);
        return color;
    }

    private _averagePicture(image: HTMLImageElement | SVGImageElement): SharedCssColorEntity {
        const canvas = document.createElement('canvas');
        canvas.width = SAMPLE_SIZE_PX;
        canvas.height = SAMPLE_SIZE_PX;
        const context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0, SAMPLE_SIZE_PX, SAMPLE_SIZE_PX);
        const { data } = context.getImageData(0, 0, SAMPLE_SIZE_PX, SAMPLE_SIZE_PX);
        return this._average(Array.from(
            { length: data.length / 4 },
            (_, i) => Array.from(data.subarray(i * 4, i * 4 + 4)),
        ));
    }

    /** The colours written in [image], a gradient, as {@link _average} takes them. */
    private _listColors(image: string): number[][] {
        return Array.from(image.matchAll(COLOR), ([color]) => new SharedCssColorEntity(color))
            .flatMap(({ rgb, alpha }) => (rgb === null ? [] : [[...rgb, alpha * 255]]));
    }

    /** The average of [pixels], one at least, each red, green, blue and alpha from 0 to 255. */
    private _average(pixels: readonly number[][]): SharedCssColorEntity {
        const alphaSum = pixels.reduce((sum, pixel) => sum + pixel[3], 0);
        const [red, green, blue] = [0, 1, 2].map((channel) => (
            pixels.reduce((sum, pixel) => sum + pixel[channel] * pixel[3], 0) / (alphaSum || 1)
        ).toFixed(2));
        const alpha = (alphaSum / pixels.length / 255).toFixed(3);
        return new SharedCssColorEntity(`rgba(${red}, ${green}, ${blue}, ${alpha})`);
    }
}
