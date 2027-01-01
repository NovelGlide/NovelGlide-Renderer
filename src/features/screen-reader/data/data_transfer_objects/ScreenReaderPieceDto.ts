import type { ScreenReaderPieceEntity } from '../../domain/entities/ScreenReaderPieceEntity';
import type { ScreenReaderPieceKindEnum } from '../../domain/entities/ScreenReaderPieceKindEnum';

/**
 * One piece of a page in `screenReaderPages`: its box is in CSS pixels from
 * the top left corner of the WebView.
 */
export class ScreenReaderPieceDto {
    private constructor(
        readonly key: string,
        readonly kind: ScreenReaderPieceKindEnum,
        readonly text: string,
        readonly language: string,
        readonly left: number,
        readonly top: number,
        readonly width: number,
        readonly height: number,
    ) {}

    static fromEntity(piece: ScreenReaderPieceEntity): ScreenReaderPieceDto {
        return new ScreenReaderPieceDto(
            piece.key,
            piece.kind,
            piece.text,
            piece.language,
            piece.left,
            piece.top,
            piece.right - piece.left,
            piece.bottom - piece.top,
        );
    }
}
