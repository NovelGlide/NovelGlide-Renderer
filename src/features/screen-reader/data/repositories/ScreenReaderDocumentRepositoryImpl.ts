import type { FoliateNearbyPageEntity } from '../../../../core/foliate/domain/entities/FoliateNearbyPageEntity';
import type { WideContentDocumentRepository } from '../../../wide-content/domain/repositories/WideContentDocumentRepository';
import { ScreenReaderPageEntity } from '../../domain/entities/ScreenReaderPageEntity';
import { ScreenReaderPieceEntity } from '../../domain/entities/ScreenReaderPieceEntity';
import { ScreenReaderPieceKindEnum } from '../../domain/entities/ScreenReaderPieceKindEnum';
import type { ScreenReaderDocumentRepository } from '../../domain/repositories/ScreenReaderDocumentRepository';
import type { ScreenReaderPieceDataSource } from '../data_sources/ScreenReaderPieceDataSource';

/** Reads the pieces off the page, and presses one as a finger would. */
export class ScreenReaderDocumentRepositoryImpl implements ScreenReaderDocumentRepository {
    constructor(
        private readonly _screenReaderPieceDataSource: ScreenReaderPieceDataSource,
        private readonly _wideContentDocumentRepository: WideContentDocumentRepository,
    ) {}

    readPage(page: FoliateNearbyPageEntity): ScreenReaderPageEntity {
        const pieces = page.documents.flatMap((pageDocument) => (
            this._screenReaderPieceDataSource.cutPage(
                pageDocument,
                this._wideContentDocumentRepository.findBadges(pageDocument.doc),
            )
        ));
        return new ScreenReaderPageEntity(
            page.offset,
            page.sectionIndex,
            page.page,
            [...pieces, ...this._readPageNumbers(page)],
        );
    }

    press({ kind, target }: ScreenReaderPieceEntity): void {
        if (target === null) {
            return;
        }
        if (kind === ScreenReaderPieceKindEnum.Image) {
            this._tap(target);
        }
        const clicked = kind === ScreenReaderPieceKindEnum.Image ? target.closest('a[href]') : target;
        clicked?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    }

    /** The pointers of a finger that taps the middle of [element], which a picture listens to. */
    private _tap(element: Element): void {
        const box = element.getBoundingClientRect();
        for (const type of ['pointerdown', 'pointerup']) {
            element.dispatchEvent(new PointerEvent(type, {
                bubbles: true,
                cancelable: true,
                isPrimary: true,
                clientX: (box.left + box.right) / 2,
                clientY: (box.top + box.bottom) / 2,
            }));
        }
    }

    /** The numbers printed under [page], read in the feet foliate keeps for them (gotcha #58). */
    private _readPageNumbers({
        feet, sectionIndex, page,
    }: FoliateNearbyPageEntity): ScreenReaderPieceEntity[] {
        return feet.flatMap((foot, index) => {
            const text = foot.textContent ?? '';
            const box = foot.getBoundingClientRect();
            return text === '' ? [] : [new ScreenReaderPieceEntity(
                `${sectionIndex}:${page}:number${index}`,
                ScreenReaderPieceKindEnum.PageNumber,
                text,
                '',
                index,
                box.left,
                box.top,
                box.right,
                box.bottom,
                null,
            )];
        });
    }
}
