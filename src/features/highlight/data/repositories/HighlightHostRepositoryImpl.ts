import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { HighlightEntity } from '../../domain/entities/HighlightEntity';
import type { HighlightHostRepository } from '../../domain/repositories/HighlightHostRepository';
import { HighlightDto } from '../data_transfer_objects/HighlightDto';
import { HighlightIdDto } from '../data_transfer_objects/HighlightIdDto';
import { HighlightListDto } from '../data_transfer_objects/HighlightListDto';
import { HighlightTappedDto } from '../data_transfer_objects/HighlightTappedDto';
import { HighlightTextSelectedDto } from '../data_transfer_objects/HighlightTextSelectedDto';

/** What the container hands a `HighlightHostRepositoryImpl`. */
export interface HighlightHostRepositoryImplDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/** The highlights' routes on Flutter's channel. */
export class HighlightHostRepositoryImpl implements HighlightHostRepository {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    constructor({ flutterChannelDataSource }: HighlightHostRepositoryImplDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

    listenLoadHighlights(onLoad: (highlights: readonly HighlightEntity[]) => void): void {
        this._flutterChannelDataSource.register('loadHighlights', (data: unknown) => {
            const list = HighlightListDto.parse(data);
            if (list !== null) {
                onLoad(list.highlights.map((highlight) => this._toEntity(highlight)));
            }
        });
    }

    listenAddHighlight(onAdd: (highlight: HighlightEntity) => void): void {
        this._listenHighlight('addHighlight', onAdd);
    }

    listenRemoveHighlight(onRemove: (id: string) => void): void {
        this._flutterChannelDataSource.register('removeHighlight', (data: unknown) => {
            const request = HighlightIdDto.parse(data);
            if (request !== null) {
                onRemove(request.id);
            }
        });
    }

    listenUpdateHighlight(onUpdate: (highlight: HighlightEntity) => void): void {
        this._listenHighlight('updateHighlight', onUpdate);
    }

    listenClearSelection(onClear: () => void): void {
        this._flutterChannelDataSource.register('clearSelection', () => onClear());
    }

    sendHighlightTapped(id: string): void {
        this._flutterChannelDataSource.send('onHighlightTapped', new HighlightTappedDto(id));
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
                onHighlight(this._toEntity(highlight));
            }
        });
    }

    private _toEntity(dto: HighlightDto): HighlightEntity {
        return new HighlightEntity(dto.id, dto.cfi, dto.endCfi, dto.color, dto.style);
    }
}
