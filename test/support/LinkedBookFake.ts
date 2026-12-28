import { EPUB } from '@foliate/epub.js';
import type { FoliateBook } from '@src/core/foliate/types/FoliateBook';

/** One file of a test book: its name under `OEBPS/`, its body, and whether the spine and the manifest list it. */
export class LinkedBookFile {
    constructor(
        readonly name: string,
        readonly bodyXhtml: string,
        readonly isInSpine: boolean = true,
        readonly isInManifest: boolean = true,
    ) {}
}

/** The loader foliate's `EPUB` reads a book through: the text of a file, its bytes and its size. */
class FakeEpubLoader {
    constructor(private readonly _textByName: ReadonlyMap<string, string>) {
        // foliate reads the three methods off the loader and calls them apart from it.
        this.loadText = this.loadText.bind(this);
        this.loadBlob = this.loadBlob.bind(this);
        this.getSize = this.getSize.bind(this);
    }

    // foliate probes optional files, as `META-INF/encryption.xml`, and reads a missing one as none.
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

/** [bodyXhtml] as a whole XHTML file that declares the `epub` prefix, as an EPUB 3 section does. */
function buildXhtmlOf(bodyXhtml: string): string {
    return '<?xml version="1.0" encoding="utf-8"?>'
        + '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">'
        + `<head><title>t</title></head><body>${bodyXhtml}</body></html>`;
}

/**
 * foliate's real `EPUB` over [files], in spine order, read from memory: how
 * a link's href resolves, and each section's document, are foliate's own.
 */
export async function openLinkedBookAsync(files: readonly LinkedBookFile[]): Promise<FoliateBook> {
    const entries = new Map<string, string>([
        ['META-INF/container.xml', '<?xml version="1.0"?>'
            + '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">'
            + '<rootfiles><rootfile full-path="OEBPS/content.opf" '
            + 'media-type="application/oebps-package+xml"/></rootfiles></container>'],
        ['OEBPS/content.opf', '<?xml version="1.0"?>'
            + '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">'
            + '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">x</dc:identifier>'
            + '<dc:title>T</dc:title><dc:language>zh</dc:language></metadata><manifest>'
            + files.map((file, index) => (file.isInManifest ? `<item id="f${index}" href="${file.name}" media-type="application/xhtml+xml"/>` : '')).join('')
            + '</manifest><spine>'
            + files.map((file, index) => (file.isInSpine ? `<itemref idref="f${index}"/>` : '')).join('')
            + '</spine></package>'],
        ...files.map((file): [string, string] => [`OEBPS/${file.name}`, buildXhtmlOf(file.bodyXhtml)]),
    ]);
    return new EPUB(new FakeEpubLoader(entries)).init();
}

/**
 * A book none of whose hrefs names a file, for documents with no link that
 * leads into the book: foliate's `resolveHref` answers null for such an href.
 */
class UnlinkedBook {
    readonly sections = [];

    resolveHref(): null {
        return null;
    }
}

export const UNLINKED_BOOK = new UnlinkedBook() as FoliateBook;
