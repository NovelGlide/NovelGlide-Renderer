import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import type { ReadingAidWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidWordEntity';

import type { FakeFlutterChannelDataSource } from './FakeFlutterChannelDataSource';
import { createPlainReadingAidService } from './PlainReadingAidService';
import { buildLoneZhWord } from './ReadingAidWords';

/**
 * The `ReadingAidService` a `LookupService` test hands over: a real one, so
 * which characters can be looked up (`isLookupCharacter`) is the reading
 * aid's own answer, whose word finding (`findWordAtAsync`) a test decides.
 * Until it does, every tap finds the one Han character under the finger as a
 * Chinese word with no reading.
 */
export class LookupReadingAid {
    readonly service: ReadingAidService;

    /** Answers each `findWordAtAsync` the lookup makes. */
    readonly findWord: jest.SpyInstance<Promise<ReadingAidWordEntity | null>, [string, number]>;

    constructor(flutterChannelDataSource: FakeFlutterChannelDataSource) {
        this.service = createPlainReadingAidService(flutterChannelDataSource);
        this.findWord = jest.spyOn(this.service, 'findWordAtAsync');
        this.findLoneCharacter();
    }

    /** Every tap finds the single character under the finger, as a Chinese word. */
    findLoneCharacter(): void {
        this.findWord.mockImplementation(async (text: string, offset: number) => buildLoneZhWord(offset, text[offset]));
    }
}
