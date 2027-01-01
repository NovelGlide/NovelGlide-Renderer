import { buildBookTextBlockDataSource } from '../../../../support/CoreParts';
import { listEveryTextNodeOf } from '../../../../support/EveryTextNode';

/**
 * `BookTextBlockDataSource.listRubies`: the readings a book's `ruby` writes
 * over a block's read text, and which characters each stands over.
 */

const bookTextBlockDataSource = buildBookTextBlockDataSource();

/** Each ruby of the one block [html] makes, as `base=reading`, from [start] to [end] of its text. */
function listRubiesOf(html: string, start = 0, end?: number): string[] {
    const doc = new DOMParser().parseFromString(
        `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>t</title></head><body><p>${html}</p></body></html>`,
        'application/xhtml+xml',
    );
    const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());
    const reading = bookTextBlockDataSource.readBlock(block);
    return bookTextBlockDataSource.listRubies(reading, start, end ?? reading.text.length)
        .map((ruby) => `${ruby.startOffset}:${reading.text.slice(ruby.startOffset, ruby.endOffset)}=${ruby.reading}`);
}

describe('BookTextBlockDataSource.listRubies', () => {
    it.each<[string, string, string[]]>([
        ['text without ruby', '宇宙だ。', []],
        ['one reading', 'この<ruby>宇宙<rt>そら</rt></ruby>だ。', ['2:宇宙=そら']],
        ['fallback parentheses', '<ruby>宇宙<rp>（</rp><rt>そら</rt><rp>）</rp></ruby>', ['0:宇宙=そら']],
        ['a reading after each character', '<ruby>東<rt>とう</rt>京<rt>きょう</rt></ruby>', ['0:東=とう', '1:京=きょう']],
        ['bases first, then a reading for each', '<ruby><rb>東</rb><rb>京</rb><rt>とう</rt><rt>きょう</rt></ruby>', ['0:東=とう', '1:京=きょう']],
        ['readings that fit no base one by one', '<ruby>長老<rt>ㄓㄤˇ</rt><rt>ㄌㄠˇ</rt></ruby>', ['0:長老=ㄓㄤˇ ㄌㄠˇ']],
        ['a base in several elements', '<ruby><b>宇</b><i>宙</i><rt>そら</rt></ruby>', ['0:宇宙=そら']],
        ['white space in the markup', '<ruby>\n <rb>宇宙</rb>\n <rt>そら</rt>\n</ruby>', ['0:宇宙=そら']],
        ['readings in an rtc', '<ruby><rb>東</rb><rb>京</rb><rtc><rt>とう</rt><rt>きょう</rt></rtc></ruby>', ['0:東=とう', '1:京=きょう']],
        ['an rtc with its text alone', '<ruby>宇宙<rtc>そら</rtc></ruby>', ['0:宇宙=そら']],
        ['a second reading in an rtc', '<ruby>宇宙<rt>そら</rt><rtc><rt>space</rt></rtc></ruby>', ['0:宇宙=そら']],
        ['a ruby in a ruby', '<ruby><ruby>宇宙<rt>そら</rt></ruby><rt>space</rt></ruby>', ['0:宇宙=そら']],
        ['a ruby without a reading', '<ruby>宇宙</ruby>だ', []],
        ['fewer readings than bases', '<ruby><rb>思</rb><rb>う</rb><rt>おも</rt></ruby>', []],
        ['white space in the base', '董事<ruby>\n 長\n <rt>ㄓㄤˇ</rt></ruby>說', ['3:長=ㄓㄤˇ']],
        ['white space before the base alone', '董事<ruby> 長<rt>ㄓㄤˇ</rt></ruby>說', ['3:長=ㄓㄤˇ']],
        ['a comment in the base', '<ruby><!-- c -->宇宙<rt>そら</rt></ruby>', ['0:宇宙=そら']],
        ['a comment between two readings', '<ruby><rb>東</rb><rb>京</rb><rt>とう</rt><!-- c --><rt>きょう</rt></ruby>', ['0:東=とう', '1:京=きょう']],
        ['a processing instruction between two readings', '<ruby><rb>東</rb><rb>京</rb><rt>とう</rt><?pi data?><rt>きょう</rt></ruby>', ['0:東=とう', '1:京=きょう']],
        ['a processing instruction named like a reading', '<ruby>宇宙<?rt data?><rt>そら</rt></ruby>', ['0:宇宙=そら']],
        ['two rubies side by side', '<ruby>東<rt>とう</rt></ruby><ruby>京<rt>きょう</rt></ruby>', ['0:東=とう', '1:京=きょう']],
    ])('%s', (_, html, rubies) => {
        expect(listRubiesOf(html)).toEqual(rubies);
    });

    it('gives only what lies whole between the two offsets', () => {
        const html = '<ruby>東<rt>とう</rt></ruby>と<ruby>宇宙<rt>そら</rt></ruby>';

        expect(listRubiesOf(html, 1)).toEqual(['2:宇宙=そら']);
        expect(listRubiesOf(html, 0, 3)).toEqual(['0:東=とう']);
        expect(listRubiesOf(html, 3)).toEqual([]);
    });

    it('leaves out a base part of which is not read', () => {
        expect(listRubiesOf('<ruby>宇<span aria-hidden="true">宙</span><rt>そら</rt></ruby>だ')).toEqual([]);
    });
});
