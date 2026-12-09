import { HighlightHostRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightHostRepositoryImpl';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';

/** `HighlightHostRepositoryImpl`'s routes with no payload. */
describe('HighlightHostRepositoryImpl', () => {
    it('clearSelection calls the listener once', () => {
        const channel = new FakeFlutterChannelDataSource();
        const repository = new HighlightHostRepositoryImpl({ flutterChannelDataSource: channel });
        const onClear = jest.fn();
        repository.listenClearSelection(onClear);

        channel.receive('clearSelection', undefined);

        expect(onClear).toHaveBeenCalledTimes(1);
    });
});
