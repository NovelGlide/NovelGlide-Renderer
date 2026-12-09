import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { ReadAloudCurrentSectionEntity } from '../../domain/entities/ReadAloudCurrentSectionEntity';
import type { ReadAloudElementRangesRequestEntity } from '../../domain/entities/ReadAloudElementRangesRequestEntity';
import type { ReadAloudHighlightEntity } from '../../domain/entities/ReadAloudHighlightEntity';
import type { ReadAloudOffsetInRangeRequestEntity } from '../../domain/entities/ReadAloudOffsetInRangeRequestEntity';
import type { ReadAloudPageTurnsEntity } from '../../domain/entities/ReadAloudPageTurnsEntity';
import type { ReadAloudReplyEntity } from '../../domain/entities/ReadAloudReplyEntity';
import type { ReadAloudSentenceBeforeRequestEntity } from '../../domain/entities/ReadAloudSentenceBeforeRequestEntity';
import { ReadAloudSentencesFailedEntity } from '../../domain/entities/ReadAloudSentencesFailedEntity';
import type { ReadAloudSentencesRequestEntity } from '../../domain/entities/ReadAloudSentencesRequestEntity';
import type { ReadAloudSpineEntity } from '../../domain/entities/ReadAloudSpineEntity';
import type { ReadAloudTocEntity } from '../../domain/entities/ReadAloudTocEntity';
import type { ReadAloudHostRepository } from '../../domain/repositories/ReadAloudHostRepository';
import { ReadAloudElementRangesRequestDto } from '../data_transfer_objects/ReadAloudElementRangesRequestDto';
import { ReadAloudFollowCfiDto } from '../data_transfer_objects/ReadAloudFollowCfiDto';
import { ReadAloudHighlightDto } from '../data_transfer_objects/ReadAloudHighlightDto';
import { ReadAloudOffsetInRangeRequestDto } from '../data_transfer_objects/ReadAloudOffsetInRangeRequestDto';
import { ReadAloudSentenceBeforeRequestDto } from '../data_transfer_objects/ReadAloudSentenceBeforeRequestDto';
import { ReadAloudSentencesRequestDto } from '../data_transfer_objects/ReadAloudSentencesRequestDto';

/** What the container hands a `ReadAloudHostRepositoryImpl`. */
export interface ReadAloudHostRepositoryImplDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/** Read-aloud's routes on Flutter's channel. */
export class ReadAloudHostRepositoryImpl implements ReadAloudHostRepository {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    constructor({ flutterChannelDataSource }: ReadAloudHostRepositoryImplDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

    listenSentences(onRequest: (request: ReadAloudSentencesRequestEntity) => void): void {
        this._listenParsed('readAloudSentences', (data) => ReadAloudSentencesRequestDto.parse(data)?.toEntity() ?? null, onRequest);
    }

    listenSentenceBefore(onRequest: (request: ReadAloudSentenceBeforeRequestEntity) => void): void {
        this._listenParsed('readAloudSentenceBefore', (data) => ReadAloudSentenceBeforeRequestDto.parse(data)?.toEntity() ?? null, onRequest);
    }

    listenElementRanges(onRequest: (request: ReadAloudElementRangesRequestEntity) => void): void {
        this._listenParsed('readAloudElementRanges', (data) => ReadAloudElementRangesRequestDto.parse(data)?.toEntity() ?? null, onRequest);
    }

    listenOffsetInRange(onRequest: (request: ReadAloudOffsetInRangeRequestEntity) => void): void {
        this._listenParsed('readAloudOffsetInRange', (data) => ReadAloudOffsetInRangeRequestDto.parse(data)?.toEntity() ?? null, onRequest);
    }

    listenHighlight(onHighlight: (highlight: ReadAloudHighlightEntity) => void): void {
        this._listenParsed('readAloudHighlight', (data) => ReadAloudHighlightDto.parse(data)?.toEntity() ?? null, onHighlight);
    }

    listenClearHighlight(onClear: () => void): void {
        this._flutterChannelDataSource.register('readAloudClearHighlight', () => onClear());
    }

    listenSpine(onSpine: () => void): void {
        this._flutterChannelDataSource.register('readAloudSpine', () => onSpine());
    }

    listenFollowCfi(onFollow: (cfi: string) => void): void {
        this._listenParsed('narrationFollowCfi', (data) => ReadAloudFollowCfiDto.parse(data)?.cfi ?? null, onFollow);
    }

    sendReply(route: string, reply: ReadAloudReplyEntity): void {
        this._flutterChannelDataSource.send(
            reply instanceof ReadAloudSentencesFailedEntity ? 'readAloudSentencesFailed' : route,
            reply,
        );
    }

    sendPageTurns(pageTurns: ReadAloudPageTurnsEntity): void {
        this._flutterChannelDataSource.send('readAloudPageTurns', pageTurns);
    }

    sendSpine(spine: ReadAloudSpineEntity): void {
        this._flutterChannelDataSource.send('readAloudSpine', spine);
    }

    sendToc(toc: ReadAloudTocEntity): void {
        this._flutterChannelDataSource.send('narrationToc', toc);
    }

    sendCurrentSection(section: ReadAloudCurrentSectionEntity): void {
        this._flutterChannelDataSource.send('narrationCurrentSection', section);
    }

    /**
     * Registers [route], handing [onValue] what [parse] reads; a malformed payload is warned of and
     * dropped.
     */
    private _listenParsed<T>(
        route: string,
        parse: (data: unknown) => T | null, onValue: (value: T) => void,
    ): void {
        this._flutterChannelDataSource.register(route, (data: unknown) => {
            const value = parse(data);
            if (value === null) {
                console.warn(`${route}: malformed payload`);
                return;
            }
            onValue(value);
        });
    }
}
