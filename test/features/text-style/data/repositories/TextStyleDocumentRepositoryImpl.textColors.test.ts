import { BookTextBackdropDataSource } from '@src/core/book-text/data/data_sources/BookTextBackdropDataSource';
import { SharedCssColorEntity } from '@src/core/shared/domain/entities/SharedCssColorEntity';
import { TextStyleBookCssDataSource } from '@src/features/text-style/data/data_sources/TextStyleBookCssDataSource';
import { TextStyleDocumentRepositoryImpl } from '@src/features/text-style/data/repositories/TextStyleDocumentRepositoryImpl';
import type { TextStyleTextColorEntity } from '@src/features/text-style/domain/entities/TextStyleTextColorEntity';

const BLACK = 'rgb(0, 0, 0)';
const RED = 'rgb(200, 0, 0)';
const BEIGE = 'rgb(250, 240, 230)';

/** What the page gives text the book gives no colour, while the colours are read. */
const UNSET = 'rgb(1, 2, 3)';

/** What the book gives one element: a colour of its own, a background. */
interface BookStyle {
    backgroundImage?: string;
    color?: string;
    backgroundColor?: string;
}

/**
 * The colours the book gives the texts of a document, and the colour each text is given.
 * jsdom computes no style of a formula and resolves no variable, so the styles are answered
 * here: an element's colour is that of the nearest one the book colours.
 */
describe('TextStyleDocumentRepositoryImpl: the colours of the texts', () => {
    let doc: Document;
    let stylesById: Record<string, BookStyle>;
    let backdropDataSource: BookTextBackdropDataSource;
    let repository: TextStyleDocumentRepositoryImpl;

    function loadDocument(html: string, styles: Record<string, BookStyle> = {}): void {
        const frame = document.createElement('iframe');
        document.body.append(frame);
        doc = frame.contentDocument!;
        doc.body.id = 'body';
        doc.body.innerHTML = html;
        stylesById = styles;
        jest.spyOn(doc.defaultView!, 'getComputedStyle').mockImplementation((element) => {
            let colored: Element | null = element;
            while (colored !== null && stylesById[colored.id]?.color === undefined) {
                colored = colored.parentElement;
            }
            const { documentElement } = doc;
            const isReading = documentElement.classList.contains('reader-book-color')
                && documentElement.style.getPropertyValue('--reader-unset-color') === UNSET;
            return {
                color: colored === null ? (isReading ? UNSET : 'not read') : stylesById[colored.id].color,
                backgroundColor: stylesById[element.id]?.backgroundColor ?? 'rgba(0, 0, 0, 0)',
                backgroundImage: stylesById[element.id]?.backgroundImage ?? 'none',
                backgroundRepeat: 'repeat',
                backgroundSize: 'auto',
            } as CSSStyleDeclaration;
        });
    }

    /** The colour written on each element with an id, by its id. */
    function listWrittenColors(): Record<string, string> {
        const elements = Array.from(doc.querySelectorAll<HTMLElement>('[id]'));
        return Object.fromEntries(elements
            .filter(({ style }) => (style?.getPropertyValue('color') ?? '') !== '')
            .map(({ id, style }) => [id, `${style.getPropertyValue('color')} ${style.getPropertyPriority('color')}`]));
    }

    function variable(index: number): string {
        return `var(--reader-text-color-${index}) important`;
    }

    /** What each group is shown in on a white page, the reader's text light: its own colour, or null for the reader's. */
    function chooseColors(groups: readonly TextStyleTextColorEntity[]): (string | null)[] {
        return groups.map((group) => group.chooseColor(
            new SharedCssColorEntity('rgb(230, 230, 230)'), new SharedCssColorEntity('rgb(255, 255, 255)'),
        )?.value ?? null);
    }

    beforeEach(() => {
        backdropDataSource = new BookTextBackdropDataSource();
        repository = new TextStyleDocumentRepositoryImpl(new TextStyleBookCssDataSource(), backdropDataSource);
    });

    afterEach(() => {
        jest.restoreAllMocks();
        document.body.replaceChildren();
    });

    it('a book with no colours is one group, written on the body alone', () => {
        loadDocument('<p id="p">甲<b id="b">乙</b></p>');

        expect(chooseColors(repository.groupTextColors(doc))).toEqual([null]);
        expect(listWrittenColors()).toEqual({ body: variable(0) });
    });

    it('texts of one colour over one background are one group, whatever element they are in', () => {
        loadDocument('<p id="p">甲<b id="b">乙</b><i id="i">丙</i></p><p id="q">丁</p>', {
            b: { color: RED }, i: { color: RED }, q: { color: BLACK },
        });

        expect(chooseColors(repository.groupTextColors(doc))).toEqual([null, RED, BLACK]);
        expect(listWrittenColors()).toEqual({
            body: variable(0), b: variable(1), i: variable(1), q: variable(2),
        });
    });

    it('text over another background is another group, and text back on the page in it is written on', () => {
        loadDocument('<div id="box">甲<b id="b">乙</b></div><p id="p">丙</p>', {
            box: { backgroundColor: BEIGE }, b: { backgroundColor: 'rgb(255, 255, 255)' },
        });

        expect(chooseColors(repository.groupTextColors(doc))).toEqual([null, BLACK, BLACK]);
        expect(listWrittenColors()).toEqual({ body: variable(0), box: variable(1), b: variable(2) });
    });

    it('text the book gives the body\'s look inside another group\'s element is written on, as it would inherit', () => {
        loadDocument('<div id="box">甲<b id="b">乙</b></div>', { box: { color: RED } });
        const readStyle = jest.mocked(doc.defaultView!.getComputedStyle).getMockImplementation()!;
        jest.spyOn(doc.defaultView!, 'getComputedStyle').mockImplementation((element) => (
            element.id === 'b' ? { ...readStyle(doc.body), color: UNSET } : readStyle(element)
        ));

        repository.groupTextColors(doc);

        expect(listWrittenColors()).toEqual({ body: variable(0), box: variable(1), b: variable(0) });
    });

    it('text the book gives the body\'s own colour is written on', () => {
        loadDocument('<p id="p">甲</p>', { body: { color: RED } });

        repository.groupTextColors(doc);

        expect(listWrittenColors()).toEqual({ body: variable(0), p: variable(0) });
    });

    it('nothing is written on an element with no text of its own, but on a list item, whose marker is text', () => {
        loadDocument('<div id="div"> <!-- 註 --><p id="p">甲</p> </div><ul id="ul"><li id="li"><p id="q">乙</p></li></ul>', {
            div: { color: RED }, ul: { color: RED },
        });

        repository.groupTextColors(doc);

        expect(listWrittenColors()).toEqual({ body: variable(0), p: variable(1), li: variable(1), q: variable(1) });
    });

    it('a formula, a picture and transparent text keep the book\'s colours', () => {
        loadDocument(
            '<p id="p">甲</p><math id="math"><mi id="mi">x</mi></math><svg id="svg"><text id="text">y</text></svg>'
                + '<b id="hidden">乙</b>',
            { mi: { color: RED }, text: { color: RED }, hidden: { color: 'rgba(9, 9, 9, 0)' } },
        );

        expect(repository.groupTextColors(doc)).toHaveLength(1);
        expect(listWrittenColors()).toEqual({ body: variable(0) });
    });

    it('the body and the root with a solid background are such boxes too', () => {
        loadDocument('<p id="p">甲</p>', { body: { backgroundColor: BEIGE }, root: { backgroundColor: BEIGE } });
        doc.documentElement.id = 'root';

        repository.groupTextColors(doc);

        expect(Array.from(doc.querySelectorAll('[data-reader-book-color]')).map(({ id }) => id)).toEqual(['root', 'body']);
    });

    it('an element with a background takes a colour, for what in it has none: a border, a `::before`', () => {
        loadDocument('<div id="box"><p id="p"><b id="b">甲</b></p></div><div id="paper"></div>', {
            box: { backgroundColor: BEIGE }, paper: { backgroundImage: 'linear-gradient(rgb(9, 9, 9), rgb(9, 9, 9))' },
        });

        repository.groupTextColors(doc);

        expect(listWrittenColors()).toEqual({ body: variable(0), box: variable(1), b: variable(1), paper: variable(2) });
    });

    it.each([
        ['a formula', '<math id="math"></math>'],
        ['a drawing', '<svg id="svg"></svg>'],
    ])('the element %s is alone in takes a colour, which it shows', (_name, html) => {
        loadDocument(`<div id="box"><p id="p">${html}</p></div>`, { p: { color: RED } });

        repository.groupTextColors(doc);

        expect(listWrittenColors()).toEqual({ body: variable(0), p: variable(1) });
    });

    it('an element of a namespace the browser doesn\'t know takes none: the one around it does', () => {
        loadDocument('<p id="p"></p>', { p: { color: RED }, place: { color: BLACK } });
        const place = doc.createElementNS('urn:smarttags', 'st1:place');
        place.id = 'place';
        place.textContent = '甲';
        doc.querySelector('p')!.append(place);

        expect(repository.groupTextColors(doc)).toHaveLength(2);
        expect(listWrittenColors()).toEqual({ body: variable(0), p: variable(1) });
    });

    it('a body with transparent text is still the first group', () => {
        loadDocument('<p id="p">甲</p>', { body: { color: 'rgba(9, 9, 9, 0)' }, p: { color: RED } });

        repository.groupTextColors(doc);

        expect(listWrittenColors()).toEqual({ body: variable(0), p: variable(1) });
    });

    it('marks the boxes with a solid background, for their links: not a translucent one', () => {
        loadDocument('<div id="solid">甲</div><div id="thin">乙</div><div id="colored">丙</div>', {
            solid: { backgroundColor: BEIGE },
            thin: { backgroundColor: 'rgba(250, 240, 230, 0.5)' },
            colored: { backgroundColor: BEIGE, color: RED },
        });

        repository.groupTextColors(doc);

        expect(Array.from(doc.querySelectorAll('[data-reader-book-color]')).map(({ id }) => id)).toEqual(['solid', 'colored']);
    });

    it('leaves the root as it was', () => {
        loadDocument('<p id="p">甲</p>');

        repository.groupTextColors(doc);

        expect(doc.documentElement.classList.contains('reader-book-color')).toBe(false);
        expect(doc.documentElement.style.getPropertyValue('--reader-unset-color')).toBe('');
    });

    it('asked again, goes by the texts read the first time and the background of now', () => {
        loadDocument('<p id="p">甲</p>', { p: { color: RED } });
        repository.groupTextColors(doc);
        stylesById.p.color = BLACK;
        jest.spyOn(backdropDataSource, 'findBackdrop').mockReturnValue(new SharedCssColorEntity(BEIGE));

        const groups = repository.groupTextColors(doc);

        // Both set by the book now, so its red stays.
        expect(chooseColors(groups)).toEqual([BLACK, RED]);
    });

    it('a document whose frame is gone has no texts', () => {
        expect(repository.groupTextColors(document.implementation.createHTMLDocument())).toEqual([]);
    });

    it('writeTextColors writes the colour of each group on the root, the reader\'s for none, and only one that changed', () => {
        loadDocument('<p id="p">甲</p>');
        const { style } = doc.documentElement;

        repository.writeTextColors(doc, [null, new SharedCssColorEntity(RED)]);
        const setProperty = jest.spyOn(style, 'setProperty');
        repository.writeTextColors(doc, [null, new SharedCssColorEntity(BLACK)]);

        expect(setProperty.mock.calls).toEqual([['--reader-text-color-1', BLACK]]);
        expect(style.getPropertyValue('--reader-text-color-0')).toBe('var(--reader-font-color)');
        expect(style.getPropertyValue('--reader-text-color-1')).toBe(BLACK);
    });

    it('finishBackdropsAsync says whether there was more to know', async () => {
        jest.spyOn(backdropDataSource, 'finishBackdropsAsync').mockResolvedValueOnce(true).mockResolvedValueOnce(false);

        loadDocument('<div id="div"><img id="img"></div>');
        const findBackdrop = jest.spyOn(backdropDataSource, 'findBackdrop');

        expect([await repository.finishBackdropsAsync(doc), await repository.finishBackdropsAsync(doc)])
            .toEqual([true, false]);
        // Asked of every element, so that each picture is met.
        expect(new Set(findBackdrop.mock.calls.map(([element]) => element)))
            .toEqual(new Set(doc.querySelectorAll('*')));
    });
});
