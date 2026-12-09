import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import {
    LookupDocumentRepositoryImpl,
    type LookupPointerEventFields,
} from '@src/features/lookup/data/repositories/LookupDocumentRepositoryImpl';
import type { LookupService } from '@src/features/lookup/domain/services/LookupService';

/** The repository a test's `LookupService` reads the document through. */
export function buildLookupDocumentRepository(): LookupDocumentRepositoryImpl {
    return new LookupDocumentRepositoryImpl({ bookTextDocumentRepository: new BookTextDocumentRepositoryImpl() });
}

const EVENT_READER = buildLookupDocumentRepository();

/** Hands [service] a `pointerdown` [event], as its document's listener would. */
export function pressLookup(service: LookupService, event: LookupPointerEventFields): void {
    service.onTapStart(EVENT_READER.readTapStart(event));
}

/** Hands [service] a `pointerup` [event] in [doc], as its document's listener would. */
export function releaseLookup(service: LookupService, doc: Document, event: LookupPointerEventFields): void {
    service.onTapEnd(EVENT_READER.readTapEnd(doc, event));
}
