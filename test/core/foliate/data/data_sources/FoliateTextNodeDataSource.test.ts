import { FoliateTextNodeDataSource } from '@src/core/foliate/data/data_sources/FoliateTextNodeDataSource';

const textNodeMeasurer = new FoliateTextNodeDataSource();

// jsdom does not implement Range.getBoundingClientRect.
// Polyfill it for tests.
beforeAll(() => {
    if (!Range.prototype.getBoundingClientRect) {
        Range.prototype.getBoundingClientRect = function () {
            return new DOMRect();
        };
    }
});

describe('FoliateTextNodeDataSource', () => {
    describe('getBoundingClientRect', () => {
        it('should return a DOMRect for a text node', () => {
            const p = document.createElement('p');
            p.textContent = 'sample text';
            document.body.appendChild(p);

            const textNode = p.firstChild!;
            const rect = textNodeMeasurer.getBoundingClientRect(textNode);

            expect(rect).toBeDefined();
            expect(typeof rect.width).toBe('number');
            expect(typeof rect.x).toBe('number');

            document.body.removeChild(p);
        });
    });
});
