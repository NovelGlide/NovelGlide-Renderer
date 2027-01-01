import type { ScreenReaderPageEntity } from '../../domain/entities/ScreenReaderPageEntity';
import { ScreenReaderPieceDto } from './ScreenReaderPieceDto';

/** One page of `screenReaderPages`; see `ScreenReaderPageEntity`. */
export class ScreenReaderPageDto {
    private constructor(
        readonly offset: number,
        readonly sectionIndex: number,
        readonly page: number,
        readonly pieces: readonly ScreenReaderPieceDto[],
    ) {}

    static fromEntity(page: ScreenReaderPageEntity): ScreenReaderPageDto {
        return new ScreenReaderPageDto(
            page.offset,
            page.sectionIndex,
            page.page,
            page.pieces.map((piece) => ScreenReaderPieceDto.fromEntity(piece)),
        );
    }
}
