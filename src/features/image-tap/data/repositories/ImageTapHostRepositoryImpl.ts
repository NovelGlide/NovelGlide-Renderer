import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { ImageTapHostRepository } from '../../domain/repositories/ImageTapHostRepository';
import { ImageTapClickDto } from '../data_transfer_objects/ImageTapClickDto';

/** The image tap's message on Flutter's channel. */
export class ImageTapHostRepositoryImpl implements ImageTapHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    sendImageClick(dataUrl: string): void {
        this._flutterChannelDataSource.send('imageClick', new ImageTapClickDto(dataUrl));
    }
}
