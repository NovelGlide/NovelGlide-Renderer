import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';

/**
 * `FoliateFixedLayoutDataSource`: the browser writes a bare image's
 * document with a `viewport` meta of `width=device-width`, which foliate's
 * `FixedLayout` reads before the image's own size and cannot make a number of.
 * Only an image document is repaired: an author's `viewport` meta on a page is
 * what foliate sizes the page from.
 */
describe('FoliateFixedLayoutDataSource', () => {
    const repairer = new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource());

    /** [doc] of [contentType] as jsdom's `DOMParser` holds it, with a `viewport` meta in its head. */
    function buildDocument(contentType: string): Document {
        const html = '<html><head><meta name="viewport" content="width=device-width, minimum-scale=0.1"></head>'
            + '<body><img src="a.jpg"></body></html>';
        const doc = new DOMParser().parseFromString(html, 'text/html');
        Object.defineProperty(doc, 'contentType', { value: contentType });
        return doc;
    }

    it.each(['image/jpeg', 'image/png', 'image/gif', 'image/webp'])(
        'takes the browser\'s viewport meta out of a %s document',
        (contentType) => {
            const doc = buildDocument(contentType);

            repairer.removeImageViewport(doc);

            expect(doc.querySelector('meta[name="viewport"]')).toBeNull();
        },
    );

    it('leaves the image of the document where it is', () => {
        const doc = buildDocument('image/jpeg');

        repairer.removeImageViewport(doc);

        expect(doc.querySelector('body > img')).not.toBeNull();
    });

    it.each(['text/html', 'application/xhtml+xml'])(
        'leaves the author\'s viewport meta of a %s page alone',
        (contentType) => {
            const doc = buildDocument(contentType);

            repairer.removeImageViewport(doc);

            expect(doc.querySelector('meta[name="viewport"]')).not.toBeNull();
        },
    );

    it('does nothing to an image document that has no viewport meta', () => {
        const doc = new DOMParser().parseFromString('<html><head></head><body><img></body></html>', 'text/html');
        Object.defineProperty(doc, 'contentType', { value: 'image/jpeg' });

        expect(() => repairer.removeImageViewport(doc)).not.toThrow();
    });
});
