import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { PageNavigationHostListener } from '../../domain/repositories/PageNavigationHostListener';
import type { PageNavigationHostRepository } from '../../domain/repositories/PageNavigationHostRepository';
import { PageNavigationDestinationDto } from '../data_transfer_objects/PageNavigationDestinationDto';

/** Page navigation's routes on Flutter's channel. */
export class PageNavigationHostRepositoryImpl implements PageNavigationHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenPageNavigation(listener: PageNavigationHostListener): void {
        this._flutterChannelDataSource.register('prevPage', () => listener.onPrevPageAsync());
        this._flutterChannelDataSource.register('nextPage', () => listener.onNextPageAsync());
        this._flutterChannelDataSource.registerParsed(
            'goto',
            (data) => PageNavigationDestinationDto.parse(data),
            (message) => listener.onGotoAsync(message.destination),
            // Flutter waits for every jump to end, so this one fails at once.
            () => {
                this.sendNavigationFailed();
                this.sendJumpEnded();
            },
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
