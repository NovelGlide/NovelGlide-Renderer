import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { HighlightEntity } from '../../domain/entities/HighlightEntity';
import type { HighlightHostRepository } from '../../domain/repositories/HighlightHostRepository';
import { HighlightDto } from '../data_transfer_objects/HighlightDto';
import { HighlightEditingDto } from '../data_transfer_objects/HighlightEditingDto';
import { HighlightIdDto } from '../data_transfer_objects/HighlightIdDto';
import { HighlightListDto } from '../data_transfer_objects/HighlightListDto';
import { HighlightTappedDto } from '../data_transfer_objects/HighlightTappedDto';
import { HighlightTextSelectedDto } from '../data_transfer_objects/HighlightTextSelectedDto';

/** The highlights' routes on Flutter's channel. */
export class HighlightHostRepositoryImpl implements HighlightHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenLoadHighlights(onLoad: (highlights: readonly HighlightEntity[]) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'loadHighlights',
            (data) => HighlightListDto.parse(data),
            (list) => onLoad(list.highlights.map((highlight) => this._buildEntity(highlight))),
        );
    }

    listenAddHighlight(onAdd: (highlight: HighlightEntity) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'addHighlight',
            (data) => HighlightDto.parse(data),
            (highlight) => onAdd(this._buildEntity(highlight)),
        );
    }

    listenRemoveHighlight(onRemove: (id: string) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'removeHighlight',
            (data) => HighlightIdDto.parse(data),
            (request) => onRemove(request.id),
        );
    }

    listenUpdateHighlight(onUpdate: (highlight: HighlightEntity) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'updateHighlight',
            (data) => HighlightDto.parse(data),
            (highlight) => onUpdate(this._buildEntity(highlight)),
        );
    }

    listenClearSelection(onClear: () => void): void {
        this._flutterChannelDataSource.register('clearSelection', () => onClear());
    }

    listenHighlightEditing(onEditing: (isEditing: boolean) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setHighlightEditing',
            (data) => HighlightEditingDto.parse(data),
            (request) => onEditing(request.isEditing),
        );
    }

    listenPickHighlight(onPick: (id: string) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'pickHighlight',
            (data) => HighlightIdDto.parse(data),
            (request) => onPick(request.id),
        );
    }

    listenClearPickedHighlight(onClear: () => void): void {
        this._flutterChannelDataSource.register('clearPickedHighlight', () => onClear());
    }

    sendTappedOutsideHighlights(): void {
        this._flutterChannelDataSource.send('onTappedOutsideHighlights');
    }

    sendHighlightTapped(id: string): void {
        this._flutterChannelDataSource.send('onHighlightTapped', new HighlightTappedDto(id));
    }

    sendPageMarksRepainted(): void {
        this._flutterChannelDataSource.send('pageMarksRepainted');
    }

    sendSelectionDismissed(): void {
        this._flutterChannelDataSource.send('onSelectionDismissed');
    }

    sendTextSelected(startCfi: string, endCfi: string, text: string): void {
        this._flutterChannelDataSource.send('onTextSelected', new HighlightTextSelectedDto(startCfi, endCfi, text));
    }

    private _buildEntity(dto: HighlightDto): HighlightEntity {
        return new HighlightEntity(dto.id, dto.cfi, dto.endCfi, dto.color, dto.style);
    }
}
