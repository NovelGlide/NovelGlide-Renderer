jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { FakeEmptyBook } from '../../../../support/FakeFoliateViewElement';
import { FakeBookSection } from '../../../../support/FakeBookSection';
import { ReaderPage } from '../../../../support/ReaderPage';

/** A spine section that says how it is laid out itself. */
class LaidOutSection extends FakeBookSection {
    constructor(id: string, readonly layout: string) {
        super(id);
    }
}

/** What foliate's `data` event holds of one entry; `name` is read-only there. */
class EntryDetail {
    constructor(readonly name: string, public data: unknown, public type: string) {}
}

/**
 * The listener for a section's text: asked for the text of each reflowed
 * section before foliate makes a document of it.
 */
describe('FoliateReaderRepositoryImpl.setSectionTextListener', () => {
    const page = new ReaderPage();
    let transformTarget: EventTarget;
    const onSectionTextLoadedAsync = jest.fn();

    /** The book serves [data] as the entry [name]: what foliate is left with. */
    async function serveAsync(name: string, data: unknown, type = 'application/xhtml+xml'): Promise<unknown> {
        const detail = new EntryDetail(name, data, type);
        transformTarget.dispatchEvent(new CustomEvent('data', { detail }));
        return detail.data;
    }

    async function openAsync(): Promise<void> {
        const book = Object.assign(new FakeEmptyBook([
            new LaidOutSection('a.xhtml', 'reflowable'),
            new LaidOutSection('fixed.xhtml', 'pre-paginated'),
        ]), { transformTarget });
        page.openBookAsync.mockResolvedValue(book);
        await page.graph.foliateReaderRepository.openBookAsync();
    }

    beforeEach(() => {
        page.setUp();
        transformTarget = new EventTarget();
        onSectionTextLoadedAsync.mockReset();
        onSectionTextLoadedAsync.mockImplementation(async (text: string) => `${text}!`);
    });

    afterEach(() => page.tearDown());

    it('is given the text and media type of a reflowed section, awaited, and foliate loads its answer', async () => {
        page.graph.foliateReaderRepository.setSectionTextListener({ onSectionTextLoadedAsync });
        await openAsync();

        expect(await serveAsync('a.xhtml', Promise.resolve('text'))).toBe('text!');
        expect(onSectionTextLoadedAsync.mock.calls).toEqual([['text', 'application/xhtml+xml']]);
    });

    it.each([
        ['a fixed-layout section', 'fixed.xhtml', 'text'],
        ['an entry that is no section', 'style.css', 'text'],
        ['a section that is no text', 'a.xhtml', 3],
    ])('%s is left as it is', async (_, name, data) => {
        page.graph.foliateReaderRepository.setSectionTextListener({ onSectionTextLoadedAsync });
        await openAsync();

        expect(await serveAsync(name, data)).toBe(data);
        expect(onSectionTextLoadedAsync).not.toHaveBeenCalled();
    });

    it('with no listener the text is left as it is', async () => {
        const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        await openAsync();

        expect(await serveAsync('a.xhtml', 'text')).toBe('text');
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });

    it('a listener that fails leaves the text as it was, and it is reported', async () => {
        page.graph.foliateReaderRepository.setSectionTextListener({ onSectionTextLoadedAsync });
        await openAsync();
        const failure = new Error('x');
        onSectionTextLoadedAsync.mockRejectedValue(failure);
        const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);

        expect(await serveAsync('a.xhtml', 'text')).toBe('text');
        expect(error).toHaveBeenCalledWith('[Reader] a section is shown without its text prepared', failure);
    });

    it('a section that failed to load still fails', async () => {
        page.graph.foliateReaderRepository.setSectionTextListener({ onSectionTextLoadedAsync });
        await openAsync();

        await expect(serveAsync('a.xhtml', Promise.reject(new Error('gone')))).rejects.toThrow('gone');
    });
});
