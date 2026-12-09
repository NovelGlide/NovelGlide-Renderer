import { FoliateFixedLayoutOverlayDataSource } from './FoliateFixedLayoutOverlayDataSource';
import type { FoliateStaleColumnizeDataSource } from './FoliateStaleColumnizeDataSource';
import type { FoliateLoadedContent } from '../../types/FoliateLoadedContent';

interface FoliatePaginatorElement extends HTMLElement {
    render(): void;
    setStyles(styles: string | [string, string]): void;
    getContents(): FoliateLoadedContent[];
}

interface FoliateFixedLayoutElement extends HTMLElement {
    getContents(): FoliateLoadedContent[];
}

interface FoliateFixedLayoutSpreadElement extends HTMLElement {
    rtl: boolean;
    goToSpread(index: number, side: string, reason?: string): Promise<unknown>;
}

/** What the container hands a `FoliatePatchDataSource`. */
export interface FoliatePatchDataSourceDependencies {
    readonly foliateStaleColumnizeDataSource: FoliateStaleColumnizeDataSource;
}

/**
 * Global foliate-js DOM patches that let foliate-js run under our 3-view preload +
 * text-selection model WITHOUT forking the foliate-js submodule. Both install once
 * at shell startup, before any view is created or section loads.
 */
export class FoliatePatchDataSource {
    private readonly _foliateStaleColumnizeDataSource: FoliateStaleColumnizeDataSource;
    private readonly _fixedLayoutOverlayMounter = new FoliateFixedLayoutOverlayDataSource();

    constructor({ foliateStaleColumnizeDataSource }: FoliatePatchDataSourceDependencies) {
        this._foliateStaleColumnizeDataSource = foliateStaleColumnizeDataSource;
    }

    /**
     * Force every shadow root to `open` mode so we can reach the paginator's
     * internal `#container` for scroll-locking during text selection — foliate's
     * paginator shadow root would otherwise be closed and inaccessible.
     */
    installShadowDomOpenMode(): void {
        const attachNativeShadow: (
            init?: ShadowRootInit,
        ) => ShadowRoot = HTMLElement.prototype.attachShadow;
        HTMLElement.prototype.attachShadow = function attachShadowInOpenMode(
            this: HTMLElement,
            init: ShadowRootInit,
        ): ShadowRoot {
            return attachNativeShadow.call(this, { ...init, mode: 'open' });
        };
    }

    /**
     * foliate-paginator re-layout guard (keeps the foliate-js submodule un-forked).
     * `Paginator.render()` → `columnize()` dereferences the section's
     * `contentDocument.body`. Our 3-view preload coordinator's `#createView`
     * eagerly assigns the new (still-loading) inner view BEFORE awaiting its load,
     * so a container-resize-driven `render()` in that window hits a null body and
     * throws ("Cannot destructure property 'style' of null"). The essential INITIAL
     * layout runs separately inside `View.load`'s iframe `load` handler (body
     * guaranteed present), so skipping a null-body RE-layout is safe — the next
     * resize / load re-runs it. This null-body skip is a permanent crash guard.
     * See CLAUDE.md gotcha #16.
     *
     * Because "the next resize / load re-runs it" does NOT hold for a preload slot
     * promoted by a `data-slot` transform (fires no ResizeObserver), the skip also
     * hands the paginator to `FoliateStaleColumnizeDataSource` to replay the dropped relayout
     * once the body exists (gotcha #23). That hand-off is removed with the patch;
     * the #16 guard itself stays.
     *
     * Also installs a sibling crash guard on `Paginator.setStyles` (gotcha #25) —
     * see the block comment on that wrap below.
     */
    installPaginatorGuard(): void {
        const paginator: CustomElementConstructor | undefined = customElements.get('foliate-paginator');
        if (paginator === undefined) {
            // Paginator not registered (webpack tree-shook the define) — nothing to guard.
            return;
        }

        const proto: FoliatePaginatorElement = paginator.prototype as FoliatePaginatorElement;
        const stalePatcher: FoliateStaleColumnizeDataSource = this._foliateStaleColumnizeDataSource;
        const renderFoliate: () => void = proto.render;
        proto.render = function renderUnlessBodyIsNull(this: FoliatePaginatorElement): void {
            // gotcha #16: skip a re-layout whose section doc has no body yet —
            // foliate would deref null `body.style` and throw. Permanent crash
            // guard (stays even if the gotcha #23 patch is removed).
            const doc: Document | undefined = this.getContents()[0]?.doc;
            if (doc?.body === null) {
                // [gotcha-23] defer the skipped relayout
                stalePatcher.handleNullBodySkip(this);
                return;
            }

            // Real relayout — cancel any deferred retry still pending for this
            // paginator, then run the actual re-layout.
            // [gotcha-23] supersede any pending deferral
            stalePatcher.handleRealRender(this);
            renderFoliate.call(this);
        };

        // gotcha #25: guard the null-`#view` derefs in foliate's `setStyles()` — a
        // crash sibling of the #16 render guard above. Full rationale in the block
        // comment on `_setStylesWithGuardedCallbacks` and in CLAUDE.md gotcha #25.
        const setFoliateStyles: (styles: string | [string, string]) => void = proto.setStyles;
        proto.setStyles = function setStylesAndGuardCallbacks(
            this: FoliatePaginatorElement,
            styles: string | [string, string],
        ): void {
            FoliatePatchDataSource._setStylesWithGuardedCallbacks(this, setFoliateStyles, styles);
        };
    }

    /**
     * Gives foliate's `FixedLayout` the overlayer it lacks (gotcha #43): each
     * page it loads is given one before anyone hears of the load, and
     * `getContents` lists each section with its `index` and `overlayer`, which
     * foliate's own leaves out. Everything the reader draws over the text
     * reads them from there. See `FoliateFixedLayoutOverlayDataSource`.
     *
     * It is `dispatchEvent` that is wrapped, not a listener added: the view
     * and a footnote's temporary view read `getContents()` in their own `load`
     * listeners, which a listener of ours, added after theirs, would answer
     * too late.
     */
    installFixedLayoutOverlayer(): void {
        const fixedLayout: CustomElementConstructor | undefined = customElements.get('foliate-fxl');
        if (fixedLayout === undefined) {
            // FixedLayout not registered (webpack tree-shook the define) — nothing to patch.
            return;
        }

        const proto: FoliateFixedLayoutElement = fixedLayout.prototype as FoliateFixedLayoutElement;
        const mounter: FoliateFixedLayoutOverlayDataSource = this._fixedLayoutOverlayMounter;
        const dispatchFoliate: (event: Event) => boolean = proto.dispatchEvent;
        proto.dispatchEvent = function dispatchAfterMountingOverlayer(
            this: FoliateFixedLayoutElement,
            event: Event,
        ): boolean {
            if (event.type === 'load') {
                mounter.mount(this, event);
            }
            return dispatchFoliate.call(this, event);
        };
        proto.getContents = function getContentsWithOverlayers(
            this: FoliateFixedLayoutElement,
        ): FoliateLoadedContent[] {
            return mounter.listContents(this);
        };
    }

    /**
     * Makes a spread of a fixed-layout book always arrive on its first page
     * (gotcha #43): `goToSpread` takes the side the reader comes from, and
     * `FixedLayout.index` follows it, so one spread reported two different
     * pages, and with them two `cfi`s, chapters and slot keys, by the way it
     * was reached. `open()` always fills the first side of a spread first, so
     * the left page of a left-to-right book (the right page of a right-to-left
     * one) is the spread's lowest section; `#showSpread` itself moves a side
     * with no page to the one that has one, and a centred page ignores it.
     * Nothing is looked up, so a section that belongs to no spread needs no
     * answer.
     */
    installFixedLayoutArrivalSide(): void {
        const fixedLayout: CustomElementConstructor | undefined = customElements.get('foliate-fxl');
        if (fixedLayout === undefined) {
            return;
        }

        const proto = fixedLayout.prototype as FoliateFixedLayoutSpreadElement;
        const goToFoliateSpread = proto.goToSpread;
        proto.goToSpread = function goToSpreadOnFirstPage(
            this: FoliateFixedLayoutSpreadElement,
            index: number,
            side: string,
            reason?: string,
        ): Promise<unknown> {
            return goToFoliateSpread.call(this, index, this.rtl ? 'right' : 'left', reason);
        };
    }

    /**
     * foliate's `setStyles` schedules TWO deferred callbacks that each deref the
     * paginator's private `#view` when they fire — the rAF background repaint
     * (`getBackground(this.#view.document)`) and the fonts-ready re-expand
     * (`() => this.#view.expand()`). Its `?.` chains guard only the synchronous
     * REGISTRATION (a `#view` already null at call time — in which case the early
     * `if (!$$styles) return` bails before either is scheduled), NOT the deferred
     * body. So a slot torn down (`paginator.destroy()` nulls `#view`) after this
     * call but before a callback fires makes that callback throw `TypeError … null`.
     * We can reach neither the closures nor `#view`, so for the SYNCHRONOUS span of
     * the original call we wrap the two schedulers; each queued callback then runs
     * only while the view is still live.
     */
    private static _setStylesWithGuardedCallbacks(
        paginator: FoliatePaginatorElement,
        setFoliateStyles: (styles: string | [string, string]) => void,
        styles: string | [string, string],
    ): void {
        const requestFrame: typeof window.requestAnimationFrame = window.requestAnimationFrame;
        FoliatePatchDataSource._guardAnimationFrame(paginator, requestFrame);

        const fontsReady = FoliatePatchDataSource._findFontsReady(paginator);
        const isFontsReadyGuarded = fontsReady?.then !== undefined;
        const restoreFontsReady = isFontsReadyGuarded
            ? FoliatePatchDataSource._guardFontsReady(paginator, fontsReady)
            : null;

        try {
            setFoliateStyles.call(paginator, styles);
        } finally {
            // Restore immediately — `setStyles` is synchronous, so the wraps only ever
            // cover the two deferred callbacks it schedules, nothing unrelated.
            window.requestAnimationFrame = requestFrame;
            restoreFontsReady?.();
        }
    }

    private static _findFontsReady(
        paginator: FoliatePaginatorElement,
    ): Promise<FontFaceSet> | undefined {
        return paginator.getContents()[0]?.doc?.fonts?.ready;
    }

    /**
     * `getContents()` is empty exactly when `#view` is null — the liveness
     * proxy for both guards.
     */
    private static _isViewLive(paginator: FoliatePaginatorElement): boolean {
        return paginator.getContents()[0]?.doc != null;
    }

    /**
     * (1) rAF background repaint — the originally reported `this.#$.document`
     * crash. `time` is annotated because the arg to `.call()` gets no
     * contextual type (loose lib signature under noImplicitAny).
     */
    private static _guardAnimationFrame(
        paginator: FoliatePaginatorElement,
        requestFrame: typeof window.requestAnimationFrame,
    ): void {
        window.requestAnimationFrame = (onFrame) => requestFrame.call(
            window,
            (time: number) => {
                if (FoliatePatchDataSource._isViewLive(paginator)) {
                    onFrame(time);
                }
            },
        );
    }

    /**
     * (2) fonts-ready re-expand — the sibling `this.#$.expand()` deref one line
     * below (1) in foliate; same class, and a wider window (embedded EPUB fonts can
     * take non-trivial time to settle). Wrap THIS promise's own `then` (never the
     * global `Promise.prototype`), so only foliate's own registration in this call
     * is guarded; the returned function restores it. A non-conforming `.ready` (fresh promise
     * per read) just makes this a no-op — safe degradation, not a new failure.
     */
    private static _guardFontsReady(
        paginator: FoliatePaginatorElement,
        fontsReady: Promise<FontFaceSet>,
    ): () => void {
        const callNativeThen = fontsReady.then;
        fontsReady.then = function thenWhileViewIsLive(
            onFulfilled?: ((value: FontFaceSet) => unknown) | null,
            onRejected?: ((reason: unknown) => unknown) | null,
        ): Promise<unknown> {
            const onFulfilledWhileLive = typeof onFulfilled === 'function'
                ? (value: FontFaceSet) => (
                    FoliatePatchDataSource._isViewLive(paginator) ? onFulfilled(value) : undefined
                )
                : onFulfilled;
            return callNativeThen.call(fontsReady, onFulfilledWhileLive, onRejected);
        } as typeof fontsReady.then;
        return () => {
            fontsReady.then = callNativeThen;
        };
    }
}
