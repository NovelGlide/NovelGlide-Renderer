// `BookTextEpubMarkerDataSource` reads which kind of note, notes container, page break or pull
// quote an element is marked as, in the three forms a book's markup reaches
// the renderer: `epub:type` in the OPS namespace (a section parsed as XHTML),
// `epub:type` as a plain attribute name (a section parsed as HTML, as on iOS,
// gotcha #17) and `role`. A notes container is not a note: an
// `endnotes` and a `footnotes` container are kinds of their own.

import {
    FootnoteBodySelectorParts,
    findFootnoteRules,
    findOpsPrefixOf,
    splitFootnoteBodySelector,
} from '../../../../support/FootnoteCss';
import { BookTextEpubMarkerTokensEntity } from '@src/core/book-text/domain/entities/BookTextEpubMarkerTokensEntity';
import { BookTextEpubMarkerKindEnum } from '@src/core/book-text/domain/entities/BookTextEpubMarkerKindEnum';
import { BookTextEpubMarkerDataSource, TOKENS_BY_KIND } from '@src/core/book-text/data/data_sources/BookTextEpubMarkerDataSource';
import { loadBookContentCss, removeCssComments } from '../../../../support/BookContentCss';

const OPS = 'http://www.idpf.org/2007/ops';

/** The element with id `t` in a body parsed as XHTML, the `epub` prefix declared. */
function findInXhtml(bodyHtml: string): Element {
    const doc = new DOMParser().parseFromString(
        `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="${OPS}">`
        + `<head><title>t</title></head><body>${bodyHtml}</body></html>`,
        'application/xhtml+xml',
    );
    return doc.getElementById('t') as Element;
}

/** The element with id `t` in a body parsed as HTML, where `epub:type` keeps no namespace. */
function findInHtml(bodyHtml: string): Element {
    const doc = new DOMParser().parseFromString(
        `<html><head><title>t</title></head><body>${bodyHtml}</body></html>`,
        'text/html',
    );
    return doc.getElementById('t') as Element;
}

const forms: Array<[string, (bodyHtml: string) => Element]> = [
    ['parsed as XHTML', findInXhtml],
    ['parsed as HTML', findInHtml],
];

describe('BookTextEpubMarkerDataSource.isFootnoteBody', () => {
    it.each(forms)('an <aside epub:type="footnote"> %s is a footnote body', (_label, parse) => {
        expect(new BookTextEpubMarkerDataSource().isFootnoteBody(
            parse('<aside id="t" epub:type="footnote"><p>Note.</p></aside>'),
        )).toBe(true);
    });

    it('a footnote whose epub:type is in the OPS namespace under another prefix is a footnote body', () => {
        const doc = new DOMParser().parseFromString(
            '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:ops="http://www.idpf.org/2007/ops">'
            + '<head><title>t</title></head><body><aside id="t" ops:type="footnote">n</aside></body></html>',
            'application/xhtml+xml',
        );

        expect(new BookTextEpubMarkerDataSource().isFootnoteBody(doc.getElementById('t'))).toBe(true);
    });

    it.each(forms)('an element %s with only role="doc-footnote" is a footnote body', (_label, parse) => {
        expect(new BookTextEpubMarkerDataSource().isFootnoteBody(
            parse('<aside id="t" role="doc-footnote">Note.</aside>'),
        )).toBe(true);
    });

    it.each(forms)('footnote among several epub:type values %s is a footnote body', (_label, parse) => {
        expect(new BookTextEpubMarkerDataSource().isFootnoteBody(
            parse('<div id="t" epub:type="chapter-note footnote">Note.</div>'),
        )).toBe(true);
    });

    it.each(forms)('<a epub:type="noteref footnote"> %s is a marker, not a footnote body', (_label, parse) => {
        const element = parse('<p>Text<a id="t" epub:type="noteref footnote" href="#n1">1</a>.</p>');

        expect(new BookTextEpubMarkerDataSource().isFootnoteBody(element)).toBe(false);
    });

    it('role="doc-footnote doc-noteref" is a marker, not a footnote body', () => {
        expect(new BookTextEpubMarkerDataSource().isFootnoteBody(
            findInXhtml('<a id="t" role="doc-noteref doc-footnote" href="#n1">1</a>'),
        )).toBe(false);
    });

    it.each(forms)('a container marked only epub:type="footnotes" %s is not a footnote body', (_label, parse) => {
        expect(new BookTextEpubMarkerDataSource().isFootnoteBody(
            parse('<section id="t" epub:type="footnotes"><p id="fn1">Note.</p></section>'),
        )).toBe(false);
    });

    it.each([
        ['endnote', '<li id="t" epub:type="endnote">n</li>'],
        ['rearnote', '<li id="t" epub:type="rearnote">n</li>'],
        ['doc-endnote', '<li id="t" role="doc-endnote">n</li>'],
        ['pagebreak', '<span id="t" epub:type="pagebreak">12</span>'],
        ['pullquote', '<aside id="t" epub:type="pullquote">q</aside>'],
        ['note', '<aside id="t" epub:type="note">n</aside>'],
    ])('%s is not a footnote body', (_label, html) => {
        expect(new BookTextEpubMarkerDataSource().isFootnoteBody(findInXhtml(html))).toBe(false);
    });

    it('an element with no marker is not a footnote body', () => {
        expect(new BookTextEpubMarkerDataSource().isFootnoteBody(findInXhtml('<p id="t">Plain note.</p>'))).toBe(false);
    });

    it('a paragraph inside a footnote is not itself marked: the marker is on its ancestor', () => {
        // FootnoteService looks at the ancestors too (see FootnoteService.test.ts);
        // the element-level answer reads only the element.
        expect(new BookTextEpubMarkerDataSource().isFootnoteBody(
            findInXhtml('<div epub:type="footnote"><p id="t">Note.</p></div>'),
        )).toBe(false);
    });
});

describe('BookTextEpubMarkerDataSource.has', () => {
    // [kind name, markup in each of the forms the kind is written in]
    const cases: Array<[string, string, string]> = [
        ['Noteref', 'epub:type', 'noteref'],
        ['Noteref', 'role', 'doc-noteref'],
        ['Footnote', 'epub:type', 'footnote'],
        ['Footnote', 'role', 'doc-footnote'],
        ['Endnote', 'epub:type', 'endnote'],
        ['Endnote', 'epub:type', 'rearnote'],
        ['Endnote', 'role', 'doc-endnote'],
        ['Pagebreak', 'epub:type', 'pagebreak'],
        ['Pagebreak', 'role', 'doc-pagebreak'],
        ['Pullquote', 'epub:type', 'pullquote'],
        ['Pullquote', 'role', 'doc-pullquote'],
        ['EndnoteCollection', 'epub:type', 'endnotes'],
        ['EndnoteCollection', 'epub:type', 'rearnotes'],
        ['EndnoteCollection', 'role', 'doc-endnotes'],
        ['FootnoteCollection', 'epub:type', 'footnotes'],
    ];

    it.each(cases)('reads %s from %s="%s", parsed as XHTML and as HTML', (kind, attr, value) => {
        const bookTextEpubMarkerDataSource = new BookTextEpubMarkerDataSource();
        const html = `<span id="t" ${attr}="${value}">x</span>`;

        expect(bookTextEpubMarkerDataSource.has(findInXhtml(html), BookTextEpubMarkerKindEnum[kind])).toBe(true);
        expect(bookTextEpubMarkerDataSource.has(findInHtml(html), BookTextEpubMarkerKindEnum[kind])).toBe(true);
    });

    it.each([
        ['Footnote', 'footnotes'],
        ['Endnote', 'endnotes'],
        ['Endnote', 'rearnotes'],
    ])('a %s container (epub:type="%s") is not that kind', (kind, value) => {
        const bookTextEpubMarkerDataSource = new BookTextEpubMarkerDataSource();

        expect(bookTextEpubMarkerDataSource.has(findInXhtml(`<section id="t" epub:type="${value}">x</section>`), BookTextEpubMarkerKindEnum[kind]))
            .toBe(false);
    });

    it('an element with no epub:type and no role has no kind', () => {
        const bookTextEpubMarkerDataSource = new BookTextEpubMarkerDataSource();
        const element = findInXhtml('<p id="t">x</p>');

        for (const kind of ['Noteref', 'Footnote', 'Endnote', 'EndnoteCollection', 'FootnoteCollection', 'Pagebreak', 'Pullquote']) {
            expect(bookTextEpubMarkerDataSource.has(element, BookTextEpubMarkerKindEnum[kind])).toBe(false);
        }
    });

    it('an endnote is not read as a footnote, nor a footnote as an endnote', () => {
        const bookTextEpubMarkerDataSource = new BookTextEpubMarkerDataSource();

        expect(bookTextEpubMarkerDataSource.has(findInXhtml('<li id="t" epub:type="endnote">n</li>'), BookTextEpubMarkerKindEnum.Footnote)).toBe(false);
        expect(bookTextEpubMarkerDataSource.has(findInXhtml('<aside id="t" epub:type="footnote">n</aside>'), BookTextEpubMarkerKindEnum.Endnote)).toBe(false);
    });

    it('an endnotes container or a footnote is not a footnotes container', () => {
        const bookTextEpubMarkerDataSource = new BookTextEpubMarkerDataSource();

        expect(bookTextEpubMarkerDataSource.has(findInXhtml('<section id="t" epub:type="endnotes">x</section>'),
            BookTextEpubMarkerKindEnum.FootnoteCollection)).toBe(false);
        expect(bookTextEpubMarkerDataSource.has(findInXhtml('<li id="t" epub:type="footnote">n</li>'),
            BookTextEpubMarkerKindEnum.FootnoteCollection)).toBe(false);
    });

    it('an endnote is not an endnotes container, and a footnotes container is not one either', () => {
        const bookTextEpubMarkerDataSource = new BookTextEpubMarkerDataSource();

        expect(bookTextEpubMarkerDataSource.has(findInXhtml('<li id="t" epub:type="endnote">n</li>'), BookTextEpubMarkerKindEnum.EndnoteCollection))
            .toBe(false);
        expect(bookTextEpubMarkerDataSource.has(findInXhtml('<section id="t" epub:type="footnotes">x</section>'),
            BookTextEpubMarkerKindEnum.EndnoteCollection)).toBe(false);
    });
});

describe('BookTextEpubMarkerDataSource.copyPlainTypeIntoNamespace', () => {
    it('an element that already has the namespaced epub:type keeps it, even when its plain one '
        + 'says otherwise', () => {
        const bookTextEpubMarkerDataSource = new BookTextEpubMarkerDataSource();
        const element = findInHtml('<a id="t" epub:type="footnote" href="notes.xhtml#fn1">1</a>');
        element.setAttributeNS(OPS, 'epub:type', 'noteref');

        bookTextEpubMarkerDataSource.copyPlainTypeIntoNamespace(element);

        expect(element.getAttributeNS(OPS, 'type')).toBe('noteref');
        expect(element.getAttribute('epub:type')).toBe('footnote');
    });
});

/** An attribute a book writes a marker in. */
enum MarkerAttributeEnum {
    NamespacedType = 'epub:type in the OPS namespace',
    PlainType = 'a plain epub:type',
    Role = 'role',
}

/** Every attribute `BookTextEpubMarkerDataSource` reads a marker from. */
const MARKER_ATTRIBUTES: readonly MarkerAttributeEnum[] = [
    MarkerAttributeEnum.NamespacedType,
    MarkerAttributeEnum.PlainType,
    MarkerAttributeEnum.Role,
];

/** The value that marks a footnote in [attribute]. */
function findFootnoteValue(attribute: MarkerAttributeEnum): string {
    switch (attribute) {
        case MarkerAttributeEnum.NamespacedType:
        case MarkerAttributeEnum.PlainType:
            return 'footnote';
        case MarkerAttributeEnum.Role:
            return 'doc-footnote';
    }
}

/** The value that marks a noteref in [attribute]. */
function findNoterefValue(attribute: MarkerAttributeEnum): string {
    switch (attribute) {
        case MarkerAttributeEnum.NamespacedType:
        case MarkerAttributeEnum.PlainType:
            return 'noteref';
        case MarkerAttributeEnum.Role:
            return 'doc-noteref';
    }
}

/** The attribute selector of [value] in [attribute], the OPS namespace bound to [prefix]. */
function buildAttributeSelector(attribute: MarkerAttributeEnum, prefix: string, value: string): string {
    switch (attribute) {
        case MarkerAttributeEnum.NamespacedType:
            return `[${prefix}|type~="${value}"]`;
        case MarkerAttributeEnum.PlainType:
            return `[epub\\:type~="${value}"]`;
        case MarkerAttributeEnum.Role:
            return `[role~="${value}"]`;
    }
}

/** Writes [value] on [element] in [attribute]. */
function writeMarker(element: Element, attribute: MarkerAttributeEnum, value: string): void {
    switch (attribute) {
        case MarkerAttributeEnum.NamespacedType:
            element.setAttributeNS(OPS, 'epub:type', value);
            return;
        case MarkerAttributeEnum.PlainType:
            element.setAttribute('epub:type', value);
            return;
        case MarkerAttributeEnum.Role:
            element.setAttribute('role', value);
            return;
    }
}

/**
 * An `<aside>` marked a footnote in [footnoteAttribute], and a noteref in
 * [noterefAttribute] when one is given; the two share one attribute when they
 * are the same.
 */
function createMarkedElement(
    footnoteAttribute: MarkerAttributeEnum,
    noterefAttribute: MarkerAttributeEnum | null = null,
): Element {
    const element = findInHtml('<aside id="t">Note.</aside>');
    const markerValuesMap = new Map<MarkerAttributeEnum, string[]>();
    markerValuesMap.set(footnoteAttribute, [findFootnoteValue(footnoteAttribute)]);
    if (noterefAttribute !== null) {
        const values = markerValuesMap.get(noterefAttribute) ?? [];
        markerValuesMap.set(noterefAttribute, [findNoterefValue(noterefAttribute), ...values]);
    }
    // The plain epub:type goes on first: setAttribute names the first attribute
    // whose qualified name is `epub:type`, the namespaced one included.
    const writeOrder = [MarkerAttributeEnum.PlainType, MarkerAttributeEnum.Role, MarkerAttributeEnum.NamespacedType];
    for (const attribute of writeOrder) {
        const values = markerValuesMap.get(attribute);
        if (values !== undefined) {
            writeMarker(element, attribute, values.join(' '));
        }
    }
    return element;
}

// What `BookTextEpubMarkerDataSource` reads as a footnote body and what the book-content
// stylesheet hides are written in two places. jsdom cannot say what the
// stylesheet selects: `Element.matches` throws on its namespaced selectors
// (`epub|type`) and its cascade ignores a rule holding one. So for each way a
// book writes a footnote, the element is checked against `BookTextEpubMarkerDataSource` and the
// stylesheet is checked for a rule on that way's selector.
describe('the stylesheet hides every footnote BookTextEpubMarkerDataSource reads', () => {
    /** The prefix the stylesheet's opening `@namespace` binds the OPS namespace to. */
    function readStylesheetPrefix(): string {
        return findOpsPrefixOf(`${removeCssComments(loadBookContentCss()).trimStart().split(';')[0]};`);
    }

    /** What each footnote rule of the stylesheet hides, taken apart. */
    function readFootnoteRuleParts(): FootnoteBodySelectorParts[] {
        return findFootnoteRules(loadBookContentCss()).map((rule) => splitFootnoteBodySelector(rule.selector));
    }

    it.each(MARKER_ATTRIBUTES)('a footnote written in %s is a footnote body to BookTextEpubMarkerDataSource, and the stylesheet hides it',
        (attribute) => {
            const selector = buildAttributeSelector(attribute, readStylesheetPrefix(), findFootnoteValue(attribute));

            expect(new BookTextEpubMarkerDataSource().isFootnoteBody(createMarkedElement(attribute))).toBe(true);
            expect(readFootnoteRuleParts().map((parts) => parts.target)).toContain(selector);
            for (const rule of findFootnoteRules(loadBookContentCss())) {
                expect(rule.declarations).toBe('display: none !important;');
            }
        });

    it('the stylesheet hides no marker as a footnote but those', () => {
        const prefix = readStylesheetPrefix();
        const selectors = MARKER_ATTRIBUTES
            .map((attribute) => buildAttributeSelector(attribute, prefix, findFootnoteValue(attribute)));

        expect(readFootnoteRuleParts().map((parts) => parts.target).sort()).toEqual([...selectors].sort());
    });

    it.each(MARKER_ATTRIBUTES.flatMap((footnoteAttribute) => MARKER_ATTRIBUTES
        .map((noterefAttribute) => [footnoteAttribute, noterefAttribute])))(
        'a footnote in %s also marked a noteref in %s is no footnote body, and the stylesheet leaves it out',
        (footnoteAttribute, noterefAttribute) => {
            const prefix = readStylesheetPrefix();
            const footnoteSelector = buildAttributeSelector(
                footnoteAttribute, prefix, findFootnoteValue(footnoteAttribute));
            const noterefSelector = buildAttributeSelector(
                noterefAttribute, prefix, findNoterefValue(noterefAttribute));
            const footnoteRuleParts = readFootnoteRuleParts().filter((parts) => parts.target === footnoteSelector);

            expect(new BookTextEpubMarkerDataSource().isFootnoteBody(createMarkedElement(footnoteAttribute, noterefAttribute)))
                .toBe(false);
            expect(footnoteRuleParts.length).toBeGreaterThan(0);
            for (const parts of footnoteRuleParts) {
                expect(parts.excluded).toContain(noterefSelector);
            }
        });

    it('BookTextEpubMarkerDataSource holds no stylesheet text of its own', () => {
        const bookTextEpubMarkerDataSource = new BookTextEpubMarkerDataSource();

        expect('cssNamespaceRule' in BookTextEpubMarkerDataSource).toBe(false);
        expect('footnoteBodySelectors' in BookTextEpubMarkerDataSource).toBe(false);
    });
});

describe('BookTextEpubMarkerDataSource token table', () => {
    const kinds = (Object.values(BookTextEpubMarkerKindEnum) as unknown[])
        .filter((value): value is number => typeof value === 'number');

    it.each(kinds)('kind %s: its tokens are a BookTextEpubMarkerTokensEntity', (kind) => {
        expect(TOKENS_BY_KIND[kind]).toBeInstanceOf(BookTextEpubMarkerTokensEntity);
    });

    it('declares tokens for every kind', () => {
        expect(Object.keys(TOKENS_BY_KIND)).toHaveLength(kinds.length);
    });

    it.each(kinds)('kind %s: each role is a DPUB-ARIA doc- token', (kind) => {
        for (const role of TOKENS_BY_KIND[kind].roles) {
            expect(role).toMatch(/^doc-[a-z]+$/);
        }
    });

    it.each(kinds)('kind %s: each token is one word a whitespace split can match', (kind) => {
        const { types, roles } = TOKENS_BY_KIND[kind];
        for (const token of [...types, ...roles]) {
            expect(token).toMatch(/^\S+$/);
        }
        expect(types.length).toBeGreaterThan(0);
    });
});

describe('BookTextEpubMarkerDataSource.isInFootnoteBody', () => {
    it('holds for a footnote body and for an element inside one', () => {
        const bookTextEpubMarkerDataSource = new BookTextEpubMarkerDataSource();

        expect(bookTextEpubMarkerDataSource.isInFootnoteBody(findInXhtml('<aside id="t" epub:type="footnote">n</aside>'))).toBe(true);
        expect(bookTextEpubMarkerDataSource.isInFootnoteBody(findInXhtml('<aside epub:type="footnote"><p><span id="t">n</span></p></aside>')))
            .toBe(true);
    });

    it('does not hold outside a footnote body, nor inside a reference marked footnote too', () => {
        const bookTextEpubMarkerDataSource = new BookTextEpubMarkerDataSource();

        expect(bookTextEpubMarkerDataSource.isInFootnoteBody(findInXhtml('<section epub:type="footnotes"><p id="t">n</p></section>')))
            .toBe(false);
        expect(bookTextEpubMarkerDataSource.isInFootnoteBody(findInXhtml('<a epub:type="noteref footnote" href="#n"><sup id="t">1</sup></a>')))
            .toBe(false);
    });
});

describe('BookTextEpubMarkerDataSource.isPartOfNote', () => {
    it.each([
        ['a footnote', '<aside id="t" epub:type="footnote">n</aside>'],
        ['an endnote', '<li id="t" epub:type="endnote">n</li>'],
        ['inside a footnote', '<aside epub:type="footnote"><p id="t">n</p></aside>'],
        ['inside an endnote', '<li epub:type="endnote"><p id="t">n</p></li>'],
        ['inside an endnotes container', '<section epub:type="endnotes"><p id="t">n</p></section>'],
        ['inside a footnotes container', '<section epub:type="footnotes"><p id="t">n</p></section>'],
    ])('holds for %s', (_, html) => {
        expect(new BookTextEpubMarkerDataSource().isPartOfNote(findInXhtml(html))).toBe(true);
    });

    it.each([
        ['an endnotes container itself', '<section id="t" epub:type="endnotes">n</section>'],
        ['a footnotes container itself', '<section id="t" epub:type="footnotes">n</section>'],
        ['a plain paragraph', '<p id="t">n</p>'],
    ])('does not hold for %s', (_, html) => {
        expect(new BookTextEpubMarkerDataSource().isPartOfNote(findInXhtml(html))).toBe(false);
    });
});

describe('BookTextEpubMarkerDataSource.listUnmarkedLinks', () => {
    it('lists the links with an href that are neither a marked reference nor a part of a note', () => {
        const doc = findInXhtml(
            '<p id="t"><a id="plain" href="n.xhtml#1">1</a> <a id="ref" epub:type="noteref" href="n.xhtml#2">2</a>'
            + ' <a id="bare">3</a></p><aside epub:type="footnote"><a id="inside" href="n.xhtml#4">4</a></aside>',
        ).ownerDocument;

        expect(new BookTextEpubMarkerDataSource().listUnmarkedLinks(doc).map((link) => link.id)).toEqual(['plain']);
    });
});
