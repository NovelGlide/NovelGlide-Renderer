import { FoliatePatchInstaller } from '@src/foliate/runners/FoliatePatchInstaller';
import type { FoliateStaleColumnizePatcher } from '@src/foliate/runners/FoliateStaleColumnizePatcher';

/**
 * `FoliatePatchInstaller.installPaginatorGuard` when `foliate-paginator` is
 * not registered (webpack tree-shook the define): there is nothing to guard,
 * and the install ends without a throw. Its own file because the other
 * installer test file registers the element for the whole run.
 */
describe('FoliatePatchInstaller.installPaginatorGuard without a registered paginator', () => {
    it('ends without a throw and leaves the page as it was', () => {
        const patcher = {} as FoliateStaleColumnizePatcher;

        expect(customElements.get('foliate-paginator')).toBeUndefined();
        expect(() => new FoliatePatchInstaller({ foliateStaleColumnizePatcher: patcher }).installPaginatorGuard()).not.toThrow();
        expect(customElements.get('foliate-paginator')).toBeUndefined();
    });
});
