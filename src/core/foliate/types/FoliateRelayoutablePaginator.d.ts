/**
 * The part of a `foliate-paginator` element that `FoliateStaleColumnizeDataSource`
 * replays a dropped re-layout through: `render()` runs the layout, and
 * `getContents()` tells whether the section document has a body yet. It lives
 * with the patch, one of its two files, so deleting the patch deletes it.
 *
 * It repeats the fields of `FoliatePatchDataSource`'s `FoliatePaginatorElement`
 * on purpose: that type belongs to the permanent gotcha #16 crash guard, which
 * must outlive this patch, so the guard cannot import a type that goes with it.
 */
import type { FoliateLoadedContent } from './FoliateLoadedContent';

export interface FoliateRelayoutablePaginator {
    render(): void;
    getContents(): FoliateLoadedContent[];
}
