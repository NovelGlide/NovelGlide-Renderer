import * as fs from 'fs';

import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
import { resolveRepoPath } from '../../../../support/RepoPath';
import { FakeBookSection } from '../../../../support/FakeBookSection';

const sectionHrefResolver = new FoliateSectionHrefDataSource();

interface CorpusCase {
    id: string;
    manifestHref: string;
    fileName: string;
    note: string;
}

interface Corpus {
    cases: CorpusCase[];
}

// The shared corpus: each manifest href with the file name Dart holds for
// it. The consumer's harness pins its half against the same file.
const corpusPath = resolveRepoPath('test/fixtures/section_href/corpus.json');
const corpus: Corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf-8'));

const OPF_PATH = 'OEBPS/content.opf';
const URL_ROOT = 'https://invalid.invalid/';

// foliate's section id for a manifest href: its `resolveURL` (epub.js), which
// joins the href onto the package document and runs `decodeURI` once.
function buildFoliateSectionId(manifestHref: string): string {
    const url = new URL(manifestHref, URL_ROOT + OPF_PATH);
    url.search = '';
    return decodeURI(url.href.replace(URL_ROOT, ''));
}

// foliate's TOC href for the same file: `parseNav` / `parseNCX` run `decodeURI`
// over the already-decoded `resolveURL` result a second time.
function buildFoliateTocHref(manifestHref: string, fragment: string): string {
    return decodeURI(buildFoliateSectionId(manifestHref)) + fragment;
}

describe('FoliateSectionHrefDataSource', () => {
    describe('shared corpus: a foliate section id and the Dart file name are one name', () => {
        const sections = corpus.cases.map((c) => ({ id: buildFoliateSectionId(c.manifestHref) }));

        it.each(corpus.cases.map((c, index) => [c.id, c, index] as const))(
            '[Round trip] %s: foliate → Dart, the section id names Dart\'s file',
            (_id, corpusCase, index) => {
                expect(sectionHrefResolver.readSectionFileName(sections[index].id))
                    .toBe(`OEBPS/${corpusCase.fileName}`);
            },
        );

        it.each(corpus.cases.map((c, index) => [c.id, c, index] as const))(
            '[Round trip] %s: Dart → foliate, the file name reaches its section, '
                + 'package- or container-relative',
            (_id, corpusCase, index) => {
                expect(sectionHrefResolver.findSectionIndex(sections, corpusCase.fileName)).toBe(index);
                expect(sectionHrefResolver.findSectionIndex(sections, `OEBPS/${corpusCase.fileName}`))
                    .toBe(index);
            },
        );

        it('[Boundary]: a literal `%` before two hex digits is kept — the '
            + 'section id has been decoded once already, and decoding it again '
            + 'would name `100A.xhtml`', () => {
            expect(sectionHrefResolver.readSectionFileName('OEBPS/100%41.xhtml')).toBe('OEBPS/100%41.xhtml');
            expect(sectionHrefResolver.findSectionIndex([new FakeBookSection('OEBPS/100A.xhtml')], '100%41.xhtml'))
                .toBeNull();
        });

        it('[Negative]: a Dart name is compared as it arrives, never decoded', () => {
            expect(sectionHrefResolver.findSectionIndex([new FakeBookSection('OEBPS/ch 1.xhtml')], 'ch%201.xhtml'))
                .toBeNull();
        });
    });

    describe('readTocFileName', () => {
        it('[EP]: the fragment is dropped and the reserved escapes decoded', () => {
            expect(sectionHrefResolver.readTocFileName(buildFoliateTocHref('a%23b%3Fc%3bd.xhtml', '#note-1')))
                .toBe('OEBPS/a#b?c;d.xhtml');
            expect(sectionHrefResolver.readTocFileName(buildFoliateTocHref('q&a.xhtml', '#p')))
                .toBe('OEBPS/q&a.xhtml');
            expect(sectionHrefResolver.readTocFileName(buildFoliateTocHref('%E7%AC%AC%E4%BA%8C%E7%AB%A0.xhtml', '')))
                .toBe('OEBPS/第二章.xhtml');
        });

        it('[Boundary]: an href with no fragment keeps its whole path; a '
            + 'bare `#` leaves an empty fragment', () => {
            expect(sectionHrefResolver.readTocFileName('OEBPS/第一章.xhtml')).toBe('OEBPS/第一章.xhtml');
            expect(sectionHrefResolver.readTocFileName('OEBPS/ch1.xhtml#')).toBe('OEBPS/ch1.xhtml');
        });

        it('[Boundary]: a literal `%` before two hex digits is already lost '
            + 'in a TOC href, which foliate decoded twice', () => {
            expect(sectionHrefResolver.readTocFileName(buildFoliateTocHref('100%2541.xhtml', '')))
                .toBe('OEBPS/100A.xhtml');
        });
    });

    describe('findSectionIndex', () => {
        it('[Boundary]: a match needs a `/` boundary', () => {
            expect(sectionHrefResolver.findSectionIndex([new FakeBookSection('OEBPS/cover.xhtml')], 'over.xhtml'))
                .toBeNull();
        });

        it('[Boundary]: of several suffix matches the shortest id wins, '
            + 'whatever the spine order', () => {
            const nested = [
                new FakeBookSection('OEBPS/sub/ch.xhtml'),
                new FakeBookSection('OEBPS/ch.xhtml'),
                new FakeBookSection('OEBPS/other/sub/ch.xhtml'),
            ];

            expect(sectionHrefResolver.findSectionIndex(nested, 'ch.xhtml')).toBe(1);
            expect(sectionHrefResolver.findSectionIndex(nested, 'sub/ch.xhtml')).toBe(0);
        });

        it('two sections of equally long names that both match: the first in spine order is the one', () => {
            const sameLength = [new FakeBookSection('A/ch.xhtml'), new FakeBookSection('B/ch.xhtml')];

            expect(sectionHrefResolver.findSectionIndex(sameLength, 'ch.xhtml')).toBe(0);
        });

        it('[Negative]: no section is no match', () => {
            expect(sectionHrefResolver.findSectionIndex([], 'ch.xhtml')).toBeNull();
        });
    });

    describe('toFoliateAnchorHref', () => {
        const sections = [
            new FakeBookSection('OEBPS/ch1.xhtml'),
            new FakeBookSection('OEBPS/a%26b.xhtml'),
            new FakeBookSection('OEBPS/c%23.xhtml'),
            new FakeBookSection('OEBPS/100%.xhtml'),
        ];

        it.each([
            ['a file name relative to the package document', 'ch1.xhtml#p2', 'OEBPS/ch1.xhtml#p2'],
            ['a file name foliate keeps an escape in', 'a&b.xhtml#p2', 'OEBPS/a%2526b.xhtml#p2'],
            ['a file name with a `#` of its own', 'c#.xhtml#p2', 'OEBPS/c%2523.xhtml#p2'],
            ['a file name with a `%` of its own', '100%.xhtml#p2', 'OEBPS/100%25.xhtml#p2'],
            ['a file name and an empty anchor', 'ch1.xhtml#', 'OEBPS/ch1.xhtml#'],
            ['a section id', 'OEBPS/ch1.xhtml#p2', 'OEBPS/ch1.xhtml#p2'],
        ])('%s and an anchor: foliate decodes the href to the section id', (_, destination, href) => {
            expect(sectionHrefResolver.toFoliateAnchorHref(sections, destination)).toBe(href);
        });

        it.each([
            ['a file name alone', 'ch1.xhtml'],
            ['a file name one character longer than another', 'ch1.xhtmlx'],
            ['a file name with a `#` and no anchor', 'c#.xhtml'],
            ['a file the book lacks', 'gone.xhtml#p2'],
            ['a CFI', 'epubcfi(/6/2!/4/2[a#b])'],
            ['a fraction', '0.5'],
        ])('%s comes back as it is', (_, destination) => {
            expect(sectionHrefResolver.toFoliateAnchorHref(sections, destination)).toBe(destination);
        });
    });

    describe('isDecodable', () => {
        it('[EP]: a name with escapes, or none, can be decoded', () => {
            expect(sectionHrefResolver.isDecodable('第一章.xhtml')).toBe(true);
            expect(sectionHrefResolver.isDecodable('a%26b.xhtml')).toBe(true);
            expect(sectionHrefResolver.isDecodable('epubcfi(/6/4!/4/2)')).toBe(true);
        });

        it('[Boundary]: a `%` that does not begin an escape cannot', () => {
            expect(sectionHrefResolver.isDecodable('100%.xhtml')).toBe(false);
            expect(sectionHrefResolver.isDecodable('100%4.xhtml')).toBe(false);
            expect(sectionHrefResolver.isDecodable('100%.xhtml#p2')).toBe(false);
        });

        it('a `%` in the anchor does not matter: foliate never decodes it', () => {
            expect(sectionHrefResolver.isDecodable('ch1.xhtml#50%')).toBe(true);
        });
    });
});

describe('readTocFileName: a fragment-only href', () => {
    it('a TOC href that is only a fragment names no file', () => {
        expect(sectionHrefResolver.readTocFileName('#note1')).toBe('');
    });
});
