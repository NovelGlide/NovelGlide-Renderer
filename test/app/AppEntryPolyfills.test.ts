import * as fs from 'fs';
import { resolveRepoPath } from '../support/RepoPath';

// foliate's FixedLayout builds `new CSSStyleSheet()` in its constructor, which
// iOS before 16.4 cannot (CLAUDE.md #44). The polyfill has to be in place
// before any foliate element is built, and imports run in the order they are
// written, so the entry must name it before every foliate module.

const ENTRY = resolveRepoPath('src/app/index.js');
const POLYFILL = "import 'construct-style-sheets-polyfill';";

describe('the page entry (index.js)', () => {
    const source = fs.readFileSync(ENTRY, 'utf8');

    it('imports the constructable stylesheet polyfill', () => {
        expect(source).toContain(POLYFILL);
    });

    it.each([
        "import '@foliate/paginator.js';",
        "import '@foliate/fixed-layout.js';",
        "import '@foliate/epub.js';",
        "import '@foliate/search.js';",
        "import { AppContainer } from '@src/app/AppContainer';",
    ])('imports the polyfill before %s', (statement) => {
        expect(source).toContain(statement);
        expect(source.indexOf(POLYFILL)).toBeLessThan(source.indexOf(statement));
    });
});
