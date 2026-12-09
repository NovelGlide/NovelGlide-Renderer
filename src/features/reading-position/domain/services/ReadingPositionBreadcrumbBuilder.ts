import type { FoliateTocItem } from '../../../../core/foliate/types/FoliateBook';

export class ReadingPositionBreadcrumbBuilder {
    /**
     * The titles from the top of the table of contents down to the entry
     * whose href is [href], joined with ` > `; `null` when none has it. The
     * default [breadcrumb] and [level] are the search's own state, shared by
     * every level it recurses into.
     */
    findBreadcrumb(
        chapterList: Array<FoliateTocItem>,
        href: string,
        breadcrumb: Array<string> = [],
        level: number = 0,
    ): string | null {
        for (let i = 0; i < chapterList.length; i++) {
            breadcrumb[level] = chapterList[i].label.trim();

            if (chapterList[i].href === href) {
                return breadcrumb.join(' > ');
            }

            if (chapterList[i].subitems) {
                const result = this.findBreadcrumb(
                    chapterList[i].subitems!, href, breadcrumb, level + 1,
                );
                if (result) {
                    return result;
                }
            }
        }
        return null;
    }
}
