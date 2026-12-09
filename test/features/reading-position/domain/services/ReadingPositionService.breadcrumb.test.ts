import { ReadingPositionService } from '@src/features/reading-position/domain/services/ReadingPositionService';

/** The service's TOC breadcrumb search, which `onPositionChanged` sends as the breadcrumb. */
const breadcrumbBuilder = {
    findBreadcrumb: (toc: unknown, href: string): string | null => (
        new ReadingPositionService({ readingPositionHostRepository: {} as never, foliateReaderRepository: {} as never }) as any
    )._findBreadcrumb(toc, href),
};

/** A TOC entry with the fields `ReadingPositionService` reads: label, href, subitems. */
class FakeNavItem {
    constructor(readonly label: string, readonly href: string, readonly subitems: FakeNavItem[] = []) {}
}

function buildItem(label: string, href: string, subitems: FakeNavItem[] = []): FakeNavItem {
    return new FakeNavItem(label, href, subitems);
}

describe('ReadingPositionService breadcrumb', () => {
    describe('findBreadcrumb', () => {
        it('should return label for a top-level match', () => {
            const toc = [
                buildItem('Chapter 1', 'ch1.html'),
                buildItem('Chapter 2', 'ch2.html'),
            ];

            expect(breadcrumbBuilder.findBreadcrumb(toc as any, 'ch1.html')).toBe('Chapter 1');
            expect(breadcrumbBuilder.findBreadcrumb(toc as any, 'ch2.html')).toBe('Chapter 2');
        });

        it('should return breadcrumb trail for nested match', () => {
            const toc = [
                buildItem('Part 1', 'p1.html', [
                    buildItem('Chapter 1', 'ch1.html'),
                    buildItem('Chapter 2', 'ch2.html', [
                        buildItem('Section A', 'sec-a.html'),
                    ]),
                ]),
            ];

            expect(breadcrumbBuilder.findBreadcrumb(toc as any, 'sec-a.html'))
                .toBe('Part 1 > Chapter 2 > Section A');
        });

        it('should return null when href is not found', () => {
            const toc = [buildItem('Chapter 1', 'ch1.html')];

            expect(breadcrumbBuilder.findBreadcrumb(toc as any, 'missing.html')).toBeNull();
        });

        it('should return null for empty chapter list', () => {
            expect(breadcrumbBuilder.findBreadcrumb([], 'ch1.html')).toBeNull();
        });

        it('should trim whitespace from labels', () => {
            const toc = [buildItem('  Chapter 1  ', 'ch1.html')];

            expect(breadcrumbBuilder.findBreadcrumb(toc as any, 'ch1.html')).toBe('Chapter 1');
        });

        it('should find first match in DFS order', () => {
            const toc = [
                buildItem('Part 1', 'p1.html', [
                    buildItem('Duplicate', 'dup.html'),
                ]),
                buildItem('Part 2', 'p2.html', [
                    buildItem('Duplicate', 'dup.html'),
                ]),
            ];

            expect(breadcrumbBuilder.findBreadcrumb(toc as any, 'dup.html'))
                .toBe('Part 1 > Duplicate');
        });

        it('a later sibling of an entry with subitems keeps that entry\'s subitem title in its trail', () => {
            const toc = [
                buildItem('Part 1', 'p1.html', [
                    buildItem('Ch 1', 'ch1.html'),
                ]),
                buildItem('Part 2', 'p2.html'),
            ];

            expect(breadcrumbBuilder.findBreadcrumb(toc as any, 'p2.html'))
                .toBe('Part 2 > Ch 1');
        });
    });
});
