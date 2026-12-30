import type { WideContentKindEnum } from '../entities/WideContentKindEnum';
import type { WideContentOpenLabelsEntity } from '../entities/WideContentOpenLabelsEntity';

/** What Flutter tells of the wide content, and what it is told of a tapped piece. */
export interface WideContentHostRepository {
    /** Calls [onOpenLabels] with what a screen reader is to call the badges. */
    listenOpenLabels(onOpenLabels: (labels: WideContentOpenLabelsEntity) => void): void;

    /** Hands Flutter what was tapped, as the HTML of [markup], to show on a page of its own. */
    sendWideContentClick(kind: WideContentKindEnum, markup: string): void;
}
