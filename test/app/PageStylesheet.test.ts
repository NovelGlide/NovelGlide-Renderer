import { loadPageCss } from '../support/BookContentCss';

describe('the page stylesheet', () => {
    it('lets nothing of the page itself be selected, so a long press in a margin selects no frame', () => {
        const css = loadPageCss();

        expect(css).toMatch(/html,\s*body\s*\{[^}]*-webkit-user-select: none;/);
        expect(css).toMatch(/html,\s*body\s*\{[^}]*[^-]user-select: none;/);
    });
});
