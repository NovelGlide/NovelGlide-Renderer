declare module '@foliate/progress.js' {
    export class SectionProgress {
        constructor(
            sections: import('./FoliateSection').FoliateSection[],
            sizePerLoc: number,
            sizePerTimeUnit: number,
        );

        getProgress(index: number, fractionInSection: number, pageFraction?: number): import('./FoliateProgressDetail').FoliateProgressDetail;

        getSection(fraction: number): [number, number];

        sectionFractions: number[];
    }
}
