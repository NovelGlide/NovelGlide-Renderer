import { tearDownLayout } from '../support/FakeLayout';
import { FakeAppApi } from '../support/FakeAppApi';

/**
 * `src/app/index.js` starting the page: the services that answer
 * Flutter's messages exist before Flutter sends any.
 *
 * A tag in a test name names the behaviour it pins:
 * - the text-mark service is built at start-up over the page's reader,
 *   so the page colour Flutter sends first reaches the outer page's root.
 */

/** Starts the page as the WebView does: the reader's element is there and Flutter's channel injected. */
function startPage(): void {
    const app = document.createElement('div');
    app.id = 'app';
    document.body.appendChild(app);
    window.appApi = new FakeAppApi();
    // jsdom has no `URL.createObjectURL`, which the registry wraps when the page starts.
    const { FoliateBlobDataSource } = require('@src/core/foliate/data/data_sources/FoliateBlobDataSource');
    jest.spyOn(FoliateBlobDataSource.prototype, 'install').mockImplementation(() => undefined);
    jest.spyOn(FoliateBlobDataSource.prototype, 'installIframeSrcdocPolyfill').mockImplementation(() => undefined);
    require('@src/app/index.js');
}

afterEach(() => {
    jest.restoreAllMocks();
    tearDownLayout();
});

describe('index.js', () => {
    describe('the text-mark service at start-up', () => {
        it('answers the page colour Flutter sends first, on the outer page\'s root', () => {
            startPage();

            window.communicationService.receive('setPageColor', 'rgba(18.0, 18.0, 18.0, 1.0)');

            expect(document.documentElement.style.getPropertyValue('--reader-page-color'))
                .toBe('rgba(18.0, 18.0, 18.0, 1.0)');
            document.documentElement.style.removeProperty('--reader-page-color');
        });
    });
});
