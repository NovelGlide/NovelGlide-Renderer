import { WideContentKindEnum } from './WideContentKindEnum';

/** What a screen reader calls the badge of a formula, and of a table, in the app's language. */
export class WideContentOpenLabelsEntity {
    constructor(
        readonly formula: string,
        readonly table: string,
    ) {}

    getLabelOf(kind: WideContentKindEnum): string {
        return kind === WideContentKindEnum.Table ? this.table : this.formula;
    }
}
