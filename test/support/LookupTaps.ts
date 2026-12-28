import { LookupDocumentRepositoryImpl } from '@src/features/lookup/data/repositories/LookupDocumentRepositoryImpl';
import { LookupPointerEntity } from '@src/features/lookup/domain/entities/LookupPointerEntity';
import { LookupTapEntity } from '@src/features/lookup/domain/entities/LookupTapEntity';
import type { LookupService } from '@src/features/lookup/domain/services/LookupService';
import { buildBookTextDocumentRepository, buildFoliateFootnoteDataSource } from './CoreParts';

/** The repository a test's `LookupService` reads the document through. */
export function buildLookupDocumentRepository(): LookupDocumentRepositoryImpl {
    return new LookupDocumentRepositoryImpl(buildBookTextDocumentRepository(), buildFoliateFootnoteDataSource());
}

/** Hands [service] a `pointerdown` at ([clientX], [clientY]) and [timeStamp] (0 when left out), as its document's listener would. */
export function pressLookup(service: LookupService, event: Pick<MouseEvent, 'clientX' | 'clientY'> & Partial<Pick<MouseEvent, 'timeStamp'>>): void {
    service.onTapStart(new LookupPointerEntity(event.clientX, event.clientY, event.timeStamp ?? 0));
}

/** Hands [service] a `pointerup` [event] in [doc], over its `target`, as its document's listener would. */
export function releaseLookup(
    service: LookupService,
    doc: Document,
    event: Pick<MouseEvent, 'clientX' | 'clientY'> & Partial<Pick<MouseEvent, 'target' | 'timeStamp'>>,
): void {
    service.onTapEnd(new LookupTapEntity(doc, event.clientX, event.clientY, event.target ?? null, event.timeStamp ?? 0));
}
