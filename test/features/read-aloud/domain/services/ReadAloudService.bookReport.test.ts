import type { FoliateCfiTarget } from '@src/core/foliate/types/FoliateCfiTarget';
import type { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import { buildReadAloudService } from '../../../../support/ReadAloudServiceBuilder';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { PagedBookFake, type PagedBookReaderRepository } from '../../../../support/PagedBookFake';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const mockSend = flutterChannelDataSource.sendMock;
const mockRegister = flutterChannelDataSource.registerMock;

/** A section of the book foliate lists: its file name. */
class BookSectionStub {
    constructor(readonly id: string) {}
}

/** An entry of the book's table of contents; [href] is null for a heading that links nowhere. */
class TocItemStub {
    constructor(
        readonly label: string,
        readonly href: string | null,
        readonly subitems?: TocItemStub[],
    ) {}
}

/** The book of a view: its table of contents (absent or null in a book without one), spine and link resolver. */
class TocBookStub {
    constructor(
        readonly toc: TocItemStub[] | null | undefined,
        readonly sections: BookSectionStub[],
        readonly resolveHref: jest.Mock,
    ) {}
}

/** The view of a book; [getProgressOf] places a section under a table-of-contents entry. */
class TocViewStub {
    constructor(readonly book: TocBookStub, readonly getProgressOf?: jest.Mock) {}
}

/** A bridge over a view of a book. */
class TocReaderRepositoryStub {
    constructor(readonly view: TocViewStub) {}
}

/** A bridge over a book with the given table of contents, spine and link resolver. */
function buildTocReaderRepository(
    toc: TocItemStub[] | null | undefined,
    sections: BookSectionStub[],
    resolveHref: jest.Mock,
    getProgressOf?: jest.Mock,
): TocReaderRepositoryStub {
    return new TocReaderRepositoryStub(new TocViewStub(new TocBookStub(toc, sections, resolveHref), getProgressOf));
}

/** The book of the view that is laid out: its spine. */
class SectionsBookStub {
    constructor(readonly sections: BookSectionStub[]) {}
}

/** The paginator, holding the section [index] when it is not null. */
class ContentsRendererStub {
    constructor(private readonly _index: number | null) {}

    getContents(): FakeLoadedContent[] {
        return this._index === null ? [] : [new FakeLoadedContent(document, this._index)];
    }
}

/** The view of a book whose paginator holds one section, or none. */
class CurrentSectionViewStub {
    readonly book: SectionsBookStub;

    readonly renderer: ContentsRendererStub;

    constructor(sections: BookSectionStub[], index: number | null) {
        this.book = new SectionsBookStub(sections);
        this.renderer = new ContentsRendererStub(index);
    }
}

/** A bridge over a view that holds one section, or none. */
class CurrentSectionReaderRepositoryStub {
    readonly view: CurrentSectionViewStub;

    findShownSectionIndex(): number | null {
        const [active] = this.view.renderer.getContents();
        return active === undefined ? null : active.index;
    }

    findActiveDocument(index: number): Document | null {
        return this.view.renderer.getContents().find((content) => content.index === index)?.doc ?? null;
    }

    constructor(sections: BookSectionStub[], index: number | null) {
        this.view = new CurrentSectionViewStub(sections, index);
    }
}

/** The element a CFI leads to and the page it sits on. */
class FollowTarget {
    constructor(readonly id: string, readonly page: number) {}
}

/** The box of a range, standing for where on the page [at] the range was found. */
class RectAt {
    constructor(readonly at: string) {}
}

/** A bridge over a paged book, and the read-aloud service following on it. */
class FollowingSpace {
    constructor(readonly foliateReaderRepository: PagedBookReaderRepository, readonly service: ReadAloudService) {}
}

/** Where a CFI leads: the first section, and a range at the first character of the element [target] names. */
class FollowAnchorTarget implements FoliateCfiTarget {
    readonly index = 0;

    constructor(private readonly _at: string, private readonly _target: FollowTarget) {}

    readonly anchor = (doc: Document): Range => {
        const range = doc.createRange();
        range.setStart(doc.getElementById(this._target.id)!.firstChild!, 0);
        return Object.assign(range, { getBoundingClientRect: () => new RectAt(this._at) });
    };
}

describe('ReadAloudService reports the book', () => {
    let foliateReaderRepository: TocReaderRepositoryStub;

    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('reportToc', () => {
        it(
            '[FMEA — regression]: book.toc === null (an EPUB with neither ' +
                'a nav-doc TOC nor an NCX, per epub.js) does not throw and sends an ' +
                'EMPTY sections map — the bug was an unguarded `for...of` over a ' +
                'null `book.toc` crashing book-open with "is not iterable"',
            () => {
                foliateReaderRepository = buildTocReaderRepository(null, [], jest.fn());
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                expect(() => service.reportToc()).not.toThrow();

                expect(mockSend).toHaveBeenCalledWith('narrationToc', { sections: {} });
            },
        );

        it(
            '[Boundary]: book.toc === [] (a declared-but-empty TOC — a ' +
                'runtime shape distinct from null) also sends an empty sections ' +
                'map without throwing, so the null guard does not change behavior ' +
                'for the pre-existing empty-array case',
            () => {
                foliateReaderRepository = buildTocReaderRepository([], [], jest.fn());
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                expect(() => service.reportToc()).not.toThrow();

                expect(mockSend).toHaveBeenCalledWith('narrationToc', { sections: {} });
            },
        );

        it(
            '[Scenario]: a normal non-null TOC still maps each item\'s ' +
                'href — via resolveHref → the section\'s container-relative id — to ' +
                'its title, and sends the populated map (guard-only regression must ' +
                'not break the happy path)',
            () => {
                const sections = [
                    new BookSectionStub('OEBPS/ch1.xhtml'),
                    new BookSectionStub('OEBPS/ch2.xhtml'),
                ];
                const resolveHref = jest.fn((href: string) => {
                    if (href === 'ch1.xhtml') {
                        return { index: 0 };
                    }
                    if (href.startsWith('ch2.xhtml')) {
                        return { index: 1 };
                    }
                    return undefined;
                });
                foliateReaderRepository = buildTocReaderRepository(
                    [
                        new TocItemStub('Chapter One', 'ch1.xhtml'),
                        // Same-section fragment entry — the section-level
                        // title (the parent) must win, per the doc comment
                        // on `reportToc`.
                        new TocItemStub('Chapter Two', 'ch2.xhtml', [new TocItemStub('Section 2a', 'ch2.xhtml#frag')]),
                    ],
                    sections,
                    resolveHref,
                );
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                service.reportToc();

                expect(mockSend).toHaveBeenCalledWith('narrationToc', {
                    sections: {
                        'OEBPS/ch1.xhtml': 'Chapter One',
                        'OEBPS/ch2.xhtml': 'Chapter Two',
                    },
                });
            },
        );

        it(
            'a TOC entry resolving to an index the spine lacks is left out and the rest are still named',
            () => {
                const sections = [new BookSectionStub('OEBPS/ch1.xhtml')];
                const resolveHref = jest.fn((href: string) => (href === 'gone.xhtml' ? { index: 7 } : { index: 0 }));
                foliateReaderRepository = buildTocReaderRepository(
                    [
                        new TocItemStub('Gone', 'gone.xhtml'),
                        new TocItemStub('Chapter One', 'ch1.xhtml'),
                    ],
                    sections,
                    resolveHref,
                );
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                service.reportToc();

                expect(mockSend).toHaveBeenCalledWith('narrationToc', { sections: { 'OEBPS/ch1.xhtml': 'Chapter One' } });
            },
        );

        it(
            '[FMEA — regression]: book.toc === undefined (an EPUB with ' +
                'NEITHER a nav-doc TOC nor an NCX — epub.js only assigns `this.toc` ' +
                'inside the nav/ncx branches, never normalizing the no-TOC case) is ' +
                'a runtime shape distinct from null that the original `=== null` ' +
                'guard missed; reportToc() does not throw and sends an EMPTY ' +
                'sections map',
            () => {
                foliateReaderRepository = buildTocReaderRepository(undefined, [], jest.fn());
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                expect(() => service.reportToc()).not.toThrow();

                expect(mockSend).toHaveBeenCalledWith('narrationToc', { sections: {} });
            },
        );

        it(
            '[EP]: a TOC entry whose label is no string (a language map) names ' +
                'no section: its chapter is left out of the titles',
            () => {
                const labelledByLanguage = Object.assign(new TocItemStub('', 'ch1.xhtml'), { label: { en: 'Chapter One' } });
                foliateReaderRepository = buildTocReaderRepository(
                    [labelledByLanguage],
                    [new BookSectionStub('OEBPS/ch1.xhtml')],
                    jest.fn().mockReturnValue({ index: 0 }),
                    jest.fn().mockReturnValue({ tocItem: null }),
                );
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                service.reportToc();

                expect(mockSend).toHaveBeenCalledWith('narrationToc', { sections: {} });
            },
        );

        it(
            '[EP]: a section id foliate keeps escaped (`%26`) is keyed ' +
                'by its decoded file name, the form the Dart side speaks',
            () => {
                foliateReaderRepository = buildTocReaderRepository([new TocItemStub('Q & A', 'OEBPS/q%26a.xhtml')], [new BookSectionStub('OEBPS/q%26a.xhtml')], jest.fn().mockReturnValue({ index: 0 }));
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                service.reportToc();

                expect(mockSend).toHaveBeenCalledWith('narrationToc', {
                    sections: { 'OEBPS/q&a.xhtml': 'Q & A' },
                });
            },
        );

        it(
            '[FMEA — undecodable href]: a TOC href foliate cannot decode ' +
                'once more (a file whose name literally contains `%25`, which ' +
                'reaches reportToc as `100%.xhtml`) drops only that entry\'s ' +
                'title — its sibling and its own subitems are still reported, and ' +
                'reportToc() does not throw out of book open',
            () => {
                // foliate's resolveHref runs decodeURI over the path, as here.
                const resolveHref = jest.fn((href: string) => {
                    decodeURI(href);
                    return { index: href === 'ch1.xhtml' ? 0 : 1 };
                });
                foliateReaderRepository = buildTocReaderRepository(
                    [
                        new TocItemStub('100%', '100%.xhtml', [new TocItemStub('Part', 'ch2.xhtml')]),
                        new TocItemStub('Chapter One', 'ch1.xhtml'),
                    ],
                    [new BookSectionStub('OEBPS/ch1.xhtml'), new BookSectionStub('OEBPS/ch2.xhtml')],
                    resolveHref,
                );
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                expect(() => service.reportToc()).not.toThrow();

                expect(mockSend).toHaveBeenCalledWith('narrationToc', {
                    sections: {
                        'OEBPS/ch2.xhtml': 'Part',
                        'OEBPS/ch1.xhtml': 'Chapter One',
                    },
                });
            },
        );

        it(
            '[Error]: an error from resolveHref that is not a URIError ' +
                'is a bug, not a book quirk, and still propagates',
            () => {
                foliateReaderRepository = buildTocReaderRepository(
                    [new TocItemStub('Chapter One', 'ch1.xhtml')],
                    [new BookSectionStub('OEBPS/ch1.xhtml')],
                    jest.fn(() => {
                        throw new TypeError('boom');
                    }),
                );
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                expect(() => service.reportToc()).toThrow(TypeError);
                expect(mockSend).not.toHaveBeenCalled();
            },
        );

        it(
            '[FMEA — heading entry]: a TOC entry that links nowhere (an ' +
                'EPUB 3 `<span>` heading, which foliate gives a null href) is left ' +
                'out without calling resolveHref, and its subitems are still ' +
                'reported — the heading used to abort the book open with a TypeError',
            () => {
                const resolveHref = jest.fn((href: string) => {
                    href.split('#');
                    return { index: 0 };
                });
                foliateReaderRepository = buildTocReaderRepository(
                    [new TocItemStub('Part One', null, [new TocItemStub('Chapter One', 'ch1.xhtml')])],
                    [new BookSectionStub('OEBPS/ch1.xhtml')],
                    resolveHref,
                );
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                expect(() => service.reportToc()).not.toThrow();

                expect(resolveHref).toHaveBeenCalledTimes(1);
                expect(mockSend).toHaveBeenCalledWith('narrationToc', {
                    sections: { 'OEBPS/ch1.xhtml': 'Chapter One' },
                });
            },
        );

        it('a TOC entry is named by its label with the blanks around it cut off', () => {
            foliateReaderRepository = buildTocReaderRepository(
                [new TocItemStub('  Chapter One ', 'ch1.xhtml')],
                [new BookSectionStub('OEBPS/ch1.xhtml')],
                jest.fn(() => ({ index: 0 })),
                jest.fn(() => ({ tocItem: null })),
            );

            buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never).reportToc();

            expect(mockSend).toHaveBeenCalledWith('narrationToc', { sections: { 'OEBPS/ch1.xhtml': 'Chapter One' } });
        });

        it.each([[''], ['   ']])('a TOC entry whose label is blank (%j) names no section', (label) => {
            foliateReaderRepository = buildTocReaderRepository(
                [new TocItemStub(label, 'ch1.xhtml')],
                [new BookSectionStub('OEBPS/ch1.xhtml')],
                jest.fn(() => ({ index: 0 })),
                jest.fn(() => ({ tocItem: null })),
            );

            buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never).reportToc();

            expect(mockSend).toHaveBeenCalledWith('narrationToc', { sections: {} });
        });

        it('an error from resolveHref that is not a URIError reaches the caller as it is', () => {
            foliateReaderRepository = buildTocReaderRepository(
                [new TocItemStub('Chapter One', 'ch1.xhtml')],
                [new BookSectionStub('OEBPS/ch1.xhtml')],
                jest.fn(() => {
                    throw new TypeError('boom');
                }),
                jest.fn(() => ({ tocItem: null })),
            );
            const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

            expect(() => service.reportToc()).toThrow(new TypeError('boom'));
            expect(mockSend).not.toHaveBeenCalled();
        });

        it('a TOC href foliate cannot decode is warned about once, without the href', () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            foliateReaderRepository = buildTocReaderRepository(
                [new TocItemStub('100%', '100%.xhtml')],
                [new BookSectionStub('OEBPS/ch1.xhtml')],
                jest.fn((href: string) => {
                    decodeURI(href);
                    return { index: 0 };
                }),
                jest.fn(() => ({ tocItem: null })),
            );

            buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never).reportToc();

            expect(warn.mock.calls).toEqual([['[Narration] TOC entry href could not be decoded; title skipped']]);
            warn.mockRestore();
        });

        it(
            '[EP — split chapter]: a section with no TOC entry of its ' +
                'own takes the entry foliate places it under, trimmed; a section ' +
                'with its own entry keeps it and is not asked of foliate',
            () => {
                const getProgressOf = jest.fn((index: number) => ({
                    tocItem: index === 1 ? new TocItemStub(' Chapter One ', 'ch1.xhtml') : null,
                }));
                foliateReaderRepository = buildTocReaderRepository(
                    [
                        new TocItemStub('Chapter One', 'ch1.xhtml'),
                        new TocItemStub('Chapter Two', 'ch2.xhtml'),
                    ],
                    [
                        new BookSectionStub('OEBPS/ch1.xhtml'),
                        new BookSectionStub('OEBPS/ch1_split.xhtml'),
                        new BookSectionStub('OEBPS/ch2.xhtml'),
                    ],
                    jest.fn((href: string) => ({ index: href === 'ch1.xhtml' ? 0 : 2 })),
                    getProgressOf,
                );
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                service.reportToc();

                expect(getProgressOf.mock.calls).toEqual([[1]]);
                expect(mockSend).toHaveBeenCalledWith('narrationToc', {
                    sections: {
                        'OEBPS/ch1.xhtml': 'Chapter One',
                        'OEBPS/ch1_split.xhtml': 'Chapter One',
                        'OEBPS/ch2.xhtml': 'Chapter Two',
                    },
                });
            },
        );

        it(
            '[Boundary]: a section foliate places under no entry ' +
                '(before the first one: null), in a book it tracks no TOC for ' +
                '(undefined), or under an entry with a blank label, is left out',
            () => {
                const tocItems = [null, undefined, new TocItemStub('  ', 'x.xhtml')];
                foliateReaderRepository = buildTocReaderRepository(
                    [],
                    [
                        new BookSectionStub('OEBPS/cover.xhtml'),
                        new BookSectionStub('OEBPS/a.xhtml'),
                        new BookSectionStub('OEBPS/b.xhtml'),
                    ],
                    jest.fn(),
                    jest.fn((index: number) => ({ tocItem: tocItems[index] })),
                );
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                service.reportToc();

                expect(mockSend).toHaveBeenCalledWith('narrationToc', { sections: {} });
            },
        );

        it(
            '[EP — fragment]: a TOC entry that links to an anchor ' +
                'inside a section (`ch3.xhtml#start`) names that section',
            () => {
                foliateReaderRepository = buildTocReaderRepository(
                    [new TocItemStub('Chapter Three', 'ch3.xhtml#start')],
                    [new BookSectionStub('OEBPS/ch3.xhtml')],
                    jest.fn((href: string) => (href === 'ch3.xhtml#start' ? { index: 0 } : undefined)),
                    jest.fn(),
                );
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                service.reportToc();

                expect(mockSend).toHaveBeenCalledWith('narrationToc', {
                    sections: { 'OEBPS/ch3.xhtml': 'Chapter Three' },
                });
            },
        );
    });

    describe('reportCurrentSection', () => {
        function buildFoliateReaderRepository(sections: BookSectionStub[], index: number | null): CurrentSectionReaderRepositoryStub {
            return new CurrentSectionReaderRepositoryStub(sections, index);
        }

        it(
            '[EP]: the section in view is reported by its decoded file ' +
                'name, once per change',
            () => {
                const foliateReaderRepository = buildFoliateReaderRepository([new BookSectionStub('OEBPS/q%26a%23b.xhtml')], 0);
                const service = buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never);

                service.reportCurrentSection();
                service.reportCurrentSection();

                const reports = mockSend.mock.calls.filter(
                    (c: unknown[]) => c[0] === 'narrationCurrentSection',
                );
                expect(reports).toEqual([
                    ['narrationCurrentSection', { sectionHref: 'OEBPS/q&a#b.xhtml' }],
                ]);
            },
        );

        it('a section that is gone from the book after one was reported is not reported again', () => {
            const sections = [new BookSectionStub('OEBPS/a.xhtml')];
            const service = buildReadAloudService(flutterChannelDataSource, buildFoliateReaderRepository(sections, 0) as never);

            service.reportCurrentSection();
            sections.length = 0;
            service.reportCurrentSection();

            expect(mockSend.mock.calls.filter((c: unknown[]) => c[0] === 'narrationCurrentSection'))
                .toEqual([['narrationCurrentSection', { sectionHref: 'OEBPS/a.xhtml' }]]);
        });

        it('a book opened after a section was reported reports that same section again', () => {
            const bridge = Object.assign(
                buildFoliateReaderRepository([new BookSectionStub('OEBPS/a.xhtml')], 0),
                { stopFollowingVoice: jest.fn() },
            );
            const service = buildReadAloudService(flutterChannelDataSource, bridge as never);

            service.reportCurrentSection();
            service.handleBookOpened();
            service.reportCurrentSection();

            expect(mockSend.mock.calls.filter((c: unknown[]) => c[0] === 'narrationCurrentSection'))
                .toHaveLength(2);
        });

        it(
            '[Boundary]: a literal `%` before two hex digits is reported ' +
                'as written — foliate already decoded the id once',
            () => {
                buildReadAloudService(flutterChannelDataSource, buildFoliateReaderRepository([new BookSectionStub('OEBPS/100%41.xhtml')], 0) as never).reportCurrentSection();

                expect(mockSend).toHaveBeenCalledWith('narrationCurrentSection', {
                    sectionHref: 'OEBPS/100%41.xhtml',
                });
            },
        );

        it(
            '[Negative]: nothing laid out, or a slot with no section, ' +
                'reports nothing',
            () => {
                buildReadAloudService(flutterChannelDataSource, buildFoliateReaderRepository([], null) as never).reportCurrentSection();
                buildReadAloudService(flutterChannelDataSource, buildFoliateReaderRepository([], 3) as never).reportCurrentSection();

                expect(mockSend).not.toHaveBeenCalledWith(
                    'narrationCurrentSection',
                    expect.anything(),
                );
            },
        );
    });
});

// While reading aloud, the reader may turn pages or jump elsewhere. When the
// page is brought back to the place being read, it shows that place, even
// after the reader finishes a half-turned page.
describe('ReadAloudService bringing the page back to a block to follow', () => {
    const cfi = 'epubcfi(/6/2!/4/4/1:0)';

    /**
     * Section 1: n1 on page 0, n2 on page 3. Section 2 is preloaded next to it.
     */
    function buildBook(): PagedBookFake {
        return new PagedBookFake([
            [
                [['n0', 'Before.']],
                [['n1', 'A sentence.']],
                [],
                [['n2', 'Next sentence.']],
                [['n3', 'Filler.']],
            ],
            [
                [['m1', 'Chapter two.']],
            ],
        ]);
    }

/** Flutter asks the reader to show [cfi]; the route answers nothing, so a test settles after it. */
    function followCfi(cfi: string): void {
        flutterChannelDataSource.receive('narrationFollowCfi', { cfi });
    }

    async function settleAsync(): Promise<void> {
        for (let i = 0; i < 10; i++) {
            await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
        }
    }

    /** The service following [id]'s first character on page [page]; jsdom measures no rectangle. */
    function buildFollowingSpace(
        pages: PagedBookFake,
        targets: Record<string, FollowTarget>,
    ): FollowingSpace {
        const foliateReaderRepository = pages.buildApi();
        foliateReaderRepository.view.resolveCFI = (at: string): FoliateCfiTarget => new FollowAnchorTarget(at, targets[at]);
        foliateReaderRepository.isRectOnCurrentPage = (rect: RectAt): boolean => pages.place.page === targets[rect.at].page;
        return new FollowingSpace(foliateReaderRepository, buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never));
    }

    beforeEach(() => {
        jest.clearAllMocks();
    });

    // A turn the reader asked for on the
    // page read, not landed yet when the next block starts, counts as
    // having turned away; the page comes back once it lands.
    it('the next block to follow is on the page read: once the turn lands, the page comes back to it', async () => {
        const pages = new PagedBookFake([
            [
                [['r1', 'One.'], ['r2', 'Two.']],
                [['r3', 'Three.']],
            ],
        ]);
        buildFollowingSpace(pages, { [cfi]: new FollowTarget('r2', 0) });

        const land = pages.holdNextMove();
        const turn = pages.turnPageAsReaderAsync();
        followCfi(cfi);
        await settleAsync();
        land();
        await turn;
        await settleAsync();

        expect(pages.place).toEqual({ section: 0, page: 0 });
    });

    describe('a page move of the voice fails', () => {
        let warnSpy: jest.SpyInstance;
        let errorSpy: jest.SpyInstance;

        beforeEach(() => {
            warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
            errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        });

        afterEach(() => {
            warnSpy.mockRestore();
            errorSpy.mockRestore();
        });

        it('the page cannot come back to the block to follow: the follow ends quietly with the view where it was, and the next one goes to it', async () => {
            const pages = buildBook();
            const { foliateReaderRepository } = buildFollowingSpace(pages, { [cfi]: new FollowTarget('n2', 3) });
            const failure = new Error('the turn failed');
            foliateReaderRepository.view.renderer.goTo.mockRejectedValueOnce(failure);

            followCfi(cfi);
            await settleAsync();
            expect(pages.place).toEqual({ section: 0, page: 0 });
            expect(warnSpy).toHaveBeenCalledWith('[Narration] follow goTo failed', failure);
            followCfi(cfi);
            await settleAsync();

            expect(pages.place).toEqual({ section: 0, page: 3 });
        });

        it('something other than a page move fails while the block is followed: the error is logged for Flutter, not warned', async () => {
            const pages = buildBook();
            const { foliateReaderRepository } = buildFollowingSpace(pages, { [cfi]: new FollowTarget('n2', 3) });
            const programmingError = new TypeError('no view');
            foliateReaderRepository.followVoiceAsync = () => Promise.reject(programmingError);

            followCfi(cfi);
            await settleAsync();

            expect(errorSpy).toHaveBeenCalledWith(programmingError);
            expect(warnSpy).not.toHaveBeenCalled();
        });
    });

    // A new book ends what the old one still asked the view to do.
    it('a book is opened while a follow waits behind another: the waiting follow never turns the view', async () => {
        const pages = buildBook();
        const { foliateReaderRepository, service } = buildFollowingSpace(pages, {
            first: new FollowTarget('n2', 3),
            second: new FollowTarget('n3', 4),
            third: new FollowTarget('n0', 0),
        });

        const landFirst = pages.holdNextMove();
        followCfi('first');
        await settleAsync();
        followCfi('second');
        await settleAsync();
        followCfi('third');
        service.handleBookOpened();
        landFirst();
        await settleAsync();

        expect(foliateReaderRepository.view.renderer.goTo).toHaveBeenCalledTimes(1);
        expect(pages.place).toEqual({ section: 0, page: 3 });
    });
});
