import * as CFI from '@foliate/epubcfi.js';

import type { FoliateCfiTarget } from '@src/core/foliate/types/FoliateCfiTarget';
import { buildSectionCfi } from './FoliateCfi';

/** A spine section as foliate lists it: its href is its file name. */
export class FakeSpineSection {
    constructor(
        readonly id: string,
        /** Parses the section again, which a read of a laid-out section never does. */
        readonly createDocument?: () => Promise<Document>,
    ) {}
}

/** The book of a view: its spine sections. */
export class FakeSpineBook {
    constructor(public sections: FakeSpineSection[]) {}
}

/** A book no link of whose chapters names an element of the book. */
export class FakeLinklessSpineBook extends FakeSpineBook {
    resolveHref(): null {
        return null;
    }
}

/** What `parse` gives for a CFI: its parts, or the parts of a range CFI under `parent`. */
interface FoliateParsedCfi extends Array<unknown> {
    parent?: unknown[];
}

/** Where a CFI leads, as foliate's `View.resolveCFI` resolves one for a book with no resolver of its own. */
export class FakeResolvedCfi implements FoliateCfiTarget {
    readonly index: number;

    private readonly _parts: unknown;

    constructor(cfi: string) {
        // The declarations leave the parsed shape untyped; foliate reads `parent` off it.
        const parts = CFI.parse(cfi) as FoliateParsedCfi;
        this.index = CFI.fake.toIndex((parts.parent ?? parts).shift());
        this._parts = parts;
    }

    readonly anchor = (doc: Document): Range => CFI.toRange(doc, this._parts);
}

/** The view of a book: its spine, and the CFIs of its sections and of positions in them. */
export class FakeSpineView {
    constructor(readonly book: FakeSpineBook) {}

    getCFI(index: number, range?: Range): string {
        return range === undefined
            ? buildSectionCfi(index)
            : CFI.joinIndir(buildSectionCfi(index), CFI.fromRange(range));
    }

    resolveCFI(cfi: string): FakeResolvedCfi {
        return new FakeResolvedCfi(cfi);
    }
}

/**
 * A reader API over a spine whose `readLaidOutSectionAsync` hands a read the
 * document [layOutAsync] gives for the section, or rejects as it does.
 */
export class FakeLaidOutSectionReaderRepository {
    readonly view: FakeSpineView;

    readonly readLaidOutSectionAsync = jest.fn(
        async (index: number, read: (doc: Document) => unknown) => read(await this._layOutAsync(index)),
    );

    constructor(
        book: FakeSpineBook,
        private readonly _layOutAsync: (index: number) => Promise<Document>,
    ) {
        this.view = new FakeSpineView(book);
    }
}
