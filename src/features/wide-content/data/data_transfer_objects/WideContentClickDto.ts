import type { WideContentKindEnum } from '../../domain/entities/WideContentKindEnum';

/** `wideContentClick {kind, markup}`: a shrunk piece of content the reader tapped, as HTML. */
export class WideContentClickDto {
    constructor(
        readonly kind: WideContentKindEnum,
        readonly markup: string,
    ) {}
}
