import type { Overlayer } from '@foliate/overlayer.js';

import type { FoliateLoadedContent } from '../types/FoliateLoadedContent';

/** What `FixedLayout` says in its `load` event. */
interface FixedLayoutLoadDetail {
    doc: Document;
    index: number;
}

/** A section document the renderer loaded, and the overlayer mounted over its page. */
interface MountedSection {
    index: number;
    overlayer: Overlayer;
}

/**
 * Gives each page of foliate's `FixedLayout` an overlayer, which it has none
 * of: its `getContents()` holds each frame's `doc` and no `index` or
 * `overlayer` (`// TODO: index, overlayer`), and it never asks foliate's
 * `View` for one. Everything drawn over a book's text goes through the
 * overlayer `getContents()` gives (user highlights, search results, lookup, the
 * reading aid, `TextMarkService`), so without it a fixed-layout page can be
 * drawn on by none of them.
 *
 * The paginator asks for an overlayer with a `create-overlayer` event after it
 * loads a section, and `View` answers it by creating an `Overlayer` and handing
 * it to the event's `attach`. This does the same for each frame once its
 * section loads, so `View` creates and wires the overlayer in the one way it
 * always does (annotation clicks, the `create-overlay` event that makes
 * highlights re-add themselves), and mounts the overlayer's SVG over the frame.
 *
 * The frame is a page drawn at its own size and shrunk or grown to fit by a
 * CSS `transform` on the `iframe`, while the overlayer draws what
 * `getClientRects()` says inside the frame, at its own size. So the SVG is not
 * transformed to match: a transform makes a stacking context, and the
 * negative `TextMarkService` draws blends with what is under it (the page),
 * which it could not reach from inside one. The SVG has the size of the
 * scaled frame and a `viewBox` of the frame's own size, so the browser does
 * the scaling.
 */
export class FoliateFixedLayoutOverlayMounter {
    /** The sections loaded and given an overlayer, by their document. */
    private readonly _mounted: WeakMap<Document, MountedSection> = new WeakMap();

    /** The renderers already listened to: `open` may be called again on one. */
    private readonly _watched: WeakSet<HTMLElement> = new WeakSet();

    /**
     * Starts giving the pages [renderer] loads an overlayer. Called when the
     * renderer opens a book, after `View` has attached its own listeners, so
     * that `View` has told its listeners of the load before this answers it.
     */
    watch(renderer: HTMLElement): void {
        if (this._watched.has(renderer)) {
            return;
        }
        this._watched.add(renderer);
        renderer.addEventListener('load', this._onLoad.bind(this, renderer));
    }

    /**
     * The sections [renderer] holds, each with its index and its overlayer, as
     * `Paginator.getContents` gives them. A page still loading, or one that has
     * no section (the blank side of a spread), is not among them.
     */
    listContents(renderer: HTMLElement): FoliateLoadedContent[] {
        const frames = Array.from(renderer.shadowRoot?.querySelectorAll('iframe') ?? []);
        return frames.flatMap((frame) => {
            const doc = frame.contentDocument;
            const mounted = doc === null ? undefined : this._mounted.get(doc);
            return doc === null || mounted === undefined ? [] : [{ doc, ...mounted }];
        });
    }

    private _onLoad(renderer: HTMLElement, event: Event): void {
        const { doc, index } = (event as CustomEvent<FixedLayoutLoadDetail>).detail;
        const frame = doc.defaultView?.frameElement ?? null;
        if (frame === null) {
            return;
        }
        renderer.dispatchEvent(new CustomEvent('create-overlayer', {
            detail: {
                doc,
                index,
                attach: this._mount.bind(this, frame as HTMLIFrameElement, doc, index),
            },
        }));
    }

    private _mount(
        frame: HTMLIFrameElement,
        doc: Document,
        index: number,
        overlayer: Overlayer,
    ): void {
        this._mounted.set(doc, { index, overlayer });
        const page = frame.parentElement;
        if (page === null) {
            return;
        }
        // The SVG fills the page the frame sits in, which is the frame's size
        // as scaled; the page is its containing block.
        page.style.position = 'relative';
        page.append(overlayer.element);
        // The renderer sets the frame's size and scale on every layout, after
        // this, so the overlayer is fitted again each time.
        new MutationObserver(this._fit.bind(this, frame, overlayer)).observe(frame, {
            attributes: true,
            attributeFilter: ['style'],
        });
        this._fit(frame, overlayer);
    }

    /**
     * Gives [overlayer]'s SVG a `viewBox` of the frame's own size, so what it
     * draws at that size is scaled with the page, and draws it again: the
     * rects it holds were read at the size the page had.
     */
    private _fit(frame: HTMLIFrameElement, overlayer: Overlayer): void {
        const { width, height } = frame.style;
        if (width !== '' && height !== '') {
            overlayer.element.setAttribute('viewBox', `0 0 ${parseFloat(width)} ${parseFloat(height)}`);
        }
        overlayer.redraw();
    }
}
