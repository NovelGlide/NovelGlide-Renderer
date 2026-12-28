import type { WideContentKindEnum } from '../entities/WideContentKindEnum';

/** What Flutter is told of a tapped piece of wide content. */
export interface WideContentHostRepository {
    /** Hands Flutter what was tapped, as the HTML of [markup], to show on a page of its own. */
    sendWideContentClick(kind: WideContentKindEnum, markup: string): void;
}
