import { LookupHostRepositoryImpl } from '@src/features/lookup/data/repositories/LookupHostRepositoryImpl';
import { LookupRectEntity } from '@src/features/lookup/domain/entities/LookupRectEntity';
import { LookupTappedWordEntity } from '@src/features/lookup/domain/entities/LookupTappedWordEntity';
import { LookupWordLanguageEnum } from '@src/features/lookup/domain/entities/LookupWordLanguageEnum';

import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { readWireOf } from '../../../../support/WireJson';

describe('LookupHostRepositoryImpl.sendWordTapped', () => {
    it('sends no sentence for a word whose sentence was not found', () => {
        const channel = new FakeFlutterChannelDataSource();
        const word = new LookupTappedWordEntity(
            LookupWordLanguageEnum.En, 'word', '', [], [], '', [], [], null,
        );

        new LookupHostRepositoryImpl(channel)
            .sendWordTapped(word, 'epubcfi(/6/2)', new LookupRectEntity(1, 2, 3, 4));

        const [route, payload] = channel.sendMock.mock.lastCall!;
        expect(route).toBe('onWordTapped');
        expect(readWireOf(payload)).toMatchObject({ surface: 'word', sentence: null });
    });
});
