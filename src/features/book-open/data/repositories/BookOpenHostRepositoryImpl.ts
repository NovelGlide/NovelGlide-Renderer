import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { FoliateChapterLoadFailureCauseEnum } from '../../../../core/foliate/domain/entities/FoliateChapterLoadFailureCauseEnum';
import type { BookOpenHostRepository } from '../../domain/repositories/BookOpenHostRepository';
import { BookOpenChapterLoadFailedDto } from '../data_transfer_objects/BookOpenChapterLoadFailedDto';
import { BookOpenMainDto } from '../data_transfer_objects/BookOpenMainDto';

/** What the container hands a `BookOpenHostRepositoryImpl`. */
export interface BookOpenHostRepositoryImplDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/** Opening a book on Flutter's channel. */
export class BookOpenHostRepositoryImpl implements BookOpenHostRepository {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    constructor({ flutterChannelDataSource }: BookOpenHostRepositoryImplDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

    listenMain(onMain: (destination: string | null) => Promise<void>): void {
        this._flutterChannelDataSource.register(
            'main',
            (data: unknown) => onMain(BookOpenMainDto.parse(data).destination),
        );
    }

    sendLoadDone(): void {
        this._flutterChannelDataSource.send('loadDone');
    }

    sendLoadFailed(): void {
        this._flutterChannelDataSource.send('loadFailed');
    }

    sendChapterLoadFailed(cause: FoliateChapterLoadFailureCauseEnum): void {
        this._flutterChannelDataSource.send('chapterLoadFailed', new BookOpenChapterLoadFailedDto(cause));
    }
}
