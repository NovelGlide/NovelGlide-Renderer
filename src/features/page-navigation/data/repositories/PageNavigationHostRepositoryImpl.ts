import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { PageNavigationHostRepository } from '../../domain/repositories/PageNavigationHostRepository';

/** Page navigation's routes on Flutter's channel. Each payload is handed on as Flutter sent it. */
export class PageNavigationHostRepositoryImpl implements PageNavigationHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenPrevPage(onPrevPage: () => Promise<void>): void {
        this._flutterChannelDataSource.register('prevPage', () => onPrevPage());
    }

    listenNextPage(onNextPage: () => Promise<void>): void {
        this._flutterChannelDataSource.register('nextPage', () => onNextPage());
    }

    listenGoto(onGoto: (destination: string) => Promise<void>): void {
        this._flutterChannelDataSource.register('goto', (data: unknown) => onGoto(data as string));
    }

    listenGestureEnabled(onGestureEnabled: (isEnabled: boolean) => void): void {
        this._flutterChannelDataSource.register(
            'setGestureEnabled',
            (data: unknown) => onGestureEnabled(data as boolean),
        );
    }

    sendNavigationFailed(): void {
        this._flutterChannelDataSource.send('navigationFailed');
    }

    sendLinkJumpStarted(): void {
        this._flutterChannelDataSource.send('linkJumpStarted');
    }

    sendLinkJumpEnded(): void {
        this._flutterChannelDataSource.send('linkJumpEnded');
    }
}
