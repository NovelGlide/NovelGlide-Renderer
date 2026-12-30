import { TextStyleBookSizesEntity } from '@src/features/text-style/domain/entities/TextStyleBookSizesEntity';
import { TextStyleBookCssDataSource } from '@src/features/text-style/data/data_sources/TextStyleBookCssDataSource';

/**
 * `TextStyleBookCssDataSource`: each line height a book sets is repeated in the
 * same rule as `--reader-book-line-height`, which `book-content.sass` multiplies.
 */
describe('TextStyleBookCssDataSource', () => {
    const dataSource = new TextStyleBookCssDataSource();
    let frame: HTMLIFrameElement;

    beforeEach(() => {
        frame = document.createElement('iframe');
        document.body.append(frame);
    });

    afterEach(() => {
        jest.restoreAllMocks();
        frame.remove();
    });

    /** A document with [css] in its head and [html] in its body. */
    function createBookDocument(css: string, html: string = ''): Document {
        const doc = frame.contentDocument!;
        doc.head.innerHTML = `<style>${css}</style>`;
        doc.body.innerHTML = html;
        return doc;
    }

    function readFirstRule(doc: Document): CSSStyleDeclaration {
        return (doc.styleSheets[0].cssRules[0] as CSSStyleRule).style;
    }

    it.each([
        ['line-height: 1.8', '1.8em'],
        ['line-height: 160%', '1.6em'],
        ['line-height: 1.7em', '1.7em'],
        ['line-height: normal', '1.5em'],
        ['line-height: initial', '1.5em'],
        ['line-height: inherit', 'inherit'],
        ['line-height: calc(1.2)', 'calc(calc(1.2) * 1em)'],
        ['line-height: calc(1em + 2px)', 'calc(1em + 2px)'],
        ['font-size: 0px; line-height: 24px', 'calc(24px * var(--reader-font-scale))'],
        ['font-size: 14px; line-height: 21px', '1.5em'],
        ['font-size: 12pt; line-height: 24px', '1.5em'],
        ['font-size: 1.2em; line-height: 24px', 'calc(24px * var(--reader-font-scale))'],
        ['line-height: 18pt', 'calc(24px * var(--reader-font-scale))'],
        ['line-height: 2pc', 'calc(32px * var(--reader-font-scale))'],
        ['line-height: 1in', 'calc(96px * var(--reader-font-scale))'],
        ['line-height: 2.54cm', 'calc(96px * var(--reader-font-scale))'],
        ['line-height: 25.4mm', 'calc(96px * var(--reader-font-scale))'],
        // The document's root is 10px.
        ['line-height: 1.5rem', 'calc(15px * var(--reader-font-scale))'],
        ['font-size: 1.2rem; line-height: 24px', '2em'],
    ])('"%s" is repeated as %s', (declarations, expected) => {
        const doc = createBookDocument(`p { ${declarations} }`);

        dataSource.exposeLineHeights(doc, 10);

        expect(readFirstRule(doc).getPropertyValue('--reader-book-line-height')).toBe(expected);
    });

    it('a rule with no line height, or one held in a variable of the book, gets nothing', () => {
        const doc = createBookDocument('p { color: red } b { line-height: var(--x) }');

        dataSource.exposeLineHeights(doc, 10);

        expect(Array.from(doc.styleSheets[0].cssRules, (rule) => rule.cssText).join())
            .not.toContain('--reader-book-line-height');
    });

    it('an important line height: the copy is important and the line height no longer is', () => {
        const doc = createBookDocument('p { line-height: 1.4 !important }');

        dataSource.exposeLineHeights(doc, 10);

        const style = readFirstRule(doc);
        expect(style.getPropertyPriority('--reader-book-line-height')).toBe('important');
        expect(style.getPropertyPriority('line-height')).toBe('');
        expect(style.getPropertyValue('line-height')).toBe('1.4');
    });

    it.each([
        ['p::first-letter', true],
        ['p:first-line', true],
        ['p:first-child', false],
    ])('a rule for %s: takes the multiple of its line height itself: %s', (selector, isScaled) => {
        const doc = createBookDocument(`${selector} { font-size: 3em; line-height: 0.9 }`);

        dataSource.exposeLineHeights(doc, 10);

        const style = readFirstRule(doc);
        expect(style.getPropertyValue('--reader-book-line-height')).toBe('0.9em');
        expect([style.getPropertyValue('line-height'), style.getPropertyPriority('line-height')]).toEqual(isScaled
            ? ['calc(var(--reader-book-line-height) * var(--reader-line-scale))', 'important']
            : ['0.9', '']);
    });

    it('a rule inside a media query and a style attribute are repeated too', () => {
        const doc = createBookDocument(
            '@media screen { p { line-height: 1.7 } }', '<p style="line-height: 2.2">字</p>',
        );

        dataSource.exposeLineHeights(doc, 10);

        expect(doc.styleSheets[0].cssRules[0].cssText).toContain('--reader-book-line-height: 1.7em');
        expect(doc.querySelector('p')!.style.getPropertyValue('--reader-book-line-height')).toBe('2.2em');
    });

    it('a style attribute in capitals is repeated, and an element of a namespace unknown to the browser is passed over', () => {
        const doc = createBookDocument('');
        const unknown = doc.createElementNS('urn:x', 'x');
        unknown.setAttribute('style', 'font-size: 12px');
        doc.body.innerHTML = '<p style="LINE-HEIGHT: 2.2">字</p>';
        doc.body.prepend(unknown);

        dataSource.exposeLineHeights(doc, 10);

        expect(doc.querySelector('p')!.style.getPropertyValue('--reader-book-line-height')).toBe('2.2em');
    });

    describe('readBookSizes', () => {
        const BOOK_CSS = 'html { font-size: 10px } body { font-size: 12px; line-height: 18px }';

        it.each([
            [BOOK_CSS, new TextStyleBookSizesEntity(10, 12, 1.5)],
            ['body { font-size: 20px; line-height: normal }', expect.objectContaining({ bodyFontSize: 20, bodyLineHeight: 1.5 })],
            // Nothing can be taken by a size of 0.
            ['html { font-size: 0px } body { font-size: 0px; line-height: 24px }', new TextStyleBookSizesEntity(16, 16, 1.5)],
        ])('"%s": the sizes of the root and the body', (css, expected) => {
            expect(dataSource.readBookSizes(createBookDocument(css))).toEqual(expected);
        });

        it('a document whose frame is gone has the browser\'s', () => {
            const doc = document.implementation.createHTMLDocument();

            expect(dataSource.readBookSizes(doc)).toEqual(new TextStyleBookSizesEntity(16, 16, 1.5));
        });

        it('only the reader\'s own stylesheet is out of force meanwhile, and is in force again after', () => {
            const doc = createBookDocument(BOOK_CSS);
            doc.head.insertAdjacentHTML('beforeend', '<style>body { font-size: var(--reader-font-size) }</style>');
            const [bookSheet, readerSheet] = Array.from(doc.styleSheets);
            // jsdom leaves a sheet's owner out.
            Object.defineProperty(readerSheet, 'ownerNode', { value: doc.querySelectorAll('style')[1] });
            const view = doc.defaultView!;
            const readStyle = view.getComputedStyle.bind(view);
            const disabledWhenRead: boolean[][] = [];
            jest.spyOn(view, 'getComputedStyle').mockImplementation((element) => {
                disabledWhenRead.push([bookSheet, readerSheet].map((sheet) => Boolean(sheet.disabled)));
                return readStyle(element);
            });

            dataSource.readBookSizes(doc);

            expect(disabledWhenRead).toEqual([[false, true], [false, true]]);
            expect(readerSheet.disabled).toBe(false);
        });
    });

    it('a stylesheet another one imports is repeated too', () => {
        const doc = createBookDocument('p { color: red }');
        doc.head.insertAdjacentHTML('beforeend', '<style>p { line-height: 1.9 }</style>');
        const [importing, imported] = Array.from(doc.styleSheets);
        // jsdom loads no import.
        Object.defineProperty(importing, 'cssRules', { value: [{ styleSheet: imported }] });
        Object.defineProperty(doc, 'styleSheets', { value: [importing] });

        dataSource.exposeLineHeights(doc, 10);

        expect(imported.cssRules[0].cssText).toContain('--reader-book-line-height: 1.9em');
    });

    it('the reader\'s own stylesheet is left alone', () => {
        const doc = createBookDocument('body { font-size: var(--reader-font-size); line-height: 1.2 }');
        // jsdom leaves a sheet's owner out.
        Object.defineProperty(doc.styleSheets[0], 'ownerNode', { value: doc.querySelector('style') });

        dataSource.exposeLineHeights(doc, 10);

        expect(readFirstRule(doc).getPropertyValue('--reader-book-line-height')).toBe('');
    });

    it('a stylesheet that can\'t be read is warned of, and the others are still repeated', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const doc = createBookDocument('p { line-height: 1.8 }');
        doc.head.insertAdjacentHTML('beforeend', '<style>p { line-height: 1.9 }</style>');
        Object.defineProperty(doc.styleSheets[0], 'cssRules', {
            get: () => { throw new DOMException('no access', 'SecurityError'); },
        });

        dataSource.exposeLineHeights(doc, 10);

        expect(warn.mock.calls).toEqual([[
            '[TextStyle] a stylesheet keeps its line heights', expect.objectContaining({ name: 'SecurityError' }),
        ]]);
        expect(doc.styleSheets[1].cssRules[0].cssText).toContain('--reader-book-line-height: 1.9em');
    });
});
