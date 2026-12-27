import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { PageNavigationHostListener } from '../../domain/repositories/PageNavigationHostListener';
import type { PageNavigationHostRepository } from '../../domain/repositories/PageNavigationHostRepository';

/** Page navigation's routes on Flutter's channel. Each payload is handed on as Flutter sent it. */
export class PageNavigationHostRepositoryImpl implements PageNavigationHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenPageNavigation(listener: PageNavigationHostListener): void {
        this._flutterChannelDataSource.register('prevPage', () => listener.onPrevPageAsync());
        this._flutterChannelDataSource.register('nextPage', () => listener.onNextPageAsync());
        this._flutterChannelDataSource.register(
            'goto',
            (data: unknown) => listener.onGotoAsync(data as string),
        );
        this._flutterChannelDataSource.register(
            'setGestureEnabled',
            (data: unknown) => listener.onGestureEnabled(data as boolean),
        );
    }

    sendNavigationFailed(): void {
        this._flutterChannelDataSource.send('navigationFailed');
    }

    sendLinkJumpStarted(): void {
        this._flutterChannelDataSource.send('linkJumpStarted');
    }

    sendJumpEnded(): void {
        this._flutterChannelDataSource.send('jumpEnded');
    }
}
