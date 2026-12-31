import type { WideContentLayoutDataSource } from '@src/features/wide-content/data/data_sources/WideContentLayoutDataSource';
import { WideContentStyleDataSource } from '@src/features/wide-content/data/data_sources/WideContentStyleDataSource';
import { WideContentShrinkEntity } from '@src/features/wide-content/domain/entities/WideContentShrinkEntity';
import { buildDrawnFormula } from '../../../../support/BuildDrawnFormula';

/**
 * `WideContentStyleDataSource`: how a table is drawn smaller, and given its own
 * size back. jsdom works font sizes and paddings out from the `style`
 * attributes, which is all this reads.
 *
 * Techniques: state transition (own size, shrunk, shrunk again, given back),
 * equivalence partitioning (what shrinks and what doesn't), error guessing (the
 * book's own `!important`, a style put back by someone else).
 */
describe('WideContentStyleDataSource', () => {
    let isAcrossPage: boolean;
    let isVertical: boolean;
    let dataSource: WideContentStyleDataSource;

    function find<E extends HTMLElement>(selector: string): E {
        return document.querySelector<E>(selector)!;
    }

    function shrink(ratio: number, available: number = 300, table: Element = find('table')): void {
        dataSource.applyRatios([new WideContentShrinkEntity(table, ratio, available)]);
    }

    function readStyle(selector: string, property: string): string {
        const { style } = find(selector);
        const priority = style.getPropertyPriority(property);
        return `${style.getPropertyValue(property)}${priority && ` !${priority}`}`;
    }

    beforeEach(() => {
        isAcrossPage = false;
        isVertical = false;
        dataSource = new WideContentStyleDataSource(
            { isAcrossPage: () => isAcrossPage, isVertical: () => isVertical } as unknown as WideContentLayoutDataSource,
        );
        document.body.innerHTML = `
            <div id="around" style="font-size: 16px">
                <table style="font-size: 20px"><tr>
                    <td id="cell" style="padding-left: 8px; padding-top: 4px; min-inline-size: 50px">
                        <b id="same">bold</b>
                        <i id="small" style="font-size: 10px">small<u id="in-small">same as small</u></i>
                    </td>
                    <th id="head" style="padding-right: 6px; padding-bottom: 2px">head</th>
                </tr></table>
            </div>`;
    });

    afterEach(() => {
        jest.restoreAllMocks();
        document.body.replaceChildren();
    });

    it('a table nothing was done to is at its own size and up to date', () => {
        expect(dataSource.readRatio(find('table'))).toBe(1);
        expect(dataSource.isOutdated(find('table'))).toBe(false);
        expect(dataSource.isLimited(find('table'))).toBe(false);
    });

    it('text and padding shrink by one ratio, over the book\'s own styles', () => {
        shrink(0.5);

        expect(dataSource.readRatio(find('table'))).toBe(0.5);
        expect(readStyle('table', 'font-size')).toBe('10px !important');
        expect(readStyle('#small', 'font-size')).toBe('5px !important');
        expect(readStyle('#cell', 'padding-left')).toBe('4px !important');
        expect(readStyle('#cell', 'padding-top')).toBe('2px !important');
        expect(readStyle('#head', 'padding-right')).toBe('3px !important');
        expect(readStyle('#head', 'padding-bottom')).toBe('1px !important');
    });

    it('the table is held to the page and lays its columns out by what is in them', () => {
        shrink(0.5, 321);

        expect(dataSource.isLimited(find('table'))).toBe(true);
        expect(readStyle('table', 'min-inline-size')).toBe('0px !important');
        expect(readStyle('#cell', 'min-inline-size')).toBe('0px !important');
        expect(readStyle('table', 'max-inline-size')).toBe('321px !important');
        expect(readStyle('table', 'table-layout')).toBe('auto !important');
        expect(readStyle('table', 'break-inside')).toBe('');
    });

    it('a table that is only narrowed keeps the size of its text and white space', () => {
        find('table').style.setProperty('min-inline-size', '900px');

        shrink(1, 321);

        expect(dataSource.isLimited(find('table'))).toBe(true);
        expect(dataSource.readRatio(find('table'))).toBe(1);
        expect(readStyle('table', 'font-size')).toBe('20px');
        expect(readStyle('#cell', 'padding-left')).toBe('8px');
        expect(readStyle('table', 'min-inline-size')).toBe('0px !important');
        expect(readStyle('#cell', 'min-inline-size')).toBe('0px !important');
        expect(readStyle('table', 'max-inline-size')).toBe('321px !important');
    });

    it('a shrunk table asked for at its own size has the book\'s text and white space again, still held', () => {
        shrink(0.5);
        shrink(1, 321);

        expect(dataSource.readRatio(find('table'))).toBe(1);
        expect(readStyle('table', 'font-size')).toBe('20px');
        expect(readStyle('#cell', 'padding-left')).toBe('8px');
        expect(readStyle('table', 'max-inline-size')).toBe('321px !important');
    });

    it('a narrowed table is shrunk from the sizes it has by then, and given back as the book wrote it', () => {
        find('table').style.removeProperty('font-size');
        const own = document.body.innerHTML;
        shrink(1);
        // jsdom hands no font size down.
        const sheet = document.createElement('style');
        sheet.textContent = '#around, table { font-size: 40px !important }';
        document.head.append(sheet);
        find('#around').style.fontSize = '40px';
        expect(dataSource.readTextScale(find('table'))).toBe(1);

        shrink(0.5);
        expect(readStyle('table', 'font-size')).toBe('20px !important');
        expect(dataSource.isOutdated(find('table'))).toBe(false);

        dataSource.restore([find('table')]);
        sheet.remove();
        find('#around').style.fontSize = '16px';
        // Any write has jsdom end the attribute with a semicolon.
        expect(document.body.innerHTML.replace(/;"/g, '"')).toBe(own);
    });

    it('a narrowed table at the same text size is shrunk from the sizes read when it was narrowed', () => {
        shrink(1);
        const restore = jest.spyOn(dataSource, 'restore');

        shrink(0.5);

        expect(restore.mock.calls).toEqual([[[]]]);
        expect(readStyle('table', 'font-size')).toBe('10px !important');
    });

    it.each([[false, 'horizontal'], [true, 'vertical']])('what is drawn smaller is marked with how it is written (down the page: %s)', (isDown, expected) => {
        isVertical = isDown;

        shrink(0.5);

        expect(find('table').getAttribute('data-reader-shrunk')).toBe(expected);
    });

    it('a table written down a page of horizontal text is not marked', () => {
        isVertical = true;
        isAcrossPage = true;

        shrink(0.5);

        expect(find('table').hasAttribute('data-reader-shrunk')).toBe(false);
    });

    it('a table written across a vertical page is marked as one', () => {
        isAcrossPage = true;

        shrink(0.5);

        expect(find('table').getAttribute('data-reader-shrunk')).toBe('horizontal');
    });

    it('what is only held to the page, or given back, is not marked', () => {
        shrink(1);
        expect(find('table').hasAttribute('data-reader-shrunk')).toBe(false);

        shrink(0.5);
        shrink(1);
        expect(find('table').hasAttribute('data-reader-shrunk')).toBe(false);

        shrink(0.5);
        dataSource.restore([find('table')]);
        expect(find('table').hasAttribute('data-reader-shrunk')).toBe(false);
    });

    it('a table written across the page is kept on one page', () => {
        isAcrossPage = true;

        shrink(0.5);

        expect(readStyle('table', 'break-inside')).toBe('avoid !important');
    });

    it('text of the size around it, and a cell with no padding there, are not written to', () => {
        // jsdom doesn't hand a font size down.
        find('#cell').style.fontSize = '20px';
        find('#same').style.fontSize = '20px';
        find('#cell').style.paddingRight = '0px';

        shrink(0.5);

        expect(readStyle('#same', 'font-size')).toBe('20px');
        expect(readStyle('#cell', 'padding-right')).toBe('0px');
        expect(readStyle('#head', 'min-inline-size')).toBe('');
    });

    it('the insides of a formula and of a drawing are left to follow them', () => {
        find('#cell').innerHTML = '<math><mi>x</mi></math>'
            + '<svg style="font-size: 30px"><text style="font-size: 12px">x</text></svg>';
        // jsdom gives a formula's elements no style of any kind.
        const readComputedStyle = window.getComputedStyle.bind(window);
        const formulaSizes = new Map([[find('math'), '30px'], [find('mi'), '12px']]);
        formulaSizes.forEach((_fontSize, element) => {
            Object.defineProperty(element, 'style', { value: document.createElement('i').style });
        });
        jest.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
            const fontSize = formulaSizes.get(element as HTMLElement);
            return fontSize === undefined
                ? readComputedStyle(element)
                : { fontSize, getPropertyValue: () => '' } as unknown as CSSStyleDeclaration;
        });

        shrink(0.5);

        expect(readStyle('math', 'font-size')).toBe('15px !important');
        expect(readStyle('mi', 'font-size')).toBe('');
        expect(readStyle('svg', 'font-size')).toBe('15px !important');
        expect(readStyle('text', 'font-size')).toBe('12px');
    });

    it('a formula in an engine that gives it no `style` is left alone', () => {
        find('#cell').innerHTML = '<math></math>';

        expect(() => shrink(0.5)).not.toThrow();
        expect(document.querySelector('math')!.hasAttribute('style')).toBe(false);
    });

    it('a drawn formula has nothing but its font size changed', () => {
        const formula = buildDrawnFormula();
        find('#around').append(formula);
        const own = formula.style.cssText;
        const readComputedStyle = window.getComputedStyle.bind(window);
        jest.spyOn(window, 'getComputedStyle').mockImplementation((element) => (
            element === formula ? { fontSize: '20px' } as CSSStyleDeclaration : readComputedStyle(element)
        ));

        shrink(0.5, 300, formula);
        expect(dataSource.readRatio(formula)).toBe(0.5);
        expect(formula.style.getPropertyValue('font-size')).toBe('10px');
        expect(formula.style.getPropertyPriority('font-size')).toBe('important');
        expect(formula.style.cssText.replace(/\s*font-size:[^;]*;/, '')).toBe(own);

        dataSource.restore([formula]);
        expect(formula.style.cssText).toBe(own);
    });

    it('shrinking again starts from the book\'s sizes, not from the shrunk ones', () => {
        shrink(0.5);
        shrink(0.25);

        expect(dataSource.readRatio(find('table'))).toBe(0.25);
        expect(readStyle('table', 'font-size')).toBe('5px !important');
        expect(readStyle('#cell', 'padding-left')).toBe('2px !important');
    });

    it('its own size back leaves every style as the book wrote it', () => {
        find('table').setAttribute('style', 'font-size: 21px !important;');
        // Any write has jsdom end the attribute with a semicolon.
        document.querySelectorAll<HTMLElement>('td, th, i, #around').forEach(({ style }) => {
            style.setProperty('color', 'red');
        });
        const own = document.body.innerHTML;

        shrink(0.5);
        dataSource.restore([find('table')]);

        expect(document.body.innerHTML).toBe(own);
        expect(dataSource.readRatio(find('table'))).toBe(1);
        expect(dataSource.isOutdated(find('table'))).toBe(false);
    });

    it('several tables are shrunk in one go, each by its own ratio', () => {
        document.body.insertAdjacentHTML('beforeend', '<table id="other" style="font-size: 40px"></table>');

        dataSource.applyRatios([
            new WideContentShrinkEntity(find('table'), 0.5, 300),
            new WideContentShrinkEntity(find('#other'), 0.25, 200),
        ]);

        expect(readStyle('table', 'font-size')).toBe('10px !important');
        expect(readStyle('#other', 'font-size')).toBe('10px !important');
        expect(readStyle('#other', 'max-inline-size')).toBe('200px !important');
    });

    it('a shrunk table is up to date until the text around it changes size', () => {
        shrink(0.5);
        expect(dataSource.isOutdated(find('table'))).toBe(false);

        find('#around').style.fontSize = '18px';
        expect(dataSource.isOutdated(find('table'))).toBe(true);
        find('#around').style.fontSize = '16px';
        expect(dataSource.isOutdated(find('table'))).toBe(false);

        // As zhuyin does.
        find('#around').style.letterSpacing = '10px';
        expect(dataSource.isOutdated(find('table'))).toBe(true);
    });

    it('knows how much larger the text around a shrunk table got', () => {
        expect(dataSource.readTextScale(find('table'))).toBe(1);
        shrink(0.5);
        expect(dataSource.readTextScale(find('table'))).toBe(1);

        find('#around').style.fontSize = '24px';
        expect(dataSource.readTextScale(find('table'))).toBe(1.5);

        // Shrunk again from the sizes read at first, it still counts from those.
        shrink(0.4);
        expect(dataSource.readTextScale(find('table'))).toBe(1.5);
    });

    describe('rebaseRatios', () => {
        let formula: MathMLElement;
        let ownPixels: number | null;

        function readAround(): number {
            return parseFloat(find('#around').style.fontSize);
        }

        /** Draws the formula at half the size of the 16 px text around it. */
        beforeEach(() => {
            ownPixels = null;
            formula = buildDrawnFormula();
            find('#around').append(formula);
            const readComputedStyle = window.getComputedStyle.bind(window);
            jest.spyOn(window, 'getComputedStyle').mockImplementation((element) => (
                element === formula
                    ? { fontSize: `${ownPixels ?? readAround()}px` } as CSSStyleDeclaration
                    : readComputedStyle(element)
            ));
        });

        it('the ratio is counted from the new text size, and nothing is drawn at another size', () => {
            shrink(0.5, 300, formula);
            find('#around').style.fontSize = '10px';

            dataSource.rebaseRatios([formula]);

            expect(dataSource.readRatio(formula)).toBe(0.8);
            expect(dataSource.isOutdated(formula)).toBe(false);
            expect(dataSource.readTextScale(formula)).toBe(1);
            expect(formula.style.getPropertyValue('font-size')).toBe('8px');
        });

        it('it shrinks on from the new text size, and gets the book\'s style back', () => {
            const own = formula.style.cssText;
            shrink(0.5, 300, formula);
            find('#around').style.fontSize = '10px';
            dataSource.rebaseRatios([formula]);

            shrink(0.6, 300, formula);
            expect(formula.style.getPropertyValue('font-size')).toBe('6px');

            dataSource.restore([formula]);
            expect(formula.style.cssText).toBe(own);
        });

        it('one as large as the text now is, or larger, stays outdated', () => {
            shrink(0.5, 300, formula);
            find('#around').style.fontSize = '8px';
            dataSource.rebaseRatios([formula]);
            expect(dataSource.readRatio(formula)).toBe(0.5);
            expect(dataSource.isOutdated(formula)).toBe(true);

            find('#around').style.fontSize = '3px';
            dataSource.rebaseRatios([formula]);
            expect(dataSource.readRatio(formula)).toBe(0.5);
            expect(dataSource.isOutdated(formula)).toBe(true);
        });

        it('one at its own size follows the text by itself', () => {
            shrink(1, 300, formula);
            find('#around').style.fontSize = '32px';

            dataSource.rebaseRatios([formula]);

            expect(dataSource.readRatio(formula)).toBe(1);
            shrink(0.5, 300, formula);
            expect(formula.style.getPropertyValue('font-size')).toBe('16px');
        });

        it('one the book gives a size of its own stays outdated', () => {
            ownPixels = 20;
            shrink(0.5, 300, formula);
            find('#around').style.fontSize = '32px';

            dataSource.rebaseRatios([formula]);

            expect(dataSource.isOutdated(formula)).toBe(true);
            expect(dataSource.readRatio(formula)).toBe(0.5);
        });

        it('one that is up to date, or not held to the page, is left alone', () => {
            dataSource.rebaseRatios([formula]);
            expect(dataSource.isLimited(formula)).toBe(false);

            shrink(0.5, 300, formula);
            dataSource.rebaseRatios([formula]);
            expect(dataSource.readRatio(formula)).toBe(0.5);
        });
    });

    it('the white space of everything in a cell shrinks too, inwards and outwards', () => {
        find('#cell').innerHTML = '<ul style="padding-left: 40px; margin-top: 12px; margin-right: 10px; margin-bottom: 8px; margin-left: -6px"></ul>';

        shrink(0.5);

        expect(readStyle('ul', 'padding-left')).toBe('20px !important');
        expect(readStyle('ul', 'margin-top')).toBe('6px !important');
        expect(readStyle('ul', 'margin-right')).toBe('5px !important');
        expect(readStyle('ul', 'margin-bottom')).toBe('4px !important');
        expect(readStyle('ul', 'margin-left')).toBe('-3px !important');
    });

    it('the space between cells shrinks, in a table inside the table too', () => {
        find('#cell').innerHTML = '<table id="inner"></table>';
        ['table', '#inner'].forEach((selector) => {
            find(selector).style.setProperty('-webkit-border-horizontal-spacing', '12px');
            find(selector).style.setProperty('-webkit-border-vertical-spacing', '6px');
        });

        // A browser hands the table's down to every cell, where it does nothing.
        find('#cell').style.setProperty('-webkit-border-horizontal-spacing', '12px');

        shrink(0.5);

        ['table', '#inner'].forEach((selector) => {
            expect(readStyle(selector, '-webkit-border-horizontal-spacing')).toBe('6px !important');
            expect(readStyle(selector, '-webkit-border-vertical-spacing')).toBe('3px !important');
        });
        expect(readStyle('#cell', '-webkit-border-horizontal-spacing')).toBe('12px');
    });

    it('white space that follows the table by itself is not written to', () => {
        find('#cell').innerHTML = '<p style="margin-left: auto; padding-left: 5%"></p>';

        shrink(0.5);

        expect(find('p').getAttribute('style')).toBe('margin-left: auto; padding-left: 5%');
    });

    it('sizes are read while nothing draws the table, and it is drawn as before after that', () => {
        find('table').style.setProperty('display', 'inline-table', 'important');
        const readComputedStyle = window.getComputedStyle.bind(window);
        const displaysWhileRead = new Set<string>();
        jest.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
            const computed = readComputedStyle(element);
            const readValue = computed.getPropertyValue.bind(computed);
            computed.getPropertyValue = (property) => {
                if (property === 'padding-left') {
                    displaysWhileRead.add(readStyle('table', 'display'));
                }
                return readValue(property);
            };
            return computed;
        });

        shrink(0.5);

        expect([...displaysWhileRead]).toEqual(['none !important']);
        expect(readStyle('table', 'display')).toBe('inline-table !important');
    });
});
