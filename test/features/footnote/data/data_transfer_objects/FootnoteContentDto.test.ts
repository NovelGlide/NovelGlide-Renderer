import { FootnoteContentDto } from '@src/features/footnote/data/data_transfer_objects/FootnoteContentDto';
import { ReadingAidFuriganaRunEntity } from '@src/features/reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import { readWireOf } from '../../../../support/WireJson';

/** `FootnoteContentDto` (`src/features/footnote/data/data_transfer_objects/FootnoteContentDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('FootnoteContentDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        const runs = [
            new ReadingAidFuriganaRunEntity('漢字', 'かんじ'),
            new ReadingAidFuriganaRunEntity('note', null),
        ];

        expect(readWireOf(new FootnoteContentDto('#n1', runs, true)))
            .toEqual({ href: '#n1', runs: [{ text: '漢字', reading: 'かんじ' }, { text: 'note', reading: null }], isTargetOnPage: true });
    });
});
