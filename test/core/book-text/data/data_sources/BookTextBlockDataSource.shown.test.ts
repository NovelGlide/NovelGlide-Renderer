import { layOut, tearDownLayout, buildTextNode, listTextNodesOf, type FakeSheet, FakeStyle, FakeBox } from '../../../../support/FakeLayout';
import { buildBookTextBlockDataSource } from '../../../../support/CoreParts';

const bookTextBlockDataSource = buildBookTextBlockDataSource();

/**
 * The API shape these tests assume, each a one-line change here:
 * `isShown` is a synchronous predicate method on one text node, and
 * `collect` takes the shown text nodes as a second argument.
 */
function isShown(node: Text): boolean {
    return bookTextBlockDataSource.isShown(node);
}
function collect(doc: Document, shown: ReadonlySet<Text>) {
    return bookTextBlockDataSource.collect(doc, shown, new Set());
}

/** A document that is not attached to a view, as in `BookTextBlockDataSource.test.ts`. */
function parse(bodyHtml: string): Document {
    return new DOMParser().parseFromString(
        `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>t</title></head><body>${bodyHtml}</body></html>`,
        'application/xhtml+xml',
    );
}

function listAllShown(doc: Document): ReadonlySet<Text> {
    return new Set(listTextNodesOf(doc));
}

function listShownExcept(doc: Document, ...left: string[]): ReadonlySet<Text> {
    return new Set(listTextNodesOf(doc).filter((node) => !left.includes(node.data)));
}

function listReadings(doc: Document, shown: ReadonlySet<Text>) {
    return collect(doc, shown).map((block) => bookTextBlockDataSource.readBlock(block));
}

function listTextsOf(doc: Document, shown: ReadonlySet<Text>): string[] {
    return listReadings(doc, shown).map((reading) => reading.text);
}

/** `"<node data>:<offset>"` for each position, so positions compare by node and offset. */
function listPlacesOf(doc: Document, shown: ReadonlySet<Text>): string[][] {
    return listReadings(doc, shown).map((reading) => reading.positions.map(
        ({ node, offset }) => `${listTextNodesOf(doc).indexOf(node)}:${offset}`,
    ));
}

/*
 * jsdom lays nothing out. Every style and rect `isShown` reads comes from
 * `FakeLayout`, which answers per node from the sheet each test writes; no
 * assertion rests on jsdom's own layout.
 */
describe('BookTextBlockDataSource.isShown — on a laid-out section', () => {
    const sheet: FakeSheet = {
        gone: new FakeStyle({ display: 'none' }),
        invisible: new FakeStyle({ visibility: 'hidden' }),
        collapsed: new FakeStyle({ visibility: 'collapse' }),
        seen: new FakeStyle({ visibility: 'visible' }),
        contents: new FakeStyle({ display: 'contents' }),
        skippedContent: new FakeStyle({ contentVisibility: 'hidden' }),
        clear: new FakeStyle({ opacity: '0' }),
        away: new FakeStyle({ offPage: true }),
        clipped: new FakeStyle({ clip: 'rect(0px, 0px, 0px, 0px)' }),
    };

    afterEach(tearDownLayout);

    it('leaves out text a class sets to display: none, and text under it', () => {
        const { doc } = layOut('<p class="gone">gone <b>deep</b></p><p>kept</p>', sheet);

        expect(isShown(buildTextNode(doc, 'gone '))).toBe(false);
        expect(isShown(buildTextNode(doc, 'deep'))).toBe(false);
        expect(isShown(buildTextNode(doc, 'kept'))).toBe(true);
    });

    it('leaves out text whose visibility is hidden, also through an ancestor', () => {
        const { doc } = layOut('<div class="invisible"><p>own</p><p><i>inherited</i></p></div>', sheet);

        expect(isShown(buildTextNode(doc, 'own'))).toBe(false);
        expect(isShown(buildTextNode(doc, 'inherited'))).toBe(false);
    });

    it('leaves out text whose visibility is collapse', () => {
        const { doc } = layOut('<p class="collapsed">row</p>', sheet);

        expect(isShown(buildTextNode(doc, 'row'))).toBe(false);
    });

    it('reads a visibility: visible child under a visibility: hidden ancestor', () => {
        const { doc } = layOut(
            '<div class="invisible"><p class="seen">back</p><p>still hidden</p></div>',
            sheet,
        );

        expect(isShown(buildTextNode(doc, 'back'))).toBe(true);
        expect(isShown(buildTextNode(doc, 'still hidden'))).toBe(false);
    });

    it('reads the text of a display: contents element', () => {
        const { doc } = layOut('<div class="contents"><p>inside</p>loose</div>', sheet);

        expect(isShown(buildTextNode(doc, 'inside'))).toBe(true);
        expect(isShown(buildTextNode(doc, 'loose'))).toBe(true);
    });

    it('leaves out text under an ancestor with content-visibility: hidden', () => {
        const { doc } = layOut(
            '<section class="skippedContent"><p>far <b>below</b></p></section><p>after</p>',
            sheet,
        );

        expect(isShown(buildTextNode(doc, 'far '))).toBe(false);
        expect(isShown(buildTextNode(doc, 'below'))).toBe(false);
        expect(isShown(buildTextNode(doc, 'after'))).toBe(true);
    });

    it('leaves out text whose own parent has content-visibility: hidden', () => {
        const { doc } = layOut('<p class="skippedContent">own</p>', sheet);

        expect(isShown(buildTextNode(doc, 'own'))).toBe(false);
    });

    it.each([
        ['opacity: 0', 'clear'],
        ['moved off the page', 'away'],
        ['clipped away', 'clipped'],
    ])('reads text that is %s', (_label, className) => {
        const { doc } = layOut(`<p class="${className}">said <b>aloud</b></p>`, sheet);

        expect(isShown(buildTextNode(doc, 'said '))).toBe(true);
        expect(isShown(buildTextNode(doc, 'aloud'))).toBe(true);
    });

    it('reads every text node of a section that hides nothing', () => {
        const { doc } = layOut('<h1>Title</h1><p>One <em>two</em><br/>three</p>', sheet);

        expect(listTextNodesOf(doc).filter((node) => !isShown(node))).toEqual([]);
    });
});

describe('BookTextBlockDataSource.collect — with the shown text nodes', () => {
    it('reads a section with every node shown as it did before laid-out text', () => {
        // The expected text and places are what `collect(doc)` gave before
        // this change, on the same markup.
        const doc = parse(
            '<p>漢<ruby>字<rt>zi</rt></ruby>很難<br/>第二行</p><p>One <em>two</em>  three</p>',
        );

        expect(listTextsOf(doc, listAllShown(doc))).toEqual(['漢字很難\n第二行', 'One two three']);
        expect(listPlacesOf(doc, listAllShown(doc))).toEqual([
            ['0:0', '1:0', '3:0', '3:1', '4:0', '4:0', '4:1', '4:2'],
            ['5:0', '5:1', '5:2', '5:3', '6:0', '6:1', '6:2', '7:0', '7:2', '7:3', '7:4', '7:5', '7:6'],
        ]);
    });

    it('drops a paragraph whose nodes are all left out, and keeps the next one where it was', () => {
        const doc = parse('<p>first</p><p>hidden <b>all</b></p><p>third</p>');

        expect(listTextsOf(doc, listShownExcept(doc, 'hidden ', 'all'))).toEqual(['first', 'third']);
        expect(listPlacesOf(doc, listShownExcept(doc, 'hidden ', 'all'))[1])
            .toEqual(listPlacesOf(doc, listAllShown(doc))[2]);
    });

    it('leaves an inline node out without splitting its block', () => {
        const doc = parse('<p>before <span>gone</span> after</p>');

        expect(listTextsOf(doc, listShownExcept(doc, 'gone'))).toEqual(['before after']);
    });

    it('starts a block at its first shown node when the first one is left out', () => {
        const doc = parse('<p><span>gone</span>kept</p>');
        const blocks = collect(doc, listShownExcept(doc, 'gone'));

        expect(blocks).toHaveLength(1);
        expect(blocks[0].first.data).toBe('kept');
    });

    it('keeps the text and places of a sentence when a neighbour in its block is left out', () => {
        const doc = parse('<p>Kept sentence.<span>Hidden aside.</span></p>');
        const [shownReading] = listReadings(doc, listShownExcept(doc, 'Hidden aside.'));

        expect(shownReading.text).toBe('Kept sentence.');
        expect(shownReading.positions.map(({ node }) => node.data))
            .toEqual(Array(shownReading.text.length).fill('Kept sentence.'));
    });

    it('gives no block when no text node is shown', () => {
        const doc = parse('<p>one</p><p>two</p>');

        expect(collect(doc, new Set())).toEqual([]);
    });

    it('still leaves out a skipped node that is in the shown set', () => {
        // Being shown never brings back what `isSkipped` leaves out.
        const doc = parse('<p>a<span aria-hidden="true">zzz</span>b</p>');

        expect(listTextsOf(doc, listAllShown(doc))).toEqual(['ab']);
    });
});

/*
 * Whether read text has a place on a page, as a voice following it asks:
 * every rect comes from `FakeLayout`.
 */
describe('BookTextBlockDataSource.isPlacedOffEveryPage — on a laid-out section', () => {
    const sheet: FakeSheet = {
        clear: new FakeStyle({ opacity: '0' }),
        away: new FakeStyle({ offPage: true }),
        clipped: new FakeStyle({ clip: 'rect(0px, 0px, 0px, 0px)', position: 'absolute' }),
        unpositionedClip: new FakeStyle({ clip: 'rect(0px, 0px, 0px, 0px)' }),
        squeezed: new FakeStyle({ overflow: 'hidden', box: new FakeBox(1, 1) }),
        roomy: new FakeStyle({ overflow: 'hidden', box: new FakeBox(20, 20) }),
        empty: new FakeStyle({ box: new FakeBox(0, 0) }),
    };

    afterEach(tearDownLayout);

    /** The first character of the text node [data] in [doc]. */
    function readFirstCharacterOf(doc: Document, data: string): Range {
        const node = buildTextNode(doc, data);
        const range = doc.createRange();
        range.setStart(node, 0);
        range.setEnd(node, 1);
        return range;
    }

    it.each([
        ['plain text', '<p>看得到</p>'],
        ['transparent text', '<p class="clear">看得到</p>'],
        ['text a clip cannot cut, its element not positioned', '<p class="unpositionedClip">看得到</p>'],
        ['text inside a box that hides its overflow but has room for it', '<div class="roomy"><p>看得到</p></div>'],
    ])('%s has a place on a page', (_label, html) => {
        const { doc } = layOut(html, sheet);

        expect(bookTextBlockDataSource.isPlacedOffEveryPage(readFirstCharacterOf(doc, '看得到'))).toBe(false);
    });

    it.each([
        ['text moved out of the layout', '<p class="away">看得到</p>'],
        ['text clipped away', '<p class="clipped">看得到</p>'],
        ['text clipped away by an ancestor', '<div class="clipped"><p><b>看得到</b></p></div>'],
        ['text squeezed into a box too small to see', '<div class="squeezed"><p>看得到</p></div>'],
    ])('%s is placed off every page', (_label, html) => {
        const { doc } = layOut(html, sheet);

        expect(bookTextBlockDataSource.isPlacedOffEveryPage(readFirstCharacterOf(doc, '看得到'))).toBe(true);
    });

    it('a place with no box a glyph could be seen in is not judged off every page, moved out of the layout or not', () => {
        const { doc } = layOut('<p class="away"><span class="empty"></span>看得到</p>', sheet);
        const range = doc.createRange();
        range.setStart(doc.querySelector('span')!, 0);

        expect(bookTextBlockDataSource.isPlacedOffEveryPage(range)).toBe(false);
    });
});

describe('BookTextBlockDataSource.isPlacedOffEveryPage — a range with several boxes', () => {
    const sheet: FakeSheet = {
        window: new FakeStyle({ overflow: 'hidden', box: new FakeBox(20, 10) }),
        wrapped: new FakeStyle({ lines: 2 }),
        clipped: new FakeStyle({ clip: 'rect(0px, 0px, 0px, 0px)', position: 'absolute' }),
    };

    afterEach(tearDownLayout);

    it('a sentence with one box in the visible part of a clipping ancestor still has a place', () => {
        const { doc } = layOut('<div class="window"><p class="wrapped">看得到</p></div>', sheet);
        const range = doc.createRange();
        range.selectNodeContents(buildTextNode(doc, '看得到'));

        expect(bookTextBlockDataSource.isPlacedOffEveryPage(range)).toBe(false);
    });

    it('a range across two inline elements is clipped away by the paragraph holding both', () => {
        const { doc } = layOut('<div><p class="clipped"><b>甲</b><i>乙</i></p></div>', sheet);
        const range = doc.createRange();
        range.setStart(buildTextNode(doc, '甲'), 0);
        range.setEnd(buildTextNode(doc, '乙'), 1);

        expect(range.commonAncestorContainer.nodeName).toBe('P');
        expect(bookTextBlockDataSource.isPlacedOffEveryPage(range)).toBe(true);
    });
});
