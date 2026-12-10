import '@src/sass/main.sass';

// Constructable stylesheets (`new CSSStyleSheet()`, `adoptedStyleSheets`) are
// iOS 16.4; foliate's FixedLayout builds one in its constructor, so a
// fixed-layout book would not open below that. The polyfill does nothing where
// the engine has them. It comes first: it must be in place before any foliate
// element is built (CLAUDE.md #44).
import 'construct-style-sheets-polyfill';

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
