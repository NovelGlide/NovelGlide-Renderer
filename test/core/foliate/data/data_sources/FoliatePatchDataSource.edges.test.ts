import { FoliateFixedLayoutOverlayDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutOverlayDataSource';
import { FoliatePatchDataSource } from '@src/core/foliate/data/data_sources/FoliatePatchDataSource';
import type { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';

/** What `document.fonts.ready` is on a page whose fonts promise has no `then`. */
class ThenlessReady {}

/** The `fonts` of a section document: the promise it holds as `ready`. */
class DocFonts {
    constructor(readonly ready: ThenlessReady) {}
}

/** A section document as a paginator lists it: its `fonts`, or none. */
class ContentDoc {
    constructor(readonly fonts?: DocFonts) {}
}

/** One entry of a paginator's contents: the document of a section, or none yet. */
class PaginatorContent {
    constructor(readonly doc: ContentDoc | null) {}
}

/** The paginator the guard patches: it counts the calls that reach its own `render` and `setStyles`. */
class EdgePaginator extends HTMLElement {
    contents: PaginatorContent[] = [];

    setStylesCalls = 0;

    getContents(): PaginatorContent[] {
        return this.contents;
    }

    render(): void {}

    setStyles(_styles: string): void {
        this.setStylesCalls += 1;
    }
}

const patcher = {} as FoliateStaleColumnizeDataSource;

describe('FoliatePatchDataSource.installShadowDomOpenMode', () => {
    const nativeAttachShadow = HTMLElement.prototype.attachShadow;

    afterEach(() => {
        HTMLElement.prototype.attachShadow = nativeAttachShadow;
    });

    it('a shadow root asked for closed is open: the host shows it and it is the one attachShadow returns', () => {
        new FoliatePatchDataSource(patcher, new FoliateFixedLayoutOverlayDataSource()).installShadowDomOpenMode();
        const host = document.createElement('div');

        const shadow = host.attachShadow({ mode: 'closed' });

        expect(shadow.mode).toBe('open');
        expect(host.shadowRoot).toBe(shadow);
    });

    it('the other options of the shadow root are kept', () => {
        const asked: ShadowRootInit[] = [];
        HTMLElement.prototype.attachShadow = function recordInit(init: ShadowRootInit): ShadowRoot {
            asked.push(init);
            return nativeAttachShadow.call(this, init);
        };
        new FoliatePatchDataSource(patcher, new FoliateFixedLayoutOverlayDataSource()).installShadowDomOpenMode();

        document.createElement('div').attachShadow({ mode: 'closed', delegatesFocus: true });

        expect(asked).toEqual([{ mode: 'open', delegatesFocus: true }]);
    });

    it('before the patch is installed a closed shadow root stays closed', () => {
        const host = document.createElement('div');

        host.attachShadow({ mode: 'closed' });

        expect(host.shadowRoot).toBeNull();
    });
});

describe('FoliatePatchDataSource.installPaginatorGuard: setStyles on a paginator with nothing live to guard', () => {
    beforeAll(() => {
        customElements.define('foliate-paginator', EdgePaginator);
        new FoliatePatchDataSource(patcher, new FoliateFixedLayoutOverlayDataSource()).installPaginatorGuard();
    });

    function buildPaginator(contents: PaginatorContent[]): EdgePaginator {
        const paginator = document.createElement('foliate-paginator') as EdgePaginator;
        paginator.contents = contents;
        return paginator;
    }

    it('a paginator that holds no section: foliate\'s setStyles still runs once', () => {
        const paginator = buildPaginator([]);

        expect(() => paginator.setStyles('p{}')).not.toThrow();
        expect(paginator.setStylesCalls).toBe(1);
    });

    it('a paginator whose section has no document yet: foliate\'s setStyles still runs once', () => {
        const paginator = buildPaginator([new PaginatorContent(null)]);

        expect(() => paginator.setStyles('p{}')).not.toThrow();
        expect(paginator.setStylesCalls).toBe(1);
    });

    it('a fonts.ready that has no then is left as it was: no then is put on it', () => {
        const ready = new ThenlessReady();
        const paginator = buildPaginator([new PaginatorContent(new ContentDoc(new DocFonts(ready)))]);

        paginator.setStyles('p{}');

        expect('then' in ready).toBe(false);
        expect(paginator.setStylesCalls).toBe(1);
    });
});
