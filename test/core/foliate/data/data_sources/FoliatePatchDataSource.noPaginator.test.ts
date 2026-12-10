import { FoliateFixedLayoutOverlayDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutOverlayDataSource';
import { FoliatePatchDataSource } from '@src/core/foliate/data/data_sources/FoliatePatchDataSource';
import type { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';

/**
 * `FoliatePatchDataSource.installPaginatorGuard` when `foliate-paginator` is
 * not registered (webpack tree-shook the define): there is nothing to guard,
 * and the install ends without a throw. Its own file because the other
 * installer test file registers the element for the whole run.
 */
describe('FoliatePatchDataSource.installPaginatorGuard without a registered paginator', () => {
    it('ends without a throw and leaves the page as it was', () => {
        const patcher = {} as FoliateStaleColumnizeDataSource;

        expect(customElements.get('foliate-paginator')).toBeUndefined();
        expect(() => new FoliatePatchDataSource(patcher, new FoliateFixedLayoutOverlayDataSource()).installPaginatorGuard()).not.toThrow();
        expect(customElements.get('foliate-paginator')).toBeUndefined();
    });
});
