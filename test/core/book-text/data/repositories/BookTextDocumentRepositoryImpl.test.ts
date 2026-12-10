import type { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import type { BookTextBlockEntity } from '@src/core/book-text/domain/entities/BookTextBlockEntity';
import { layOut, setPageHidden, tearDownLayout, type FakeLaidOutSection, type FakeSheet, FakeStyle, FakeLayoutOptions } from '../../../../support/FakeLayout';
import { UNLINKED_BOOK } from '../../../../support/LinkedBookFake';
import { buildBookTextDocumentRepository, buildBookTextBlockDataSource } from '../../../../support/CoreParts';

/*
 * jsdom lays nothing out. Every style and rect the service reads comes from
 * `FakeLayout`, which answers per node from the sheet each test writes; no
 * assertion rests on jsdom's own layout or on a measured duration.
 */
const sheet: FakeSheet = {
    gone: new FakeStyle({ display: 'none' }),
    invisible: new FakeStyle({ visibility: 'hidden' }),
    skippedContent: new FakeStyle({ contentVisibility: 'hidden' }),
    clear: new FakeStyle({ opacity: '0' }),
    away: new FakeStyle({ offPage: true }),
    clipped: new FakeStyle({ clip: 'rect(0px, 0px, 0px, 0px)' }),
};

const bookTextBlockDataSource = buildBookTextBlockDataSource();

/** The text a voice reads from each of [blocks], in order. */
function readTextsOf(blocks: readonly BookTextBlockEntity[]): string[] {
    return blocks.map((block) => bookTextBlockDataSource.readBlock(block).text);
}

/** The read text of each block [s] cuts from [doc]. */
async function readTextsAsync(bookTextDocumentRepository: BookTextDocumentRepositoryImpl, doc: Document): Promise<string[]> {
    return readTextsOf(await bookTextDocumentRepository.listBlocksAsync(doc, UNLINKED_BOOK, 0));
}

/** Lets every pending timer run once. */
function waitNextTaskAsync(): Promise<void> {
    return new Promise((resolve) => { setTimeout(resolve, 0); });
}

/** Spends about [ms] of real time, so a slice fills up. */
function spend(ms: number): void {
    const until = performance.now() + ms;
    while (performance.now() < until) {
        // Busy on purpose.
    }
}

/** [count] paragraphs, enough work to outlast one slice when each read [spend]s. */
function buildManyParagraphs(count: number): string {
    return Array.from({ length: count }, (_, i) => `<p>Paragraph ${i}.</p>`).join('');
}

/** How many reads the layout had answered when a task queued at the first read ran; null until it ran. */
class YieldProbe {
    seen: number | null = null;
}

/** How many reads the layout had answered when the screen locked, and when the next task after that ran. */
class LockProbe {
    atLock: number | null = null;
    afterLock: number | null = null;
}

/** How many reads the layout had answered when a task queued at the first read ran. */
function probeFirstYield(section: FakeLaidOutSection): YieldProbe {
    const probe = new YieldProbe();
    section.onMeasure = () => {
        if (section.measured === 1) {
            setTimeout(() => { probe.seen = section.measured; }, 0);
        }
        spend(0.1);
    };
    return probe;
}

afterEach(tearDownLayout);

describe('BookTextDocumentRepositoryImpl — which text is read', () => {
    it('reads what a screen reader reads on the laid-out section', async () => {
        const { doc } = layOut(
            '<p>kept</p><p class="gone">display none</p><p class="invisible">visibility hidden</p>'
            + '<p class="clear">transparent</p><p class="away">off the page</p>'
            + '<p class="clipped">clipped</p>',
            sheet,
        );

        expect(await readTextsAsync(buildBookTextDocumentRepository(), doc)).toEqual(['kept', 'transparent', 'off the page', 'clipped']);
    });

    it('leaves out a closed <details> but its summary, content-visibility: hidden and inert', async () => {
        const { doc } = layOut(
            '<details><summary>譯註</summary><p>collapsed</p></details>'
            + '<p class="skippedContent">skipped content</p>'
            + '<div inert=""><p>inert block</p></div>'
            + '<details open=""><summary>open</summary><p>open body</p></details>',
            sheet,
        );

        expect(await readTextsAsync(buildBookTextDocumentRepository(), doc)).toEqual(['譯註', 'open', 'open body']);
    });

    it('reads a section that hides nothing as its parsed document reads', async () => {
        const { doc } = layOut('<h1>Title</h1><p>One <em>two</em><br>three</p>', sheet);

        expect(await readTextsAsync(buildBookTextDocumentRepository(), doc)).toEqual(['Title', 'One two\nthree']);
    });

    it('gives the sentences and the highlight the same blocks of one document', async () => {
        const { doc } = layOut('<p>one</p><p class="gone">x</p><p>two</p>', sheet);
        const bookTextDocumentRepository = buildBookTextDocumentRepository();

        const first = await bookTextDocumentRepository.listBlocksAsync(doc, UNLINKED_BOOK, 0);
        const second = await bookTextDocumentRepository.listBlocksAsync(doc, UNLINKED_BOOK, 0);

        expect(readTextsOf(first)).toEqual(['one', 'two']);
        expect(second).toHaveLength(first.length);
        second.forEach((block, i) => expect(block).toBe(first[i]));
    });

    it('has no blocks for a chapter whose text is all left out', async () => {
        const { doc } = layOut(
            '<p class="gone">hidden by style</p><img src="plate.png" alt="plate"/>'
            + '<p class="invisible">invisible</p>',
            sheet,
        );
        const bookTextDocumentRepository = buildBookTextDocumentRepository();

        expect(await bookTextDocumentRepository.listBlocksAsync(doc, UNLINKED_BOOK, 0)).toEqual([]);
        expect(await readTextsAsync(bookTextDocumentRepository, doc)).toEqual([]);
    });
});

describe('BookTextDocumentRepositoryImpl — one judgement per document', () => {
    it('keeps the first judgement of a document when asked again', async () => {
        const local: FakeSheet = { late: new FakeStyle() };
        const { doc } = layOut('<p>one</p><p class="late">two</p>', local);
        const bookTextDocumentRepository = buildBookTextDocumentRepository();
        const first = await readTextsAsync(bookTextDocumentRepository, doc);

        // The style changes after the first reading; the document's cached
        // judgement stays until it is read again.
        local.late.display = 'none';

        expect(await readTextsAsync(bookTextDocumentRepository, doc)).toEqual(first);
        expect(await bookTextDocumentRepository.listBlocksAsync(doc, UNLINKED_BOOK, 0)).toHaveLength(2);
    });

    it('judges another document on its own', async () => {
        const local: FakeSheet = { late: new FakeStyle() };
        const first = layOut('<p>one</p><p class="late">two</p>', local);
        const bookTextDocumentRepository = buildBookTextDocumentRepository();
        await bookTextDocumentRepository.listBlocksAsync(first.doc, UNLINKED_BOOK, 0);

        local.late.display = 'none';
        const second = layOut('<p>one</p><p class="late">two</p>', local);

        expect(await readTextsAsync(bookTextDocumentRepository, second.doc)).toEqual(['one']);
    });
});

describe('BookTextDocumentRepositoryImpl — when and how it measures', () => {
    it('waits for the fonts before judging what is shown', async () => {
        const local: FakeSheet = { late: new FakeStyle() };
        const section = layOut('<p>one</p><p class="late">two</p>', local, FakeLayoutOptions.buildPendingFonts());
        let settled = false;
        async function readUntilSettledAsync(): Promise<string[]> {
            const texts = await readTextsAsync(buildBookTextDocumentRepository(), section.doc);
            settled = true;
            return texts;
        }
        const reading = readUntilSettledAsync();

        await waitNextTaskAsync();
        await waitNextTaskAsync();
        expect(settled).toBe(false);

        // Loading the fonts lays the section out again, here hiding a paragraph.
        local.late.display = 'none';
        section.settleFonts();

        expect(await reading).toEqual(['one']);
    });

    it('lets other tasks run while it measures a long chapter', async () => {
        const section = layOut(buildManyParagraphs(500), sheet);
        const probe = probeFirstYield(section);

        const blocks = await buildBookTextDocumentRepository().listBlocksAsync(section.doc, UNLINKED_BOOK, 0);

        expect(blocks).toHaveLength(500);
        expect(probe.seen).not.toBeNull();
        expect(probe.seen!).toBeLessThan(section.measured);
    });

    it('measures in one go while the page is hidden', async () => {
        const section = layOut(buildManyParagraphs(500), sheet);
        setPageHidden(section.doc, true);
        const probe = probeFirstYield(section);

        const blocks = await buildBookTextDocumentRepository().listBlocksAsync(section.doc, UNLINKED_BOOK, 0);

        expect(blocks).toHaveLength(500);
        // The task queued at the first read ran only after the last one.
        await waitNextTaskAsync();
        expect(probe.seen).toBe(section.measured);
    });

    it('measures the rest in one go once the page turns hidden mid-way', async () => {
        const section = layOut(buildManyParagraphs(500), sheet);
        const seen = new LockProbe();
        section.onMeasure = () => {
            if (section.measured === 1) {
                setTimeout(() => {
                    seen.atLock = section.measured;
                    // The screen locks between two slices.
                    setPageHidden(section.doc, true);
                    setTimeout(() => { seen.afterLock = section.measured; }, 0);
                }, 0);
            }
            spend(0.1);
        };

        const blocks = await buildBookTextDocumentRepository().listBlocksAsync(section.doc, UNLINKED_BOOK, 0);
        await waitNextTaskAsync();

        expect(blocks).toHaveLength(500);
        expect(seen.atLock!).toBeLessThan(section.measured);
        expect(seen.afterLock).toBe(section.measured);
    });
});

describe('BookTextBlockDataSource — a judgement and its slices', () => {
    afterEach(() => {
        jest.restoreAllMocks();
        tearDownLayout();
    });

    it('walks a section document from its body', () => {
        const { doc } = layOut('<p>one</p>', {});

        expect(buildBookTextBlockDataSource().buildJudgement(doc).unmeasured.root).toBe(doc.body);
    });

    it('walks a document with no body, an SVG page, from its root', () => {
        const doc = new DOMParser().parseFromString(
            '<svg xmlns="http://www.w3.org/2000/svg"><text>caption</text></svg>',
            'image/svg+xml',
        );

        expect(buildBookTextBlockDataSource().buildJudgement(doc).unmeasured.root).toBe(doc.documentElement);
    });

    it('ends a slice at the node measured when the clock reaches the slice\'s end, not after it', () => {
        const { doc } = layOut('<p>one</p><p>two</p><p>three</p>', {});
        const bookTextBlockDataSource = buildBookTextBlockDataSource();
        const judgement = bookTextBlockDataSource.buildJudgement(doc);
        // The slice starts at 0 and ends at its length; every later reading is that end, exactly.
        let reading = 0;
        jest.spyOn(performance, 'now').mockImplementation(() => {
            const now = reading;
            reading = 5;
            return now;
        });

        const measuring = bookTextBlockDataSource.measureInSlicesAsync(judgement);

        expect(judgement.shown.size).toBe(1);
        return measuring;
    });
});

describe('BookTextDocumentRepositoryImpl — forgetting every judgement when the layout settles', () => {
    it('judges a document again on the first listBlocksAsync after forgetJudgements', async () => {
        const local: FakeSheet = { late: new FakeStyle() };
        const { doc } = layOut('<p>one</p><p class="late">two</p>', local);
        const bookTextDocumentRepository = buildBookTextDocumentRepository();
        expect(await readTextsAsync(bookTextDocumentRepository, doc)).toEqual(['one', 'two']);

        // A new style hides the second paragraph, and the layout settles.
        local.late.display = 'none';
        bookTextDocumentRepository.forgetJudgements();

        expect(await readTextsAsync(bookTextDocumentRepository, doc)).toEqual(['one']);
    });

    it('forgets the judgement of every document it holds, not only one', async () => {
        const local: FakeSheet = { late: new FakeStyle() };
        const first = layOut('<p>one</p><p class="late">two</p>', local);
        const second = layOut('<p>three</p><p class="late">four</p>', local);
        const bookTextDocumentRepository = buildBookTextDocumentRepository();
        await bookTextDocumentRepository.listBlocksAsync(first.doc, UNLINKED_BOOK, 0);
        await bookTextDocumentRepository.listBlocksAsync(second.doc, UNLINKED_BOOK, 0);

        local.late.display = 'none';
        bookTextDocumentRepository.forgetJudgements();

        expect(await readTextsAsync(bookTextDocumentRepository, first.doc)).toEqual(['one']);
        expect(await readTextsAsync(bookTextDocumentRepository, second.doc)).toEqual(['three']);
    });

    it('keeps the new judgement until it is forgotten again', async () => {
        const local: FakeSheet = { late: new FakeStyle() };
        const { doc } = layOut('<p>one</p><p class="late">two</p>', local);
        const bookTextDocumentRepository = buildBookTextDocumentRepository();
        await bookTextDocumentRepository.listBlocksAsync(doc, UNLINKED_BOOK, 0);
        local.late.display = 'none';
        bookTextDocumentRepository.forgetJudgements();
        const judgedAgain = await bookTextDocumentRepository.listBlocksAsync(doc, UNLINKED_BOOK, 0);

        // The style changes back without the layout settling.
        delete local.late.display;
        const askedAgain = await bookTextDocumentRepository.listBlocksAsync(doc, UNLINKED_BOOK, 0);

        expect(readTextsOf(askedAgain)).toEqual(['one']);
        askedAgain.forEach((block, i) => expect(block).toBe(judgedAgain[i]));
    });

    it('judges a document as usual when forgetJudgements came before any judgement', async () => {
        const local: FakeSheet = { late: new FakeStyle() };
        const bookTextDocumentRepository = buildBookTextDocumentRepository();

        bookTextDocumentRepository.forgetJudgements();
        const { doc } = layOut('<p>one</p><p class="late">two</p>', local);

        expect(await readTextsAsync(bookTextDocumentRepository, doc)).toEqual(['one', 'two']);
    });

    it('answers a listBlocksAsync started before forgetJudgements from the judgement it started with', async () => {
        const local: FakeSheet = { late: new FakeStyle() };
        // The fonts are still loading, so the cut started here is still waiting.
        const section = layOut('<p>one</p><p class="late">two</p>', local, FakeLayoutOptions.buildPendingFonts());
        const bookTextDocumentRepository = buildBookTextDocumentRepository();
        const started = bookTextDocumentRepository.listBlocksAsync(section.doc, UNLINKED_BOOK, 0);

        bookTextDocumentRepository.forgetJudgements();
        const asked = bookTextDocumentRepository.listBlocksAsync(section.doc, UNLINKED_BOOK, 0);
        section.settleFonts();

        // Neither cancelled nor run again on the new judgement: it still
        // answers, with the blocks of the judgement it started with.
        const startedBlocks = await started;
        expect(readTextsOf(startedBlocks)).toEqual(['one', 'two']);
        expect(await asked).not.toBe(startedBlocks);
    });

    it('cuts a read already measured from what it measured, though the layout changed before the cut', async () => {
        const html = '<p>one</p><p class="late">two</p>';
        // How many reads measuring every node takes, the cut left out.
        const reference = layOut(html, { late: new FakeStyle() });
        await bookTextBlockDataSource.measureInSlicesAsync(bookTextBlockDataSource.buildJudgement(reference.doc));
        const local: FakeSheet = { late: new FakeStyle() };
        const section = layOut(html, local);
        const bookTextDocumentRepository = buildBookTextDocumentRepository();
        // The layout settles again right after the last node is measured,
        // before the blocks are cut: `two` is hidden from now on.
        section.onMeasure = () => {
            if (section.measured === reference.measured) {
                local.late.display = 'none';
                bookTextDocumentRepository.forgetJudgements();
            }
        };

        const started = await bookTextDocumentRepository.listBlocksAsync(section.doc, UNLINKED_BOOK, 0);

        expect(local.late.display).toBe('none');
        expect(readTextsOf(started)).toEqual(['one', 'two']);
        expect(await readTextsAsync(bookTextDocumentRepository, section.doc)).toEqual(['one']);
    });
});
