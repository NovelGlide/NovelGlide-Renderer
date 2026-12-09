import type { FoliateCfiTarget } from '@src/core/foliate/types/FoliateCfiTarget';
import { buildReadAloudService } from '../../../../support/ReadAloudServiceBuilder';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import type { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';
import { FoliateVoicePageDataSource } from '@src/core/foliate/data/data_sources/FoliateVoicePageDataSource';
import { layOut, tearDownLayout, type FakeSheet, FakeStyle, FakeBox } from '../../../../support/FakeLayout';

const flutterChannelDataSource = new FakeFlutterChannelDataSource();

/**
 * The chapter of the read-aloud test book that hides text:
 * text read aloud though no page shows it moved out of
 * the layout, clipped by CSS `clip` as 好三 is, or squeezed into a 1 px box
 * that hides its overflow; transparent text keeps its place on the page.
 */
const SHEET: FakeSheet = {
    clear: new FakeStyle({ opacity: '0' }),
    away: new FakeStyle({ offPage: true }),
    clipped: new FakeStyle({ clip: 'rect(0px, 0px, 0px, 0px)', position: 'absolute' }),
    squeezed: new FakeStyle({ overflow: 'hidden', box: new FakeBox(1, 1), position: 'absolute' }),
};

const CHAPTER = '<p id="seen">這一句看得到。</p>'
    + '<p id="clear" class="clear">好一：透明。</p>'
    + '<p id="away" class="away">好二：移出版面。</p>'
    + '<p id="clipped" class="clipped">好三：被裁掉。</p>'
    + '<p id="squeezed" class="squeezed">擠進一個像素。</p>'
    + '<p id="last">最後這一句看得到。</p>';

/** What a test gives {@link buildFoliateReaderRepository}. */
class FakeApiConfig {
    constructor(
        /** The view in viewport first, then the slots. */
        readonly contents: FakeLoadedContent[],
        /** Whether the reader's page in view shows a box. */
        readonly isOnPage: (rect: DOMRect) => boolean,
    ) {}
}

/** Where a CFI `<index>#<id>` leads: the section [index] and the first character of the element [id]. */
class FakeElementStartTarget implements FoliateCfiTarget {
    readonly index: number;

    private readonly _id: string;

    constructor(cfi: string) {
        const [index, id] = cfi.split('#');
        this.index = Number(index);
        this._id = id;
    }

    readonly anchor = (doc: Document): Range => {
        const range = doc.createRange();
        range.setStart(doc.getElementById(this._id)!.firstChild!, 0);
        return range;
    };
}

/** Where a CFI leads: the section [index] and the start of the element [id] itself, whose start has no characters to narrow. */
class FakeElementItselfTarget implements FoliateCfiTarget {
    constructor(readonly index: number, private readonly _id: string) {}

    readonly anchor = (target: Document): Range => {
        const range = target.createRange();
        range.setStart(target.getElementById(this._id)!, 0);
        return range;
    };
}

/** The paginator: the contents in view first, and a `goTo` that settles at once. */
class FakeFollowRenderer {
    readonly goTo = jest.fn().mockResolvedValue(undefined);

    constructor(private readonly _contents: FakeLoadedContent[]) {}

    getContents(): FakeLoadedContent[] {
        return this._contents.slice(0, 1);
    }
}

/** The view of a book whose CFI `<index>#<id>` names the first character of the element [id] in section [index]. */
class FakeFollowView {
    readonly renderer: FakeFollowRenderer;

    resolveCFI: (cfi: string) => FoliateCfiTarget = (cfi) => new FakeElementStartTarget(cfi);

    constructor(contents: FakeLoadedContent[]) {
        this.renderer = new FakeFollowRenderer(contents);
    }
}

/** A reader API whose page moves of a voice go through the bridge's own follower. */
class FakeFollowReaderRepository {
    readonly view: FakeFollowView;

    readonly isPageMoving = false;

    readonly isRectOnCurrentPage: (rect: DOMRect) => boolean;

    private readonly _follower = new FoliateVoicePageDataSource(this as never);

    findShownSectionIndex(): number | null {
        const [active] = this.view.renderer.getContents();
        return active === undefined ? null : active.index;
    }

    findActiveDocument(index: number): Document | null {
        return this.view.renderer.getContents().find((content) => content.index === index)?.doc ?? null;
    }

    constructor(private readonly _config: FakeApiConfig) {
        this.view = new FakeFollowView(_config.contents);
        this.isRectOnCurrentPage = _config.isOnPage;
    }

    get isViewSettled(): boolean {
        return this._follower.isSettled;
    }

    getAllLoadedContents(): FakeLoadedContent[] {
        return this._config.contents;
    }

    followVoiceAsync(move: FoliateVoiceMoveEntity): Promise<boolean> {
        return this._follower.followAsync(move);
    }

    stopFollowingVoice(voice: object): void {
        this._follower.stop(voice);
    }

    goToSectionAsync(target: unknown): Promise<void> {
        return this.view.renderer.goTo(target);
    }
}

/** A reader API over [config]. */
function buildFoliateReaderRepository(config: FakeApiConfig): FakeFollowReaderRepository {
    return new FakeFollowReaderRepository(config);
}

/** Flutter asks the reader to show [cfi]; resolves once every page move that follows has settled. */
async function followCfiAsync(cfi: string): Promise<void> {
    flutterChannelDataSource.receive('narrationFollowCfi', { cfi });
    for (let round = 0; round < 10; round += 1) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

/** The page in view shows the chapter's text, not what was moved out of the layout. */
function isOnShownPage(rect: DOMRect): boolean {
    return rect.left >= 0;
}

/** The reader turned to another page. */
function isOnNoPage(): boolean {
    return false;
}

describe('ReadAloudService following text no page shows', () => {
    afterEach(tearDownLayout);

    // a sentence whose start is not on screen turns the page
    // there. Ruled for text with no place on any page: it is read, and the
    // page stays.
    it('[defect] after the transparent paragraph, the paragraph moved out of the layout leaves the page where it is', async () => {
        const { doc } = layOut(CHAPTER, SHEET);
        const foliateReaderRepository = buildFoliateReaderRepository(new FakeApiConfig([new FakeLoadedContent(doc, 1)], isOnShownPage));
        buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

        await followCfiAsync('1#clear');
        await followCfiAsync('1#away');

        expect(foliateReaderRepository.view.renderer.goTo).not.toHaveBeenCalled();
    });

    it.each([
        ['moved out of the layout', 'away'],
        ['clipped away', 'clipped'],
        ['squeezed into a box too small to see', 'squeezed'],
    ])('text %s does not bring back a page the reader turned away', async (_label, id) => {
        const { doc } = layOut(CHAPTER, SHEET);
        const foliateReaderRepository = buildFoliateReaderRepository(new FakeApiConfig([new FakeLoadedContent(doc, 1)], isOnNoPage));
        buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

        await followCfiAsync(`1#${id}`);

        expect(foliateReaderRepository.view.renderer.goTo).not.toHaveBeenCalled();
    });

    it.each([
        ['transparent text', 'clear'],
        ['the next sentence that shows', 'last'],
    ])('%s brings back a page the reader turned away', async (_label, id) => {
        const { doc } = layOut(CHAPTER, SHEET);
        const foliateReaderRepository = buildFoliateReaderRepository(new FakeApiConfig([new FakeLoadedContent(doc, 1)], isOnNoPage));
        buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

        await followCfiAsync(`1#${id}`);

        expect(foliateReaderRepository.view.renderer.goTo).toHaveBeenCalledTimes(1);
        expect(foliateReaderRepository.view.renderer.goTo.mock.calls[0][0].index).toBe(1);
    });

    it('text moved out of the layout in a section a slot has laid out does not turn there', async () => {
        const shown = layOut('<p id="before">上一章。</p>', SHEET);
        const next = layOut(CHAPTER, SHEET);
        const foliateReaderRepository = buildFoliateReaderRepository(new FakeApiConfig(
            [new FakeLoadedContent(shown.doc, 0), new FakeLoadedContent(next.doc, 1)],
            isOnShownPage,
        ));
        buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

        await followCfiAsync('1#away');

        expect(foliateReaderRepository.view.renderer.goTo).not.toHaveBeenCalled();
    });

    it('a section whose only document has no window, as one whose frame left the page, is turned to: it cannot be judged', async () => {
        const shown = layOut('<p id="before">上一章。</p>', SHEET);
        const windowless = document.implementation.createHTMLDocument('section');
        windowless.body.innerHTML = CHAPTER;
        const foliateReaderRepository = buildFoliateReaderRepository(new FakeApiConfig(
            [new FakeLoadedContent(shown.doc, 0), new FakeLoadedContent(windowless, 1)],
            isOnShownPage,
        ));
        buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

        await followCfiAsync('1#away');

        expect(foliateReaderRepository.view.renderer.goTo).toHaveBeenCalledTimes(1);
    });

    it('judges the first character a position names in a section document, whose nodes are the frame\'s own', async () => {
        const { doc } = layOut(CHAPTER, SHEET);
        const foliateReaderRepository = buildFoliateReaderRepository(new FakeApiConfig([new FakeLoadedContent(doc, 1)], isOnShownPage));
        buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);
        const probe = jest.spyOn(doc.defaultView!.Range.prototype, 'setEnd');

        await followCfiAsync('1#seen');

        expect(probe).toHaveBeenCalledWith(doc.getElementById('seen')!.firstChild, 1);
        expect(foliateReaderRepository.view.renderer.goTo).not.toHaveBeenCalled();
        probe.mockRestore();
    });
});

describe('ReadAloudService following a position that starts in an element', () => {
    afterEach(tearDownLayout);

    it('turns to a paragraph a position names by the element itself, whose start has no characters to narrow', async () => {
        const { doc } = layOut(CHAPTER, SHEET);
        const foliateReaderRepository = buildFoliateReaderRepository(new FakeApiConfig([new FakeLoadedContent(doc, 1)], isOnNoPage));
        foliateReaderRepository.view.resolveCFI = () => new FakeElementItselfTarget(1, 'last');
        buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

        await followCfiAsync('1#last');

        expect(foliateReaderRepository.view.renderer.goTo).toHaveBeenCalledTimes(1);
    });
});
