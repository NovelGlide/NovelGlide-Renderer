import { ReadingAidZhReadingFileEntity } from '../../domain/entities/ReadingAidZhReadingFileEntity';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * A downloaded reading file, format 1: a JSON object whose `readings`,
 * `variants`, `contextRules` and `wordReadings` each hold the text of a table.
 * The host checks the format before it downloads a file; other fields are for
 * the host.
 */
export class ReadingAidZhReadingFileDto {
    constructor(
        readonly readings: string,
        readonly variants: string,
        readonly contextRules: string,
        readonly wordReadings: string,
    ) {}

    /** Null when [data] lacks a table, or holds one that is no text. */
    static parse(data: unknown): ReadingAidZhReadingFileDto | null {
        const payload = new FlutterPayloadDto(data);
        const readings = payload.readStringAt('readings');
        const variants = payload.readStringAt('variants');
        const contextRules = payload.readStringAt('contextRules');
        const wordReadings = payload.readStringAt('wordReadings');
        if (
            readings === null || variants === null
            || contextRules === null || wordReadings === null
        ) {
            return null;
        }
        return new ReadingAidZhReadingFileDto(readings, variants, contextRules, wordReadings);
    }

    toEntity(): ReadingAidZhReadingFileEntity {
        return new ReadingAidZhReadingFileEntity(
            this.readings,
            this.variants,
            this.contextRules,
            this.wordReadings,
        );
    }
}
