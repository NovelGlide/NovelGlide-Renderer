/** What `SectionProgress.getProgress` answers for a place in the book. */
export interface FoliateProgressDetail {
    fraction: number;
    section: import('./FoliateSectionPosition').FoliateSectionPosition;
    location: import('./FoliateLocationPosition').FoliateLocationPosition;
    time: import('./FoliateTimePosition').FoliateTimePosition;
}
