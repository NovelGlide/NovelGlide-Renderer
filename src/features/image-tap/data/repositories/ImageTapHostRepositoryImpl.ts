import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { ImageTapHostRepository } from '../../domain/repositories/ImageTapHostRepository';
import { ImageTapClickDto } from '../data_transfer_objects/ImageTapClickDto';

/** What the container hands an `ImageTapHostRepositoryImpl`. */
export interface ImageTapHostRepositoryImplDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/** The image tap's message on Flutter's channel. */
export class ImageTapHostRepositoryImpl implements ImageTapHostRepository {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    constructor({ flutterChannelDataSource }: ImageTapHostRepositoryImplDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

    sendImageClick(dataUrl: string): void {
        this._flutterChannelDataSource.send('imageClick', new ImageTapClickDto(dataUrl));
    }
}
