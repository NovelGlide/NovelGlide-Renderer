import { FormulaElementaryMathDataSource } from '@src/features/formula/data/data_sources/FormulaElementaryMathDataSource';
import { FormulaNotationDataSource } from '@src/features/formula/data/data_sources/FormulaNotationDataSource';
import { FormulaDocumentRepositoryImpl } from '@src/features/formula/data/repositories/FormulaDocumentRepositoryImpl';
import { FormulaDrawingEntity } from '@src/features/formula/domain/entities/FormulaDrawingEntity';
import { FormulaService } from '@src/features/formula/domain/services/FormulaService';

const XHTML = 'application/xhtml+xml';

function buildFormula(name: string, tag = 'math'): string {
    const [prefix] = tag.split(':');
    const xmlns = tag.includes(':') ? `xmlns:${prefix}` : 'xmlns';
    const child = tag.includes(':') ? `${prefix}:mi` : 'mi';
    return `<${tag} ${xmlns}="http://www.w3.org/1998/Math/MathML"><${child}>${name}</${child}></${tag}>`;
}

function buildSection(body: string): string {
    return `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>t</title></head><body>${body}</body></html>`;
}

/** The name in a formula's source: what its one `mi` holds. */
function readName(source: string): string {
    return />([^<>]+)<\/mi>/.exec(source)![1];
}

describe('FormulaService', () => {
    const drawAsync = jest.fn();
    function buildDrawings(sources: readonly string[]): Map<string, FormulaDrawingEntity | null> {
        return new Map(sources.map((source) => [
            source,
            readName(source) === 'bad' ? null : new FormulaDrawingEntity(readName(source), 1, 1, 0, null),
        ]));
    }

    let sendErrorText: (text: string) => void;
    let service: FormulaService;

    /** The drawing shown at each formula of [text], by its `svg`. */
    function listShown(text: string): string[] {
        const doc = new DOMParser().parseFromString(text, XHTML);
        return Array.from(doc.querySelectorAll('.reader-formula'))
            .map((formula) => /url\("data:image\/svg\+xml,([^"]*)"\)/.exec(formula.getAttribute('style')!)![1])
            .map(decodeURIComponent);
    }

    beforeEach(() => {
        drawAsync.mockReset();
        drawAsync.mockImplementation(async (sources: string[]) => buildDrawings(sources));
        const documentRepository = new FormulaDocumentRepositoryImpl(
            new FormulaNotationDataSource(), new FormulaElementaryMathDataSource(),
        );
        jest.spyOn(documentRepository, 'drawText')
            .mockImplementation((text) => new FormulaDrawingEntity(`text:${text}`, 1, 1, 0, null));
        service = new FormulaService(
            { listenErrorText: (onErrorText) => { sendErrorText = onErrorText; } },
            documentRepository,
            { drawAsync },
        );
    });

    afterEach(() => jest.restoreAllMocks());

    it.each([
        ['no formula', buildSection('<p>math &lt;math&gt; <mathx/></p>')],
        ['text that is not well-formed', '<html><math><p></html>'],
    ])('%s: the text is given back as it is, and nothing is drawn', async (_, text) => {
        expect(await service.onSectionTextLoadedAsync(text, XHTML)).toBe(text);
        expect(drawAsync).not.toHaveBeenCalled();
    });

    it.each([['math'], ['m:math'], ['mml-3.x:math']])('<%s> is drawn', async (tag) => {
        const text = await service.onSectionTextLoadedAsync(buildSection(buildFormula('a', tag)), XHTML);

        expect(listShown(text)).toEqual(['a']);
    });

    it('draws equal formulas once and shows each its own', async () => {
        const text = await service.onSectionTextLoadedAsync(
            buildSection(`<p>${buildFormula('a')}${buildFormula('b')}${buildFormula('a')}</p>`), XHTML,
        );

        expect(drawAsync.mock.calls.map(([sources]) => sources.map(readName))).toEqual([['a', 'b']]);
        expect(listShown(text)).toEqual(['a', 'b', 'a']);
    });

    it('shows the host\'s text for a formula that can\'t be drawn, the text of the moment it is shown', async () => {
        const section = buildSection(buildFormula('bad') + buildFormula('a'));
        sendErrorText('無法顯示');
        const first = await service.onSectionTextLoadedAsync(section, XHTML);
        sendErrorText('Can’t show');
        const second = await service.onSectionTextLoadedAsync(section, XHTML);

        expect(listShown(first)).toEqual(['text:無法顯示', 'a']);
        expect(Array.from(
            new DOMParser().parseFromString(first, XHTML).querySelectorAll('math'),
            (formula) => formula.getAttribute('class'),
        )).toEqual(['reader-formula-failed reader-formula', 'reader-formula']);
        expect(listShown(second)).toEqual(['text:Can’t show', 'a']);
        // Known to fail, so not asked for again.
        expect(drawAsync).toHaveBeenCalledTimes(1);
    });

    it('shows no text until the host has sent one', async () => {
        const text = await service.onSectionTextLoadedAsync(buildSection(buildFormula('bad')), XHTML);

        expect(listShown(text)).toEqual(['text:']);
    });

    it('asks only for the formulas it has not drawn yet', async () => {
        await service.onSectionTextLoadedAsync(buildSection(buildFormula('a')), XHTML);
        const text = await service.onSectionTextLoadedAsync(
            buildSection(buildFormula('b') + buildFormula('a')), XHTML,
        );

        expect(drawAsync.mock.calls.map(([sources]) => sources.map(readName))).toEqual([['a'], ['b']]);
        expect(listShown(text)).toEqual(['b', 'a']);
    });

    it('when nothing can be drawn: every formula shows the text, it is reported, and the next load tries again', async () => {
        const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        const failure = new Error('worker');
        drawAsync.mockRejectedValueOnce(failure);
        sendErrorText('no');
        const section = buildSection(buildFormula('a'));

        expect(listShown(await service.onSectionTextLoadedAsync(section, XHTML))).toEqual(['text:no']);
        expect(error.mock.calls).toEqual([['[Formula] no formula could be drawn', failure]]);
        expect(listShown(await service.onSectionTextLoadedAsync(section, XHTML))).toEqual(['a']);
    });

    it('a formula not reached in time shows the text, and is asked for again at the next load', async () => {
        drawAsync.mockImplementationOnce(async (sources: string[]) => buildDrawings(sources.slice(0, 1)));
        sendErrorText('no');
        const section = buildSection(buildFormula('a') + buildFormula('b'));

        expect(listShown(await service.onSectionTextLoadedAsync(section, XHTML))).toEqual(['a', 'text:no']);
        expect(listShown(await service.onSectionTextLoadedAsync(section, XHTML))).toEqual(['a', 'b']);
        expect(drawAsync.mock.calls[1][0].map(readName)).toEqual(['b']);
    });

    it('keeps the 1000 drawings used last', async () => {
        const names = Array.from({ length: 1000 }, (_, i) => `n${i}`);
        await service.onSectionTextLoadedAsync(buildSection(names.map((name) => buildFormula(name)).join('')), XHTML);
        // Used again, so n1 is now the one used longest ago.
        await service.onSectionTextLoadedAsync(buildSection(buildFormula('n0')), XHTML);
        await service.onSectionTextLoadedAsync(buildSection(buildFormula('new')), XHTML);
        drawAsync.mockClear();

        await service.onSectionTextLoadedAsync(
            buildSection(['n0', 'n2', 'n999', 'new'].map((name) => buildFormula(name)).join('')), XHTML,
        );
        expect(drawAsync).not.toHaveBeenCalled();

        await service.onSectionTextLoadedAsync(buildSection(buildFormula('n1')), XHTML);
        expect(drawAsync).toHaveBeenCalledTimes(1);
    });

    describe('redrawStyledFormulas', () => {
        const flushAsync = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve); });

        beforeEach(() => {
            // jsdom has no computed style for MathML.
            jest.spyOn(window, 'getComputedStyle')
                .mockImplementation((element) => ({
                    color: element.getAttribute('class') === 'r' ? 'red' : 'black',
                    backgroundColor: 'rgba(0, 0, 0, 0)',
                }) as CSSStyleDeclaration);
            document.body.innerHTML = '<math class="reader-formula"><mi class="r">a</mi></math>'
                + '<math class="reader-formula"><mi class="r">bad</mi></math>'
                + '<math class="reader-formula"><mi>c</mi></math>';
        });

        afterEach(() => { document.body.innerHTML = ''; });


        it('draws those a stylesheet may colour, and leaves one that can\'t be drawn as it is', async () => {
            const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            service.redrawStyledFormulas(document);
            await flushAsync();

            expect(error).not.toHaveBeenCalled();
            const shown = Array.from(document.querySelectorAll('math')).map((formula) => formula.getAttribute('style'));
            expect(drawAsync.mock.calls.map(([sources]) => sources.map(readName))).toEqual([['a', 'bad']]);
            expect(shown).toEqual([expect.stringContaining('svg+xml,a"'), null, null]);
        });

        it('a document that can\'t be read is reported', async () => {
            const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            const failure = new Error('gone');
            jest.spyOn(window, 'getComputedStyle').mockImplementation(() => { throw failure; });

            service.redrawStyledFormulas(document);
            await flushAsync();

            expect(error.mock.calls).toEqual([[failure]]);
        });

        it('a failure is reported', async () => {
            const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            const failure = new Error('gone');
            drawAsync.mockImplementationOnce(() => { throw failure; });

            service.redrawStyledFormulas(document);
            await flushAsync();

            expect(error).toHaveBeenCalledWith('[Formula] no formula could be drawn', failure);
        });
    });
});
