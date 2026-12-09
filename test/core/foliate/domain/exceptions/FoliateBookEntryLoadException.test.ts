import { FoliateBookEntryLoadException } from '@src/core/foliate/domain/exceptions/FoliateBookEntryLoadException';
import { FoliateChapterLoadFailureCauseEnum } from '@src/core/foliate/domain/entities/FoliateChapterLoadFailureCauseEnum';
import { readBridgeCodesOf } from '../../../../support/BridgeCodes';

// The message is what a console warning and an uncaught rejection print, so
// it names the cause the refusal carried, or says it carried none.
describe('FoliateBookEntryLoadException', () => {
    it('names the cause the refusal carried in its message', () => {
        const error = new FoliateBookEntryLoadException(FoliateChapterLoadFailureCauseEnum.Damaged);

        expect(error.message).toBe('A book entry could not be loaded (damaged)');
        expect(error.failureCause).toBe(FoliateChapterLoadFailureCauseEnum.Damaged);
        expect(error.name).toBe('FoliateBookEntryLoadException');
    });

    it('says the refusal carried no cause when it named none', () => {
        const error = new FoliateBookEntryLoadException(null);

        expect(error.message).toBe('A book entry could not be loaded (no cause)');
        expect(error.failureCause).toBeNull();
    });
});

// A refusal's cause reaches Dart again only when `isCause` knows it; one it
// does not know is dropped, and the reader sees a blank chapter with no
// notice. So every code Dart writes into a refusal body has to pass here.
describe('FoliateBookEntryLoadException.isCause — the causes Dart writes', () => {
    const { sent, neverSent } = readBridgeCodesOf('ChapterLoadFailureCause');

    it('is asked about every cause Dart owns: none is left unsent', () => {
        expect(neverSent).toEqual([]);
    });

    it.each(sent)('knows "%s"', (code) => {
        expect(FoliateBookEntryLoadException.isCause(code)).toBe(true);
    });

    it.each([
        ['a cause Dart does not write', 'melted'],
        ['a known cause in another case', 'TooLarge'],
        ['an empty string', ''],
        ['a number', 422],
        ['null', null],
        ['undefined', undefined],
    ])('does not know %s', (_label, value) => {
        expect(FoliateBookEntryLoadException.isCause(value)).toBe(false);
    });
});
