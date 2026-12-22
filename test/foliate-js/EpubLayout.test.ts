import { EPUB } from '@foliate/epub.js';

/**
 * What our foliate fork adds to `EPUB` (`foliate-js/epub.js`): each section
 * carries the layout and the spread its itemref asks for, the book's own
 * layout standing in for a file that asks for none.
 *
 * Techniques: decision table (itemref mark x book layout), error guessing
 * (a layout declared only in Apple's display options, the non-standard
 * open-to-spread option on a reflowed book).
 */

/** The loader foliate's `EPUB` reads a book through, over files held in memory. */
class MemoryLoader {
    constructor(private readonly _textByName: ReadonlyMap<string, string>) {
        this.loadText = this.loadText.bind(this);
        this.loadBlob = this.loadBlob.bind(this);
        this.getSize = this.getSize.bind(this);
    }

    async loadText(name: string): Promise<string | null> {
        return this._textByName.get(name) ?? null;
    }

    async loadBlob(): Promise<null> {
        return null;
    }

    getSize(): number {
        return 0;
    }
}

/** One spine item: its `properties`, if any. */
class TestItemref {
    constructor(readonly properties: string | null = null) {}
}

/** The book's options: its own layout, and Apple's display options file. */
class TestBookOptions {
    constructor(
        readonly layout: string | null = null,
        readonly displayOptions: string | null = null,
    ) {}
}

interface LaidOutSection {
    layout: string;
    spread?: string;
    pageSpread?: string;
}

/** foliate's `EPUB` over a book of [itemrefs], opened from memory. */
async function openBookAsync(
    itemrefs: TestItemref[],
    options: TestBookOptions = new TestBookOptions(),
): Promise<{ sections: LaidOutSection[] }> {
    const layoutMeta = options.layout === null
        ? ''
        : `<meta property="rendition:layout">${options.layout}</meta>`;
    const entries = new Map<string, string>([
        ['META-INF/container.xml', '<?xml version="1.0"?>'
            + '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">'
            + '<rootfiles><rootfile full-path="OEBPS/content.opf" '
            + 'media-type="application/oebps-package+xml"/></rootfiles></container>'],
        ['OEBPS/content.opf', '<?xml version="1.0"?>'
            + '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">'
            + '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">x</dc:identifier>'
            + `<dc:title>T</dc:title><dc:language>en</dc:language>${layoutMeta}</metadata><manifest>`
            + itemrefs.map((_, index) => `<item id="f${index}" href="f${index}.xhtml" media-type="application/xhtml+xml"/>`).join('')
            + '</manifest><spine>'
            + itemrefs.map((itemref, index) => (itemref.properties === null
                ? `<itemref idref="f${index}"/>`
                : `<itemref idref="f${index}" properties="${itemref.properties}"/>`)).join('')
            + '</spine></package>'],
    ]);
    if (options.displayOptions !== null) {
        entries.set(
            'META-INF/com.apple.ibooks.display-options.xml',
            `<?xml version="1.0"?><display_options><platform name="*">${options.displayOptions}</platform></display_options>`,
        );
    }
    return new EPUB(new MemoryLoader(entries)).init() as Promise<{ sections: LaidOutSection[] }>;
}

describe('the foliate fork\'s EPUB', () => {
    it('lays each file out as its itemref asks, else as the book does', async () => {
        const book = await openBookAsync([
            new TestItemref(),
            new TestItemref('rendition:layout-pre-paginated rendition:spread-none'),
            new TestItemref('rendition:layout-reflowable'),
        ]);

        expect(book.sections.map((section) => section.layout))
            .toEqual(['reflowable', 'pre-paginated', 'reflowable']);
        expect(book.sections.map((section) => section.spread))
            .toEqual([undefined, 'none', undefined]);
    });

    it('takes a fixed-layout book\'s layout for a file that asks for none', async () => {
        const book = await openBookAsync(
            [new TestItemref(), new TestItemref('rendition:layout-reflowable')],
            new TestBookOptions('pre-paginated'),
        );

        expect(book.sections.map((section) => section.layout))
            .toEqual(['pre-paginated', 'reflowable']);
    });

    it('takes a layout declared only in Apple\'s display options', async () => {
        const book = await openBookAsync(
            [new TestItemref()],
            new TestBookOptions(null, '<option name="fixed-layout">true</option>'),
        );

        expect(book.sections[0].layout).toBe('pre-paginated');
    });

    it('opens a fixed-layout book on its right page when its display options say so', async () => {
        const book = await openBookAsync(
            [new TestItemref(), new TestItemref()],
            new TestBookOptions('pre-paginated', '<option name="open-to-spread">false</option>'),
        );

        expect(book.sections[0].pageSpread).toBe('right');
    });

    it('keeps the non-standard open-to-spread option off a book that opens on text', async () => {
        const book = await openBookAsync(
            [new TestItemref(), new TestItemref('rendition:layout-pre-paginated')],
            new TestBookOptions(null, '<option name="open-to-spread">false</option>'),
        );

        expect(book.sections[0].pageSpread).toBeUndefined();
    });
});
