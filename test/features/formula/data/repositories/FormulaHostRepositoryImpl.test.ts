import { FormulaHostRepositoryImpl } from '@src/features/formula/data/repositories/FormulaHostRepositoryImpl';

import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';

describe('FormulaHostRepositoryImpl', () => {
    it('setFormulaErrorText hands on the text, and drops a malformed one with a warning', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const channel = new FakeFlutterChannelDataSource();
        const onErrorText = jest.fn();
        new FormulaHostRepositoryImpl(channel).listenErrorText(onErrorText);

        channel.receive('setFormulaErrorText', 'Can’t show it');
        channel.receive('setFormulaErrorText', '');

        expect(onErrorText.mock.calls).toEqual([['Can’t show it']]);
        expect(warn.mock.calls).toEqual([['setFormulaErrorText: malformed payload']]);
        warn.mockRestore();
    });
});
