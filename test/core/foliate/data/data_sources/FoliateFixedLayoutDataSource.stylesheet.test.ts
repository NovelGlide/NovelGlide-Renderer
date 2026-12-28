import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';

const XHTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const CSS = 'a[href]:active { opacity: 0.6; }';

/**
 * `FoliateFixedLayoutDataSource.addStylesheet`: a stylesheet put in a
 * fixed-layout page goes after everything already there, so that no CFI into
 * the page changes.
 */
describe('FoliateFixedLayoutDataSource', () => {
    const dataSource = new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource());

    it('puts the style last in the head of an XHTML page, and leaves the body\'s children as they are', () => {
        const doc = new DOMParser().parseFromString(
            `<html xmlns="${XHTML_NAMESPACE}"><head><title>t</title></head><body><p>a</p> <a href="#b">b</a></body></html>`,
            'application/xhtml+xml',
        );
        const body = doc.querySelector('body')!;
        const bodyNodes = Array.from(body.childNodes);

        dataSource.addStylesheet(doc, CSS);

        const style = doc.querySelector('head')!.lastChild as Element;
        expect([style.localName, style.namespaceURI, style.textContent]).toEqual(['style', XHTML_NAMESPACE, CSS]);
        expect(Array.from(body.childNodes)).toEqual(bodyNodes);
        expect(doc.getElementsByTagName('style')).toHaveLength(1);
    });

    it('puts the style last in the root of an SVG page, in SVG\'s namespace, moving no earlier child', () => {
        const doc = new DOMParser().parseFromString(
            `<svg xmlns="${SVG_NAMESPACE}" viewBox="0 0 10 10"><title>t</title> <a href="#b"><rect/></a></svg>`,
            'image/svg+xml',
        );
        const root = doc.documentElement;
        const earlierNodes = Array.from(root.childNodes);

        dataSource.addStylesheet(doc, CSS);

        const style = root.lastChild as Element;
        expect([style.localName, style.namespaceURI, style.textContent]).toEqual(['style', SVG_NAMESPACE, CSS]);
        const nodes = Array.from(root.childNodes);
        expect(nodes).toHaveLength(earlierNodes.length + 1);
        earlierNodes.forEach((node, index) => expect(nodes[index]).toBe(node));
    });
});
