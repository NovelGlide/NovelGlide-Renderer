import '@src/sass/main.sass';

// Pre-import the foliate-js modules that view.js loads via dynamic import() at
// runtime, so webpack bundles them into the main chunk. (Static imports are
// hoisted, so the foliate-paginator custom element is registered before the
// install calls below run.) zip.js is not among them, and webpack.config.js
// leaves it out of the bundle: the book is read one entry at a time from the
// reader server (FoliateBookEntryDataSource), never unzipped in the page.
import '@foliate/paginator.js';
import '@foliate/fixed-layout.js';
import '@foliate/epub.js';
import '@foliate/search.js';

import { AppContainer } from '@src/app/AppContainer';

new AppContainer().start();
