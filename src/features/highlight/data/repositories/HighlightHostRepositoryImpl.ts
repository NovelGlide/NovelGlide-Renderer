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
        this._flutterChannelDataSource.register('loadHighlights', (data: unknown) => {
            const list = HighlightListDto.parse(data);
            if (list !== null) {
                onLoad(list.highlights.map((highlight) => this._buildEntity(highlight)));
            }
        });
    }

    listenAddHighlight(onAdd: (highlight: HighlightEntity) => void): void {
        this._listenHighlight('addHighlight', onAdd);
    }

    listenRemoveHighlight(onRemove: (id: string) => void): void {
        this._listenHighlightId('removeHighlight', onRemove);
    }

    listenUpdateHighlight(onUpdate: (highlight: HighlightEntity) => void): void {
        this._listenHighlight('updateHighlight', onUpdate);
    }

    listenClearSelection(onClear: () => void): void {
        this._flutterChannelDataSource.register('clearSelection', () => onClear());
    }

    listenHighlightEditing(onEditing: (isEditing: boolean) => void): void {
        this._flutterChannelDataSource.register('setHighlightEditing', (data: unknown) => {
            const request = HighlightEditingDto.parse(data);
            if (request === null) {
                console.warn('setHighlightEditing: malformed payload');
                return;
            }
            onEditing(request.isEditing);
        });
    }

    listenPickHighlight(onPick: (id: string) => void): void {
        this._listenHighlightId('pickHighlight', onPick);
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

    private _listenHighlight(
        route: string,
        onHighlight: (highlight: HighlightEntity) => void,
    ): void {
        this._flutterChannelDataSource.register(route, (data: unknown) => {
            const highlight = HighlightDto.parse(data);
            if (highlight !== null) {
                onHighlight(this._buildEntity(highlight));
            }
        });
    }

    private _listenHighlightId(route: string, onId: (id: string) => void): void {
        this._flutterChannelDataSource.register(route, (data: unknown) => {
            const request = HighlightIdDto.parse(data);
            if (request !== null) {
                onId(request.id);
            }
        });
    }

    private _buildEntity(dto: HighlightDto): HighlightEntity {
        return new HighlightEntity(dto.id, dto.cfi, dto.endCfi, dto.color, dto.style);
    }
}
