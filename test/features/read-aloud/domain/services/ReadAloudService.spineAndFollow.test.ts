import type { FoliateCfiTarget } from '@src/core/foliate/types/FoliateCfiTarget';
import { buildReadAloudService } from '../../../../support/ReadAloudServiceBuilder';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { buildSectionCfi } from '../../../../support/FoliateCfi';
import type { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';
import { FoliateVoicePageDataSource } from '@src/core/foliate/data/data_sources/FoliateVoicePageDataSource';

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const mockSend = flutterChannelDataSource.sendMock;
const mockRegister = flutterChannelDataSource.registerMock;

/** Width of one page in the fake layout. */
const PAGE = 400;

type Layout = (node: Node, offset: number) => number;

/** A spine section as foliate lists it. */
class FakeSection {
    constructor(readonly id: string, readonly linear?: string) {}
}

/** Where a CFI the fake view resolves points: its section and its character. */
class FakeCfiTarget {
    constructor(readonly index: number, readonly pick: (doc: Document) => [Node, number]) {}
}

function createDoc(bodyHtml: string): Document {
    const doc = document.implementation.createHTMLDocument('t');
    doc.body.innerHTML = bodyHtml;
    return doc;
}

function findHandler(route: string): (data: unknown) => void {
    const call = mockRegister.mock.calls.find((c: unknown[]) => c[0] === route);
    return call?.[1] as (data: unknown) => void;
}

/** Lets every pending microtask and the navigation promise chain settle. */
async function flushAsync(): Promise<void> {
    await new Promise((resolve) => { setTimeout(resolve, 0); });
}

function collectSent(route: string): any[] {
    return mockSend.mock.calls.filter((c: unknown[]) => c[0] === route).map((c) => c[1]);
}

/** What a test gives {@link buildFoliateReaderRepository}; every field has a default. */
class FakeApiConfig {
    sections: FakeSection[] = [];

    contents: FakeLoadedContent[] = [];

    layout: Layout = () => 0;

    cfis: Record<string, FakeCfiTarget> = {};

    constructor(declared: Partial<FakeApiConfig> = {}) {
        Object.assign(this, declared);
    }
}

/** Where a CFI resolves to, as the view answers it: the section [index] and an anchor that makes the range. */
class FakeResolvedCfi implements FoliateCfiTarget {
    constructor(readonly index: number, private readonly _entry: FakeCfiTarget) {}

    readonly anchor = (doc: Document): Range => {
        const [node, offset] = this._entry.pick(doc);
        const range = doc.createRange();
        range.setStart(node, offset);
        range.collapse(true);
        return range;
    };
}

/** The book of the view: its spine sections. */
class FakeSpineBook {
    constructor(readonly sections: FakeSection[]) {}
}

/** The paginator: the contents in view first, and a `goTo` that settles at once. */
class FakeFollowRenderer {
    readonly goTo = jest.fn().mockResolvedValue(undefined);

    constructor(private readonly _contents: FakeLoadedContent[]) {}

    getContents(): FakeLoadedContent[] {
        return this._contents.slice(0, 1);
    }
}

/** The view of a book: its sections, and the CFIs the config knows. */
class FakeFollowView {
    readonly book: FakeSpineBook;

    readonly renderer: FakeFollowRenderer;

    readonly getCFI = jest.fn((index: number) => buildSectionCfi(index));

    readonly resolveCFI: jest.Mock;

    constructor(config: FakeApiConfig) {
        this.book = new FakeSpineBook(config.sections);
        this.renderer = new FakeFollowRenderer(config.contents);
        this.resolveCFI = jest.fn((cfi: string) => {
            const entry = config.cfis[cfi];
            if (entry === undefined) {
                throw new Error('bad cfi');
            }
            return new FakeResolvedCfi(entry.index, entry);
        });
    }
}

/** A reader API whose page moves of a voice go through the bridge's own follower. */
class FakeFollowReaderRepository {
    readonly view: FakeFollowView;

    readonly getAllLoadedContents: jest.Mock;

    readonly isPageMoving = false;

    private readonly _follower = new FoliateVoicePageDataSource(this as never);

    findShownSectionIndex(): number | null {
        const [active] = this.view.renderer.getContents();
        return active === undefined ? null : active.index;
    }

    findActiveDocument(index: number): Document | null {
        return this.view.renderer.getContents().find((content) => content.index === index)?.doc ?? null;
    }

    constructor(config: FakeApiConfig) {
        this.view = new FakeFollowView(config);
        this.getAllLoadedContents = jest.fn().mockReturnValue(config.contents);
    }

    get isViewSettled(): boolean {
        return this._follower.isSettled;
    }

    isRectOnCurrentPage(rect: DOMRect): boolean {
        return Math.floor(rect.left / PAGE) === 0;
    }

    isNodeOnCurrentPage(): boolean {
        return false;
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

/**
 * A reader API whose page of any character comes from the config's layout:
 * page 0 is the visible one.
 */
function buildFoliateReaderRepository(config: FakeApiConfig): FakeFollowReaderRepository {
    const layout: Layout = config.layout;
    Range.prototype.getBoundingClientRect = function rectOf(this: Range): DOMRect {
        const page = layout(this.startContainer, this.startOffset);
        return new DOMRect(page * PAGE, 0, 10, 10);
    };
    return new FakeFollowReaderRepository(config);
}

/** Builds the service over [foliateReaderRepository], which registers the routes the tests send through. */
function buildReadAloudServiceOver(foliateReaderRepository: FakeFollowReaderRepository): void {
    buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);
}

describe('ReadAloudService — spine, follow by CFI', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('readAloudSpine', () => {
        it('answers every spine section in order, by file name, marking the non-linear ones', () => {
            const foliateReaderRepository = buildFoliateReaderRepository(new FakeApiConfig({
                sections: [
                    new FakeSection('OEBPS/cover.xhtml'),
                    new FakeSection('OEBPS/notes.xhtml', 'no'),
                    new FakeSection('OEBPS/a%26b.xhtml'),
                    new FakeSection('OEBPS/ch1_split_001.xhtml', 'yes'),
                ],
            }));
            buildReadAloudServiceOver(foliateReaderRepository);

            findHandler('readAloudSpine')(undefined);

            expect(collectSent('readAloudSpine')).toEqual([{
                sections: [
                    { href: 'OEBPS/cover.xhtml', isLinear: true },
                    { href: 'OEBPS/notes.xhtml', isLinear: false },
                    { href: 'OEBPS/a&b.xhtml', isLinear: true },
                    { href: 'OEBPS/ch1_split_001.xhtml', isLinear: true },
                ],
            }]);
        });
    });

    describe('narrationFollowCfi', () => {
        const doc = createDoc('<p>aaaa</p><p>bbbb</p>');
        const cfis: Record<string, FakeCfiTarget> = {
            onScreen: new FakeCfiTarget(0, (d: Document): [Node, number] => [d.body.children[0].firstChild!, 1]),
            offScreen: new FakeCfiTarget(0, (d: Document): [Node, number] => [d.body.children[1].firstChild!, 2]),
            otherSection: new FakeCfiTarget(3, (d: Document): [Node, number] => [d.body.children[0].firstChild!, 0]),
        };
        /** The first paragraph is on the visible page, the second on the next. */
        function findPageOf(node: Node): number {
            return node.textContent === 'aaaa' ? 0 : 1;
        }

        function createFollowingService(): FakeFollowReaderRepository {
            const foliateReaderRepository = buildFoliateReaderRepository(new FakeApiConfig({
                sections: [new FakeSection('a'), new FakeSection('b'), new FakeSection('c'), new FakeSection('d')],
                contents: [new FakeLoadedContent(doc, 0)],
                layout: findPageOf,
                cfis,
            }));
            buildReadAloudServiceOver(foliateReaderRepository);
            return foliateReaderRepository;
        }

        it('does not move the reader when the position is on screen', async () => {
            const foliateReaderRepository = createFollowingService();

            findHandler('narrationFollowCfi')({ cfi: 'onScreen' });
            await flushAsync();

            expect(foliateReaderRepository.view.renderer.goTo).not.toHaveBeenCalled();
        });

        it('looks at the character the position names, not the whole paragraph', async () => {
            const foliateReaderRepository = createFollowingService();
            const probe = jest.spyOn(Range.prototype, 'setEnd');

            findHandler('narrationFollowCfi')({ cfi: 'onScreen' });

            expect(probe).toHaveBeenCalledWith(expect.anything(), 2);
            probe.mockRestore();
            expect(foliateReaderRepository.view.renderer.goTo).not.toHaveBeenCalled();
        });

        it('navigates to a position that is off screen, resolving it in the destination document', async () => {
            const foliateReaderRepository = createFollowingService();

            findHandler('narrationFollowCfi')({ cfi: 'offScreen' });
            await flushAsync();

            expect(foliateReaderRepository.view.renderer.goTo).toHaveBeenCalledTimes(1);
            const target = foliateReaderRepository.view.renderer.goTo.mock.calls[0][0];
            expect(target.index).toBe(0);
            const range = target.anchor(doc) as Range;
            expect(range.startContainer.textContent).toBe('bbbb');
            expect(range.startOffset).toBe(2);
        });

        it('navigates when the position is in another section than the one in view', async () => {
            const foliateReaderRepository = createFollowingService();

            findHandler('narrationFollowCfi')({ cfi: 'otherSection' });
            await flushAsync();

            expect(foliateReaderRepository.view.renderer.goTo).toHaveBeenCalledWith(
                expect.objectContaining({ index: 3 }),
            );
        });

        it('navigates when nothing is laid out', async () => {
            const foliateReaderRepository = buildFoliateReaderRepository(new FakeApiConfig({ sections: [new FakeSection('a')], contents: [], cfis }));
            buildReadAloudServiceOver(foliateReaderRepository);

            findHandler('narrationFollowCfi')({ cfi: 'onScreen' });
            await flushAsync();

            expect(foliateReaderRepository.view.renderer.goTo).toHaveBeenCalledTimes(1);
        });

        it('joins a navigation to the same position already on its way', async () => {
            const foliateReaderRepository = createFollowingService();

            findHandler('narrationFollowCfi')({ cfi: 'offScreen' });
            findHandler('narrationFollowCfi')({ cfi: 'offScreen' });
            await flushAsync();

            expect(foliateReaderRepository.view.renderer.goTo).toHaveBeenCalledTimes(1);
        });

        it('does not skip a pending navigation even when the position would be on screen', async () => {
            const foliateReaderRepository = createFollowingService();

            findHandler('narrationFollowCfi')({ cfi: 'offScreen' });
            findHandler('narrationFollowCfi')({ cfi: 'onScreen' });
            await flushAsync();

            // The first navigation is superseded before it starts, the second one runs.
            expect(foliateReaderRepository.view.renderer.goTo).toHaveBeenCalledTimes(1);
            expect(foliateReaderRepository.view.renderer.goTo.mock.calls[0][0].anchor(doc).startContainer.textContent)
                .toBe('aaaa');
        });

        it('warns and stays put on a position it cannot resolve', async () => {
            const foliateReaderRepository = createFollowingService();
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

            findHandler('narrationFollowCfi')({ cfi: 'garbage' });
            await flushAsync();

            expect(foliateReaderRepository.view.renderer.goTo).not.toHaveBeenCalled();
            expect(warn).toHaveBeenCalledWith('[Narration] follow cfi failed', expect.anything());
            warn.mockRestore();
        });

        it.each([[null], [{}], [{ cfi: 5 }], [{ cfi: '' }]])('ignores a malformed payload %p', async (payload) => {
            const foliateReaderRepository = createFollowingService();
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

            findHandler('narrationFollowCfi')(payload);
            await flushAsync();

            expect(foliateReaderRepository.view.renderer.goTo).not.toHaveBeenCalled();
            expect(warn).toHaveBeenCalledWith('narrationFollowCfi: malformed payload');
            warn.mockRestore();
        });

        it('judges a position at the very end of its text by the position itself', async () => {
            const foliateReaderRepository = buildFoliateReaderRepository(new FakeApiConfig({
                sections: [new FakeSection('a')],
                contents: [new FakeLoadedContent(doc, 0)],
                layout: () => 1,
                cfis: {
                    atEnd: new FakeCfiTarget(0, (d: Document): [Node, number] => [d.body.children[0].firstChild!, 4]),
                },
            }));
            buildReadAloudServiceOver(foliateReaderRepository);
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

            findHandler('narrationFollowCfi')({ cfi: 'atEnd' });
            await flushAsync();

            expect(warn).not.toHaveBeenCalled();
            expect(foliateReaderRepository.view.renderer.goTo).toHaveBeenCalledTimes(1);
            warn.mockRestore();
        });
    });
});
