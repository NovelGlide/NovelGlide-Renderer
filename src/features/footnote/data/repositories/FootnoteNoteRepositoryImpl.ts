import { FootnoteHandler } from '@foliate/footnotes.js';
import type { View } from '@foliate/view.js';

import { FoliateFixedLayoutShapeDataSource } from '../../../../core/foliate/data/data_sources/FoliateFixedLayoutShapeDataSource';
import type { FootnoteNoteRepository } from '../../domain/repositories/FootnoteNoteRepository';

/** foliate's one `FootnoteHandler`, for the page. */
export class FootnoteNoteRepositoryImpl implements FootnoteNoteRepository {
    private readonly _handler = new FootnoteHandler();
    private readonly _fixedLayoutShaper = new FoliateFixedLayoutShapeDataSource();

    listenBeforeRender(onBeforeRender: (event: Event) => void): void {
        this._handler.addEventListener('before-render', onBeforeRender);
    }

    listenRender(onRender: (event: Event) => Promise<void>): void {
        this._handler.addEventListener('render', onRender);
    }

    openNote(book: View['book'], linkEvent: Event): Promise<void> | null {
        return this._handler.handle(this._fixedLayoutShaper.showAlone(book), linkEvent) ?? null;
    }
}
