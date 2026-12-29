import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { FormulaHostRepository } from '../../domain/repositories/FormulaHostRepository';
import { FormulaErrorTextDto } from '../data_transfer_objects/FormulaErrorTextDto';

/** The formulas' route on Flutter's channel. */
export class FormulaHostRepositoryImpl implements FormulaHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenErrorText(onErrorText: (text: string) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setFormulaErrorText',
            (data) => FormulaErrorTextDto.parse(data),
            (message) => onErrorText(message.text),
        );
    }
}
