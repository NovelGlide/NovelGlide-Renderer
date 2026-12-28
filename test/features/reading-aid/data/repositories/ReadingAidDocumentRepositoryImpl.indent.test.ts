/**
 * `widenFirstLineIndents`: the book's own `text-indent` declarations are
 * multiplied by the variable `book-content.sass` sets under zhuyin, wherever
 * they are written, and nothing else in the book's styles changes.
 */

import { ReadingAidDocumentRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDocumentRepositoryImpl';

const repository = new ReadingAidDocumentRepositoryImpl();

function buildDocument(css: string, body: string = ''): Document {
    // Only a document with a window of its own has style sheets in jsdom.
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const doc = frame.contentDocument!;
    const style = doc.createElement('style');
    style.textContent = css;
    doc.head.append(style);
    doc.body.innerHTML = body;
    return doc;
}

function readRuleStyle(doc: Document, index: number = 0): CSSStyleDeclaration {
    return (doc.styleSheets[0].cssRules[index] as CSSStyleRule).style;
}

function buildWidened(indent: string): string {
    return `max(${indent}, ${indent} * var(--reader-zhuyin-character-scale, 1))`;
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('ReadingAidDocumentRepositoryImpl.widenFirstLineIndents', () => {
    it.each(['1em', '2em', '32px', '5%', '1.5rem', '-2em', '0px', 'calc(1em + 2px)'])('multiplies an indent of %s', (indent) => {
        const doc = buildDocument(`p { text-indent: ${indent}; margin: 1em; }`);

        repository.widenFirstLineIndents(doc);

        expect(readRuleStyle(doc).getPropertyValue('text-indent')).toBe(buildWidened(indent));
        expect(readRuleStyle(doc).getPropertyValue('margin')).toBe('1em');
    });

    it('keeps `!important`', () => {
        const doc = buildDocument('p { text-indent: 2em !important; }');

        repository.widenFirstLineIndents(doc);

        expect(readRuleStyle(doc).getPropertyValue('text-indent')).toBe(buildWidened('2em'));
        expect(readRuleStyle(doc).getPropertyPriority('text-indent')).toBe('important');
    });

    it.each(['inherit', '2em hanging', 'each-line 2em', 'calc(2em) hanging'])('leaves %s alone', (indent) => {
        const doc = buildDocument('p { margin: 0; }');
        const style = readRuleStyle(doc);
        jest.spyOn(style, 'getPropertyValue').mockReturnValue(indent);
        const setProperty = jest.spyOn(style, 'setProperty');

        repository.widenFirstLineIndents(doc);

        expect(setProperty).not.toHaveBeenCalled();
    });

    it('gives no indent to a rule that has none', () => {
        const doc = buildDocument('h1 { margin: 1em; }');

        repository.widenFirstLineIndents(doc);

        expect(readRuleStyle(doc).getPropertyValue('text-indent')).toBe('');
    });

    it('reaches a rule inside `@media`', () => {
        const doc = buildDocument('@media screen { p { text-indent: 2em; } }');

        repository.widenFirstLineIndents(doc);

        const media = doc.styleSheets[0].cssRules[0] as CSSMediaRule;
        expect((media.cssRules[0] as CSSStyleRule).style.getPropertyValue('text-indent'))
            .toBe(buildWidened('2em'));
    });

    it('reaches an imported sheet, and passes over one that did not load', () => {
        const doc = buildDocument('');
        const imported = buildDocument('p { text-indent: 2em; }');
        jest.spyOn(doc, 'styleSheets', 'get').mockReturnValue([
            { cssRules: [{ styleSheet: null }, { styleSheet: imported.styleSheets[0] }] },
        ] as never);

        repository.widenFirstLineIndents(doc);

        expect(readRuleStyle(imported).getPropertyValue('text-indent')).toBe(buildWidened('2em'));
    });

    it('multiplies an indent in a `style` attribute', () => {
        const doc = buildDocument('', '<p style="text-indent: 2em">a</p><p style="margin: 0">b</p>');

        repository.widenFirstLineIndents(doc);

        const [first, second] = Array.from(doc.querySelectorAll('p'));
        expect(first.style.getPropertyValue('text-indent')).toBe(buildWidened('2em'));
        expect(second.getAttribute('style')).toBe('margin: 0');
    });

    it('multiplies once however often it is called', () => {
        const doc = buildDocument('p { text-indent: 2em; }');

        repository.widenFirstLineIndents(doc);
        repository.widenFirstLineIndents(doc);

        expect(readRuleStyle(doc).getPropertyValue('text-indent')).toBe(buildWidened('2em'));
    });

    it('passes over a sheet the browser will not let it read, and does the rest', () => {
        const doc = buildDocument('p { text-indent: 2em; }');
        const [own] = Array.from(doc.styleSheets);
        const blocked = {
            get cssRules(): never {
                throw new DOMException('blocked', 'SecurityError');
            },
        };
        jest.spyOn(doc, 'styleSheets', 'get').mockReturnValue([blocked, own] as never);

        repository.widenFirstLineIndents(doc);

        expect((own.cssRules[0] as CSSStyleRule).style.getPropertyValue('text-indent'))
            .toBe(buildWidened('2em'));
    });

    it('does not hide any other error', () => {
        const doc = buildDocument('');
        const broken = {
            get cssRules(): never {
                throw new TypeError('broken');
            },
        };
        jest.spyOn(doc, 'styleSheets', 'get').mockReturnValue([broken] as never);

        expect(() => repository.widenFirstLineIndents(doc)).toThrow('broken');
    });
});
