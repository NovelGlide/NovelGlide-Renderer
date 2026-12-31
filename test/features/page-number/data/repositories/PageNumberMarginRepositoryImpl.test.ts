import { FoliateTrailingBlankPageDataSource } from '@src/core/foliate/data/data_sources/FoliateTrailingBlankPageDataSource';
import { SharedCssColorEntity } from '@src/core/shared/domain/entities/SharedCssColorEntity';
import { PageNumberMarginRepositoryImpl } from '@src/features/page-number/data/repositories/PageNumberMarginRepositoryImpl';
import { PageNumberPlaceEntity } from '@src/features/page-number/domain/entities/PageNumberPlaceEntity';

/** What foliate's paginator element holds that the numbers read. */
class PaginatorFields {
    page = 2;
    /** The two virtual pages included. */
    pages = 7;
    columnCount: number | undefined = 1;
    sideProp = 'width';
    bookDir = 'ltr';
    sections: object[] = [{}, {}];
    feet: HTMLElement[] | null = [];
    getContents = (): object[] => [{ index: 1 }];
}

/** A paginator as foliate builds it: a shadow root with a frame and a footer of [footCount] feet. */
function buildPaginator(fields: Partial<PaginatorFields> = {}, footCount = 1): HTMLElement & PaginatorFields {
    const paginator = document.createElement('div') as unknown as HTMLElement & PaginatorFields;
    const root = paginator.attachShadow({ mode: 'open' });
    root.innerHTML = `<iframe></iframe><div id="footer">${'<div><div part="foot"></div></div>'.repeat(footCount)}</div>`;
    Object.assign(paginator, new PaginatorFields(), {
        feet: [...root.querySelectorAll('[part="foot"]')],
    }, fields);
    document.body.append(paginator);
    return paginator;
}

/** The document in [paginator]'s frame; jsdom loads none in a shadow root. */
function findDoc(paginator: HTMLElement): Document {
    return { defaultView: { frameElement: paginator.shadowRoot!.querySelector('iframe') } } as never;
}

describe('PageNumberMarginRepositoryImpl', () => {
    let blankPages: FoliateTrailingBlankPageDataSource;
    let isLastColumnBlank: jest.SpyInstance;
    let repository: PageNumberMarginRepositoryImpl;

    beforeEach(() => {
        blankPages = new FoliateTrailingBlankPageDataSource();
        isLastColumnBlank = jest.spyOn(blankPages, 'isLastColumnBlank').mockReturnValue(true);
        repository = new PageNumberMarginRepositoryImpl(blankPages);
    });

    afterEach(() => {
        document.body.replaceChildren();
        document.documentElement.removeAttribute('style');
        jest.restoreAllMocks();
    });

    describe('readPlace', () => {
        it.each<[string, Partial<PaginatorFields>, PageNumberPlaceEntity]>([
            ['a page of one column', {}, new PageNumberPlaceEntity(2, 5, 1, false, false)],
            ['no column count yet', { columnCount: undefined }, new PageNumberPlaceEntity(2, 5, 1, false, false)],
            ['the last page of one column', { page: 5 }, new PageNumberPlaceEntity(5, 5, 1, false, false)],
            ['a spread', { columnCount: 2 }, new PageNumberPlaceEntity(2, 5, 2, false, false)],
            ['the last spread, half blank', { columnCount: 2, page: 5 }, new PageNumberPlaceEntity(5, 5, 2, false, true)],
            ['vertical text, one column whatever the count', { columnCount: 2, sideProp: 'height', page: 5 },
                new PageNumberPlaceEntity(5, 5, 1, false, false)],
            ['a section that opens on the right', { columnCount: 2, sections: [{}, { pageSpread: 'right' }] },
                new PageNumberPlaceEntity(2, 5, 2, true, false)],
            ['one that opens on the left', { columnCount: 2, sections: [{}, { pageSpread: 'left' }] },
                new PageNumberPlaceEntity(2, 5, 2, false, false)],
            ['one that opens on the left of a right-to-left book',
                { columnCount: 2, bookDir: 'rtl', sections: [{}, { pageSpread: 'left' }] },
                new PageNumberPlaceEntity(2, 5, 2, true, false)],
            ['one that opens on the right, shown a page at a time', { sections: [{}, { pageSpread: 'right' }] },
                new PageNumberPlaceEntity(2, 5, 1, false, false)],
            ['no section any more', { columnCount: 2, getContents: () => [] },
                new PageNumberPlaceEntity(2, 5, 2, false, false)],
        ])('%s', (_label, fields, expected) => {
            expect(repository.readPlace(findDoc(buildPaginator(fields)))).toEqual(expected);
        });

        it('a last spread with text on both sides has no blank one', () => {
            isLastColumnBlank.mockReturnValue(false);
            const paginator = buildPaginator({ columnCount: 2, page: 5 });

            expect(repository.readPlace(findDoc(paginator))!.hasBlankLastSide).toBe(false);
            expect(isLastColumnBlank).toHaveBeenCalledWith(paginator);
        });

        it('null in a scrolled view, which has no feet', () => {
            expect(repository.readPlace(findDoc(buildPaginator({ feet: null })))).toBeNull();
        });

        it('null for a document whose frame is gone', () => {
            expect(repository.readPlace({ defaultView: null } as never)).toBeNull();
        });

        it('null for a document in no paginator', () => {
            const frame = document.createElement('iframe');
            document.body.append(frame);

            expect(repository.readPlace(frame.contentDocument!)).toBeNull();
        });
    });

    describe('writeNumbers', () => {
        it('prints each number under its side, and nothing under a blank one', () => {
            const paginator = buildPaginator({}, 2);

            repository.writeNumbers(findDoc(paginator), [3, null]);

            expect(paginator.feet!.map((foot) => foot.textContent)).toEqual(['3', '']);
            expect(paginator.feet!.map((foot) => foot.parentElement!.style.display)).toEqual(['', '']);
            const footer = paginator.shadowRoot!.getElementById('footer')!;
            expect(footer.style.gridTemplateColumns).toBe('repeat(2, 1fr)');
        });

        it('centres the one number of a wide page of vertical text', () => {
            const paginator = buildPaginator({}, 2);

            repository.writeNumbers(findDoc(paginator), [3]);

            expect(paginator.feet!.map((foot) => foot.textContent)).toEqual(['3', '']);
            expect(paginator.feet!.map((foot) => foot.parentElement!.style.display)).toEqual(['', 'none']);
            const footer = paginator.shadowRoot!.getElementById('footer')!;
            expect(footer.style.gridTemplateColumns).toBe('repeat(1, 1fr)');
        });

        it.each([['rtl', 'rtl'], ['ltr', 'ltr'], [null, '']])('runs the way the text does: %p', (dir, expected) => {
            const paginator = buildPaginator({}, 2);
            if (dir !== null) paginator.setAttribute('dir', dir);

            repository.writeNumbers(findDoc(paginator), [1, 2]);

            expect(paginator.shadowRoot!.getElementById('footer')!.style.direction).toBe(expected);
        });

        it('gives the paginator the look of the numbers once', () => {
            const paginator = buildPaginator();

            repository.writeNumbers(findDoc(paginator), [1]);
            repository.writeNumbers(findDoc(paginator), [2]);

            const styles = paginator.shadowRoot!.querySelectorAll('style');
            expect(styles).toHaveLength(1);
            expect(styles[0].textContent).toContain('font-family: sans-serif');
            expect(styles[0].textContent).toContain('pointer-events: none');
            expect(styles[0].textContent).toContain('color: var(--reader-page-number-color)');
            expect(styles[0].textContent).toContain('font-size: var(--reader-page-number-font-size, 12px)');
        });

        it('writes nothing for a document in no paginator', () => {
            expect(() => repository.writeNumbers(document, [1])).not.toThrow();
        });

        it('writes nothing in a scrolled view', () => {
            const paginator = buildPaginator({ feet: null });

            repository.writeNumbers(findDoc(paginator), [1]);

            expect(paginator.shadowRoot!.querySelector('[part="foot"]')!.textContent).toBe('');
        });
    });

    describe('writeColor', () => {
        it('colours the numbers of the document\'s view alone', () => {
            const [paginator, neighbour] = [buildPaginator(), buildPaginator()];

            repository.writeColor(findDoc(paginator), new SharedCssColorEntity('rgb(1, 2, 3)'));

            expect(paginator.style.getPropertyValue('--reader-page-number-color')).toBe('rgb(1, 2, 3)');
            expect(neighbour.style.getPropertyValue('--reader-page-number-color')).toBe('');
        });

        it('does nothing for a document in no paginator', () => {
            expect(() => repository.writeColor(document, new SharedCssColorEntity('rgb(1, 2, 3)'))).not.toThrow();
        });
    });

    describe('writeFontSize', () => {
        /** Has the WebView draw a digit [drawn] px wide that a canvas draws [measured] px wide. */
        function stubDigitWidths(drawn: number, measured: number): void {
            jest.spyOn(HTMLSpanElement.prototype, 'getBoundingClientRect')
                .mockReturnValue(new DOMRect(0, 0, drawn, 100));
            jest.spyOn(HTMLCanvasElement.prototype, 'getContext')
                .mockReturnValue({ measureText: () => ({ width: measured }) } as never);
        }

        function readFontSize(): string {
            return document.documentElement.style.getPropertyValue('--reader-page-number-font-size');
        }

        it.each([[15, '15px'], [32, '32px'], [40, '32px']])('%d, up to what the margin holds: %s', (size, expected) => {
            stubDigitWidths(50, 50);

            repository.writeFontSize(size);

            expect(readFontSize()).toBe(expected);
            expect(document.querySelector('span')).toBeNull();
        });

        it.each([[18, '12px'], [96, `${32 / 1.5}px`]])('%d in a WebView that draws text 1.5 times as large: %s', (size, expected) => {
            stubDigitWidths(75, 50);

            repository.writeFontSize(size);

            expect(readFontSize()).toBe(expected);
        });

        it('compares a hidden digit in the page with the same on a canvas', () => {
            stubDigitWidths(50, 50);
            const measured: object[] = [];
            jest.spyOn(HTMLSpanElement.prototype, 'getBoundingClientRect').mockImplementation(function measure(this: HTMLElement) {
                const { position, visibility, fontSize } = this.style;
                measured.push({ text: this.textContent, isShown: this.isConnected, position, visibility, fontSize });
                return new DOMRect(0, 0, 50, 100);
            });
            const context = { font: '', measureText: jest.fn(() => ({ width: 50 })) };
            const getContext = jest.spyOn(HTMLCanvasElement.prototype, 'getContext')
                .mockReturnValue(context as never);

            repository.writeFontSize(15);

            expect(measured).toEqual([
                { text: '0', isShown: true, position: 'absolute', visibility: 'hidden', fontSize: '100px' },
            ]);
            expect(getContext).toHaveBeenCalledWith('2d');
            expect(context.font).toBe('100px sans-serif');
            expect(context.measureText).toHaveBeenCalledWith('0');
        });

        it('as it is where nothing can be measured', () => {
            stubDigitWidths(0, 50);
            repository.writeFontSize(14);
            expect(readFontSize()).toBe('14px');

            jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
            repository.writeFontSize(16);
            expect(readFontSize()).toBe('16px');
        });
    });
});
